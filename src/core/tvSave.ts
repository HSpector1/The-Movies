import { outsideRoleEvidence, outsideRoleFee, outsideRoleRoster } from './tvOutsideRole.js'
import { sampleTvFirstAiring } from './tvAiring.js'
import { tvDistributionAvailable } from './tvCommission.js'
import { validateTvPractice } from './tvCareerPractice.js'
import { validateTvRenewals } from './tvRenewalSave.js'
import { isBackgroundCost } from './backgroundCalls.js'
// ── P18 save step (Save51 over P17's Save50): the lazy `television` root ──────────────────────────────
//
// The Save50 guard pattern, one step up: the root is absent until the first commission and never empties (no row is
// deleted), so absence is the one encoding of "no season". Migration from Save50 writes nothing but the version — no
// series, grant, contract, advance or work is inferred from old facts — and a downgrade is lossless exactly while the
// root is absent and no television money row or counterparty licence exists; otherwise it refuses once, by name.
//
// The predecessor chain proves the state without the root under the Save51 era ("tv-p18" ledger policy, the
// counterparty licence law), so the cash is never rewritten for the proof (review P18-01): the television rows stay in
// the ledger and the studio cash reconciles with them as recorded. This module proves the root itself, exactly joined
// to the rest: P16 licence and title facts, the people and their P12 contracts, the adoption, the facilities and sets,
// and every television ledger row one-to-one with the receipt that records it.
//
// Sprint 13 slice 1 extends the root IN PLACE (still Save51): a delivered season carries `deliveredWeek`, a cancelled
// one `cancellation`, and its agreement `settlement`; each leaf is present exactly in its terminal state, so the root's
// absence/presence encoding and the downgrade guard are unchanged. The validator replays delivery (milestone less the
// late reduction), the distribution expiry receipt, the frozen U0/K settlement and every refund/charge payment.

import { validateTvEpisodeSchedule } from './tvEpisodeSchedule.js'
import { assignmentBlockedTalentIds } from './employment.js'
import { assertNoDoubleBookedResourceSlots } from './occupancy.js'
import { RIGHTS_COUNTERPARTY_IDS, holderBeforeWrite, resolveTitles, type Licence } from './rights.js'
import { STAR_DRESSING_TRAILER, TUNING } from './tuning.js'
import { tvWorkBlocks, tvWorkUnits, tvBlockDefinition, tvEngagedTalentIds, tvTermsFor, tvUnitsThrough } from './tvReaders.js'
import { TV_COMMISSIONER_ID, TV_LEDGER_KINDS, TV_RULESET_VERSION, TV_PILOT_RULESET, TV_FIRST_SEASON_RULESET, TV_SECOND_SEASON_RULESET, TV_PITCH_WEEKS, TV_WORK_BLOCK_ORDER } from './tvTypes.js'
import type { TelevisionRoot, TvAgreement, TvAgreementTerms, TvMilestoneKind, TvReceipt, TvSeason } from './tvTypes.js'
import type { GameState } from './types.js'

/** Cancellations the tick writes at boundary T, whose settlement rows are dated the advance week T − 1. */
const TICK_CANCELLATION_CAUSES: ReadonlySet<unknown> = new Set(['deadline', 'rights', 'participant'])

export const P18_ROOT_KEYS = ['television', 'backgroundCalls', 'castingOutreach', 'talentSubmissions', 'lotRoadwork', 'actorTraining', 'namedParts', 'staffPositions', 'starTrailerAwards'] as const
const ROOT_KEYS = ['agreements', 'nextId', 'receipts', 'seasons', 'series', 'version']
const SERIES_KEYS = ['createdWeek', 'producerStudioId', 'propertyId', 'seasonIds', 'seriesId', 'title']
const SEASON_KEYS = ['adoptionId', 'agreementId', 'commissionerId', 'commitWeek', 'credits', 'distributionLicenceId', 'dueWeek', 'episodes', 'finalWeek',
  'producerStudioId', 'productionAuthority', 'propertyId', 'reservations', 'roster', 'rulesetVersion', 'seasonId', 'seasonNumber', 'seriesId', 'setId',
  'status', 'work', 'workId', 'writerReleasedWeek']
const WORK_KEYS = ['block', 'blockCredited', 'creditedUnits', 'lastCreditedWeek', 'stageHeldSinceWeek', 'stall']
const AGREEMENT_KEYS = ['agreementId', 'commissionerId', 'earned', 'milestones', 'received', 'rulesetVersion', 'seasonId', 'studioId', 'terms']
const RECEIPT_KEYS: Record<TvReceipt['kind'], string[]> = {
  commissioned: ['seriesId', 'distributionLicenceId'],
  returnOptionFee: ['amount', 'dealId'], returnRoleFee: ['amount', 'dealId'],
  outsideRoleFee: ['amount', 'pitchId'], outsideRoleDeliveryPayment: ['amount', 'pitchId'],
  advancePaid: ['amount'],
  unitCredited: ['block', 'creditedUnits', 'amount'],
  blockCompleted: ['block'],
  writerReleased: ['talentId'],
  milestoneEarned: ['milestone', 'amount'],
  milestonePaid: ['milestone', 'amount'],
  delivered: ['lateWeeks'],
  deliveryReduction: ['amount'],
  distributionExpired: [],
  cancelled: ['cause', 'refundDue', 'chargeDue'],
  advanceRefundPaid: ['amount', 'source'],
  cancellationChargePaid: ['amount', 'source'],
}
const SETTLEMENT_KEYS = ['chargeDue', 'chargePaid', 'closureId', 'refundDue', 'refundPaid', 'week']
const TERMINAL_KEYS: Record<string, string[]> = { live: [], delivered: ['deliveredWeek'], cancelled: ['cancellation'] }

/** The state without the step's root, every other key kept in its order. */
export function stripP18Roots(raw: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(raw).filter(([key]) => !(P18_ROOT_KEYS as readonly string[]).includes(key)))
}

/** Recorded P18 authority refuses a downgrade, by name: the root, a television money row or a counterparty licence. */
export function p18DowngradeRefusal(state: Record<string, unknown>): string | null {
  if (Object.hasOwn(state, 'starTrailerAwards')) return 'cannot discard proposed or issued Star dressing trailer benefits'
  if ((state.ledger as GameState['ledger'] | undefined)?.some(entry => entry.note === STAR_DRESSING_TRAILER.ledgerNote)) return 'cannot downgrade funded Star dressing trailer construction'
  if (Object.hasOwn(state, 'namedParts')) return 'cannot discard authored named screenplay characters or their bookings'
  if (Object.hasOwn(state, 'actorTraining') || (state.ledger as {kind: string}[] | undefined)?.some(row => row.kind === 'actorTraining')) return 'cannot discard recorded adult actor training'
  if (Object.hasOwn(state, 'castingOutreach')) return 'cannot discard recorded crossover casting outreach'
  if (Object.hasOwn(state, 'backgroundCalls') || (state.ledger as { note?: string }[] | undefined)?.some(row => isBackgroundCost(row.note))) return 'cannot discard recorded background calls or day fees'
  const root = state.television as TelevisionRoot | undefined
  if (root?.version === 3) return 'cannot discard recorded television renewal decisions or performer terms'
  if (root?.version === 2) return 'cannot downgrade or discard a recorded television pilot pitch or order'
  if (root !== undefined) return `cannot downgrade or discard ${root.seasons.length} recorded television season(s)`
  const ledger = state.ledger as readonly { kind: string }[] | undefined
  if (Object.hasOwn(state, 'lotRoadwork') || ledger?.some(row => row.kind === 'lotRoadwork')) return 'cannot discard paid studio roadwork and its circulation network'
  if (ledger?.some((row) => row.kind === 'landPurchase')) return 'cannot downgrade purchased land and its cash receipt'
  if (ledger?.some((row) => (TV_LEDGER_KINDS as readonly string[]).includes(row.kind))) return 'cannot downgrade or discard a television ledger row'
  const licences = (state.rights as { licences?: Licence[] } | undefined)?.licences ?? []
  if (licences.some((l) => RIGHTS_COUNTERPARTY_IDS.includes(l.granteeId))) return 'cannot downgrade or discard a counterparty television licence'
  const technology = state.technology as GameState['technology'] | undefined
  if (technology?.projects.some(project => project.seats.some(seat => Object.hasOwn(seat, 'researchRating')))) {
    return 'cannot downgrade recorded scientist research ratings to Save50'
  }
  if (Object.hasOwn(state, 'talentSubmissions')) return 'cannot discard recorded talent submissions or recommendation requests'
  if (Object.hasOwn(state, 'staffPositions')) return 'cannot discard recorded staff walk positions'
  return null
}

const sameKeys = (value: unknown, keys: readonly string[]): boolean =>
  value !== null && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).sort().join() === [...keys].sort().join()
const whole = (value: unknown): value is number => Number.isSafeInteger(value)

/** The root, when present, leaf-exact and exact-joined to the (already validated) rest of the state. */
export function validateP18Roots(raw: Record<string, unknown>, label: string): void {
  const fail = (rule: string): never => { throw new Error(`${label}: television ${rule}`) }
  const rest = stripP18Roots(raw) as unknown as GameState
  const tvRows = rest.ledger.filter((row) => (TV_LEDGER_KINDS as readonly string[]).includes(row.kind))
  const tvLicences = rest.rights.licences.filter((l) => RIGHTS_COUNTERPARTY_IDS.includes(l.granteeId))
  if (!Object.hasOwn(raw, 'television')) {
    if (tvRows.length > 0) fail('money rows exist but the root is absent')
    if (tvLicences.length > 0) fail('a counterparty licence exists but the root is absent')
    return
  }
  const root = raw.television as TelevisionRoot
  const rootKeys = root?.version === 3 ? [...ROOT_KEYS, 'pilotPitches', 'renewals'] : root?.version === 2 ? [...ROOT_KEYS, 'pilotPitches'] : ROOT_KEYS
  const currentRootKeys = [...rootKeys, ...['practiceFromSeasonId', 'airingFromSeasonId'].filter(key => Object.hasOwn(root ?? {}, key))]
  if (!sameKeys(root, currentRootKeys)) fail(`root must carry exactly ${rootKeys.join(', ')}`)
  if (Object.hasOwn(root, 'practiceFromSeasonId') && (typeof root.practiceFromSeasonId !== 'string' ||
    !Array.isArray(root.seasons) || !root.seasons.some(row => row?.seasonId === root.practiceFromSeasonId))) {
    fail('invalid TV practice opening')
  }
  if (root.version !== 1 && root.version !== 2 && root.version !== 3) fail('unknown root version')
  if (root.version >= 2 && (!Array.isArray(root.pilotPitches) || root.pilotPitches.length === 0)) fail('version 2 records at least one pilot pitch')
  if (!whole(root.nextId) || root.nextId < 1) fail('nextId must be a whole number of at least 1')
  for (const key of ['series', 'seasons', 'agreements', 'receipts'] as const) if (!Array.isArray(root[key])) fail(`${key} must be an array`)
  if (root.version === 1 && root.series.length === 0) fail('root is present but records nothing (absence is the empty encoding)')
  const airingStart = root.seasons.findIndex(season => season?.seasonId === root.airingFromSeasonId)
  if (Object.hasOwn(root, 'airingFromSeasonId') && (airingStart < 0 || !root.practiceFromSeasonId ||
    root.seasons.findIndex(season => season.seasonId === root.practiceFromSeasonId) > airingStart)) {
    fail('invalid first airing policy opening')
  }
  const h = rest.hollywood
  if (h === null) fail('a television root needs the living industry whose P16 rights it was commissioned under')
  const player = h!.playerStudioId
  const week = rest.market.tick
  const ids = new Set<string>()
  const id = (value: unknown, prefix: string): string => {
    const m = typeof value === 'string' ? new RegExp(`^${prefix}-(\\d+)$`).exec(value) : null
    if (m === null || Number(m[1]) < 1 || Number(m[1]) >= root.nextId || ids.has(value as string)) fail(`id ${String(value)} is not a fresh ${prefix} below nextId`)
    ids.add(value as string)
    return value as string
  }
  validateTvRenewals(root, rest, fail)
  const claimedPilots = new Set<string>()
  for (const pitch of root.pilotPitches ?? []) {
    if (!sameKeys(pitch, ['pitchId', 'offeredWeek', 'expiresWeekExclusive', 'commission', 'pilotSeasonId', ...(Object.hasOwn(pitch, 'outsideRole') ? ['outsideRole'] : [])])) fail('pilot pitch fields')
    id(pitch.pitchId, 'tv-pitch')
    if (!whole(pitch.offeredWeek) || pitch.offeredWeek < 0 || pitch.offeredWeek > week || pitch.expiresWeekExclusive !== pitch.offeredWeek + TV_PITCH_WEEKS) fail('pilot offer dates')
    const c = pitch.commission
    if (!sameKeys(c, ['seriesTitle', 'propertyId', 'adoptionId', 'roster']) || !sameKeys(c.roster, ['writerId', 'directorId', 'craftId', 'cast'])
      || !sameKeys(c.roster.cast, ['lead', 'antagonist', 'support']) || typeof c.seriesTitle !== 'string' || !c.seriesTitle.trim()
      || !resolveTitles(rest).properties.some(row => row.propertyId === c.propertyId) || !rest.technology.adoptions.some(row => row.id === c.adoptionId)) fail('pilot proposal needs an exact title, property, sound chain and roster')
    const people = [c.roster.writerId, c.roster.directorId, c.roster.craftId, c.roster.cast.lead, c.roster.cast.antagonist, c.roster.cast.support]
    if (new Set(people).size !== 6 || people.some(person => !rest.talent.some(row => row.id === person))) fail('pilot proposal names unknown or duplicate people')
    if (pitch.pilotSeasonId !== null) {
      const pilot = root.seasons.find(row => row.seasonId === pitch.pilotSeasonId)
      if (!pilot || pilot.rulesetVersion !== TV_PILOT_RULESET || pilot.propertyId !== c.propertyId || pilot.adoptionId !== c.adoptionId
        || canonical(pilot.roster) !== canonical(outsideRoleRoster(pitch)) || pilot.commitWeek < pitch.offeredWeek || pilot.commitWeek >= pitch.expiresWeekExclusive
        || !root.series.some(row => row.seriesId === pilot.seriesId && row.title === c.seriesTitle) || claimedPilots.has(pitch.pilotSeasonId)) fail('accepted pilot must join exactly once to its offered production')
      claimedPilots.add(pitch.pilotSeasonId)
    }
  }
  // series
  for (const s of root.series) {
    if (!sameKeys(s, SERIES_KEYS)) fail(`series must carry exactly ${SERIES_KEYS.join(', ')}`)
    id(s.seriesId, 'tv-series')
    if (typeof s.title !== 'string' || s.title.trim().length === 0) fail(`series ${s.seriesId} needs a title`)
    if (s.producerStudioId !== player) fail(`series ${s.seriesId} producer must be the player studio`)
    if (!whole(s.createdWeek) || s.createdWeek > week) fail(`series ${s.seriesId} createdWeek is not a past week`)
    if (!Array.isArray(s.seasonIds) || s.seasonIds.length < 1 || s.seasonIds.length > (root.version === 3 ? 3 : 2)
      || s.seasonIds.some(seasonId => !root.seasons.some(row => row.seasonId === seasonId && row.seriesId === s.seriesId))) fail(`series ${s.seriesId} must name its recorded productions`)
    if (s.seasonIds.length === 3 && root.seasons.find(row => row.seasonId === s.seasonIds[2])?.rulesetVersion !== TV_SECOND_SEASON_RULESET)
      fail('third production in a series must be the outside second season')
    if (s.seasonIds.length > 1) {
      const pilot = root.seasons.find(row => row.seasonId === s.seasonIds[0])!
      const first = root.seasons.find(row => row.seasonId === s.seasonIds[1])!
      const pilotGrant = rest.rights.licences.find(row => row.id === pilot.distributionLicenceId)
      if (pilot.rulesetVersion !== TV_PILOT_RULESET || pilot.status !== 'delivered' || pilot.deliveredWeek! > pilot.dueWeek || first.rulesetVersion !== TV_FIRST_SEASON_RULESET
        || !pilotGrant || first.commitWeek < pilotGrant.endWeekExclusive) fail('first order must follow the delivered pilot and its distribution licence')
    }
  }
  // seasons
  const live = root.seasons.filter((s) => s.status === 'live')
  if (live.length > 1) fail('one active season per studio')
  const talentIds = new Set(rest.talent.map((t) => t.id))
  for (const s of root.seasons) {
    // FIX-S13A-1 item 9: the status is read by name before it indexes anything, so a forged status (even an Object
    // prototype key) refuses here, never as a TypeError.
    if (!Object.hasOwn(TERMINAL_KEYS, String(s.status))) fail(`season ${String(s.seasonId)} status ${String(s.status)} is not live, delivered or cancelled`)
    const seasonKeys = [...SEASON_KEYS, ...TERMINAL_KEYS[String(s.status)]!, ...['practice', 'firstAiring', 'episodeSchedule'].filter(key => Object.hasOwn(s, key))]
    if (!sameKeys(s, seasonKeys)) fail(`season must carry exactly ${seasonKeys.join(', ')}`)
    id(s.seasonId, 'tv-season')
    id(s.workId, 'tv-work')
    const series = root.series.find((row) => row.seriesId === s.seriesId)
    if (series === undefined || !series.seasonIds.includes(s.seasonId) || series.propertyId !== s.propertyId) fail(`season ${s.seasonId} names no series that records it`)
    // FIX-S13A-1 item 1: the boundary at C + 20 resolves every live season (delivery or the deadline cancellation), so a
    // season still live at or past its final week (a Sprint 12 save left running past C + 20) is refused by name.
    if (s.status === 'live' && whole(s.finalWeek) && week >= s.finalWeek) fail(`season ${s.seasonId} is live at week ${week}, at or past its final boundary ${s.finalWeek}`)
    const pilot = s.rulesetVersion === TV_PILOT_RULESET
    const first = s.rulesetVersion === TV_FIRST_SEASON_RULESET
    const second = s.rulesetVersion === TV_SECOND_SEASON_RULESET
    const lawfulFormat = s.rulesetVersion === TV_RULESET_VERSION || (root.version >= 2 && (pilot || first)) || (root.version === 3 && second)
    if (!lawfulFormat || (pilot && !claimedPilots.has(s.seasonId)) || (first && series!.seasonIds[1] !== s.seasonId) || (second && series!.seasonIds[2] !== s.seasonId)
      || s.producerStudioId !== player || s.commissionerId !== TV_COMMISSIONER_ID || s.seasonNumber !== (pilot ? 0 : second ? 2 : 1) || s.episodes !== (pilot ? 1 : TUNING.TV_SEASON_EPISODES)) {
      fail(`season ${s.seasonId} parties, ruleset or episode metadata are not the contract's`)
    }
    if (!whole(s.commitWeek) || s.commitWeek > week || ((first || second) ? s.commitWeek < series!.createdWeek : s.commitWeek !== series!.createdWeek)) fail(`season ${s.seasonId} commitWeek is not its series' creation week`)
    // The agreement's terms must be exactly the frozen v1 terms (contract §5; a change is a versioned contract amendment);
    // the season's schedule and licence term then read that exact record.
    const agreement = root.agreements.find((row) => row.agreementId === s.agreementId)
    if (agreement === undefined) fail(`season ${s.seasonId} names no agreement`)
    const terms = validateTerms(agreement!.terms, s.commitWeek, s.rulesetVersion, `agreement ${agreement!.agreementId}`, fail)
    if (s.dueWeek !== terms.dueWeek || s.finalWeek !== terms.finalWeek) fail(`season ${s.seasonId} schedule is not its agreement's frozen due and final weeks`)
    validateGrant(s, rest, terms, fail)
    // people and credits
    const roster = [s.roster.writerId, s.roster.directorId, s.roster.cast.lead, s.roster.cast.antagonist, s.roster.cast.support, s.roster.craftId]
    if (!sameKeys(s.roster, ['cast', 'craftId', 'directorId', 'writerId']) || !sameKeys(s.roster.cast, ['antagonist', 'lead', 'support'])) fail(`season ${s.seasonId} roster shape`)
    if (new Set(roster).size !== 6 || roster.some((t) => !talentIds.has(t))) fail(`season ${s.seasonId} roster must be six distinct known people`)
    const roles = ['writer', 'director', 'lead', 'antagonist', 'support', 'craft']
    if (!Array.isArray(s.credits) || s.credits.length !== 6 || s.credits.some((c, i) => !sameKeys(c, ['contractId', 'role', 'talentId']) || c.role !== roles[i] || c.talentId !== roster[i]
      || !h!.employment.some((row) => row.contractId === c.contractId && row.studioId === player && row.terms.talentId === c.talentId && row.terms.startWeek <= s.commitWeek
        && s.finalWeek <= row.terms.endWeekExclusive))) {
      fail(`season ${s.seasonId} credits must name each roster person's player contract covering [C, C + 20)`)
    }
    const adoption = rest.technology.adoptions.find((a) => a.id === s.adoptionId)
    if (adoption === undefined || adoption.studioId !== player || adoption.technologyId !== 'synchronized-sound' || adoption.postFacilityId === null) fail(`season ${s.seasonId} names no player synchronized-sound adoption`)
    validateWork(s, rest, adoption!.stageFacilityId, adoption!.postFacilityId!, fail)
    validateTerminal(s, rest, fail)
    validateTvPractice(root, s, fail)
    validateTvEpisodeSchedule(rest, s, terms, fail)
    let airingWeek: number | undefined
    if (airingStart >= 0 && root.seasons.indexOf(s) >= airingStart && s.status === 'delivered') {
      const delivered = s.deliveredWeek!
      const through = Math.min(week, delivered + terms.distributionWeeks)
      for (let candidate = delivered; candidate < through; candidate++) {
        if (tvDistributionAvailable(rest, s, terms, candidate)) { airingWeek = candidate; break }
      }
    }
    if (airingWeek === undefined) {
      if (Object.hasOwn(s, 'firstAiring')) fail('only commissioned, delivered and licensed work can record a first airing')
    } else if (canonical(s.firstAiring) !== canonical(sampleTvFirstAiring(rest, s, airingWeek))) {
      fail('first airing, segment audience or performer recognition differs from the licensed exhibition')
    }
    // The admission's own union (review should-fix 5): every other engagement plus the reserved guest weeks in [C, C + 20).
    const engagedElsewhere = assignmentBlockedTalentIds(rest, s.commitWeek, s.finalWeek)
    for (const person of tvEngagedTalentIds({ ...root, seasons: [s] })) {
      if (engagedElsewhere.has(person)) fail(`season ${s.seasonId} engages ${person}, who also holds a production, writing or research assignment or a reserved guest week`)
    }
  }
  validateOutsideRoles(root, rest, fail)
  // agreements and receipts. The reverse television-claims join first: a claim naming no agreement is refused as the
  // fabricated creditor it is, before the forward join measures the agreements' own claims.
  validateTelevisionClaimsName(root, rest, fail)
  for (const a of root.agreements) {
    const agreementKeys = [...AGREEMENT_KEYS, ...(Object.hasOwn(a, 'settlement') ? ['settlement'] : [])]
    if (!sameKeys(a, agreementKeys)) fail(`agreement must carry exactly ${agreementKeys.join(', ')}`)
    id(a.agreementId, 'tv-agreement')
    const season = root.seasons.find((s) => s.seasonId === a.seasonId)
    if (season === undefined || season.agreementId !== a.agreementId) fail(`agreement ${a.agreementId} names no season that records it`)
    validateAgreement(a, season!, root, rest, fail)
  }
  for (const s of root.seasons) if (!root.agreements.some((a) => a.agreementId === s.agreementId)) fail(`season ${s.seasonId} names no agreement`)
  const receiptRows = new Map<string, TvReceipt>()
  for (const r of root.receipts) {
    if (!sameKeys(r, ['receiptId', 'kind', 'week', 'seasonId', 'agreementId', ...(RECEIPT_KEYS[r.kind] ?? ['?'])])) fail(`receipt ${String(r.receiptId)} shape for kind ${String(r.kind)}`)
    id(r.receiptId, 'tv-receipt')
    if (!whole(r.week) || r.week > week) fail(`receipt ${r.receiptId} week is in the future`)
    if (!root.seasons.some((s) => s.seasonId === r.seasonId && s.agreementId === r.agreementId)) fail(`receipt ${r.receiptId} names no season and agreement pair`)
    receiptRows.set(r.receiptId, r)
  }
  // Every television ledger row carries exactly one money receipt's effect, at its sign and week. A tick-written
  // receipt is dated at the boundary T and its row at the advance week T − 1; an action's receipt and row share a week.
  // A settlement payment is a tick cause's (dated T − 1) only when the cancellation transaction itself wrote it.
  const paymentWeek = (r: Extract<TvReceipt, { source: string }>): number =>
    r.source === 'cancellation' && TICK_CANCELLATION_CAUSES.has(root.seasons.find((s) => s.seasonId === r.seasonId)?.cancellation?.cause) ? r.week - 1 : r.week
  const carried = new Set<string>()
  for (const row of tvRows) {
    const r = receiptRows.get(row.note)
    const expected = r === undefined ? null
      : r.kind === 'returnOptionFee' || r.kind === 'returnRoleFee' || r.kind === 'outsideRoleFee' ? {kind: 'tvProductionSpend', amount: -r.amount, week:r.week}
      : r.kind === 'advancePaid' ? { kind: 'tvAdvance', amount: r.amount, week: r.week }
        : r.kind === 'unitCredited' ? { kind: 'tvProductionSpend', amount: -r.amount, week: r.week - 1 }
          : r.kind === 'milestonePaid' || r.kind === 'outsideRoleDeliveryPayment' ? { kind: 'tvMilestonePayment', amount: r.amount, week: r.week - 1 }
            : r.kind === 'advanceRefundPaid' ? { kind: 'tvAdvanceRefund', amount: -r.amount, week: paymentWeek(r) }
              : r.kind === 'cancellationChargePaid' ? { kind: 'tvCancellationCharge', amount: -r.amount, week: paymentWeek(r) } : null
    if (expected === null || carried.has(row.note) || row.kind !== expected.kind || row.amount !== expected.amount || row.week !== expected.week) {
      fail(`ledger row ${row.kind} ${row.amount} (note ${row.note}) does not carry exactly one television receipt's effect`)
    }
    carried.add(row.note)
  }
  for (const r of root.receipts) {
    if ((r.kind === 'outsideRoleFee' || r.kind === 'outsideRoleDeliveryPayment' || r.kind === 'returnOptionFee' || r.kind === 'returnRoleFee' || r.kind === 'advancePaid' || r.kind === 'unitCredited' || r.kind === 'milestonePaid' || r.kind === 'advanceRefundPaid' || r.kind === 'cancellationChargePaid')
      && !carried.has(r.receiptId)) fail(`receipt ${r.receiptId} has no ledger row carrying it`)
  }
  for (const l of tvLicences) if (!root.seasons.some((s) => s.distributionLicenceId === l.id)) fail(`counterparty licence ${l.id} belongs to no season`)
  // No slot has two owners, the television owner included.
  assertNoDoubleBookedResourceSlots(raw as unknown as GameState, (b) => `${label}: television resource slot "${b.key}" is claimed by ${b.held.owner} "${b.held.ownerId}" and ${b.claimed.owner} "${b.claimed.ownerId}"`)
}

/** Key-order-insensitive JSON: exportSave writes sorted keys (stableStringify), so a reloaded record differs in order only. */
const canonical = (value: unknown): string => JSON.stringify(value, (_key, v: unknown) =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : v)

function validateOutsideRoles(root: TelevisionRoot, state: GameState, fail: (rule: string) => never) {
  const payments = root.receipts.filter(row => row.kind === 'outsideRoleFee' || row.kind === 'outsideRoleDeliveryPayment')
  const used = new Set<string>()
  for (const pitch of root.pilotPitches ?? []) {
    if (!Object.hasOwn(pitch, 'outsideRole')) continue
    const deal = pitch.outsideRole!
    if (!sameKeys(deal, ['sourceSeasonId', 'talentId', 'segmentId', 'contractId', 'fee', 'deliveryPremium', 'status', 'decisionWeek'])) {
      fail('outside role terms are incomplete')
    }
    const source = root.seasons.find(season => season.seasonId === deal.sourceSeasonId)
    if (!source?.firstAiring || source.propertyId === pitch.commission.propertyId || source.firstAiring.week >= pitch.offeredWeek ||
      pitch.offeredWeek - source.firstAiring.week > 52 || Object.values(pitch.commission.roster.cast).includes(deal.talentId) ||
      !outsideRoleEvidence(source, deal.talentId, deal.segmentId)) fail('outside role needs a measured performer from a different licensed production')
    const employment = state.hollywood!.employment.find(row => row.contractId === deal.contractId)
    if (!employment || employment.studioId !== state.hollywood!.playerStudioId || employment.terms.talentId !== deal.talentId ||
      employment.terms.startWeek > pitch.offeredWeek || employment.terms.endWeekExclusive <= pitch.offeredWeek ||
      (employment.endedWeek !== null && employment.endedWeek < pitch.offeredWeek)) fail('outside role names no current performer contract at offer')
    const price = outsideRoleFee(employment!.terms.annualSalary)
    if (deal.fee !== price.fee || deal.deliveryPremium !== price.deliveryPremium) fail('outside role payment differs from the signed terms')
    if (deal.status === 'offered') {
      if (deal.decisionWeek !== null || pitch.pilotSeasonId !== null) fail('outside role remains open after decision or order')
    } else if ((deal.status !== 'accepted' && deal.status !== 'declined') || !whole(deal.decisionWeek) ||
      deal.decisionWeek < pitch.offeredWeek || deal.decisionWeek >= pitch.expiresWeekExclusive || deal.decisionWeek > state.market.tick) {
      fail('outside role decision is outside the original offer')
    }
    if (deal.status !== 'accepted') continue
    const pilot = root.seasons.find(season => season.seasonId === pitch.pilotSeasonId)
    if (!pilot || pilot.commitWeek !== deal.decisionWeek || !pilot.credits.some(credit => credit.role === 'support' &&
      credit.talentId === deal.talentId && credit.contractId === deal.contractId)) fail('outside role needs the same signed pilot and performer')
    for (const kind of ['outsideRoleFee', 'outsideRoleDeliveryPayment'] as const) {
      if (kind === 'outsideRoleDeliveryPayment' && pilot!.status !== 'delivered') continue
      const matches = payments.filter(row => row.pitchId === pitch.pitchId && row.kind === kind)
      const row = matches[0]
      if (matches.length !== 1 || !row || row.seasonId !== pilot!.seasonId || row.agreementId !== pilot!.agreementId ||
        row.week !== (kind === 'outsideRoleFee' ? pilot!.commitWeek : pilot!.deliveredWeek) ||
        row.amount !== (kind === 'outsideRoleFee' ? deal.fee : deal.deliveryPremium)) fail('outside role requires its exact dated payment')
      used.add(row!.receiptId)
    }
  }
  if (payments.some(row => !used.has(row.receiptId))) fail('outside role payment lacks an accepted booking or delivery')
}

/** The frozen v1 terms, exactly (contract §5): the producer froze tvTermsFor(C) at acceptance and the record must equal it. */
function validateTerms(t: TvAgreementTerms, commitWeek: number, ruleset: string, label: string, fail: (rule: string) => never): TvAgreementTerms {
  if (canonical(t) !== canonical(tvTermsFor(commitWeek, ruleset))) fail(`${label} terms are not the frozen v1 terms for week ${commitWeek}`)
  return t
}

/** The grant set the season was committed under (contract §3; 19A §3): P16's own records, never a payload. */
function validateGrant(s: TvSeason, rest: GameState, terms: TvAgreementTerms, fail: (rule: string) => never): void {
  const l = rest.rights.licences.find((x) => x.id === s.distributionLicenceId)
  if (l === undefined || l.right !== 'R4' || l.subject.right !== 'R1' || l.subject.propertyId !== s.propertyId || l.scope.use !== 'televisionDistribution' || l.exclusive !== true
    || l.granteeId !== TV_COMMISSIONER_ID || l.grantorId !== s.producerStudioId || l.startWeek !== s.commitWeek || l.endWeekExclusive !== s.finalWeek + terms.distributionWeeks || l.grantedWeek !== s.commitWeek) {
    fail(`season ${s.seasonId} distribution licence ${s.distributionLicenceId} is not the commissioner's exclusive term over [C, final week + distribution weeks) granted by the producer`)
  }
  // The producer held the property's R1 title when P16 minted the licence, and is its grantor (review blocking 4).
  // No NaN fallback (FIX-3, review note 6): a NaN order would quietly read the holder at the end of week C.
  const orderDigits = /-(\d+)$/.exec(l!.transactionId)?.[1]
  if (orderDigits === undefined) fail(`season ${s.seasonId} distribution licence transaction ${String(l!.transactionId)} carries no write order`)
  const order = Number(orderDigits)
  if (holderBeforeWrite(resolveTitles(rest), { right: 'R1', propertyId: s.propertyId }, s.commitWeek, order) !== s.producerStudioId) {
    fail(`season ${s.seasonId} producer did not hold R1 over ${s.propertyId} when the distribution licence was granted at week ${s.commitWeek}`)
  }
  const auth = s.productionAuthority
  if (!sameKeys(auth, ['licenceId', 'via']) || (auth.via === 'title') !== (auth.licenceId === null) || (auth.via !== 'title' && auth.via !== 'licence')) fail(`season ${s.seasonId} production authority shape`)
  // Admission's own licence test (review note 13). The branch is unreachable at this checkpoint: the distribution grant
  // requires the producer to hold the title, and a holder answers through `via: 'title'`.
  if (auth.via === 'licence') {
    const held = rest.rights.licences.find((x) => x.id === auth.licenceId)
    if (held === undefined || held.granteeId !== s.producerStudioId || held.right !== 'R4' || held.scope.use !== 'televisionProduction'
      || held.subject.right !== 'R1' || held.subject.propertyId !== s.propertyId || held.startWeek > s.commitWeek || held.endWeekExclusive <= s.finalWeek) {
      fail(`season ${s.seasonId} production licence ${String(auth.licenceId)} does not cover the producer's television production over [C, C + 20]`)
    }
  }
}

function validateWork(s: TvSeason, rest: GameState, stageId: string, postId: string, fail: (rule: string) => never): void {
  const w = s.work
  if (!sameKeys(w, WORK_KEYS) || !(TV_WORK_BLOCK_ORDER as readonly string[]).includes(w.block)) fail(`season ${s.seasonId} work shape`)
  const block = tvBlockDefinition(w.block, s.rulesetVersion)
  if (!whole(w.blockCredited) || w.blockCredited < 0 || w.blockCredited > block.units || w.creditedUnits !== tvUnitsThrough(w.block, w.blockCredited, s.rulesetVersion)) fail(`season ${s.seasonId} credited units disagree with the block table`)
  const complete = w.creditedUnits === tvWorkUnits(s.rulesetVersion)
  if (!complete && w.blockCredited === block.units) fail(`season ${s.seasonId} completed block ${w.block} did not move on`)
  if ((w.creditedUnits === 0) !== (w.lastCreditedWeek === null) || (w.lastCreditedWeek !== null && (!whole(w.lastCreditedWeek) || w.lastCreditedWeek > rest.market.tick
    || w.lastCreditedWeek < s.commitWeek + w.creditedUnits))) fail(`season ${s.seasonId} last credited week`)
  if ((s.writerReleasedWeek === null) !== (w.block === 'scripts')) fail(`season ${s.seasonId} writer release disagrees with the scripts block`)
  if (w.stall !== null && (typeof w.stall !== 'object' || typeof (w.stall as { kind?: unknown }).kind !== 'string')) fail(`season ${s.seasonId} stall shape`)
  const allowed = complete || s.status !== 'live' ? [] : block.capabilities
  const facilities = new Map(rest.operations.facilities.map((f) => [f.id, f]))
  for (const r of s.reservations) {
    const f = facilities.get(r.facilityId)
    if (!sameKeys(r, ['capability', 'facilityId', 'slot']) || f === undefined || f.capability !== r.capability || !whole(r.slot) || r.slot < 0 || r.slot >= f.capacity
      || !allowed.includes(r.capability) || s.reservations.filter((x) => x.capability === r.capability).length !== 1) fail(`season ${s.seasonId} reservation ${r.facilityId}:${r.slot} is not a held slot of its block`)
    if ((r.capability === 'soundstage' && r.facilityId !== stageId) || (r.capability === 'post' && r.facilityId !== postId)) fail(`season ${s.seasonId} holds ${r.capability} off its sound chain`)
  }
  const stage = s.reservations.find((r) => r.capability === 'soundstage')
  if (stage !== undefined && (s.setId === null || !rest.sets.some((set) => set.id === s.setId && set.mountedOn === stage.facilityId))) fail(`season ${s.seasonId} holds a stage without the set standing on it`)
  if (s.setId !== null && tvWorkBlocks(s.rulesetVersion).findIndex((b) => b.block === w.block) < 2) fail(`season ${s.seasonId} bound a set before rehearsal`)
  if (s.status === 'live' && (stage === undefined) !== (w.stageHeldSinceWeek === null) && !(stage === undefined && w.stageHeldSinceWeek !== null && (w.block === 'post' || complete))) fail(`season ${s.seasonId} stage tenure`)
}

/** Contract §6-§7: a terminal season's own leaf, its boundary and its release of every slot. */
function validateTerminal(s: TvSeason, rest: GameState, fail: (rule: string) => never): void {
  const week = rest.market.tick
  const last = s.work.lastCreditedWeek
  if (s.status === 'delivered') {
    const d = s.deliveredWeek
    if (!whole(d) || s.work.creditedUnits !== tvWorkUnits(s.rulesetVersion) || last === null || d < last || d > s.finalWeek || d > week) {
      fail(`season ${s.seasonId} delivered week ${String(d)} is not a boundary in [its twelfth unit, C + 20] at or before week ${week}`)
    }
  }
  if (s.status === 'cancelled') {
    const c = s.cancellation
    if (!sameKeys(c, ['cause', 'week']) || !whole(c!.week) || c!.week < s.commitWeek || c!.week > week || (last !== null && c!.week < last)) fail(`season ${s.seasonId} cancellation shape or week`)
    // The deadline cancels AT the final boundary; the producer's action, the closure and the tick's authority-loss
    // cancellations ('rights', 'participant': contract §7) all precede it.
    // The tick writes 'rights' and 'participant' at a boundary T = week + 1 ≥ C + 1 (review FIX-1 item 7), never at C.
    const onBoundary = c!.cause === 'deadline' ? c!.week === s.finalWeek
      : c!.cause === 'rights' || c!.cause === 'participant' ? c!.week > s.commitWeek && c!.week < s.finalWeek
      : (c!.cause === 'producer' || c!.cause === 'closure') && c!.week < s.finalWeek
    if (!onBoundary) fail(`season ${s.seasonId} cancellation cause ${String(c!.cause)} at week ${c!.week} disagrees with its final boundary ${s.finalWeek}`)
  }
  if (s.status !== 'live' && (s.reservations.length > 0 || s.work.stall !== null)) fail(`season ${s.seasonId} is ${s.status} but still holds a slot or a stall`)
}

function validateAgreement(a: TvAgreement, s: TvSeason, root: TelevisionRoot, rest: GameState, fail: (rule: string) => never): void {
  if (a.studioId !== s.producerStudioId || a.commissionerId !== TV_COMMISSIONER_ID || a.rulesetVersion !== s.rulesetVersion) fail(`agreement ${a.agreementId} parties`)
  // The terms themselves were proved (structure and arithmetic) with their season; the replay below reads them.
  // Milestones replay from the work: scripts after unit 3, picture lock after unit 9; each pays max(0, E − P).
  // Delivery is earned only by a delivered season, at its delivered week, less the frozen late reduction (contract §5).
  const reached: TvMilestoneKind[] = [...(s.work.creditedUnits >= tvUnitsThrough('preparation', 0, s.rulesetVersion) ? ['scripts' as const] : []),
    ...(s.work.creditedUnits >= tvUnitsThrough('post', 0, s.rulesetVersion) ? ['pictureLock' as const] : []), ...(s.status === 'delivered' ? ['delivery' as const] : [])]
  const lateWeeks = s.status === 'delivered' ? Math.max(0, s.deliveredWeek! - a.terms.dueWeek) : 0
  const reduction = Math.min(a.terms.lateDeductionMax, a.terms.lateDeductionPerWeek * lateWeeks)
  const milestoneEarned = (kind: TvMilestoneKind): number => kind === 'delivery' ? a.terms.milestones.delivery - reduction : a.terms.milestones[kind]
  let earned = 0
  let received = a.terms.advance
  if (!Array.isArray(a.milestones) || a.milestones.length !== reached.length) fail(`agreement ${a.agreementId} milestones disagree with the credited work`)
  for (const [i, m] of a.milestones.entries()) {
    const kind = reached[i]!
    earned += milestoneEarned(kind)
    const pay = Math.max(0, earned - received)
    received += pay
    if (!sameKeys(m, ['earned', 'kind', 'paid', 'week']) || m.kind !== kind || m.earned !== milestoneEarned(kind) || m.paid !== pay
      || (kind === 'delivery' && m.week !== s.deliveredWeek)) fail(`agreement ${a.agreementId} milestone ${String(m.kind)} does not replay`)
    const earnedReceipt = root.receipts.filter((r) => r.kind === 'milestoneEarned' && r.agreementId === a.agreementId && r.milestone === kind && r.amount === m.earned && r.week === m.week)
    const paidReceipt = root.receipts.filter((r) => r.kind === 'milestonePaid' && r.agreementId === a.agreementId && r.milestone === kind && r.amount === m.paid && r.week === m.week)
    if (earnedReceipt.length !== 1 || paidReceipt.length !== (pay > 0 ? 1 : 0)) fail(`agreement ${a.agreementId} milestone ${kind} receipts`)
  }
  if (a.earned !== earned || a.received !== received) fail(`agreement ${a.agreementId} E/P (${a.earned}/${a.received}) do not replay (${earned}/${received})`)
  const mine = root.receipts.filter((r) => r.agreementId === a.agreementId)
  const count = (kind: TvReceipt['kind']): number => mine.filter((r) => r.kind === kind).length
  if (count('commissioned') !== 1 || count('advancePaid') !== 1 || count('milestoneEarned') !== reached.length || count('milestonePaid') !== a.milestones.filter((m) => m.paid > 0).length) fail(`agreement ${a.agreementId} receipt counts`)
  const advance = mine.find((r) => r.kind === 'advancePaid')
  if (advance?.kind !== 'advancePaid' || advance.amount !== a.terms.advance || advance.week !== s.commitWeek) fail(`agreement ${a.agreementId} advance receipt`)
  const commissioned = mine.find((r) => r.kind === 'commissioned')
  if (commissioned?.kind !== 'commissioned' || commissioned.week !== s.commitWeek || commissioned.seriesId !== s.seriesId || commissioned.distributionLicenceId !== s.distributionLicenceId) fail(`agreement ${a.agreementId} commission receipt`)
  const units = mine.filter((r): r is Extract<TvReceipt, { kind: 'unitCredited' }> => r.kind === 'unitCredited')
  if (units.length !== s.work.creditedUnits || units.some((r, i) => r.creditedUnits !== i + 1 || r.amount !== a.terms.unitSpend || r.week <= s.commitWeek
    || (i > 0 && r.week <= units[i - 1]!.week) || r.block !== tvWorkBlocks(s.rulesetVersion).find((b) => tvUnitsThrough(b.block, b.units, s.rulesetVersion) >= i + 1)!.block)) {
    fail(`agreement ${a.agreementId} unit receipts do not replay one paid unit per advance in block order`)
  }
  const completedBlocks = tvWorkBlocks(s.rulesetVersion).filter((b) => s.work.creditedUnits >= tvUnitsThrough(b.block, b.units, s.rulesetVersion)).map((b) => b.block)
  const blockReceipts = mine.filter((r) => r.kind === 'blockCompleted').map((r) => (r as Extract<TvReceipt, { kind: 'blockCompleted' }>).block)
  if (blockReceipts.join() !== completedBlocks.join()) fail(`agreement ${a.agreementId} block receipts`)
  const writer = mine.filter((r) => r.kind === 'writerReleased')
  if (writer.length !== (s.writerReleasedWeek === null ? 0 : 1) || (writer[0] !== undefined && (writer[0].week !== s.writerReleasedWeek || (writer[0] as { talentId: string }).talentId !== s.roster.writerId))) fail(`agreement ${a.agreementId} writer release receipt`)
  validateDeliveryReceipts(a, s, mine, lateWeeks, reduction, rest.market.tick, fail)
  validateSettlement(a, s, mine, rest, fail)
}

/** closure/v2 (ASTRA Sprint 23): the reverse join. Every television claim of every closure names a cancelled agreement of
 * that closure's producer; the forward join (validateSettlement) proves its figures. A claim naming no such agreement
 * is a fabricated creditor and is refused by name. */
function validateTelevisionClaimsName(root: TelevisionRoot, rest: GameState, fail: (rule: string) => never): void {
  for (const claim of rest.studioClosure.claims) {
    if (claim.kind === 'employment') continue
    const closure = rest.studioClosure.closures.find((x) => x.closureId === claim.closureId)
    const agreement = root.agreements.find((a) => a.agreementId === claim.sourceContractId)
    if (closure === undefined || agreement === undefined || agreement.studioId !== closure.studioId || agreement.settlement === undefined || closure.lawVersion === 'closure/v1') {
      fail(`claim ${claim.claimId} (${claim.kind}) names no cancelled television agreement of its closure's producer under a law that publishes television claims`)
    }
  }
}

/** The delivered receipt, the late reduction's own noncash receipt, and the distribution expiry at delivered + 52. */
function validateDeliveryReceipts(a: TvAgreement, s: TvSeason, mine: TvReceipt[], lateWeeks: number, reduction: number, week: number, fail: (rule: string) => never): void {
  const delivered = mine.filter((r): r is Extract<TvReceipt, { kind: 'delivered' }> => r.kind === 'delivered')
  const reductions = mine.filter((r): r is Extract<TvReceipt, { kind: 'deliveryReduction' }> => r.kind === 'deliveryReduction')
  const expired = mine.filter((r) => r.kind === 'distributionExpired')
  if (s.status !== 'delivered') {
    if (delivered.length + reductions.length + expired.length > 0) fail(`agreement ${a.agreementId} carries delivery receipts for a ${s.status} season`)
    return
  }
  if (delivered.length !== 1 || delivered[0]!.week !== s.deliveredWeek || delivered[0]!.lateWeeks !== lateWeeks) fail(`agreement ${a.agreementId} delivery receipt`)
  if (reductions.length !== (reduction > 0 ? 1 : 0) || (reductions[0] !== undefined && (reductions[0].amount !== reduction || reductions[0].week !== s.deliveredWeek))) {
    fail(`agreement ${a.agreementId} late reduction receipt (expected ${reduction} for ${lateWeeks} late weeks)`)
  }
  const end = s.deliveredWeek! + a.terms.distributionWeeks
  if (expired.length !== (week >= end ? 1 : 0) || (expired[0] !== undefined && expired[0].week !== end)) fail(`agreement ${a.agreementId} distribution expiry receipt (window ends at week ${end})`)
}

/**
 * Contract §7: a cancelled agreement freezes U0 = P − E and K at its cancellation week; every payment is replayed in
 * receipt order (refund first, then charge; the cancellation's own payments at its week, later ones by action), and a
 * closure-published agreement pays nothing and names an actual closure of its studio at that week.
 */
function validateSettlement(a: TvAgreement, s: TvSeason, mine: TvReceipt[], rest: GameState, fail: (rule: string) => never): void {
  const cancelledReceipts = mine.filter((r): r is Extract<TvReceipt, { kind: 'cancelled' }> => r.kind === 'cancelled')
  const payments = mine.filter((r): r is Extract<TvReceipt, { kind: 'advanceRefundPaid' | 'cancellationChargePaid' }> => r.kind === 'advanceRefundPaid' || r.kind === 'cancellationChargePaid')
  const st = a.settlement
  if (s.status !== 'cancelled') {
    if (st !== undefined || cancelledReceipts.length + payments.length > 0) fail(`agreement ${a.agreementId} carries a settlement for a ${s.status} season`)
    return
  }
  const c = s.cancellation!
  if (!sameKeys(st, SETTLEMENT_KEYS)) fail(`agreement ${a.agreementId} settlement must carry exactly ${SETTLEMENT_KEYS.join(', ')}`)
  if (st!.week !== c.week || st!.refundDue !== a.received - a.earned || st!.chargeDue !== a.terms.cancellationCharge) {
    fail(`agreement ${a.agreementId} settlement does not freeze U0 = P − E (${a.received - a.earned}) and K (${a.terms.cancellationCharge}) at week ${c.week}`)
  }
  if ((c.cause === 'closure') !== (st!.closureId !== null)) fail(`agreement ${a.agreementId} closure id disagrees with cancellation cause ${c.cause}`)
  if (st!.closureId !== null && !rest.studioClosure.closures.some((x) => x.closureId === st!.closureId && x.studioId === s.producerStudioId && x.closureWeek === c.week)) {
    fail(`agreement ${a.agreementId} names closure ${st!.closureId}, which is not ${s.producerStudioId}'s closure at week ${c.week}`)
  }
  // closure/v2 (ASTRA Sprint 23, decision B): once the producer has closed under a law that publishes television
  // claims, each still-outstanding part of this cancelled agreement (published at the closure, or cancelled earlier
  // while operating) is exactly one claim: original = the frozen figure less what was paid before the closure, paid =
  // what the estate paid at the closure week. Under closure/v1 (or an operating producer) there is no television claim
  // and no estate payment. The closure root's own validator runs on predecessor-era views without this root, so the
  // join is proven here, in both directions (the reverse direction below the agreements loop). The law table lives in
  // studioClosure.ts, which this leaf must not import: closure/v1 is the one law without television claims.
  const producerClosure = rest.studioClosure.closures.find((x) => x.studioId === s.producerStudioId)
  const estateLaw = producerClosure !== undefined && producerClosure.lawVersion !== 'closure/v1'
  if (st!.closureId !== null && producerClosure?.closureId !== st!.closureId) fail(`agreement ${a.agreementId} names closure ${st!.closureId}, which is not its producer's closure`)
  const estatePaid = (kind: string): number => payments.filter((p) => p.kind === kind && p.source === 'estate').reduce((sum, p) => sum + p.amount, 0)
  const beforeClosure = (kind: string): number => payments.filter((p) => p.kind === kind && p.source !== 'estate').reduce((sum, p) => sum + p.amount, 0)
  const cancelled = cancelledReceipts[0]
  if (cancelledReceipts.length !== 1 || cancelled!.week !== c.week || cancelled!.cause !== c.cause || cancelled!.refundDue !== st!.refundDue || cancelled!.chargeDue !== st!.chargeDue) {
    fail(`agreement ${a.agreementId} cancellation receipt`)
  }
  let refund = 0
  let charge = 0
  let settlementSeen = false
  const atCancellation = new Set<string>()
  for (const p of payments) {
    // closure/v2 (ASTRA Sprint 23): an estate payment exists only under a closure/v2 closure of the producer, at its
    // closure week, on an agreement published to it or cancelled earlier while operating; a closure-published agreement
    // takes no other payment (closure/v1 publishes none at all).
    const estateOk = estateLaw && p.source === 'estate' && p.week === producerClosure!.closureWeek && p.week >= c.week
    const sourceOk = st!.closureId !== null ? estateOk
      : p.source === 'estate' ? estateOk
        : p.source === 'cancellation' ? !settlementSeen && p.week === c.week : p.source === 'settlement' && p.week >= c.week && (producerClosure === undefined || p.week <= producerClosure.closureWeek)
    if (p.source === 'settlement') settlementSeen = true
    if (!whole(p.amount) || p.amount <= 0 || !sourceOk) fail(`agreement ${a.agreementId} payment ${p.receiptId} amount, source or week`)
    // FIX-S13A-1 item 10: the cancellation transaction writes at most one refund and one charge payment.
    if (p.source === 'cancellation') {
      if (atCancellation.has(p.kind)) fail(`agreement ${a.agreementId} records a second cancellation-time ${p.kind} payment (${p.receiptId})`)
      atCancellation.add(p.kind)
    }
    if (p.kind === 'advanceRefundPaid') {
      refund += p.amount
      if (refund > st!.refundDue) fail(`agreement ${a.agreementId} payment ${p.receiptId} pays more than the frozen advance refund U0 (${st!.refundDue})`)
    } else {
      if (refund !== st!.refundDue) fail(`agreement ${a.agreementId} paid the cancellation charge before the advance refund (${p.receiptId})`)
      charge += p.amount
      if (charge > st!.chargeDue) fail(`agreement ${a.agreementId} payment ${p.receiptId} pays more than the frozen cancellation charge K (${st!.chargeDue})`)
    }
  }
  if (refund !== st!.refundPaid || charge !== st!.chargePaid || refund > st!.refundDue || charge > st!.chargeDue) {
    fail(`agreement ${a.agreementId} settlement paid ${st!.refundPaid}/${st!.chargePaid} does not replay its receipts (${refund}/${charge})`)
  }
  // The claims join, after the payments are proven (so a bad payment is refused as a payment first).
  const tvClaims = producerClosure === undefined ? [] : rest.studioClosure.claims.filter((cl) => cl.closureId === producerClosure.closureId && cl.kind !== 'employment' && cl.sourceContractId === a.agreementId)
  if (!estateLaw) {
    if (tvClaims.length > 0) fail(`agreement ${a.agreementId} has television claims although its producer's closure law publishes none`)
    if (estatePaid('advanceRefundPaid') + estatePaid('cancellationChargePaid') > 0) fail(`agreement ${a.agreementId} carries an estate payment without a closure/v2 closure of its producer`)
  } else {
    for (const [kind, receipt, due] of [['tvRefund', 'advanceRefundPaid', st!.refundDue], ['tvCharge', 'cancellationChargePaid', st!.chargeDue]] as const) {
      const outstandingAtClosure = due - beforeClosure(receipt)
      const claim = tvClaims.filter((cl) => cl.kind === kind)
      if (claim.length !== (outstandingAtClosure > 0 ? 1 : 0)) fail(`agreement ${a.agreementId} has ${claim.length} ${kind} claims for an outstanding ${outstandingAtClosure} at its producer's closure`)
      if (claim.length === 1 && (claim[0]!.original !== outstandingAtClosure || claim[0]!.paid !== estatePaid(receipt) || claim[0]!.claimantTalentId !== a.commissionerId)) {
        fail(`agreement ${a.agreementId} ${kind} claim ${claim[0]!.claimId} does not carry the outstanding ${outstandingAtClosure} and the estate's ${estatePaid(receipt)} to the commissioner`)
      }
    }
  }
}
