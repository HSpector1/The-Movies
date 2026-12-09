// ── P18: leaf readers over the lazy television root (no engine imports) ─────────────────────────────
//
// Kept free of engine imports so employment.ts, occupancy.ts, sets.ts and corporateConditionLive.ts can read the
// root without an import cycle through tvSeason.ts. Every reader accepts an absent root: absence is "no season".

import { TUNING } from './tuning.js'
import { TV_WORK_BLOCK_ORDER, TV_PILOT_RULESET, TV_FIRST_SEASON_RULESET } from './tvTypes.js'
import type { TelevisionRoot, TvAgreement, TvAgreementTerms, TvReceipt, TvReceiptDraft, TvRole, TvSeason, TvWorkBlock } from './tvTypes.js'
import type { TvReturnDeal } from './tvRenewal.js'
import type { FacilityCapability, GameState } from './types.js'

export type DeliveredTvCredit = {
  seasonId: string
  seriesTitle: string
  workLabel: string
  seasonNumber: number
  role: TvRole
  roleLabel: string
  deliveredWeek: number
  producerStudioId: string
}

const TV_CREDIT_ROLES: Record<TvRole, string> = {
  writer: 'Writer', director: 'Director', lead: 'Lead actor', antagonist: 'Antagonist',
  support: 'Supporting actor', craft: 'Craft lead',
}

/** Delivered masters keep their signed credits after contracts, reservations and distribution expire. */
export function deliveredTvCreditsByPerson(root: TelevisionRoot | undefined): Map<string, DeliveredTvCredit[]> {
  const byPerson = new Map<string, DeliveredTvCredit[]>()
  if (!root) return byPerson
  const titles = new Map(root.series.map(series => [series.seriesId, series.title]))
  for (const season of root.seasons) {
    const seriesTitle = titles.get(season.seriesId)
    if (season.status !== 'delivered' || season.deliveredWeek === undefined || seriesTitle === undefined) continue
    for (const credit of season.credits) {
      const rows = byPerson.get(credit.talentId) ?? []
      rows.push({ seasonId: season.seasonId, seriesTitle, workLabel: tvWorkLabel(season), seasonNumber: season.seasonNumber, role: credit.role,
        roleLabel: TV_CREDIT_ROLES[credit.role], deliveredWeek: season.deliveredWeek, producerStudioId: season.producerStudioId })
      byPerson.set(credit.talentId, rows)
    }
  }
  for (const rows of byPerson.values()) {
    rows.sort((a, b) => b.deliveredWeek - a.deliveredWeek || a.seasonId.localeCompare(b.seasonId))
  }
  return byPerson
}

export type TvWorkBlockDefinition = { block: TvWorkBlock; units: number; capabilities: readonly FacilityCapability[] }

/** Contract §4 table: counted units and the occupied capabilities of each block, in order. */
export const TV_WORK_BLOCKS: readonly TvWorkBlockDefinition[] = [
  { block: 'scripts', units: TUNING.TV_SCRIPT_UNITS, capabilities: ['development-casting'] },
  { block: 'preparation', units: TUNING.TV_PREPARATION_UNITS, capabilities: ['development-casting'] },
  { block: 'rehearsal', units: TUNING.TV_REHEARSAL_UNITS, capabilities: ['soundstage'] },
  { block: 'shooting', units: TUNING.TV_SHOOTING_UNITS, capabilities: ['soundstage', 'set-scenery'] },
  { block: 'post', units: TUNING.TV_POST_UNITS, capabilities: ['post'] },
]

export const TV_WORK_UNITS_TOTAL = TV_WORK_BLOCKS.reduce((sum, row) => sum + row.units, 0)

const PILOT_BLOCKS = TV_WORK_BLOCKS.map(block => ({ ...block, units: 1 }))
export function tvWorkBlocks(ruleset: string): readonly TvWorkBlockDefinition[] {
  return ruleset === TV_PILOT_RULESET ? PILOT_BLOCKS : TV_WORK_BLOCKS
}

export function tvWorkUnits(ruleset: string): number {
  return ruleset === TV_PILOT_RULESET ? PILOT_BLOCKS.length : TV_WORK_UNITS_TOTAL
}

export function tvWorkLabel(season: TvSeason): string {
  return season.rulesetVersion === TV_PILOT_RULESET ? 'Pilot' : 'Season ' + String(season.seasonNumber)
}

export function tvAssignmentLabel(root: TelevisionRoot, season: TvSeason): string {
  const series = root.series.find(series => series.seriesId === season.seriesId)
  return series ? series.title + ' · ' + tvWorkLabel(season) : tvWorkLabel(season)
}

export function tvBlockDefinition(block: TvWorkBlock, ruleset = ''): TvWorkBlockDefinition {
  const found = tvWorkBlocks(ruleset).find((row) => row.block === block)
  if (found === undefined) throw new Error(`tv season: unknown work block ${String(block)}`)
  return found
}

export function nextTvBlock(block: TvWorkBlock): TvWorkBlock | null {
  const index = TV_WORK_BLOCK_ORDER.indexOf(block)
  return index >= 0 && index + 1 < TV_WORK_BLOCK_ORDER.length ? TV_WORK_BLOCK_ORDER[index + 1]! : null
}

/** Units credited by every block before `block`, plus `blockCredited`: the one derivation of `creditedUnits`. */
export function tvUnitsThrough(block: TvWorkBlock, blockCredited: number, ruleset = ''): number {
  let total = 0
  for (const row of tvWorkBlocks(ruleset)) {
    if (row.block === block) return total + blockCredited
    total += row.units
  }
  throw new Error(`tv season: unknown work block ${String(block)}`)
}

export function liveTvSeason(root: TelevisionRoot | undefined): TvSeason | null {
  return root?.seasons.find((season) => season.status === 'live') ?? null
}

/**
 * The people a live season reserves this week (contract §4): the director, the three cast seats and the craft lead
 * from commitment through delivery or cancellation, and the writer until the scripts block completes. A released
 * writer keeps a permanent credit and no engagement.
 */
export function tvReservedPeople(season: TvSeason): string[] {
  const ids = [season.roster.directorId, season.roster.cast.lead, season.roster.cast.antagonist, season.roster.cast.support, season.roster.craftId]
  if (season.writerReleasedWeek === null) ids.unshift(season.roster.writerId)
  return ids
}

/** Everyone a live season engages: the television arm of the ONE availability union (`busyTalentIds`). */
export function tvEngagedTalentIds(root: TelevisionRoot | undefined): Set<string> {
  const ids = new Set<string>()
  for (const season of root?.seasons ?? []) {
    if (season.status !== 'live') continue
    for (const id of tvReservedPeople(season)) ids.add(id)
  }
  return ids
}

/** The live season that engages `talentId`, or null. */
export function tvSeasonEngaging(root: TelevisionRoot | undefined, talentId: string): TvSeason | null {
  for (const season of root?.seasons ?? []) {
    if (season.status === 'live' && tvReservedPeople(season).includes(talentId)) return season
  }
  return null
}

/** The bare `facilityId:slot` keys live seasons hold: the allocators' vocabulary. */
export function televisionOccupiedFacilitySlots(root: TelevisionRoot | undefined): Set<string> {
  const held = new Set<string>()
  for (const season of root?.seasons ?? []) {
    if (season.status !== 'live') continue
    for (const reservation of season.reservations) held.add(`${reservation.facilityId}:${String(reservation.slot)}`)
  }
  return held
}

/** A set is held by a season exactly while the season holds the stage it stands on (the 6c release law). */
export function tvSeasonHoldingSet(root: TelevisionRoot | undefined, setId: string): string | null {
  for (const season of root?.seasons ?? []) {
    if (season.status !== 'live' || season.setId !== setId) continue
    if (season.reservations.some((reservation) => reservation.capability === 'soundstage')) return season.seasonId
  }
  return null
}

/** Contract §5, frozen onto the agreement at acceptance. */
export function tvTermsFor(commitWeek: number, ruleset = ''): TvAgreementTerms {
  if (ruleset === TV_PILOT_RULESET) {
    return {
      firstSeasonCondition: 'deliverByDueWeek',
      fee: 150_000, advance: 30_000, milestones: { scripts: 30_000, pictureLock: 60_000, delivery: 60_000 },
      unitSpend: 15_000, dueWeek: commitWeek + 8, finalWeek: commitWeek + 12,
      lateDeductionPerWeek: 3_000, lateDeductionMax: 12_000, cancellationCharge: 30_000, distributionWeeks: 4,
    }
  }
  return {
    fee: TUNING.TV_SEASON_FEE,
    advance: TUNING.TV_SEASON_ADVANCE,
    milestones: { scripts: TUNING.TV_MILESTONE_SCRIPTS, pictureLock: TUNING.TV_MILESTONE_PICTURE_LOCK, delivery: TUNING.TV_MILESTONE_DELIVERY },
    unitSpend: TUNING.TV_UNIT_SPEND,
    dueWeek: commitWeek + TUNING.TV_DUE_WEEKS,
    finalWeek: commitWeek + TUNING.TV_FINAL_WEEKS,
    lateDeductionPerWeek: TUNING.TV_LATE_DEDUCTION_PER_WEEK,
    lateDeductionMax: TUNING.TV_LATE_DEDUCTION_MAX,
    cancellationCharge: TUNING.TV_CANCELLATION_CHARGE,
    distributionWeeks: TUNING.TV_DISTRIBUTION_WEEKS,
  }
}

/** One id from the P18 allocator (moved here from tvCommission.ts so the settlement and closure paths stay leaf-only). */
export function allocateTvId(root: TelevisionRoot, prefix: string): { root: TelevisionRoot; id: string } {
  return { root: { ...root, nextId: root.nextId + 1 }, id: `${prefix}-${String(root.nextId)}` }
}

/** Append one receipt with the next id. */
export function appendTvReceipt(root: TelevisionRoot, receipt: TvReceiptDraft): { root: TelevisionRoot; receiptId: string } {
  const allocated = allocateTvId(root, 'tv-receipt')
  return { root: { ...allocated.root, receipts: [...allocated.root.receipts, { ...receipt, receiptId: allocated.id } as TvReceipt] }, receiptId: allocated.id }
}

/** Contract §7: what a cancelled agreement still owes (advance refund, then cancellation charge); 0 while live or delivered. */
export function tvOutstanding(agreement: TvAgreement): number {
  const s = agreement.settlement
  return s === undefined ? 0 : (s.refundDue - s.refundPaid) + (s.chargeDue - s.chargePaid)
}

/** The commissioner's licence term: the whole possible availability interval [C, C + 20 + 52) (contract §3). */
export function tvDistributionLicenceEnd(commitWeek: number): number {
  return commitWeek + TUNING.TV_FINAL_WEEKS + TUNING.TV_DISTRIBUTION_WEEKS
}

export function outsideFirstSeason(state: GameState, id: string) {
  return state.television?.seasons.find(row => row.seasonId === id && row.rulesetVersion === TV_FIRST_SEASON_RULESET)
}

export function outsideRenewalWindow(state: GameState, first: TvSeason) {
  const series = state.television!.series.find(row => row.seriesId === first.seriesId)!
  const fromWeek = state.rights.licences.find(row => row.id === first.distributionLicenceId)!.endWeekExclusive
  const expiresWeekExclusive = fromWeek + 4
  const latestEndWeekExclusive = expiresWeekExclusive - 1 + (first.finalWeek-first.commitWeek)
  const decline = state.television?.renewals?.declines.find(row => row.firstSeasonId === first.seasonId)
  const status = series.seasonIds.length >= 3 ? 'ordered' : decline ? 'declined' : first.status === 'live' ? 'inProduction'
    : first.status === 'cancelled' || first.deliveredWeek! > first.dueWeek ? 'passed'
    : state.market.tick >= expiresWeekExclusive ? 'expired' : 'offered'
  return { series, fromWeek, expiresWeekExclusive, latestEndWeekExclusive, status } as const
}

export const signedTvReturn = (deal: TvReturnDeal) => deal.signedWeek !== null && deal.waivedWeek === null && deal.exercisedWeek === null

/** Closed or passed series release their unexercised term. An active hold only covers the signed service dates. */
export function reservedTvReturnActors(state: GameState, start: number, end: number, exceptFirstId?: string): Set<string> {
  const held = new Set<string>()
  for (const deal of state.television?.renewals?.deals ?? []) {
    if (!signedTvReturn(deal) || deal.firstSeasonId === exceptFirstId) continue
    const first = outsideFirstSeason(state,deal.firstSeasonId)
    if (!first) continue
    const decision = outsideRenewalWindow(state,first)
    if ((decision.status === 'offered' || decision.status === 'inProduction') &&
      start < decision.latestEndWeekExclusive && end > decision.fromWeek) held.add(deal.talentId)
  }
  return held
}
