// ── P04A: the Casting projection and the casting quote seam ──────────────────
//
// Package 04 (§2.2). The ONE place the bridge composes Casting for the wire:
//
//   1. `castingProjection(state)` — the read-only role-first Casting board the
//      Unity client renders: candidate pools (director/lead/antagonist/
//      support/craftLead), closed negative/marketing budget menus, screen-test
//      evidence, greenlight readiness, and queue-expiry notices.
//   2. `castingDraftToEngine(state, draft)` — the ONLY conversion from a
//      player's screen-test slate or greenlight package selection to an engine
//      payload. Unity submits exact talent/budget ids; every legality decision
//      beyond "does this ID join the live pools/menus" stays with the engine's
//      own front doors (role uniqueness, exclusivity, capacity) via the
//      deferred `apply` closure.
//   3. `castingQuoteSnapshot(...)` — the consequence summary a quote answers
//      with, built from the DISCARDED preflight successor exactly like
//      `commissionQuoteSnapshot` — nothing here is re-derived that the
//      successor (or, for a queued draft, the live read models) already states.
//
// Composes ONLY existing Core/adapter authority: `castingSessionsReadModel` +
// `castingPackageReadModel` (Lane A), `commitmentPreview`/`assignmentProjectCost`
// (economy), and the Film Package assessment boundary (`assessPackageFit` /
// `assessProfitRange` / `productionDemandView`) the greenlight-review UI
// already uses. No hidden truth — `talent.actual`, persona, temperament
// decomposition, RNG state, the run seed, or hidden ceilings — is reachable
// from this module's outputs. P11's authorized financial envelope adds only
// current recurring costs and conditional current-pacing runway.

import { namedPartBoard } from '../src/core/namedParts.js'
import { financialConsequence } from './finance-consequence.ts'
import {
  assignmentProjectCost,
  canAfford,
  CASTING_SESSION_CONSEQUENCE,
  castingPackageReadModel,
  castingSessionsReadModel,
  commitmentPreview,
  scriptProjectsReadModel,
  type CastingPackageProjectView,
  type CastingProjectView,
  type CastingSlate,
  type GameState,
  freelancerMarketRefreshWeek,
  hiringMarketView,
  type ContractOfferView,
  type HiringCandidateView,
  type PackageCandidateView,
  type RolePoolView,
} from '../src/core/index.ts'
import {
  assessPackageFit,
  assessProfitRange,
  findConcept,
  greenlightScriptProject,
  productionDemandView,
  signContractAction,
  startCastingSessionAction,
  type ActionOutcome,
  type AssignmentFit,
  type DraftPackage,
} from '../ui/src/engine/adapter.ts'
import type {
  BridgeCameoBookingRequest,
  BridgeCastingCandidateSnapshot,
  BridgeCastingDraftPayload,
  BridgeCastingExpiryNoticeSnapshot,
  BridgeCastingProjectSnapshot,
  BridgeCastingQuoteSnapshot,
  BridgeCastingSnapshot,
  BridgeContinuationQuoteTerms,
  BridgeContinuationRequest,
  BridgeFeaturedGuestTerms,
} from './schema/bridge-schema.ts'
import { applyActions } from '../src/core/actions.js'
import { cameoQuote } from '../src/core/cameoBooking.js'
import type { ContinuationRequest } from '../src/core/continuation.js'
import { prepareContinuation } from '../src/core/continuationGreenlight.js'
import { branchAuthority, permissionFor } from '../src/core/rights.js'
import { TUNING } from '../src/core/tuning.js'
import { castingChemistryRows, castingChemistryWarning, type ChemistrySeats } from './relationships.ts'

type CastingBoardWire = NonNullable<BridgeCastingSnapshot['board']>
type CastSlotPoolRole = 'lead' | 'antagonist' | 'support'
type SessionStatusWire = BridgeCastingProjectSnapshot['sessionStatus']
type AttentionWire = BridgeCastingProjectSnapshot['attention']

const ROLE_LABEL: Record<AssignmentFit['role'], string> = {
  writer: 'Writer',
  director: 'Director',
  lead: 'Lead',
  antagonist: 'Antagonist',
  support: 'Support',
  craft: 'Craft',
}

const NO_FEE_LINE = 'No casting fee is charged.'
const NO_HOLD_LINE = 'No talent hold — every candidate tested remains available elsewhere.'
const SLOT_LINE = 'Uses one shared Development & Casting slot.'
const AUDITION_QUEUE_NOTE =
  'Auditions join the Development & Casting queue. No actor is reserved or paid while the camera-test request waits.'
const GREENLIGHT_QUEUE_NOTE =
  'The greenlight joins the Development & Casting queue. No production identity, budget, or talent commitment exists until capacity reaches the package and TypeScript revalidates it.'
const RELEVANT_EXPIRY_ENTRY_KINDS = new Set(['startCastingSession', 'greenlightScriptProject'])

function compareId(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

function formatMoney(n: number): string {
  const rounded = Math.round(n)
  const sign = rounded < 0 ? '-' : ''
  const digits = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${sign}$${digits}`
}

// ── The projection ────────────────────────────────────────────────────────

function candidateSnapshot(candidate: PackageCandidateView): BridgeCastingCandidateSnapshot {
  return {
    talentId: candidate.talentId,
    name: candidate.name,
    professionLabel: candidate.professionLabel,
    contractBadge: candidate.contractBadge,
    ovr: Math.round(candidate.ovr),
    fit: Math.round(candidate.fit),
    epLow: Math.round(candidate.ep.low),
    epHigh: Math.round(candidate.ep.high),
    epExpected: Math.round(candidate.ep.expected),
    genreExperienceLabel: candidate.genreExperienceLabel,
    starPower: Math.round(candidate.starPower),
    available: candidate.available,
    availabilityLabel: candidate.availabilityLabel,
    currentWorkLabel: candidate.currentWorkLabel,
    returnWeek: candidate.returnWeek,
    projectCostAmount: candidate.projectCostAmount,
    projectCostLabel: candidate.projectCostLabel,
    signals: candidate.signals.map((signal) => ({ kind: signal.kind, text: signal.text })),
    evidence: candidate.evidence === null ? null : { ...candidate.evidence },
  }
}

function poolCandidates(
  view: CastingPackageProjectView,
  role: RolePoolView['role'],
): BridgeCastingCandidateSnapshot[] {
  return (view.pools.find((pool) => pool.role === role)?.candidates ?? []).map(candidateSnapshot)
}

function poolEvidence(view: CastingPackageProjectView, role: CastSlotPoolRole) {
  return (view.pools.find((pool) => pool.role === role)?.candidates ?? [])
    .filter((candidate) => candidate.evidence !== null)
    .map((candidate) => ({ ...candidate.evidence! }))
}

// ── The authoritative active slate ───────────────────────────────────────
//
// Identity + display name ONLY (no scores, no hidden facts). `queued` has no
// CastingSession yet — the committed slate lives on the queued
// `startCastingSession` production-queue entry's payload — so its reads are
// resolved directly against `state.talent`. `auditioning`/`review`/`complete`
// already have a real session; its slate is exactly what `sessionView.candidates`
// carries (candidatePools composes it from `session.slate` — never the general
// eligible pool — once a session exists), so it is reused rather than re-derived.

type SlateReadWire = { talentId: string; name: string }

function requireTalentName(state: GameState, talentId: string): string {
  const talent = state.talent.find((candidate) => candidate.id === talentId)
  if (talent === undefined) {
    throw new Error(`castingProjection: unknown talent "${talentId}" in the active casting slate`)
  }
  return talent.name
}

function slateReadsFromIds(state: GameState, ids: readonly string[]): SlateReadWire[] {
  return ids.map((talentId) => ({ talentId, name: requireTalentName(state, talentId) }))
}

function slateReadsFromCandidates(
  candidates: readonly { id: string; name: string }[],
): SlateReadWire[] {
  return candidates.map((candidate) => ({ talentId: candidate.id, name: candidate.name }))
}

function activeSlateFor(
  state: GameState,
  sessionStatus: SessionStatusWire,
  sessionView: CastingProjectView | undefined,
  queuedSlate: CastingSlate | undefined,
): BridgeCastingProjectSnapshot['activeSlate'] {
  if (sessionStatus === 'queued') {
    if (queuedSlate === undefined) {
      throw new Error('castingProjection: a queued screen test has no recorded slate')
    }
    return {
      lead: slateReadsFromIds(state, queuedSlate.lead),
      antagonist: slateReadsFromIds(state, queuedSlate.antagonist),
      support: slateReadsFromIds(state, queuedSlate.support),
    }
  }
  if (sessionStatus === 'auditioning' || sessionStatus === 'review' || sessionStatus === 'complete') {
    if (sessionView === undefined) {
      throw new Error('castingProjection: an active casting session has no session view')
    }
    return {
      lead: slateReadsFromCandidates(sessionView.candidates.lead),
      antagonist: slateReadsFromCandidates(sessionView.candidates.antagonist),
      support: slateReadsFromCandidates(sessionView.candidates.support),
    }
  }
  return null
}

function resultsSnapshot(view: CastingPackageProjectView): BridgeCastingProjectSnapshot['results'] {
  const lead = poolEvidence(view, 'lead')
  const antagonist = poolEvidence(view, 'antagonist')
  const support = poolEvidence(view, 'support')
  if (lead.length === 0 && antagonist.length === 0 && support.length === 0) return null
  return { lead, antagonist, support }
}

function sessionStatusFor(
  coreStatus: CastingProjectView['status'] | null,
  queued: boolean,
): SessionStatusWire {
  if (queued) return 'queued'
  return coreStatus ?? 'notStarted'
}

function attentionFor(
  sessionStatus: SessionStatusWire,
  readiness: CastingPackageProjectView['readiness'],
): AttentionWire {
  if (sessionStatus === 'review') return 'decisionRequired'
  if (sessionStatus === 'auditioning') return 'active'
  if (sessionStatus === 'queued') return 'waiting'
  if (readiness.blockers.length === 0) return 'ready'
  if (readiness.willQueue) return 'waiting'
  return 'blocked'
}

function projectSnapshot(
  state: GameState,
  view: CastingPackageProjectView,
  sessionView: CastingProjectView | undefined,
  queuedAuditionProjectIds: ReadonlySet<string>,
  queuedGreenlightProjectIds: ReadonlySet<string>,
  queuedSlate: CastingSlate | undefined,
): BridgeCastingProjectSnapshot {
  const namedPart = namedPartBoard(state, view.projectId)
  const queued = queuedAuditionProjectIds.has(view.projectId)
  const sessionStatus = sessionStatusFor(sessionView?.status ?? null, queued)
  return {
    projectId: view.projectId,
    ...(namedPart.canAuthor || namedPart.part ? { namedPart } : {}),
    title: view.title,
    genre: view.genre,
    writerId: view.writerId,
    writerName: view.writerName,
    sessionStatus,
    sessionId: sessionView?.sessionId ?? null,
    dueWeek: sessionView?.dueWeek ?? null,
    weeksUntilDecision: sessionView?.weeksUntilDecision ?? null,
    consequence: sessionView?.consequence ?? CASTING_SESSION_CONSEQUENCE,
    attention: attentionFor(sessionStatus, view.readiness),
    directorCandidates: poolCandidates(view, 'director'),
    leadCandidates: poolCandidates(view, 'lead'),
    antagonistCandidates: poolCandidates(view, 'antagonist'),
    supportCandidates: poolCandidates(view, 'support'),
    craftCandidates: poolCandidates(view, 'craftLead'),
    results: resultsSnapshot(view),
    activeSlate: activeSlateFor(state, sessionStatus, sessionView, queuedSlate),
    negativeOptions: view.negativeOptions.map((option) => ({ ...option })),
    marketingOptions: view.marketingOptions.map((option) => ({ ...option })),
    packageReadiness: {
      knownGatesClear: view.readiness.knownGatesClear,
      willQueue: view.readiness.willQueue,
      blockers: view.readiness.blockers.map((blocker) => ({ ...blocker })),
    },
    greenlightQueued: queuedGreenlightProjectIds.has(view.projectId),
    auditionQueued: queued,
  }
}

function expiryNotices(state: GameState): BridgeCastingExpiryNoticeSnapshot[] {
  const rows = state.studioEvents.rows.filter(
    (row): row is Extract<typeof row, { kind: 'queueIntentExpired' }> =>
      row.kind === 'queueIntentExpired' &&
      row.subjectId !== null &&
      RELEVANT_EXPIRY_ENTRY_KINDS.has(row.entryKind),
  )
  return rows
    .slice()
    .sort((a, b) => b.seq - a.seq)
    .slice(0, 8)
    .map((row) => {
      const subjectId = row.subjectId!
      const project = state.scriptDevelopment.projects.find((candidate) => candidate.id === subjectId)
      const concept = project === undefined
        ? undefined
        : state.concepts.find((candidate) => candidate.id === project.conceptId)
      return {
        eventSeq: row.seq,
        queueOrdinal: row.ordinal,
        projectId: subjectId,
        // Fail closed to the projectId itself when the project no longer exists —
        // never guessed, never omitted.
        title: concept?.title ?? subjectId,
        reason: row.reason,
        reviewActionLabel: 'Review package',
      }
    })
}

/** Operating studios can sign staff before activating camera tests or screenplay packaging. */
export function castingProjection(state: GameState): BridgeCastingSnapshot {
  const mode = state.castingSessions.mode
  if (state.founding !== null || (mode !== 'managed' && (!state.hollywood || !state.economyEngagedEver))) {
    return { mode, board: null }
  }
  const market = {
    hiringCandidates: hiringMarketView(state).map(view => hiringCandidateSnapshot(state, view)),
    freelancerMarketRefreshWeek: freelancerMarketRefreshWeek(state),
  }
  if (mode !== 'managed' && state.scriptDevelopment.mode !== 'managed') {
    return { mode, board: {
      capacityLine: 'Development & Casting sessions are inactive.',
      projects: [], expiryNotices: [], ...market,
    } }
  }
  const sessionsBoard = castingSessionsReadModel(state)
  const packageModel = castingPackageReadModel(state)
  const sessionViews = [
    ...sessionsBoard.sections.readyToPlan,
    ...sessionsBoard.sections.auditioning,
    ...sessionsBoard.sections.needsReview,
    ...sessionsBoard.sections.history,
  ]
  const queuedAuditionProjectIds = new Set(
    state.productionQueue.flatMap((entry) =>
      entry.kind === 'startCastingSession' ? [entry.payload.projectId] : [],
    ),
  )
  const queuedGreenlightProjectIds = new Set(
    state.productionQueue.flatMap((entry) =>
      entry.kind === 'greenlightScriptProject' ? [entry.scriptProjectId] : [],
    ),
  )
  const queuedSlateByProjectId = new Map<string, CastingSlate>(
    state.productionQueue.flatMap((entry) =>
      entry.kind === 'startCastingSession'
        ? [[entry.payload.projectId, entry.payload.slate] as const]
        : [],
    ),
  )
  const capacity = sessionsBoard.capacity
  const projects = packageModel.projects
    .slice()
    .sort((a, b) => compareId(a.projectId, b.projectId))
    .map((view) =>
      projectSnapshot(
        state,
        view,
        sessionViews.find((candidate) => candidate.projectId === view.projectId),
        queuedAuditionProjectIds,
        queuedGreenlightProjectIds,
        queuedSlateByProjectId.get(view.projectId),
      ),
    )
  const board: CastingBoardWire = {
    capacityLine: (mode === 'legacy' ? 'Camera tests are inactive. Ready screenplays can go directly to packaging. ' : '') +
      `${String(capacity.available)} of ${String(capacity.capacity)} Development & Casting ` +
      `${capacity.capacity === 1 ? 'slot' : 'slots'} available.`,
    projects,
    expiryNotices: expiryNotices(state),
    ...market,
  }
  return { mode, board }
}

// ── The casting-draft seam ────────────────────────────────────────────────

export type CastingDraftConversion =
  | {
      ok: true
      kind: 'startAuditions' | 'greenlightPicture' | 'signContract'
      apply: (state: GameState) => ActionOutcome
      commitLabel: string
      projectTitle: string
    }
  | { ok: false; error: string }

const SLOT_LABEL: Record<CastSlotPoolRole, string> = {
  lead: 'Lead',
  antagonist: 'Antagonist',
  support: 'Support',
}

function requirePackageProject(
  state: GameState,
  projectId: string,
): CastingPackageProjectView | undefined {
  return castingPackageReadModel(state).projects.find((candidate) => candidate.projectId === projectId)
}

function screenTestConversion(
  draft: BridgeCastingDraftPayload,
  view: CastingPackageProjectView,
): CastingDraftConversion {
  const slots: readonly [CastSlotPoolRole, readonly string[] | null][] = [
    ['lead', draft.slateLead],
    ['antagonist', draft.slateAntagonist],
    ['support', draft.slateSupport],
  ]
  const slate: Partial<CastingSlate> = {}
  for (const [slot, ids] of slots) {
    if (ids === null || ids.length !== 2) {
      return { ok: false, error: `Choose exactly two ${SLOT_LABEL[slot]} candidates for the camera test.` }
    }
    const pool = poolCandidates(view, slot)
    for (const id of ids) {
      if (!pool.some((candidate) => candidate.talentId === id)) {
        return {
          ok: false,
          error: `"${id}" is not a current ${SLOT_LABEL[slot]} candidate for ${view.title}.`,
        }
      }
    }
    slate[slot] = [ids[0]!, ids[1]!]
  }
  const payload = { projectId: view.projectId, slate: slate as CastingSlate }
  return {
    ok: true,
    kind: 'startAuditions',
    apply: (current) => startCastingSessionAction(current, payload),
    commitLabel: 'Start camera tests',
    projectTitle: view.title,
  }
}

function greenlightConversion(
  state: GameState,
  draft: BridgeCastingDraftPayload,
  view: CastingPackageProjectView,
): CastingDraftConversion {
  const readyView = scriptProjectsReadModel(state).packages.find(
    (candidate) => candidate.projectId === draft.projectId,
  )
  if (readyView === undefined) {
    return { ok: false, error: `${view.title} is not currently Ready to package.` }
  }
  const roleChoice = (
    label: string,
    poolRole: RolePoolView['role'],
    value: string | null,
  ): { ok: true; id: string } | { ok: false; error: string } => {
    if (value === null) return { ok: false, error: `Choose a ${label} before greenlighting ${view.title}.` }
    const pool = poolCandidates(view, poolRole)
    if (!pool.some((candidate) => candidate.talentId === value)) {
      return { ok: false, error: `"${value}" is not a current ${label} candidate for ${view.title}.` }
    }
    return { ok: true, id: value }
  }
  const director = roleChoice('Director', 'director', draft.directorId)
  if (!director.ok) return director
  const lead = roleChoice('Lead', 'lead', draft.castLead)
  if (!lead.ok) return lead
  const antagonist = roleChoice('Antagonist', 'antagonist', draft.castAntagonist)
  if (!antagonist.ok) return antagonist
  const support = roleChoice('Support', 'support', draft.castSupport)
  if (!support.ok) return support
  const craftLead = roleChoice('Craft Lead', 'craftLead', draft.craftLeadId)
  if (!craftLead.ok) return craftLead
  if (draft.budgetNegative === null || !view.negativeOptions.some((option) => option.amount === draft.budgetNegative)) {
    return { ok: false, error: 'Choose a published negative budget amount before greenlighting.' }
  }
  if (draft.budgetMarketing === null || !view.marketingOptions.some((option) => option.amount === draft.budgetMarketing)) {
    return { ok: false, error: 'Choose a published marketing budget amount before greenlighting.' }
  }
  const pkg: DraftPackage = {
    conceptId: readyView.concept.id,
    writerId: readyView.writer.id,
    directorId: director.id,
    craftIds: [craftLead.id],
    cast: { lead: lead.id, antagonist: antagonist.id, support: support.id },
    shape: readyView.lockedShape,
    promise: readyView.lockedPromise,
    budget: { negative: draft.budgetNegative, marketing: draft.budgetMarketing },
  }
  return {
    ok: true,
    kind: 'greenlightPicture',
    apply: (current) => greenlightCarrying(current, view.projectId, pkg, draft),
    commitLabel: 'Greenlight picture',
    projectTitle: view.title,
  }
}

const continuationRequest = (request: BridgeContinuationRequest): ContinuationRequest => ({
  type: request.type,
  predecessorProductionId: request.predecessorProductionId,
  ...(request.subPropertyId === undefined ? {} : { subPropertyId: request.subPropertyId }),
  ...(request.branchId === undefined ? {} : { branchId: request.branchId }),
})
const cameoRequest = (request: BridgeCameoBookingRequest): BridgeCameoBookingRequest => ({
  talentId: request.talentId, workWeek: request.workWeek, fee: request.fee, basis: request.basis,
})

/**
 * P17 slice B: the greenlight package with the core's optional requests. Absent both, it is the adapter's greenlight,
 * byte for byte. Present, the same `greenlightScriptProject` action carries them, so the core's continuation quote,
 * P16 link-versus-mint law and featured-booking law decide (the adapter's door, which this module may not widen, sends
 * neither field).
 */
function greenlightCarrying(state: GameState, projectId: string, pkg: DraftPackage, draft: BridgeCastingDraftPayload): ActionOutcome {
  if (draft.continuation === undefined && draft.cameos === undefined) return greenlightScriptProject(state, projectId, pkg)
  try {
    return { ok: true, next: applyActions(state, [{
      kind: 'greenlightScriptProject',
      production: { projectId, directorId: pkg.directorId, craftIds: [...(pkg.craftIds ?? [])], cast: { ...pkg.cast }, budget: { ...pkg.budget } },
      ...(draft.continuation === undefined ? {} : { continuation: continuationRequest(draft.continuation) }),
      ...(draft.cameos === undefined ? {} : { cameos: draft.cameos.map(cameoRequest) }),
    }]) }
  } catch (error) {
    return { ok: false, error: (error as Error).message }
  }
}

/** The continuation the greenlight commits: the core quote for the production id the discarded successor assigned, and
 * the P16 answer it relies on (permissionFor, or branchAuthority for a spin-off continuity), read live, never stored. */
function continuationTerms(state: GameState, request: BridgeContinuationRequest, productionId: string, pkg: DraftPackage): BridgeContinuationQuoteTerms {
  const studioId = state.hollywood!.playerStudioId
  const prep = prepareContinuation(state, continuationRequest(request), {
    productionId, conceptId: pkg.conceptId, proposed: { writerId: pkg.writerId, directorId: pkg.directorId, cast: { ...pkg.cast } },
  })
  const q = prep.quote, week = state.market.tick
  let via: 'title' | 'licence' | 'parent', holderStudioId: string, licenceId: string | null
  if (q.use === 'spinoff') {
    const answer = branchAuthority(state, { parentPropertyId: q.storyPropertyId, branch: q.subPropertyId ?? q.branchId ?? 'new continuity' }, week)
    if (answer.kind !== 'authority') throw new Error(`continuation quote: P16 gives no spin-off authority on ${q.storyPropertyId} (${answer.reason})`)
    via = 'parent'; holderStudioId = answer.studioId; licenceId = answer.licenceId
  } else {
    const answer = permissionFor(state, studioId, { right: 'R1', propertyId: q.storyPropertyId }, 'R3', { use: q.use }, week)
    if (answer.kind !== 'permitted') throw new Error(`continuation quote: P16 refuses ${q.use} on ${q.storyPropertyId} (${answer.reason})`)
    via = answer.via; holderStudioId = studioId; licenceId = answer.licenceId
  }
  const licence = licenceId === null ? null : state.rights.licences.find((l) => l.id === licenceId) ?? null
  if (licenceId !== null && licence === null) throw new Error(`continuation quote: P16 answered with unknown licence ${licenceId}`)
  return {
    storyPropertyId: q.storyPropertyId, type: q.type, use: q.use, predecessorProductionId: q.predecessorProductionId,
    branchId: q.branchId, branchKind: q.branchKind, subPropertyId: q.subPropertyId, link: prep.link,
    rights: { via, holderStudioId, licenceId, grantorStudioId: licence?.grantorId ?? null,
      licenceEndWeekExclusive: licence?.endWeekExclusive ?? null, coverWeek: week + TUNING.PRODUCTION_TICKS },
    recognition: q.recognition, momentum: q.momentum, fatigue: q.fatigue, comparison01: q.comparison01,
    continuityCredit: q.continuityCredit, inheritedAwareness01: q.inheritedAwareness01, band: q.band,
  }
}

/** One requested guest's booking terms: the core quote the greenlight re-runs (the preflight already accepted it). */
function featuredGuestTerms(state: GameState, request: BridgeCameoBookingRequest): BridgeFeaturedGuestTerms {
  const q = cameoQuote(state, { talentId: request.talentId, workWeek: request.workWeek })
  if (!q.ok) throw new Error(`featured guest quote: ${q.reason}`)
  return { talentId: q.talentId, name: q.name, profession: q.profession, basis: q.basis, workWeek: q.workWeek,
    standardShootingWeek: q.nominalShootingWeeks.includes(q.workWeek), fee: q.fee, retained: q.retained, refundable: q.refundable,
    readinessRisk: q.readinessRisk, disclosures: [...q.disclosures] }
}

/**
 * R3-N4-SIM-20 — the affordability answer for ONE published term, asked of the SAME
 * authority the sign door re-asks at commit (`canAfford` on the signing bonus, the
 * D-12.11 voluntary-commitment gate). This is a projection of an existing rule, not
 * a new one: the published board is already the operating-phase hiring market (the
 * whole Casting projection is null during founding) and every person in it is
 * currently signable, so the signing bonus is the only live refusal a term can carry.
 * Nothing here authorizes a signing — the engine still refuses at the door.
 */
function offerAffordability(
  state: GameState,
  offer: ContractOfferView,
): { affordable: boolean; refusalReason: string | null } {
  const affordability = canAfford(state, offer.signingBonus)
  if (affordability.ok) return { affordable: true, refusalReason: null }
  return {
    affordable: false,
    refusalReason:
      `The studio cannot cover the $${offer.signingBonus.toLocaleString('en-US')} signing ` +
      `bonus for this ${offer.termLabel} term this week (${affordability.reason}).`,
  }
}

function hiringCandidateSnapshot(state: GameState, view: HiringCandidateView) {
  return {
    talentId: view.talentId,
    name: view.name,
    professionLabel: view.professionLabel,
    role: view.role,
    ovr: view.ovr,
    starPower: Math.round(view.starPower),
    genreExperienceLabel: view.genreExperienceLabel,
    kind: view.kind,
    availabilityLabel: view.availabilityLabel,
    offers: view.offers.map((offer: ContractOfferView) => ({
      ...offer,
      ...offerAffordability(state, offer),
    })),
  }
}

// ── P05A.3 §8/§10: the sign-actor conversion — existing contract authority ──

function signActorConversion(
  state: GameState,
  draft: BridgeCastingDraftPayload,
): CastingDraftConversion {
  if (state.founding !== null) {
    return { ok: false, error: 'Complete studio founding before opening the talent market.' }
  }
  const market = hiringMarketView(state)
  const candidate = market.find((entry) => entry.talentId === draft.signTalentId)
  if (draft.signTalentId === null || candidate === undefined) {
    return {
      ok: false,
      error: `"${draft.signTalentId ?? '<none>'}" is not currently signable — not a free agent or hiring-market candidate.`,
    }
  }
  const offer = candidate.offers.find((entry) => entry.termWeeks === draft.signTermWeeks)
  if (draft.signTermWeeks === null || offer === undefined) {
    return { ok: false, error: 'Choose a published contract term before signing.' }
  }
  return {
    ok: true,
    kind: 'signContract',
    apply: (current) => signContractAction(current, candidate.talentId, offer.termWeeks),
    commitLabel: `Sign ${candidate.name} — ${offer.termLabel}`,
    projectTitle: candidate.name,
  }
}

/**
 * The ONLY conversion from a player's screen-test slate or greenlight package
 * selection to an engine payload. Refusals here are player-facing sentences;
 * every deeper legality question (role uniqueness, exclusivity, an already-
 * cast session, capacity) is answered by the engine's own front doors when the
 * returned `apply` runs.
 */
export function castingDraftToEngine(
  state: GameState,
  draft: BridgeCastingDraftPayload,
): CastingDraftConversion {
  if (draft.kind !== 'greenlightPackage' && (draft.continuation !== undefined || draft.cameos !== undefined)) {
    return { ok: false, error: 'A continuation or a featured guest rides only a greenlight package.' }
  }
  if (draft.kind === 'signActor') return signActorConversion(state, draft)
  if (draft.projectId === null) {
    return { ok: false, error: 'Choose the exact Ready screenplay before casting or greenlighting.' }
  }
  const view = requirePackageProject(state, draft.projectId)
  if (view === undefined) {
    return { ok: false, error: 'This screenplay is not currently Ready to cast.' }
  }
  if (draft.kind === 'screenTest') {
    if (state.castingSessions.mode !== 'managed') return { ok: false, error: 'Camera tests are inactive. Choose a package for this screenplay instead.' }
    return screenTestConversion(draft, view)
  }
  return greenlightConversion(state, draft, view)
}

// ── The casting quote snapshot ────────────────────────────────────────────

function screenTestQuoteSnapshot(
  state: GameState,
  draft: BridgeCastingDraftPayload,
  conversion: Extract<CastingDraftConversion, { ok: true }>,
  successor: GameState,
  intentId: string,
): BridgeCastingQuoteSnapshot {
  const queues = successor.productionQueue.length > state.productionQueue.length
  const startsNow = successor.castingSessions.sessions.length > state.castingSessions.sessions.length
  const newSession = startsNow
    ? successor.castingSessions.sessions[successor.castingSessions.sessions.length - 1]
    : undefined
  const uniquePeople = new Set<string>([
    ...(draft.slateLead ?? []),
    ...(draft.slateAntagonist ?? []),
    ...(draft.slateSupport ?? []),
  ]).size
  return {
    intentId,
    kind: 'startAuditions',
    financial: null,
    commitLabel: conversion.commitLabel,
    startsNow,
    queues,
    projectId: draft.projectId,
    title: conversion.projectTitle,
    weekLine: startsNow && newSession?.dueWeek != null
      ? `Camera tests conclude at week ${String(newSession.dueWeek)}.`
      : 'Camera tests run one week once admitted from the queue.',
    slotLine: SLOT_LINE,
    noFeeLine: NO_FEE_LINE,
    noHoldLine: NO_HOLD_LINE,
    uniquePeople,
    negative: null,
    marketing: null,
    freelancerFees: null,
    totalImmediate: null,
    cashBefore: null,
    cashAfter: null,
    affordable: null,
    strongestAssignmentLine: null,
    weakestAssignmentLine: null,
    forecastLine: null,
    setDemandLine: null,
    queueNote: queues ? AUDITION_QUEUE_NOTE : null,
    signTalentName: null,
    signTermWeeks: null,
    signWeeklySalary: null,
    signGuaranteedComp: null,
    // A screen test proposes SLATES, not a four-seat package: there is no seating to
    // read chemistry for, and an honest null is not a neutral score.
    chemistry: null,
    chemistryWarning: null,
    continuation: null,
    featuredGuests: null,
  }
}

function requireNewProduction<T>(production: T | undefined): T {
  if (production === undefined) throw new Error('A continuation greenlight must start now; the core refuses to queue it.')
  return production
}

function greenlightQuoteSnapshot(
  state: GameState,
  draft: BridgeCastingDraftPayload,
  conversion: Extract<CastingDraftConversion, { ok: true }>,
  successor: GameState,
  intentId: string,
): BridgeCastingQuoteSnapshot {
  const queues = successor.productionQueue.length > state.productionQueue.length
  const startsNow = successor.studio.activeProductions.length > state.studio.activeProductions.length
  const newProduction = startsNow
    ? successor.studio.activeProductions[successor.studio.activeProductions.length - 1]
    : undefined

  const selectedPart = state.namedParts?.find(part => part.projectId === draft.projectId)?.decision
  const namedPartFee = selectedPart?.kind === 'cast' ? selectedPart.fee : 0
  let negative: number
  let marketing: number
  let freelancerFees: number
  let cashBefore: number
  let cashAfter: number | null
  let totalImmediate: number
  if (startsNow && newProduction !== undefined) {
    negative = newProduction.budget.negative
    marketing = newProduction.budget.marketing
    cashBefore = state.studio.cash
    cashAfter = successor.studio.cash
    totalImmediate = cashBefore - cashAfter
    freelancerFees = totalImmediate - negative - marketing - namedPartFee
  } else {
    negative = draft.budgetNegative!
    marketing = draft.budgetMarketing!
    const selectedIds = [draft.directorId!, draft.castLead!, draft.castAntagonist!, draft.castSupport!, draft.craftLeadId!]
    freelancerFees = selectedIds.reduce((sum, id) => sum + assignmentProjectCost(state, id), 0)
    totalImmediate = negative + marketing + freelancerFees + namedPartFee
    cashBefore = state.studio.cash
    cashAfter = null
  }
  const affordable = commitmentPreview(state, totalImmediate).affordable

  const readyView = scriptProjectsReadModel(state).packages.find(
    (candidate) => candidate.projectId === draft.projectId,
  )!
  const concept = findConcept(state, readyView.concept.id)!
  const pkg: DraftPackage = {
    conceptId: readyView.concept.id,
    writerId: readyView.writer.id,
    directorId: draft.directorId!,
    craftIds: [draft.craftLeadId!],
    cast: { lead: draft.castLead!, antagonist: draft.castAntagonist!, support: draft.castSupport! },
    shape: readyView.lockedShape,
    promise: readyView.lockedPromise,
    budget: { negative, marketing },
  }
  const seats: ChemistrySeats = {
    directorId: pkg.directorId, lead: pkg.cast.lead, antagonist: pkg.cast.antagonist, support: pkg.cast.support,
  }
  const fit = assessPackageFit(state, pkg)
  const profit = assessProfitRange(state, pkg, readyView.projectId)
  const demand = productionDemandView(state, concept, readyView.lockedShape, negative)

  return {
    intentId,
    kind: 'greenlightPicture',
    financial: financialConsequence(state, successor),
    commitLabel: conversion.commitLabel,
    startsNow,
    queues,
    projectId: draft.projectId,
    title: conversion.projectTitle,
    weekLine: null,
    slotLine: null,
    noFeeLine: null,
    noHoldLine: null,
    uniquePeople: null,
    negative,
    marketing,
    ...(namedPartFee ? { namedPartFee } : {}),
    freelancerFees: Math.round(freelancerFees),
    totalImmediate: Math.round(totalImmediate),
    cashBefore: Math.round(cashBefore),
    cashAfter: cashAfter === null ? null : Math.round(cashAfter),
    affordable,
    strongestAssignmentLine:
      `Strongest: ${ROLE_LABEL[fit.strongest.role]} ${fit.strongest.talentName} — Fit ${String(Math.round(fit.strongest.fit))}/100.`,
    weakestAssignmentLine:
      `Weakest: ${ROLE_LABEL[fit.weakest.role]} ${fit.weakest.talentName} — Fit ${String(Math.round(fit.weakest.fit))}/100.`,
    forecastLine:
      `Forecast profit: ${formatMoney(profit.profit.low)} to ${formatMoney(profit.profit.high)} ` +
      `(expected ${formatMoney(profit.profit.expected)}).`,
    setDemandLine: demand.consequence,
    queueNote: queues ? GREENLIGHT_QUEUE_NOTE : null,
    signTalentName: null,
    signTermWeeks: null,
    signWeeklySalary: null,
    signGuaranteedComp: null,
    // P14B.6 — the readout for the seating this confirmation proposes, and Owner ruling
    // 3 (iii)'s one warning sentence. Both are published beside the consequence and
    // change NOTHING in it: no cost, no forecast, no affordability and no refusal.
    chemistry: [...castingChemistryRows(state, seats)],
    chemistryWarning: castingChemistryWarning(state, seats),
    // P17 slice B: a continuation or featured-guest greenlight never queues (the core refuses it), so it always has the
    // new production the terms are quoted for.
    continuation: draft.continuation === undefined ? null : continuationTerms(state, draft.continuation, requireNewProduction(newProduction).id, pkg),
    featuredGuests: draft.cameos === undefined ? null : draft.cameos.map((request) => featuredGuestTerms(state, request)),
  }
}

/**
 * The TypeScript-authored consequence summary a casting quote answers with.
 * Built from the DISCARDED preflight successor, so every startsNow/queues fact
 * and every greenlight-consequence number is the engine's own — nothing here
 * is re-derived. P11 adds the common financial envelope from that same
 * discarded successor; queued Greenlight commits no cash until admission.
 */
// P05A.3 §10 — the sign-contract quote: the authoritative preview of exactly
// what signing commits, from the DISCARDED preflight successor. The signing
// bonus is the immediate D-12 commitment (cashBefore − cashAfter); the weekly
// salary joins payroll, so the successor's own runway is the honest
// after-signing runway.
function signContractQuoteSnapshot(
  state: GameState,
  draft: BridgeCastingDraftPayload,
  conversion: Extract<CastingDraftConversion, { ok: true }>,
  successor: GameState,
  intentId: string,
): BridgeCastingQuoteSnapshot {
  const candidate = hiringMarketView(state).find((entry) => entry.talentId === draft.signTalentId)
  const offer = candidate?.offers.find((entry) => entry.termWeeks === draft.signTermWeeks)
  const cashBefore = state.studio.cash
  const cashAfter = successor.studio.cash
  const totalImmediate = Math.max(0, cashBefore - cashAfter)
  // The SAME D-12 read the greenlight quote publishes — never a parallel
  // restatement of solvency (preflight already refused the unaffordable case,
  // so this is the engine agreeing with itself on the wire).
  const affordable = commitmentPreview(state, totalImmediate).affordable
  return {
    intentId,
    kind: 'signContract',
    financial: financialConsequence(state, successor),
    commitLabel: conversion.commitLabel,
    startsNow: true,
    queues: false,
    projectId: draft.projectId,
    title: conversion.projectTitle,
    weekLine: null,
    slotLine: null,
    noFeeLine: null,
    noHoldLine: null,
    uniquePeople: null,
    negative: null,
    marketing: null,
    freelancerFees: null,
    totalImmediate: Math.round(totalImmediate),
    cashBefore: Math.round(cashBefore),
    cashAfter: Math.round(cashAfter),
    affordable,
    strongestAssignmentLine: null,
    weakestAssignmentLine: null,
    forecastLine: null,
    setDemandLine: null,
    queueNote: null,
    signTalentName: candidate?.name ?? null,
    signTermWeeks: offer?.termWeeks ?? null,
    signWeeklySalary: offer?.weeklySalary ?? null,
    signGuaranteedComp: offer?.guaranteedComp ?? null,
    // Signing a contract proposes no seating; an honest null, never a neutral score.
    chemistry: null,
    chemistryWarning: null,
    continuation: null,
    featuredGuests: null,
  }
}

export function castingQuoteSnapshot(
  state: GameState,
  draft: BridgeCastingDraftPayload,
  conversion: Extract<CastingDraftConversion, { ok: true }>,
  successor: GameState,
  intentId: string,
): BridgeCastingQuoteSnapshot {
  if (conversion.kind === 'signContract')
    return signContractQuoteSnapshot(state, draft, conversion, successor, intentId)
  return conversion.kind === 'startAuditions'
    ? screenTestQuoteSnapshot(state, draft, conversion, successor, intentId)
    : greenlightQuoteSnapshot(state, draft, conversion, successor, intentId)
}
