import { activeContract, assignmentBlockedTalentIds, weeklySalary } from './employment.js'
import { isOperatingStudio } from './operatingState.js'
import { blueprintById, blueprintByLedgerNote, placedStudioFacility } from './placement.js'
import { supportJob } from './staffJobs.js'
import type { ConstructionBuilderBooking, GameState, StudioPlacement } from './types.js'

const endOf = (booking: ConstructionBuilderBooking) => booking.endedWeek ?? booking.throughWeekExclusive
export const isBuilderWorking = (booking: ConstructionBuilderBooking, week: number) =>
  booking.assignedWeek <= week && week < endOf(booking)

export function activeConstructionBuilder(state: GameState, placementId: number): ConstructionBuilderBooking | null {
  return state.placement.builderBookings?.find(b => b.placementId === placementId && isBuilderWorking(b, state.market.tick)) ?? null
}

export function constructionDuty(state: GameState, talentId: string): string | null {
  const booking = state.placement.builderBookings?.find(b => b.talentId === talentId && isBuilderWorking(b, state.market.tick))
  const site = booking && state.placement.facilities.find(p => p.id === booking.placementId)
  return site ? `Building ${placedStudioFacility(site).name} (site ${site.id})` : null
}

export function isConstructionBuilderSite(state: GameState, placementId: number): boolean {
  if (!state.hollywood || state.founding !== null || state.placement.mode !== 'managed' ||
      !isOperatingStudio(state, state.hollywood.playerStudioId)) return false
  return state.placement.facilities.some(p => p.id === placementId && p.status === 'underConstruction' && !p.installation)
}

export interface ConstructionBuilderOffer {
  talentId: string
  name: string
  weeklyWage: number
  assignedWeek: number
  throughWeekExclusive: number
  currentCompletionWeek: number
  projectedCompletionWeek: number
  capexPaid: number
  weeklyOperatingCost: number
  refusal: string | null
}

/** One paid Builder supplies one extra week of work alongside the site's ordinary crew per week.
 * Stop when the remaining base crew can finish alone or the person's current contract ends. */
export function constructionBuilderOffers(state: GameState, placementId: number): ConstructionBuilderOffer[] {
  if (!isConstructionBuilderSite(state, placementId)) return []
  const site = state.placement.facilities.find(p => p.id === placementId)!
  const week = state.market.tick
  const blueprint = blueprintById(site.blueprintId)
  const capital = state.ledger.find(r => r.kind === 'constructionCapex' && r.constructionProjectId === site.projectId)
  if (!capital || !blueprint) return []
  const active = activeConstructionBuilder(state, placementId)
  const candidates: ConstructionBuilderOffer[] = []
  for (const person of state.talent) {
    if (supportJob(person) !== 'Builder') continue
    const contract = activeContract(state, person.id)
    if (!contract) continue
    const shifts = Math.min(Math.floor((site.completesWeek - week) / 2), contract.endWeekExclusive - week)
    const through = week + shifts
    const occupied = state.placement.builderBookings?.find(b => b.talentId === person.id && isBuilderWorking(b, week))
    let refusal: string | null = null
    if (active) refusal = 'A Builder is already assigned to this site.'
    else if (occupied) refusal = 'This Builder is already assigned to another construction site.'
    else if (shifts < 1) refusal = 'The ordinary crew will finish before another Builder shift can save a week.'
    else if (assignmentBlockedTalentIds(state, week, through).has(person.id)) refusal = 'This Builder has another assignment.'
    candidates.push({ talentId: person.id, name: person.name, weeklyWage: weeklySalary(contract.annualSalary),
      assignedWeek: week, throughWeekExclusive: through, currentCompletionWeek: site.completesWeek,
      projectedCompletionWeek: refusal ? site.completesWeek : site.completesWeek - shifts,
      capexPaid: -capital.amount, weeklyOperatingCost: blueprint.weeklyOperatingCost, refusal })
  }
  return candidates
}

export function assignConstructionBuilder(state: GameState, placementId: number, talentId: string): GameState {
  const offer = constructionBuilderOffers(state, placementId).find(o => o.talentId === talentId)
  if (!offer || offer.refusal) throw new Error(offer?.refusal ?? 'Choose a contracted Builder and an active new building.')
  const site = state.placement.facilities.find(p => p.id === placementId)!
  const booking: ConstructionBuilderBooking = { placementId, projectId: site.projectId, talentId,
    assignedWeek: offer.assignedWeek, throughWeekExclusive: offer.throughWeekExclusive,
    previousCompletionWeek: site.completesWeek, endedWeek: null }
  return { ...state, placement: { ...state.placement, builderBookings: [...(state.placement.builderBookings ?? []), booking],
    facilities: state.placement.facilities.map(p => p === site ? { ...p, completesWeek: offer.projectedCompletionWeek } : p) } }
}

export function constructionBuilderWithdrawalWeek(state: GameState, placementId: number): number | null {
  const booking = activeConstructionBuilder(state, placementId)
  if (!booking) return null
  return booking.previousCompletionWeek - (state.market.tick - booking.assignedWeek)
}

/** Release only the unworked part of a booking. The next opening week keeps every shift already worked. */
export function unassignConstructionBuilder(state: GameState, placementId: number): GameState {
  const booking = activeConstructionBuilder(state, placementId)
  if (!booking) throw new Error('There is no Builder assigned to this project this week.')
  const week = state.market.tick
  const newDeadline = constructionBuilderWithdrawalWeek(state, placementId)!
  return { ...state, placement: { ...state.placement,
    builderBookings: state.placement.builderBookings!.map(b => b === booking ? { ...b, endedWeek: week } : b),
    facilities: state.placement.facilities.map(p => p.id === placementId
      ? { ...p, completesWeek: newDeadline } : p) } }
}

export function returnUnemployedConstructionBuilders(state: GameState): GameState {
  let next = state
  for (const booking of state.placement?.builderBookings ?? []) {
    if (isBuilderWorking(booking, state.market.tick) && !activeContract(state, booking.talentId)) {
      next = unassignConstructionBuilder(next, booking.placementId)
    }
  }
  return next
}

export function bookedCompletionWeek(booking: ConstructionBuilderBooking): number {
  return booking.previousCompletionWeek - (endOf(booking) - booking.assignedWeek)
}

/** Asset observations record the schedule visible at that instant. Multiple decisions can share one week. */
export function observedConstructionDeadline(placement: StudioPlacement, placementId: number, week: number, observed: number, current: number): boolean {
  const rows = placement.builderBookings?.filter(b => b.placementId === placementId) ?? []
  if (!rows.length) return observed === current
  let due = rows[0]!.previousCompletionWeek
  for (const row of rows) {
    if (row.assignedWeek > week) break
    if (row.assignedWeek === week && observed === due) return true
    const planned = row.previousCompletionWeek - (row.throughWeekExclusive - row.assignedWeek)
    due = planned
    if (row.endedWeek !== null && row.endedWeek <= week) {
      if (row.endedWeek === week && observed === planned) return true
      due = bookedCompletionWeek(row)
    }
  }
  return observed === due
}

const BOOKING_KEYS = ['assignedWeek','endedWeek','placementId','previousCompletionWeek','projectId','talentId','throughWeekExclusive']
const whole = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0
function requireBooking(valid: unknown, message: string): asserts valid {
  if (!valid) throw new Error('Construction Builder booking: ' + message)
}

/** The ledger keeps capital and demolition, the bookings keep the original schedule and actual paid labor. */
export function validateConstructionBuilderBookings(state: GameState): void {
  const bookings = state.placement.builderBookings
  if (bookings === undefined) return
  requireBooking(Array.isArray(bookings) && bookings.length > 0 && state.placement.mode === 'managed', 'expected a nonempty managed history')
  const sites = new Map(state.placement.facilities.map(site => [site.id, site]))
  const capital = new Map(state.ledger.filter(r => r.kind === 'constructionCapex').map(r => [r.constructionProjectId, r]))
  const demolishedAt = new Map(state.ledger.filter(r => r.kind === 'facilityDemolitionRefund').map(r => [r.constructionProjectId, r.week]))
  const latest = new Map<number, ConstructionBuilderBooking>()
  const bookedUntil = new Map<string, number>()
  const placementByProject = new Map<string, number>()
  let lastWeek = -1
  for (const b of bookings) {
    requireBooking(b && Object.keys(b).sort().join() === BOOKING_KEYS.join() && whole(b.placementId) && b.placementId > 0 &&
      b.placementId < state.placement.nextPlacementId && typeof b.projectId === 'string' && typeof b.talentId === 'string' &&
      whole(b.assignedWeek) && whole(b.previousCompletionWeek) && whole(b.throughWeekExclusive) &&
      (b.endedWeek === null || whole(b.endedWeek)), 'invalid fields')
    const end = endOf(b)
    requireBooking(b.assignedWeek >= lastWeek && b.assignedWeek <= state.market.tick && b.throughWeekExclusive > b.assignedWeek &&
      b.throughWeekExclusive - b.assignedWeek <= Math.floor((b.previousCompletionWeek - b.assignedWeek)/2) &&
      (b.endedWeek === null || (b.assignedWeek <= end && end < b.throughWeekExclusive && end <= state.market.tick)), 'invalid work interval')
    requireBooking((bookedUntil.get(b.talentId) ?? 0) <= b.assignedWeek, 'Builder booked on two sites')
    requireBooking(!placementByProject.has(b.projectId) || placementByProject.get(b.projectId) === b.placementId,
      'the same funded project identifies different sites')
    placementByProject.set(b.projectId, b.placementId)
    const prior = latest.get(b.placementId)
    requireBooking(!prior || (prior.projectId === b.projectId && endOf(prior) <= b.assignedWeek &&
      bookedCompletionWeek(prior) === b.previousCompletionWeek), 'site bookings overlap or change the prior schedule')
    const capex = capital.get(b.projectId)
    const site = sites.get(b.placementId)
    const blueprint = capex && blueprintByLedgerNote(capex.note)
    requireBooking(blueprint && !blueprint.installationTargetCapability && capex!.week <= b.assignedWeek, 'missing funded building')
    requireBooking(site ? site.projectId === b.projectId && !site.installation && site.status !== 'cancelled'
      : (b.projectId === blueprint.projectIdBase || b.projectId === blueprint.projectIdBase + '-' + b.placementId) &&
        (demolishedAt.get(b.projectId) ?? -1) >= end,
      'building or demolition does not cover the booking')
    latest.set(b.placementId, b)
    bookedUntil.set(b.talentId, end)
    lastWeek = b.assignedWeek
  }
  for (const [id, last] of latest) {
    const site = sites.get(id)
    requireBooking(!site || site.completesWeek === bookedCompletionWeek(last), 'opening week disagrees with booked work')
  }
}

/** Only the full live state has the complete historical studio employment intervals. */
export function validateConstructionBuilderEmployment(state: GameState): void {
  const bookings = state.placement.builderBookings
  if (!bookings) return
  const h = state.hollywood
  requireBooking(h && state.founding === null, 'employment requires a founded studio')
  for (const b of bookings) {
    const person = state.talent.find(t => t.id === b.talentId)
    requireBooking(person && supportJob(person) === 'Builder', 'person is not a Builder')
    const employed = h.employment.filter(e => e.studioId === h.playerStudioId && e.terms.talentId === b.talentId)
    requireBooking(employed.some(e => e.terms.startWeek <= b.assignedWeek && e.terms.endWeekExclusive >= b.throughWeekExclusive &&
      (e.endedWeek === null || e.endedWeek >= b.assignedWeek)), 'no guaranteed contract at booking')
    let covered = b.assignedWeek
    for (const e of employed) {
      if (e.terms.startWeek > covered) continue
      covered = Math.max(covered, Math.min(e.terms.endWeekExclusive, e.endedWeek ?? e.terms.endWeekExclusive))
    }
    requireBooking(covered >= endOf(b), 'work extends past employment')
  }
}
