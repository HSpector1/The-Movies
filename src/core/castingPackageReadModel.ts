import { isStudioSupportStaff, staffJobTitle, supportJob } from './staffJobs.js'
import { buyerScriptConcepts } from './continuedScripts.js'
// ── Casting Package V1 — the role-first package-assembly projection ─────────
// Pure projection over GameState for a Ready screenplay's package assembly: one
// candidate pool per role (director / lead / antagonist / support / craftLead),
// each candidate carrying only SAFE PERCEIVED facts (OVR/Fit/Expected-Performance,
// genre experience, availability, contract/fee status, role-specific audition
// evidence for actors only), plus the closed negative/marketing budget menus and
// a per-project greenlight-readiness summary. Hidden execution truth, persona,
// temperament decomposition, RNG state, the run seed, and hidden ceilings never
// cross this boundary.
//
// Composes ONLY existing Core authority: talentSummary (roleOVR/projectFit/
// expectedPerformance/genreExperience/workHistoryCount/roleTier), employment
// (activeContract/isContracted/busyTalentIds/freelancerMarketIds/freelancerFee/
// economyEngaged/assignmentProjectCost), filmPackage (requiredNegative),
// marketingMenu (marketingLevelsFor), grid (NEGATIVE_BUDGET_MULTIPLIERS),
// scriptReadModel (the Ready-package projection: concept/writer/lockedShape/
// lockedPromise/availability), and castingSessions (castingSessionForProject,
// for role-specific audition evidence). No formula here is new; every quantity
// is a direct call into one of those modules.
//
// Role-pool law (mirrors the semantics `castingReadModel.ts`'s `currentAvailability`
// and `ui/src/engine/adapter.ts`'s `studioPool` already apply to actors/director/
// craft): a candidate appears in a pool only if their PRIMARY role matches the
// pool (director→'director', lead/antagonist/support→'actor', craftLead→'craft'),
// and they are either currently signable (studio-contracted OR in the current
// freelancer market) or carry persisted audition evidence for that exact slot on
// this exact project (so a tested candidate who later becomes busy keeps their
// evidence, marked unavailable, rather than vanishing). The screenplay's own
// locked writer never appears in any pool for their own project, even when their
// primary role happens to coincide with one (a multi-hyphenate writer).
//
// Pools are sorted by `fit` descending (ties broken by ascending talentId) — that
// IS the data order; any "Best Fit first" style label is client copy over it.

import {
  assignmentProjectCost,
  busyTalentIds,
  economyEngaged,
  freelancerMarketIds,
  hiringMarketIds,
  isContracted,
  type ContractOffer,
} from './employment.js'
import { playerOfferOptions } from './talentMarket.js'
import { offerObligation } from './economyView.js'
import { releaseCommitmentFor } from './releaseAuthority.js'
import { activeTrainingAssignment } from './actorTraining.js'
import { tvSeasonEngaging, tvAssignmentLabel } from './tvReaders.js'
import { TUNING } from './tuning.js'
import { requiredNegative } from './filmPackage.js'
import { NEGATIVE_BUDGET_MULTIPLIERS } from './grid.js'
import { marketingLevelsFor } from './marketingMenu.js'
import { castingSessionForProject } from './castingSessions.js'
import { reservedGuestWeeks } from './cameo.js'
import { activeScriptWriterAssignments } from './scriptDevelopment.js'
import { resolveShape } from './shape.js'
import {
  scriptProjectsReadModel,
  type ReadyScriptPackageView,
  type ScriptPlayerBlockerKind,
} from './scriptReadModel.js'
import {
  expectedPerformance,
  genreExperience,
  projectFit,
  roleOVR,
  roleTier,
  workHistoryCount,
  type PerformanceBand,
} from './talentSummary.js'
import { CASTING_SESSION_WEEKS, ROLE_TO_DISCIPLINE } from './tuning.js'
import type {
  CastSlot,
  CastingSession,
  CreativeRole,
  FilmConcept,
  FilmShape,
  GameState,
  Genre,
  Promise as FilmPromise,
  ShapeEffects,
  Talent,
} from './types.js'

export type PublicSignalView = { kind: 'positive' | 'concern' | 'action'; text: string }

export type AuditionEvidenceRef = {
  talentId: string
  slot: CastSlot
  estimate: number
  low: number
  high: number
  testedWeek: number | null
  sessionId: string
}

export type PackageCandidateView = {
  talentId: string
  name: string
  professionLabel: string
  contractBadge: 'studio' | 'freelancer'
  ovr: number
  fit: number
  ep: PerformanceBand
  genreExperienceLabel: string
  starPower: number
  available: boolean
  availabilityLabel: string
  currentWorkLabel: string | null
  /**
   * P05A.3 §12: the authoritative week the person's current engagement ends
   * (production wrap or writing due), when the engine knows it; null when
   * not busy or unknowable — never invented.
   */
  returnWeek: number | null
  projectCostAmount: number
  projectCostLabel: string
  signals: PublicSignalView[]
  evidence: AuditionEvidenceRef | null
}

export type RolePoolView = {
  role: 'director' | 'lead' | 'antagonist' | 'support' | 'craftLead'
  candidates: PackageCandidateView[]
}

export type PackageBlockerView = {
  code: string
  role:
    | 'screenTest'
    | 'director'
    | 'lead'
    | 'antagonist'
    | 'support'
    | 'craftLead'
    | 'budget'
    | 'capacity'
    | 'session'
    | 'project'
  talentId: string | null
  message: string
  currentHolderId: string | null
  remedy: string
}

export type CastingPackageProjectView = {
  projectId: string
  title: string
  genre: Genre
  writerId: string
  writerName: string
  pools: RolePoolView[]
  negativeOptions: { amount: number; label: string }[]
  marketingOptions: { amount: number; label: string }[]
  readiness: { knownGatesClear: boolean; willQueue: boolean; blockers: PackageBlockerView[] }
}

// ── fixed tables (display-only; no engine math) ─────────────────────────────

const PROFESSION_LABEL: Record<CreativeRole, string> = {
  actor: 'Actor',
  director: 'Director',
  writer: 'Writer',
  craft: 'Craft',
  scientist: 'Scientist',
}

const ROLE_POOL_ORDER: readonly RolePoolView['role'][] = [
  'director',
  'lead',
  'antagonist',
  'support',
  'craftLead',
] as const

const POOL_PRIMARY_ROLE: Record<RolePoolView['role'], CreativeRole> = {
  director: 'director',
  lead: 'actor',
  antagonist: 'actor',
  support: 'actor',
  craftLead: 'craft',
}

const POOL_SLOT: Partial<Record<RolePoolView['role'], CastSlot>> = {
  lead: 'lead',
  antagonist: 'antagonist',
  support: 'support',
}

const POOL_LABEL: Record<RolePoolView['role'], string> = {
  director: 'Director',
  lead: 'Lead actor',
  antagonist: 'Antagonist actor',
  support: 'Support actor',
  craftLead: 'Craft Lead',
}

// Every `ScriptPlayerBlockerKind` mapped onto the richer casting-package blocker
// role vocabulary.
//
// P05A.3: `package-staffing` IS emitted here. The old law dropped it on the
// theory that per-pool emptiness blockers replace it — but per-pool blockers
// fire only on an EMPTY pool and are blind to CROSS-POOL DISTINCTNESS: with
// two actors shared by all three acting pools, every pool is non-empty, no
// blocker fired, knownGatesClear published true, and the board declared READY
// a package the engine's own M16.3 three-distinct-actors law can never
// greenlight. That silent deadlock is the Owner-reported P05A.3 failure. The
// staffing blocker is the ONE sentence that counts the shortage ("Actors
// (2 of 3 available)…") and names the acquisition remedy — it rides with its
// detail so the counts reach the wire.
const SCRIPT_BLOCKER_ROLE: Record<ScriptPlayerBlockerKind, PackageBlockerView['role']> = {
  'script-mode': 'project',
  'operations-mode': 'project',
  'studio-founding': 'project',
  'facility-capacity': 'capacity',
  'writer-contract': 'project',
  'writer-assignment': 'project',
  'package-staffing': 'project',
  'named-part': 'project',
  'casting-session': 'screenTest',
  'greenlight-queued': 'project',
  'carried-action': 'project',
  'no-concepts': 'project',
  'no-writers': 'project',
}

function compareId(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

function requireConcept(state: GameState, conceptId: string): FilmConcept {
  const concept = buyerScriptConcepts(state).find((candidate) => candidate.id === conceptId)
  if (concept === undefined) {
    throw new Error(`castingPackageReadModel: unknown concept "${conceptId}"`)
  }
  return concept
}

function requireTalent(state: GameState, talentId: string): Talent {
  const talent = state.talent.find((candidate) => candidate.id === talentId)
  if (talent === undefined) {
    throw new Error(`castingPackageReadModel: unknown talent "${talentId}"`)
  }
  return talent
}

function formatMoney(n: number): string {
  return `$${Math.round(n).toLocaleString('en-US')}`
}

function formatMultiplier(m: number): string {
  return `${m}×`
}

// ── per-candidate availability (mirrors castingReadModel's currentAvailability,
// generalized from 'actor'-only to any primary role) ────────────────────────

function poolAvailability(
  state: GameState,
  talentId: string,
  requiredRole: CreativeRole,
  writerId: string,
): { available: boolean; label: string } {
  const talent = requireTalent(state, talentId)
  if (talent.role !== requiredRole) {
    return { available: false, label: `Outside the primary ${PROFESSION_LABEL[requiredRole]} pool` }
  }
  if (talentId === writerId) {
    return { available: false, label: 'Locked screenplay writer' }
  }
  for (const part of state.namedParts ?? []) {
    const call = part.bookings.find(row => row.status === 'booked' && row.talentId === talentId)
    if (call) return { available: false, label: `Booked as ${part.characterName} in week ${call.workWeek}` }
  }
  if (busyTalentIds(state).has(talentId)) {
    const course = activeTrainingAssignment(state, talentId)
    return { available: false, label: course ? course.label + ' · returns week ' + course.expectedReturnWeek : 'Currently assigned to another production or screenplay' }
  }
  // P17 Shape A: a seat holds through release, so a reserved guest week refuses it (the greenlight's own law).
  const reserved = reservedGuestWeeks(state.cameos, talentId)
  if (reserved.length > 0) {
    return { available: false, label: `Reserved for a guest appearance in week ${reserved.join(', ')}` }
  }
  if (isContracted(state, talentId)) {
    return { available: true, label: 'Studio-contracted and currently available' }
  }
  if (freelancerMarketIds(state).includes(talentId)) {
    return { available: true, label: 'Available in the current freelancer market' }
  }
  return { available: false, label: 'Not currently contracted or in the freelancer market' }
}

// A real, non-fabricated "what are they doing instead" label: the active
// production or screenplay-writing assignment this talent currently holds (both
// already-authoritative Core facts), or a generic fallback when busy for a reason
// neither collection names (never invents a specific credit).
function currentWorkLabel(state: GameState, talentId: string): string | null {
  if (!busyTalentIds(state).has(talentId)) return null
  // P04A.2 — SEATS ONLY, no `p.writerId`. A writer credit is not work, so it
  // must never win this lookup: a writer drafting their next screenplay while a
  // picture they wrote shoots has to read "Drafting <title>", not "Working on
  // <the old picture>" (Owner ruling §10 — current work outranks credit).
  const production = state.studio.activeProductions.find(
    (p) =>
      p.directorId === talentId ||
      p.cast.lead === talentId ||
      p.cast.antagonist === talentId ||
      p.cast.support === talentId ||
      p.craftIds.includes(talentId),
  )
  if (production !== undefined) {
    const concept = buyerScriptConcepts(state).find((c) => c.id === production.conceptId)
    return concept === undefined ? 'Working on an active production' : `Working on ${concept.title}`
  }
  const writing = activeScriptWriterAssignments(state.scriptDevelopment, state.concepts).find(
    (assignment) => assignment.talentId === talentId,
  )
  if (writing !== undefined) return writing.label
  if (state.television) {
    const season = tvSeasonEngaging(state.television, talentId)
    if (season) return 'Working on ' + tvAssignmentLabel(state.television, season)
  }
  return activeTrainingAssignment(state, talentId)?.label ?? 'Currently otherwise engaged'
}

/**
 * P05A.3 §12, corrected at P06A (hostile F4) — the authoritative completion
 * week of a busy person's current engagement. A production seat frees at
 * RELEASE (`busyTalentIds` is phase-blind), so: an UNCOMMITTED picture held at
 * Release Ready promises NO week (holding is indefinite — `week +
 * remainingTicks` would say "next week" forever, a standing false claim); a
 * COMMITTED one frees next week; earlier phases keep the conditional
 * `week + remainingTicks` estimate. A writing assignment frees at its due
 * week when published. Null when not busy or when no week is authoritative.
 */
export function returnWeek(state: GameState, talentId: string): number | null {
  if (!busyTalentIds(state).has(talentId)) return null
  const week = state.market.tick
  const production = state.studio.activeProductions.find(
    (p) =>
      p.directorId === talentId ||
      p.cast.lead === talentId ||
      p.cast.antagonist === talentId ||
      p.cast.support === talentId ||
      p.craftIds.includes(talentId),
  )
  if (production !== undefined) {
    if (production.remainingTicks === 1) {
      const committed =
        releaseCommitmentFor(state.releaseAuthority, production.id) !== null
      return committed ? week + 1 : null
    }
    return week + Math.max(0, production.remainingTicks)
  }
  const writing = activeScriptWriterAssignments(state.scriptDevelopment, state.concepts).find(
    (assignment) => assignment.talentId === talentId,
  )
  if (writing !== undefined) {
    const project = state.scriptDevelopment.projects.find((entry) => entry.id === writing.projectId)
    if (project !== undefined && typeof project.dueWeek === 'number') return project.dueWeek
  }
  return activeTrainingAssignment(state, talentId)?.expectedReturnWeek ?? null
}

function genreExperienceLabel(exp: number): string {
  if (exp >= 70) return 'Extensive genre experience'
  if (exp >= 40) return 'Some genre experience'
  if (exp > 0) return 'Limited genre experience'
  return 'No experience in this genre'
}

// ── cost (promoted assignmentProjectCost semantics, verbatim amount + a plain label) ─

function candidateCost(
  state: GameState,
  talentId: string,
): { amount: number; label: string } {
  const amount = assignmentProjectCost(state, talentId)
  if (!economyEngaged(state)) {
    return { amount, label: `Salary: ${formatMoney(amount)} per production` }
  }
  if (isContracted(state, talentId)) {
    return { amount, label: 'On studio payroll' }
  }
  return { amount, label: `Freelancer fee: ${formatMoney(amount)}` }
}

// ── public signals — 0-2 positive + <=1 concern + <=1 action, SAFE PERCEIVED
// facts only (role tier, genre experience, availability/conflict, contract/fee
// status). Never reads talent.actual, persona, temperament decomposition, or
// anything named teamDirection*. ────────────────────────────────────────────

function buildSignals(params: {
  tier: string
  workHistory: number
  genreExp: number
  available: boolean
  availabilityLabel: string
  badge: 'studio' | 'freelancer'
  costAmount: number
}): PublicSignalView[] {
  const { tier, workHistory, genreExp, available, availabilityLabel, badge, costAmount } = params

  const positiveCandidates: PublicSignalView[] = []
  if (tier === 'Generational' || tier === 'Elite' || tier === 'Major-studio') {
    positiveCandidates.push({ kind: 'positive', text: `${tier} talent for this role.` })
  }
  if (badge === 'studio') {
    positiveCandidates.push({ kind: 'positive', text: 'On studio payroll — no added project cost.' })
  }
  if (workHistory > 0 && genreExp >= 60) {
    positiveCandidates.push({ kind: 'positive', text: 'Proven track record in this genre.' })
  }

  const concernCandidates: PublicSignalView[] = []
  if (!available) {
    concernCandidates.push({ kind: 'concern', text: availabilityLabel })
  }
  if (tier === 'Highly unproven' || tier === 'Raw prospect') {
    concernCandidates.push({ kind: 'concern', text: `${tier} for this role.` })
  }
  if (workHistory === 0) {
    concernCandidates.push({ kind: 'concern', text: 'Unproven in this genre.' })
  }

  const actionCandidates: PublicSignalView[] = []
  if (badge === 'freelancer') {
    actionCandidates.push({
      kind: 'action',
      text: `Signs for a one-film freelance fee of ${formatMoney(costAmount)}.`,
    })
  }

  return [
    ...positiveCandidates.slice(0, 2),
    ...concernCandidates.slice(0, 1),
    ...actionCandidates.slice(0, 1),
  ]
}

// ── candidate + pool assembly ────────────────────────────────────────────────

function buildCandidate(
  state: GameState,
  talentId: string,
  requiredRole: CreativeRole,
  slot: CastSlot | undefined,
  writerId: string,
  concept: FilmConcept,
  shape: FilmShape,
  shapeEffects: ShapeEffects,
  promise: FilmPromise,
  evidence: AuditionEvidenceRef | null,
): PackageCandidateView {
  const talent = requireTalent(state, talentId)
  const discipline = ROLE_TO_DISCIPLINE[requiredRole]
  const availability = poolAvailability(state, talentId, requiredRole, writerId)
  const ovr = roleOVR(talent, discipline)
  const fit = projectFit(talent, discipline, concept, slot, shapeEffects, promise, shape)
  const ep = expectedPerformance(talent, discipline, concept, slot, shapeEffects, promise, shape)
  const badge: 'studio' | 'freelancer' = isContracted(state, talentId) ? 'studio' : 'freelancer'
  const cost = candidateCost(state, talentId)
  const genreExp = genreExperience(talent, discipline, concept.genre, 'perceived')
  const workHistory = workHistoryCount(talent, discipline)
  const tier = roleTier(ovr)

  return {
    talentId: talent.id,
    name: talent.name,
    professionLabel: PROFESSION_LABEL[requiredRole],
    contractBadge: badge,
    ovr,
    fit,
    ep,
    genreExperienceLabel: genreExperienceLabel(genreExp),
    starPower: talent.fame,
    available: availability.available,
    availabilityLabel: availability.label,
    currentWorkLabel: currentWorkLabel(state, talentId),
    returnWeek: returnWeek(state, talentId),
    projectCostAmount: cost.amount,
    projectCostLabel: cost.label,
    signals: buildSignals({
      tier,
      workHistory,
      genreExp,
      available: availability.available,
      availabilityLabel: availability.label,
      badge,
      costAmount: cost.amount,
    }),
    evidence,
  }
}

function buildPool(
  state: GameState,
  poolRole: RolePoolView['role'],
  writerId: string,
  concept: FilmConcept,
  shape: FilmShape,
  promise: FilmPromise,
  session: CastingSession | undefined,
): RolePoolView {
  const requiredRole = POOL_PRIMARY_ROLE[poolRole]
  const slot = POOL_SLOT[poolRole]
  const shapeEffects = resolveShape(shape)

  const evidenceByTalent = new Map<string, AuditionEvidenceRef>()
  if (slot !== undefined && session !== undefined && session.results !== null) {
    const testedWeek = session.startedWeek + CASTING_SESSION_WEEKS
    for (const result of session.results[slot]) {
      evidenceByTalent.set(result.talentId, {
        talentId: result.talentId,
        slot,
        estimate: result.estimate,
        low: result.low,
        high: result.high,
        testedWeek,
        sessionId: session.id,
      })
    }
  }

  // P05A.3 §12: a BUSY person of the right primary role stays VISIBLE in the
  // pool as an unavailable row (exact reason + return week) instead of
  // vanishing — the Owner's deadlock was invisible precisely because every
  // busy actor was omitted entirely. The locked writer (F2) and
  // out-of-market idle talent (F4 — the hiring market's job) remain omitted.
  const busy = busyTalentIds(state)
  const eligibleIds = state.talent
    .filter((t) => t.role === requiredRole && !isStudioSupportStaff(t))
    .filter((t) => {
      if (t.id === writerId) return false
      if (busy.has(t.id)) return true
      return poolAvailability(state, t.id, requiredRole, writerId).available
    })
    .map((t) => t.id)

  const allIds = new Set<string>(eligibleIds)
  // Session evidence names people who were Actors when they auditioned; one who has
  // since changed profession is no longer a candidate for this role (L-02).
  for (const id of evidenceByTalent.keys()) {
    if (state.talent.find((t) => t.id === id)?.role === requiredRole) allIds.add(id)
  }

  const candidates = [...allIds]
    .sort(compareId)
    .map((id) =>
      buildCandidate(
        state,
        id,
        requiredRole,
        slot,
        writerId,
        concept,
        shape,
        shapeEffects,
        promise,
        evidenceByTalent.get(id) ?? null,
      ),
    )
    .sort((a, b) => b.fit - a.fit || compareId(a.talentId, b.talentId))

  return { role: poolRole, candidates }
}

function poolBlocker(pool: RolePoolView): PackageBlockerView | null {
  if (pool.candidates.some((c) => c.available)) return null
  const label = POOL_LABEL[pool.role]
  return {
    code: 'no-available-candidate',
    role: pool.role,
    talentId: null,
    message: `No available ${label} candidate for this package.`,
    currentHolderId: null,
    remedy: `Sign a ${label}, or wait for one to become available in the studio roster or freelancer market.`,
  }
}

// ── P05A.3 §8: the hiring market, as authoritative view rows ────────────────

export type ContractOfferView = {
  termWeeks: number
  termLabel: string
  annualSalary: number
  signingBonus: number
  weeklySalary: number
  guaranteedComp: number
  totalObligation: number
}

export type HiringCandidateView = {
  talentId: string
  name: string
  professionLabel: string
  role: CreativeRole
  ovr: number
  starPower: number
  genreExperienceLabel: string
  kind: 'free-agent' | 'hiring-market'
  availabilityLabel: string
  offers: ContractOfferView[]
}

function contractOfferView(offer: ContractOffer): ContractOfferView {
  // The engine's OWN salary derivation (D-11.4 weeklySalary via
  // TUNING.TICKS_PER_YEAR, D-11.6 obligation math) — never re-derived here.
  const obligation = offerObligation(offer)
  const years = offer.termWeeks / TUNING.TICKS_PER_YEAR
  return {
    termWeeks: offer.termWeeks,
    termLabel: years === 1 ? '1 year' : `${years} years`,
    annualSalary: offer.annualSalary,
    signingBonus: offer.signingBonus,
    weeklySalary: obligation.weeklySalary,
    guaranteedComp: obligation.guaranteedComp,
    totalObligation: obligation.total,
  }
}

/** Published offers for the entire eligible contract market, at the current week's prices. */
export function hiringMarketView(state: GameState): HiringCandidateView[] {
  const freelancers = new Set(freelancerMarketIds(state))
  return hiringMarketIds(state).map((talentId) => {
    const talent = requireTalent(state, talentId)
    const discipline = ROLE_TO_DISCIPLINE[talent.role]
    // P17 Shape A (cameo contract §4 "disclose it to the new employer"): a freelancer's reserved guest weeks.
    const job = supportJob(talent)
    const reserved = reservedGuestWeeks(state.cameos, talentId)
    const reservedNote = reserved.length === 0 ? '' : ` — reserved for a guest appearance in week ${reserved.join(', ')} (the booking survives a new contract)`
    return {
      talentId,
      name: talent.name,
      professionLabel: staffJobTitle(talent),
      role: talent.role,
      ovr: roleOVR(talent, discipline),
      starPower: talent.fame,
      genreExperienceLabel: `Work history: ${workHistoryCount(talent, discipline)} picture(s)`,
      kind: 'free-agent',
      availabilityLabel: job === 'Cleaner'
        ? 'Available to maintain idle shooting sets'
        : job === 'Builder'
          ? 'Available to restore damaged idle sets'
          : (freelancers.has(talentId) ? 'Available for a contract or one film' : 'Available for a studio contract') + reservedNote,
      offers: playerOfferOptions(state, talentId).map(contractOfferView),
    }
  })
}

/** P05A.3 §13: the authoritative week the freelancer-market epoch next rotates. */
export function freelancerMarketRefreshWeek(state: GameState): number {
  const rotation = TUNING.HIRING_MARKET_ROTATION_WEEKS
  return (Math.floor(state.market.tick / rotation) + 1) * rotation
}

function buildProjectView(state: GameState, pkg: ReadyScriptPackageView): CastingPackageProjectView {
  const concept = requireConcept(state, pkg.concept.id)
  const writerId = pkg.writer.id
  const session = castingSessionForProject(state.castingSessions, pkg.projectId)

  const part = state.namedParts?.find(row => row.projectId === pkg.projectId)
  const partActorId = part?.decision?.kind === 'cast' ? part.decision.talentId : null
  const pools = ROLE_POOL_ORDER.map(role => {
    const pool = buildPool(state, role, writerId, concept, pkg.lockedShape, pkg.lockedPromise, session)
    if (!partActorId) return pool
    return { ...pool, candidates: pool.candidates.map(person => person.talentId === partActorId
      ? { ...person, available: false, availabilityLabel: `Selected as ${part!.characterName} on this picture` } : person) }
  })

  const mappedBlockers: PackageBlockerView[] = pkg.availability.blockers
    .map((b) => ({
      code: b.kind,
      role: SCRIPT_BLOCKER_ROLE[b.kind],
      talentId: null,
      // P05A.3: the staffing blocker's DETAIL carries the exact counts
      // ("Actors (2 of 3 available)…") — the one fact the player must see.
      message: b.kind === 'package-staffing' ? `${b.headline}. ${b.detail}` : b.headline,
      currentHolderId: null,
      remedy: b.remedy,
    }))
  const poolBlockers = pools
    .map(poolBlocker)
    .filter((b): b is PackageBlockerView => b !== null)
  const blockers = [...mappedBlockers, ...poolBlockers]
  const knownGatesClear = blockers.length === 0
  const willQueue = blockers.length > 0 && blockers.every((b) => b.code === 'facility-capacity')

  const reqNeg = requiredNegative(concept, pkg.lockedShape, state)
  const negativeOptions = NEGATIVE_BUDGET_MULTIPLIERS.map((m) => {
    const amount = Math.round(m * reqNeg)
    return { amount, label: `${formatMoney(amount)} (${formatMultiplier(m)} of required negative)` }
  })
  const marketingOptions = marketingLevelsFor(state, null).map((amount) => ({
    amount,
    label: formatMoney(amount),
  }))

  return {
    projectId: pkg.projectId,
    title: concept.title,
    genre: concept.genre,
    writerId,
    writerName: pkg.writer.name,
    pools,
    negativeOptions,
    marketingOptions,
    readiness: { knownGatesClear, willQueue, blockers },
  }
}

/**
 * The role-first Casting Package projection: one entry per Ready screenplay,
 * each with role pools (director/lead/antagonist/support/craftLead), the closed
 * negative/marketing budget menus, and a greenlight-readiness summary. Pure over
 * `state`; deterministic; consumes zero RNG.
 */
export function castingPackageReadModel(state: GameState): {
  mode: 'legacy' | 'managed'
  projects: CastingPackageProjectView[]
} {
  const scriptRM = scriptProjectsReadModel(state)
  const projects = scriptRM.packages
    .slice()
    .sort((a, b) => compareId(a.projectId, b.projectId))
    .map((pkg) => buildProjectView(state, pkg))
  return { mode: state.castingSessions.mode, projects }
}
