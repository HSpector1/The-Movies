import { buyerScriptConcepts } from './continuedScripts.js'
import { buyerOperatedProductions, buyerOperationsForAllWork, continuedReleaseOwner } from './continuedWork.js'
// ── Studio Calendar & Capacity Board V1 ────────────────────────────────────
// One deterministic, read-only projection over authoritative studio state.
// This module creates no schedule, reservation, command, or second clock.

import { renewalWindowOpen, weeklySalary } from './employment.js'
import { contractEndRefusal } from './careerLifecycle.js'
import { facilitySlotKey, occupiedResourceSlots, resourceSlotClaimsOf } from './occupancy.js'
import { offlineFacilityIds } from './officeConversion.js'
import {
  assertStudioOperationsInvariants,
  productionPhaseForRemainingTicks,
} from './operations.js'
import { nextStudioDecision } from './scriptReadModel.js'
import { releaseCommitmentFor } from './releaseAuthority.js'
import type { StudioDecisionView } from './scriptReadModel.js'
import { sceneryLoadInDecision } from './sceneryLoadIn.js'
import { blueprintById, placedStudioFacility, studioConstructionView } from './placement.js'
import type { StudioConstructionView } from './placement.js'
import { TUNING } from './tuning.js'
import type {
  FacilityCapability,
  GameState,
  CreativeRole,
  ProductionPhase,
} from './types.js'

export type StudioCalendarDecisionView =
  | { kind: 'scriptReview'; projectId: string; title: string }
  | { kind: 'castingReview'; sessionId: string; projectId: string; title: string }
  | { kind: 'productionOperation'; productionId: string }
  | { kind: 'releaseReview'; productionId: string; title: string }

export type StudioCalendarOccupantView = {
  /** P18 adds `television`: a live season's work-block hold, named like every other occupant. */
  owner: 'production' | 'script' | 'casting' | 'television' | 'training'
  ownerId: string
  title: string
  activity: ProductionPhase | 'drafting' | 'rewriting' | 'auditioning' | 'acting instruction' | import('./tvTypes.js').TvWorkBlock
}

export type StudioCalendarSlotView = {
  facilityId: string
  facilityName: string
  capability: FacilityCapability
  slot: number
  occupant: StudioCalendarOccupantView | null
}

export type StudioCalendarFacilityView = {
  facilityId: string
  facilityName: string
  capability: FacilityCapability
  capacity: number
  occupied: number
  available: number
  slots: StudioCalendarSlotView[]
}

type CommitmentBase = {
  certainty: 'committed'
  week: number
  ownerId: string
  occurrenceIndex: number
}

export type StudioCalendarCommitmentView =
  | (CommitmentBase & {
      kind: 'retirement'
      talentId: string
      talentName: string
      profession: CreativeRole
      status: 'announced' | 'finishing_commitments'
      announcedWeek: number
    })
  | (CommitmentBase & {
      kind: 'scriptDue'
      projectId: string
      title: string
      activity: 'drafting' | 'rewriting'
    })
  | (CommitmentBase & {
      kind: 'castingDue'
      sessionId: string
      projectId: string
      title: string
    })
  // One event per placed facility still under construction, projected from the V12
  // placement root. `projectId`/`facilityId`/`title` are the exact fields the V11
  // construction surface published, so the Annex standing on the legacy expansion
  // parcel reports byte-identical values; `placementId`/`parcelId`/`facilityName`
  // are the additive engine identities that tell two simultaneous builds apart.
  // No BuildingId and no world geometry: the calendar speaks in engine identities.
  | (CommitmentBase & {
      kind: 'constructionCompletion'
      projectId: string
      facilityId: string
      title: string
      placementId: number
      parcelId: string
      facilityName: string
    })
  | (CommitmentBase & {
      kind: 'theatricalReceipt'
      productionId: string
      title: string
      studioRevenue: number
      paymentOrdinal: number
      totalPayments: number
    })
  | (CommitmentBase & {
      kind: 'contractRenewal'
      talentId: string
      talentName: string
      weeklySalary: number
      alreadyOpen: boolean
    })
  | (CommitmentBase & {
      kind: 'contractExpiry'
      talentId: string
      talentName: string
      weeklySalary: number
    })

export type StudioCalendarProductionFacilityView = {
  facilityId: string
  facilityName: string
  capability: FacilityCapability
  slot: number
}

export type StudioCalendarProductionBlockerView = {
  // C2a-M4: `set-unavailable` joins the rendered kinds. M2 taught the engine to
  // produce it and this view never learned to say it, so a picture with a stage
  // and no scenery read as "on schedule" — a silent wait, which is the exact
  // failure owner law 2 exists to prevent.
  kind:
    | 'facility-capacity'
    | 'set-unavailable'
    | 'director-dispatch'
    | 'scenery-load-in'
    | 'take-scheduling'
  headline: string
  detail: string
  consequence: string
}

export type StudioCalendarProductionView = {
  certainty: 'conditional'
  productionId: string
  title: string
  phase: ProductionPhase | 'legacy'
  phaseLabel: string
  remainingTicks: number
  conditionalReleaseWeek: number | null
  facilities: StudioCalendarProductionFacilityView[]
  status: 'on-schedule' | 'decision-required' | 'held' | 'legacy-countdown'
  statusLabel: string
  blocker: StudioCalendarProductionBlockerView | null
  releaseAssumption: string
}

export type StudioCalendarContractView = {
  talentId: string
  talentName: string
  weeklySalary: number
  remainingWeeks: number
  renewalOpen: boolean
  renewalWindowWeek: number | null
  endWeekExclusive: number
}

export type StudioCalendarExpiryClusterView = {
  week: number
  contractCount: number
  rosterCount: number
  rosterShare: number
  weeklyPayroll: number
  talentIds: string[]
}

export type StudioCalendarSummaryView = {
  facilityCapacity: number
  occupiedSlots: number
  availableSlots: number
  committedEvents: number
  activeProductions: number
  activeContracts: number
  nextCommittedWeek: number | null
}

export type StudioCalendarView = {
  mode: 'legacy' | 'managed'
  currentWeek: number
  nextDecision: StudioCalendarDecisionView | null
  facilities: StudioCalendarFacilityView[]
  commitments: StudioCalendarCommitmentView[]
  careerEvents: StudioCalendarCareerEvent[]
  productionOutlook: StudioCalendarProductionView[]
  staffingHorizon: {
    contracts: StudioCalendarContractView[]
    busiestExpiry: StudioCalendarExpiryClusterView | null
  }
  studioDevelopment: StudioConstructionView
  summary: StudioCalendarSummaryView
}

export type StudioCalendarCareerEvent = {
  eventId: string
  kind: 'professionChanged' | 'industryRetired'
  week: number
  talentId: string
  talentName: string
  profession: CreativeRole
  fromProfession: 'actor' | null
  line: string
}

/** Recent actual news, independent of capacity, commitments and advance stops. */
export function recentCareerEvents(state: GameState, week = state.market.tick): StudioCalendarCareerEvent[] {
  const names = new Map(state.talent.map(person => [person.id, person.name]))
  const rows: StudioCalendarCareerEvent[] = [
    ...state.careerLifecycle.professionChanges.map(row => ({
      eventId: row.id, kind: 'professionChanged' as const, week: row.week,
      talentId: row.personId, talentName: names.get(row.personId) ?? row.personId,
      profession: row.to, fromProfession: row.from,
      line: `Changed from actor to ${row.to} in Week ${row.week}.`,
    })),
    ...state.careerLifecycle.industryRetirements.map(row => ({
      eventId: `industry-retirement:${JSON.stringify(row.personId)}`, kind: 'industryRetired' as const,
      week: row.week, talentId: row.personId, talentName: names.get(row.personId) ?? row.personId,
      profession: row.profession, fromProfession: null,
      line: `Retired from the industry as a ${row.profession} in Week ${row.week}.`,
    })),
  ]
  return rows.filter(row => week >= row.week && week - row.week < 13)
    .sort((a, b) => b.week - a.week || (a.eventId < b.eventId ? -1 : a.eventId > b.eventId ? 1 : 0))
}

const PHASE_LABEL: Record<ProductionPhase, string> = {
  development: 'Development',
  preProduction: 'Pre-production',
  rehearsal: 'Rehearsal',
  shooting: 'Shooting',
  postProduction: 'Post-production',
  releaseReady: 'Release Ready',
}

const CAPABILITY_LABEL: Record<FacilityCapability, string> = {
  'development-casting': 'Development & Casting',
  soundstage: 'Soundstage',
  'set-scenery': 'Scenery Shop',
  post: 'Post Building',
  laboratory: 'Research Laboratory',
}

const COMMITMENT_KIND_ORDER: Record<StudioCalendarCommitmentView['kind'], number> = {
  scriptDue: 0,
  castingDue: 1,
  constructionCompletion: 2,
  theatricalReceipt: 3,
  contractRenewal: 4,
  contractExpiry: 5,
  retirement: 6,
}

const CONDITIONAL_RELEASE_ASSUMPTION =
  'Conditional on every required command being resolved before advance, every current and future facility allocation succeeding, and your explicit release commitment at Release Ready; a hold moves release later.'

// P06A (charter W1): a HELD picture has no truthful week at all.
const HELD_RELEASE_ASSUMPTION =
  'Held at Release Ready — the picture releases only on the studio week after you explicitly commit it.'

const PRODUCTION_HOLD_CONSEQUENCE =
  'The production countdown will hold while payroll and studio overhead continue each week.'

function compareId(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

function requireConceptTitle(state: GameState, conceptId: string, owner: string): string {
  // ASTRA Sprint 24: a continued picture's concept stays in the shared industry pool (its original studio's), read by id.
  const concept = buyerScriptConcepts(state).find((candidate) => candidate.id === conceptId)
    ?? state.hollywood?.concepts.find((candidate) => candidate.id === conceptId)
  if (concept === undefined) {
    throw new Error(`studioCalendar: ${owner} references unknown concept "${conceptId}"`)
  }
  return concept.title
}

function requireTalentName(state: GameState, talentId: string, owner: string): string {
  const talent = state.talent.find((candidate) => candidate.id === talentId)
  if (talent === undefined) {
    throw new Error(`studioCalendar: ${owner} references unknown talent "${talentId}"`)
  }
  return talent.name
}

function decisionView(decision: StudioDecisionView | null): StudioCalendarDecisionView | null {
  if (decision === null) return null
  switch (decision.kind) {
    case 'scriptReview':
      return {
        kind: decision.kind,
        projectId: decision.projectId,
        title: decision.title,
      }
    case 'castingReview':
      return {
        kind: decision.kind,
        sessionId: decision.sessionId,
        projectId: decision.projectId,
        title: decision.title,
      }
    case 'productionOperation':
      return { kind: decision.kind, productionId: decision.productionId }
    case 'releaseReview':
      // P06A: the uncommitted Release Ready decision reaches the calendar
      // exactly like every other stop — exact id, honest title, no command.
      return { kind: decision.kind, productionId: decision.productionId, title: decision.title }
  }
}

function facilityViews(state: GameState): StudioCalendarFacilityView[] {
  if (state.operations.mode === 'legacy') return []
  const facilities = [...state.operations.facilities].sort((a, b) => compareId(a.id, b.id))
  const facilityById = new Map(facilities.map((facility) => [facility.id, facility]))
  const occupied = new Map<string, StudioCalendarOccupantView>()

  const claim = (
    facilityId: string,
    slot: number,
    capability: FacilityCapability,
    occupant: StudioCalendarOccupantView,
  ): void => {
    const facility = facilityById.get(facilityId)
    if (facility === undefined) {
      throw new Error(`studioCalendar: ${occupant.owner} "${occupant.ownerId}" reserves unknown facility "${facilityId}"`)
    }
    if (facility.capability !== capability) {
      throw new Error(`studioCalendar: ${occupant.owner} "${occupant.ownerId}" reservation capability disagrees with facility "${facilityId}"`)
    }
    if (!Number.isInteger(slot) || slot < 0 || slot >= facility.capacity) {
      throw new Error(`studioCalendar: ${occupant.owner} "${occupant.ownerId}" reservation is outside facility "${facilityId}"`)
    }
    const key = facilitySlotKey(facilityId, slot)
    if (occupied.has(key)) {
      throw new Error(`studioCalendar: facility slot "${key}" is occupied twice`)
    }
    occupied.set(key, occupant)
  }

  // PASS 1 — the laws that are about an owner rather than about a slot: does the
  // workflow name a real production on the right week, and does an owner hold a
  // reservation exactly when its own status says it should? A zero-reservation
  // workflow (Release Ready) contributes no claim, so these have to be asked of
  // the owners, not of the occupancy list.
  const productionTitles = new Map<string, string>()
  // ASTRA Sprint 24: the occupancy union below also holds the pictures continued from an absorbed studio (their
  // workflows ride the absorption record, their production records stay in that studio's book: continuedWork.ts), so
  // the owner pass reads the same union, or the continued picture's reservation names an "unknown production".
  const operated = buyerOperatedProductions(state)
  for (const workflow of buyerOperationsForAllWork(state).workflows) {
    const production = operated.find((candidate) => candidate.id === workflow.productionId)
    if (production === undefined) {
      throw new Error(`studioCalendar: workflow references unknown production "${workflow.productionId}"`)
    }
    const expectedPhase = productionPhaseForRemainingTicks(production.remainingTicks)
    if (workflow.phase !== expectedPhase) {
      throw new Error(`studioCalendar: workflow "${workflow.productionId}" phase disagrees with production countdown`)
    }
    productionTitles.set(
      production.id,
      requireConceptTitle(state, production.conceptId, `production "${production.id}"`),
    )
  }
  for (const project of state.scriptDevelopment.projects) {
    const active = project.status === 'drafting' || project.status === 'rewriting'
    if (active && project.reservation === null) {
      throw new Error(`studioCalendar: active screenplay "${project.id}" has no reservation`)
    }
  }
  for (const session of state.castingSessions.sessions) {
    if (session.status === 'auditioning' && session.reservation === null) {
      throw new Error(`studioCalendar: auditioning session "${session.id}" has no reservation`)
    }
  }

  // PASS 2 — the occupancy itself, from the ONE union producer, in its fixed
  // source order (productions, then screenplays, then auditions). This module
  // keeps its own words and its own title lookups; it no longer keeps its own
  // list of which roots can hold a slot.
  for (const held of resourceSlotClaimsOf(occupiedResourceSlots(state))) {
    switch (held.owner) {
      case 'production': {
        const title = productionTitles.get(held.ownerId)
        if (title === undefined) {
          throw new Error(`studioCalendar: workflow references unknown production "${held.ownerId}"`)
        }
        if (held.reservation.productionId !== held.ownerId || held.reservation.phase !== held.phase) {
          throw new Error(`studioCalendar: production reservation ownership disagrees with workflow "${held.ownerId}"`)
        }
        claim(held.facilityId, held.slot, held.capability, {
          owner: 'production',
          ownerId: held.ownerId,
          title,
          activity: held.phase,
        })
        break
      }
      case 'screenplay': {
        if (held.status !== 'drafting' && held.status !== 'rewriting') {
          throw new Error(`studioCalendar: inactive screenplay "${held.ownerId}" retains a reservation`)
        }
        if (held.reservation.projectId !== held.ownerId) {
          throw new Error(`studioCalendar: screenplay reservation owner disagrees with project "${held.ownerId}"`)
        }
        if (held.capability !== 'development-casting') {
          throw new Error(`studioCalendar: screenplay "${held.ownerId}" reservation is not development-casting`)
        }
        const project = state.scriptDevelopment.projects.find(
          (candidate) => candidate.id === held.ownerId,
        )!
        claim(held.facilityId, held.slot, held.capability, {
          owner: 'script',
          ownerId: held.ownerId,
          title: requireConceptTitle(state, project.conceptId, `screenplay "${held.ownerId}"`),
          activity: held.status,
        })
        break
      }
      case 'castingSession': {
        if (held.status !== 'auditioning') {
          throw new Error(`studioCalendar: inactive casting session "${held.ownerId}" retains a reservation`)
        }
        if (held.reservation.sessionId !== held.ownerId) {
          throw new Error(`studioCalendar: casting reservation owner disagrees with session "${held.ownerId}"`)
        }
        if (held.capability !== 'development-casting') {
          throw new Error(`studioCalendar: casting session "${held.ownerId}" reservation is not development-casting`)
        }
        const session = state.castingSessions.sessions.find(
          (candidate) => candidate.id === held.ownerId,
        )!
        const project = state.scriptDevelopment.projects.find(
          (candidate) => candidate.id === session.projectId,
        )
        if (project === undefined) {
          throw new Error(`studioCalendar: casting session "${held.ownerId}" references unknown screenplay "${session.projectId}"`)
        }
        claim(held.facilityId, held.slot, held.capability, {
          owner: 'casting',
          ownerId: held.ownerId,
          title: requireConceptTitle(state, project.conceptId, `casting session "${held.ownerId}"`),
          activity: 'auditioning',
        })
        break
      }
      // P18: a live television season's work-block hold reads as its series title and block.
      case 'actorTraining': {
        const person = state.talent.find(row => row.id === held.course.talentId)
        claim(held.facilityId, held.slot, held.capability, { owner: 'training', ownerId: held.ownerId,
          title: person?.name ?? held.course.talentId, activity: 'acting instruction' })
        break
      }
      case 'tvSeason': {
        const season = state.television?.seasons.find((candidate) => candidate.seasonId === held.ownerId)
        if (season === undefined) throw new Error(`studioCalendar: television reservation names unknown season "${held.ownerId}"`)
        const series = state.television?.series.find((candidate) => candidate.seriesId === season.seriesId)
        if (series === undefined) throw new Error(`studioCalendar: season "${held.ownerId}" names unknown series "${season.seriesId}"`)
        claim(held.facilityId, held.slot, held.capability, {
          owner: 'television',
          ownerId: held.ownerId,
          title: series.title,
          activity: held.block,
        })
        break
      }
    }
  }

  return facilities.map((facility): StudioCalendarFacilityView => {
    const slots: StudioCalendarSlotView[] = []
    for (let slot = 0; slot < facility.capacity; slot++) {
      slots.push({
        facilityId: facility.id,
        facilityName: facility.name,
        capability: facility.capability,
        slot,
        occupant: occupied.get(facilitySlotKey(facility.id, slot)) ?? null,
      })
    }
    const occupiedCount = slots.filter((slot) => slot.occupant !== null).length
    return {
      facilityId: facility.id,
      facilityName: facility.name,
      capability: facility.capability,
      capacity: facility.capacity,
      occupied: occupiedCount,
      available: facility.capacity - occupiedCount,
      slots,
    }
  })
}

/**
 * The placement-id tiebreak. Two builds can finish in the same week, and their
 * project ids are string-suffixed (`…-10` sorts before `…-2`), so the numeric
 * engine id — not the identity string — is what orders them. Every other kind
 * yields 0 on both sides, which leaves the existing owner/occurrence law exactly
 * where it was.
 */
function commitmentPlacementId(event: StudioCalendarCommitmentView): number {
  return event.kind === 'constructionCompletion' ? event.placementId : 0
}

/** Presentation of the ordinary window, using the existing retirement cap law.
 * Test terms at the first usable week, retaining a legal term ending exactly at E. */
export function ordinaryRenewalWindow(state: GameState, contract: GameState['contracts'][number]): number | null {
  const opening = Math.max(contract.startWeek, contract.endWeekExclusive - TUNING.HIRING_RENEWAL_WINDOW_WEEKS)
  const decisionWeek = Math.max(state.market.tick, opening)
  return TUNING.CONTRACT_TERM_OPTIONS.some(term => contractEndRefusal(state, contract.talentId, decisionWeek + term) === null) ? opening : null
}

function commitmentViews(state: GameState): StudioCalendarCommitmentView[] {
  const currentWeek = state.market.tick
  const events: StudioCalendarCommitmentView[] = []

  for (const project of state.scriptDevelopment.projects) {
    if (
      (project.status !== 'drafting' && project.status !== 'rewriting') ||
      project.dueWeek === null
    ) {
      continue
    }
    events.push({
      kind: 'scriptDue',
      certainty: 'committed',
      week: project.dueWeek,
      ownerId: project.id,
      occurrenceIndex: 0,
      projectId: project.id,
      title: requireConceptTitle(state, project.conceptId, `screenplay "${project.id}"`),
      activity: project.status,
    })
  }

  for (const session of state.castingSessions.sessions) {
    if (session.status !== 'auditioning' || session.dueWeek === null) continue
    const project = state.scriptDevelopment.projects.find(
      (candidate) => candidate.id === session.projectId,
    )
    if (project === undefined) {
      throw new Error(`studioCalendar: casting session "${session.id}" references unknown screenplay "${session.projectId}"`)
    }
    events.push({
      kind: 'castingDue',
      certainty: 'committed',
      week: session.dueWeek,
      ownerId: session.id,
      occurrenceIndex: 0,
      sessionId: session.id,
      projectId: project.id,
      title: requireConceptTitle(state, project.conceptId, `casting session "${session.id}"`),
    })
  }

  // Committed future capacity comes from the ONE construction authority — the V12
  // placement root — not from the retained Annex read model, which fronts only the
  // placement standing on the legacy expansion parcel. A facility rising on any
  // other parcel is just as committed, and a calendar that omitted it lied about
  // capacity the studio has already bought. Placements are stored in ascending id,
  // so this emits in ascending id and the stable sort below keeps it there.
  for (const placed of state.placement.facilities) {
    if (placed.status !== 'underConstruction') continue
    const blueprint = blueprintById(placed.blueprintId)
    if (blueprint === null) {
      throw new Error(`studioCalendar: placed facility ${String(placed.id)} references unknown blueprint "${placed.blueprintId}"`)
    }
    events.push({
      kind: 'constructionCompletion',
      certainty: 'committed',
      week: placed.completesWeek,
      ownerId: placed.projectId,
      occurrenceIndex: 0,
      projectId: placed.projectId,
      facilityId: placed.facilityId,
      title: blueprint.name,
      placementId: placed.id,
      parcelId: placed.parcelId,
      facilityName: placedStudioFacility(placed).name,
    })
  }

  for (const run of state.theatricalRuns) {
    if (run.status !== 'active') continue
    const title = requireConceptTitle(state, run.conceptId, `theatrical run "${run.productionId}"`)
    for (let index = run.weekIndex; index < run.totalWeeks; index++) {
      events.push({
        kind: 'theatricalReceipt',
        certainty: 'committed',
        week: currentWeek + (index - run.weekIndex) + 1,
        ownerId: run.productionId,
        occurrenceIndex: index,
        productionId: run.productionId,
        title,
        studioRevenue: (run.weeklyGross[index] ?? 0) * run.studioShare,
        paymentOrdinal: index + 1,
        totalPayments: run.totalWeeks,
      })
    }
  }

  for (const contract of state.contracts) {
    if (!(contract.startWeek <= currentWeek && currentWeek < contract.endWeekExclusive)) continue
    const salary = weeklySalary(contract.annualSalary)
    const talentName = requireTalentName(state, contract.talentId, 'contract')
    const renewalWeek = ordinaryRenewalWindow(state, contract)
    if (renewalWeek !== null) events.push({
      kind: 'contractRenewal',
      certainty: 'committed',
      week: renewalWeek,
      ownerId: contract.talentId,
      occurrenceIndex: 0,
      talentId: contract.talentId,
      talentName,
      weeklySalary: salary,
      alreadyOpen: renewalWindowOpen(contract, currentWeek),
    })
    events.push({
      kind: 'contractExpiry',
      certainty: 'committed',
      week: contract.endWeekExclusive,
      ownerId: contract.talentId,
      occurrenceIndex: 0,
      talentId: contract.talentId,
      talentName,
      weeklySalary: salary,
    })
  }

  for (const record of state.careerLifecycle?.records ?? []) {
    if (record.status === 'retired') continue
    events.push({ kind: 'retirement', certainty: 'committed', week: record.effectiveWeek,
      ownerId: record.personId, occurrenceIndex: 0, talentId: record.personId,
      talentName: requireTalentName(state, record.personId, 'retirement'), profession: record.profession,
      status: record.status, announcedWeek: record.announcedWeek })
  }
  return events.sort((a, b) =>
    a.week - b.week ||
    COMMITMENT_KIND_ORDER[a.kind] - COMMITMENT_KIND_ORDER[b.kind] ||
    commitmentPlacementId(a) - commitmentPlacementId(b) ||
    compareId(a.ownerId, b.ownerId) ||
    a.occurrenceIndex - b.occurrenceIndex,
  )
}

function productionBlocker(
  state: GameState,
  productionId: string,
): {
  status: StudioCalendarProductionView['status']
  statusLabel: string
  blocker: StudioCalendarProductionBlockerView | null
} {
  const workflow = buyerOperationsForAllWork(state).workflows.find((candidate) => candidate.productionId === productionId)
  if (workflow === undefined) {
    throw new Error(`studioCalendar: managed production "${productionId}" has no workflow`)
  }
  if (workflow.blocker?.kind === 'facility-capacity') {
    const capability = CAPABILITY_LABEL[workflow.blocker.capability]
    const target = PHASE_LABEL[workflow.blocker.targetPhase]
    return {
      status: 'held',
      statusLabel: 'Held for facility capacity',
      blocker: {
        kind: 'facility-capacity',
        headline: `${target} held for ${capability}`,
        detail: `No ${capability.toLowerCase()} slot was available when the transition to ${target} was attempted. It will retry next week.`,
        consequence: PRODUCTION_HOLD_CONSEQUENCE,
      },
    }
  }
  if (workflow.blocker?.kind === 'set-unavailable') {
    const target = PHASE_LABEL[workflow.blocker.targetPhase]
    return {
      status: 'held',
      statusLabel: 'Held for a set',
      blocker: {
        kind: 'set-unavailable',
        headline: `${target} held for a standing set`,
        detail: `A soundstage is free, but no set this picture can shoot on is standing on it when the transition to ${target} was attempted.`,
        consequence: PRODUCTION_HOLD_CONSEQUENCE,
      },
    }
  }
  const task = workflow.shootingTask
  if (task?.status === 'unassigned') {
    const director = requireTalentName(state, task.directorId, `shooting task "${task.id}"`)
    return {
      status: 'decision-required',
      statusLabel: 'Director call required',
      blocker: {
        kind: 'director-dispatch',
        headline: 'Director call required',
        detail: `${director} is locked to the picture but has not been dispatched to the reserved soundstage.`,
        consequence: PRODUCTION_HOLD_CONSEQUENCE,
      },
    }
  }
  if (task?.status === 'blocked' && workflow.blocker?.kind === 'scenery-load-in') {
    // P05A W1 (review finding F2): the one scenery classifier owns this arm.
    // Only the explicitly grandfathered click is a decision; a current derived
    // trip — travelling or already due — is held waiting work the engine
    // settles, and withheld provenance offers nothing.
    const decision = sceneryLoadInDecision(state, workflow, state.market.tick)
    if (decision.kind === 'manual-clear') {
      return {
        status: 'decision-required',
        statusLabel: 'Legacy load-in needs acknowledgment',
        blocker: {
          kind: 'scenery-load-in',
          headline: 'Legacy load-in needs acknowledgment',
          detail: 'Legacy load-in · travel duration was not recorded. Clear it to ready the camera.',
          consequence: PRODUCTION_HOLD_CONSEQUENCE,
        },
      }
    }
    if (decision.kind === 'in-transit') {
      const remaining = decision.loadIn.weeksRemaining
      return {
        status: 'held',
        statusLabel: 'Scenery in transit',
        blocker: {
          kind: 'scenery-load-in',
          headline: 'Scenery in transit',
          detail:
            `Scenery is en route to the reserved soundstage · ${String(remaining)} ` +
            `${remaining === 1 ? 'week' : 'weeks'} remaining. Arrival is automatic.`,
          consequence: PRODUCTION_HOLD_CONSEQUENCE,
        },
      }
    }
    if (decision.kind === 'arrived-pending') {
      return {
        status: 'held',
        statusLabel: 'Scenery arrived',
        blocker: {
          kind: 'scenery-load-in',
          headline: 'Scenery arrived — preparing camera',
          detail:
            'Scenery has arrived. The load-in settles on the next authoritative week — no acknowledgment is required.',
          consequence: PRODUCTION_HOLD_CONSEQUENCE,
        },
      }
    }
    return {
      status: 'held',
      statusLabel: 'Production details unavailable',
      blocker: {
        kind: 'scenery-load-in',
        headline: 'Scenery load-in status unavailable',
        detail: 'The load-in provenance could not be derived exactly.',
        consequence: PRODUCTION_HOLD_CONSEQUENCE,
      },
    }
  }
  if (task?.status === 'ready') {
    return {
      status: 'decision-required',
      statusLabel: 'Take ready to schedule',
      blocker: {
        kind: 'take-scheduling',
        headline: 'Take ready to schedule',
        detail: 'The reserved soundstage is ready, but the shooting take has not been put on the weekly schedule.',
        consequence: PRODUCTION_HOLD_CONSEQUENCE,
      },
    }
  }
  return {
    status: 'on-schedule',
    statusLabel:
      task?.status === 'scheduled'
        ? 'Take scheduled'
        : task?.status === 'completed'
          ? 'Shooting beat completed'
          : 'On schedule',
    blocker: null,
  }
}

function productionViews(state: GameState): StudioCalendarProductionView[] {
  const currentWeek = state.market.tick
  // ASTRA Sprint 24: the outlook lists every picture the player operates, continued ones included.
  const workflows = buyerOperationsForAllWork(state).workflows
  return [...buyerOperatedProductions(state)]
    .sort((a, b) => compareId(a.id, b.id))
    .map((production): StudioCalendarProductionView => {
      const title = requireConceptTitle(state, production.conceptId, `production "${production.id}"`)
      // P06A (charter W1): an UNCOMMITTED Release Ready picture holds — the
      // calendar publishes NO week rather than a false one. A committed one
      // releases next week (the unchanged formula already says so).
      // A continued picture's commitment is recorded in its original studio's release authority (continuedWork.ts).
      const authority = continuedReleaseOwner(state, production.id)?.owner.releaseAuthority ?? state.releaseAuthority
      const heldUncommitted =
        production.remainingTicks === 1 &&
        releaseCommitmentFor(authority, production.id) === null
      const conditionalReleaseWeek = heldUncommitted
        ? null
        : currentWeek + production.remainingTicks + (production.startTick >= currentWeek ? 1 : 0)
      if (state.operations.mode === 'legacy') {
        return {
          certainty: 'conditional',
          productionId: production.id,
          title,
          phase: 'legacy',
          phaseLabel: 'Legacy production schedule',
          remainingTicks: production.remainingTicks,
          conditionalReleaseWeek,
          facilities: [],
          status: 'legacy-countdown',
          statusLabel: 'Legacy countdown',
          blocker: null,
          releaseAssumption:
            'Conditional on the original production countdown advancing without a hold.',
        }
      }
      const workflow = workflows.find((candidate) => candidate.productionId === production.id)
      if (workflow === undefined) {
        throw new Error(`studioCalendar: managed production "${production.id}" has no workflow`)
      }
      const expectedPhase = productionPhaseForRemainingTicks(production.remainingTicks)
      if (workflow.phase !== expectedPhase) {
        throw new Error(`studioCalendar: workflow "${workflow.productionId}" phase disagrees with production countdown`)
      }
      const facilities = workflow.reservations
        .map((reservation): StudioCalendarProductionFacilityView => {
          const facility = state.operations.facilities.find(
            (candidate) => candidate.id === reservation.facilityId,
          )
          if (facility === undefined) {
            throw new Error(`studioCalendar: production "${production.id}" reserves unknown facility "${reservation.facilityId}"`)
          }
          return {
            facilityId: facility.id,
            facilityName: facility.name,
            capability: facility.capability,
            slot: reservation.slot,
          }
        })
        .sort((a, b) => compareId(a.facilityId, b.facilityId) || a.slot - b.slot)
      const status = productionBlocker(state, production.id)
      return {
        certainty: 'conditional',
        productionId: production.id,
        title,
        phase: workflow.phase,
        phaseLabel: PHASE_LABEL[workflow.phase],
        remainingTicks: production.remainingTicks,
        conditionalReleaseWeek,
        facilities,
        ...status,
        releaseAssumption: heldUncommitted
          ? HELD_RELEASE_ASSUMPTION
          : CONDITIONAL_RELEASE_ASSUMPTION,
      }
    })
}

function staffingViews(state: GameState): StudioCalendarView['staffingHorizon'] {
  const currentWeek = state.market.tick
  const active = state.contracts.filter(
    (contract) => contract.startWeek <= currentWeek && currentWeek < contract.endWeekExclusive,
  )
  const contracts = active
    .map((contract): StudioCalendarContractView => ({
      talentId: contract.talentId,
      talentName: requireTalentName(state, contract.talentId, 'contract'),
      weeklySalary: weeklySalary(contract.annualSalary),
      remainingWeeks: contract.endWeekExclusive - currentWeek,
      renewalOpen: ordinaryRenewalWindow(state, contract) !== null && renewalWindowOpen(contract, currentWeek),
      renewalWindowWeek: ordinaryRenewalWindow(state, contract),
      endWeekExclusive: contract.endWeekExclusive,
    }))
    .sort((a, b) => compareId(a.talentId, b.talentId))

  const byWeek = new Map<number, StudioCalendarContractView[]>()
  for (const contract of contracts) {
    const group = byWeek.get(contract.endWeekExclusive) ?? []
    group.push(contract)
    byWeek.set(contract.endWeekExclusive, group)
  }
  const busiest = [...byWeek.entries()].sort(
    ([weekA, a], [weekB, b]) => b.length - a.length || weekA - weekB,
  )[0]
  const busiestExpiry =
    busiest === undefined
      ? null
      : {
          week: busiest[0],
          contractCount: busiest[1].length,
          rosterCount: contracts.length,
          rosterShare: busiest[1].length / contracts.length,
          weeklyPayroll: busiest[1].reduce((sum, contract) => sum + contract.weeklySalary, 0),
          talentIds: busiest[1].map((contract) => contract.talentId).sort(compareId),
        }
  return { contracts, busiestExpiry }
}

/**
 * The one engine-owned studio-wide planning projection. Calling this function is
 * behavior-neutral: it mutates no input, consumes no RNG, and applies no action.
 */
export function studioCalendar(state: GameState): StudioCalendarView {
  // Reuse the owning Production Operations invariant instead of recreating its
  // phase/reservation/task law in a presentation read model. Configured capacity
  // permits governed test/research facility sets while retaining every identity,
  // allocation, and command-owner correlation.
  assertStudioOperationsInvariants(state.operations, state.studio.activeProductions, {
    facilityPolicy: 'configured',
    // P13B-S4: a body closed for a conversion offers zero slots this week. The
    // calendar reads the same offline derivation the placement authority proves.
    offlineFacilityIds: offlineFacilityIds(state.placement),
  })
  const facilities = facilityViews(state)
  const commitments = commitmentViews(state)
  const productionOutlook = productionViews(state)
  const staffingHorizon = staffingViews(state)
  const studioDevelopment = studioConstructionView(state, { facilityPolicy: 'configured' })
  const currentWeek = state.market.tick
  const facilityCapacity = facilities.reduce((sum, facility) => sum + facility.capacity, 0)
  const occupiedSlots = facilities.reduce((sum, facility) => sum + facility.occupied, 0)
  const nextCommittedWeek = commitments.find((event) => event.week > currentWeek)?.week ?? null
  return {
    mode: state.operations.mode,
    currentWeek,
    nextDecision: decisionView(nextStudioDecision(state)),
    facilities,
    commitments,
    careerEvents: recentCareerEvents(state),
    productionOutlook,
    staffingHorizon,
    studioDevelopment,
    summary: {
      facilityCapacity,
      occupiedSlots,
      availableSlots: facilityCapacity - occupiedSlots,
      committedEvents: commitments.length,
      activeProductions: productionOutlook.length,
      activeContracts: staffingHorizon.contracts.length,
      nextCommittedWeek,
    },
  }
}
