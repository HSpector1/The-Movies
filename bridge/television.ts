import { tvOutsideRolePreview } from '../src/core/tvOutsideRole.js'
import { episodeScheduleBoard } from './television-episode-schedule.ts'
import { tvFirstAiring } from '../src/core/tvAiring.js'
/** P18 Sprint 13 slice B (projection 68): the limited-series season on the Bridge. Every figure, refusal and verdict is
 * the core's own: the quote is `tvCommissionPreview` (the same admission the action runs), the view is `tvView`, and the
 * commit, cancel and settle verbs are the core `commissionTvSeason`, `cancelTvSeason` and `settleTvObligations` actions,
 * which revalidate everything at commit. Rivals produce no seasons; the view is the player's own record. */
import { renewalIntents, renewalPageRows } from './television-renewals.ts'
import { applyActions } from '../src/core/actions.js'
import { tvCommissionPreview, type TvCommissionPreview } from '../src/core/tvCommission.js'
import { firstTvSeasonPreview, tvPilotOffers, tvPilotPickupLabel, tvPilotPreview } from '../src/core/tvPilot.js'
import { secondTvSeasonPreview, tvRenewalConditionLabel } from '../src/core/tvRenewal.js'
import { tvCommissionChoices, tvView, TV_BLOCK_LABEL } from '../src/core/tvView.js'
import type { CommissionTvSeasonRequest } from '../src/core/tvTypes.js'
import type { Action, GameState } from '../src/core/types.js'
import type { AvailableIntent } from './protocol.ts'
import type { BridgeSecondTvSeasonDraftPayload, BridgeFirstTvSeasonDraftPayload, BridgeTvCommissionDraftPayload, BridgeTvCommissionQuoteSnapshot } from './schema/bridge-schema.ts'
import type { TelevisionPage } from './schema/industry-schema.ts'

type TvImmediateKind = 'cancelTvSeason' | 'settleTvObligations' | 'acceptTvPilot' | 'acceptTvOutsideRole' | 'declineTvOutsideRole' | 'acceptTvReturnCounter' | 'waiveTvReturn' | 'declineTvRenewal'
export type TvIntentSpec = {
  targetId: string
  kind: TvImmediateKind
  label: string
  detail: string
  action: Extract<Action, { kind: TvImmediateKind }>
}
export type TvIntent = { spec: TvIntentSpec; option: AvailableIntent }

const money = (n: number): string => `$${Math.round(n).toLocaleString('en-US')}`

/** The closed draft, field by field: no extra payload key reaches the core. */
export function tvCommissionDraftCopy(draft: BridgeTvCommissionDraftPayload): CommissionTvSeasonRequest {
  return { seriesTitle: draft.seriesTitle, propertyId: draft.propertyId, adoptionId: draft.adoptionId,
    roster: { writerId: draft.roster.writerId, directorId: draft.roster.directorId, craftId: draft.roster.craftId,
      cast: { lead: draft.roster.cast.lead, antagonist: draft.roster.cast.antagonist, support: draft.roster.cast.support } } }
}

export function firstSeasonDraftCopy(draft: BridgeFirstTvSeasonDraftPayload): BridgeFirstTvSeasonDraftPayload {
  return { pilotSeasonId: draft.pilotSeasonId, roster: { ...draft.roster, cast: { ...draft.roster.cast } } }
}

export function secondSeasonDraftCopy(draft: BridgeSecondTvSeasonDraftPayload): BridgeSecondTvSeasonDraftPayload {
  return { firstSeasonId: draft.firstSeasonId, roster: { ...draft.roster, cast: { ...draft.roster.cast } } }
}

export type TvQuoteAction = Extract<Action, { kind: 'commissionTvSeason' | 'pitchTvPilot' | 'orderFirstTvSeason' | 'orderSecondTvSeason' }>

export function tvQuoteApply(current: GameState, action: TvQuoteAction) {
  try { return { ok: true as const, next: applyActions(current, [action]) } }
  catch (error) { return { ok: false as const, error: (error as Error).message } }
}

export function tvQuoteSnapshot(state: GameState, action: TvQuoteAction, intentId: string): BridgeTvCommissionQuoteSnapshot {
  let preview: TvCommissionPreview
  let commitLabel: string
  let additionalTerms: Partial<BridgeTvCommissionQuoteSnapshot> = {}
  switch (action.kind) {
    case 'commissionTvSeason':
      preview = tvCommissionPreview(state, action.commission)
      commitLabel = 'Commission this television season'
      break
    case 'pitchTvPilot':
      preview = tvPilotPreview(state, action.commission)
      commitLabel = 'Pitch this pilot to the outlet'
      break
    case 'orderFirstTvSeason':
      preview = firstTvSeasonPreview(state, action.pilotSeasonId, action.roster)
      commitLabel = 'Accept the first-season order'
      additionalTerms = { renewalConditionLabel: tvRenewalConditionLabel(preview.terms.dueWeek) }
      break
    case 'orderSecondTvSeason': {
      const renewal = secondTvSeasonPreview(state, action.firstSeasonId, action.roster)
      preview = renewal
      additionalTerms = { secondSeasonDraft: secondSeasonDraftCopy(action), castFees: renewal.castFees, totalRequired: renewal.totalRequired }
      commitLabel = 'Order Season 2 and pay the agreed cast fees'
      break
    }
  }
  const ok = preview.refusal === null
  const { firstSeasonCondition, ...terms } = preview.terms
  const pickupLabel = firstSeasonCondition ? tvPilotPickupLabel(preview.terms) : null
  return {
    intentId, kind: action.kind, commitLabel, startsNow: ok && action.kind !== 'pitchTvPilot', queues: false, queueNote: null,
    ok, refusalReason: preview.refusal, commitWeek: preview.commitWeek, quote: { ...preview.quote },
    terms: { ...terms, milestones: { ...terms.milestones } },
    commissionerLicenceConsideration: preview.commissionerLicenceConsideration,
    distributionLicenceEndWeekExclusive: preview.distributionLicenceEndWeekExclusive,
    ...additionalTerms,
    ...(pickupLabel ? { pilotPickupLabel: pickupLabel } : {}),
  }
}

/** One cancel verb per live season, and one settle verb per agreement that owes and still belongs to the operating studio. */
export function tvIntentSpecs(state: GameState): TvIntentSpec[] {
  const specs: TvIntentSpec[] = []
  for (const row of tvView(state).seasons) {
    if (row.cancelPreview !== null) {
      const c = row.cancelPreview
      specs.push({ targetId: row.seasonId, kind: 'cancelTvSeason', label: `Cancel the ${row.seriesTitle} season`,
        detail: `Freezes the unearned advance ${money(c.refundDue)} and the ${money(c.chargeDue)} cancellation charge; pays ${money(c.refundPaidNow)} back and `
          + `${money(c.chargePaidNow)} of the charge from cash now and leaves ${money(c.owedAfter)} owed. Completed work and earned fees stay.`,
        action: { kind: 'cancelTvSeason', seasonId: row.seasonId } })
    }
    if (row.settlePreview !== null && row.settlePreview.payableNow > 0) {
      const s = row.settlePreview
      specs.push({ targetId: row.seasonId, kind: 'settleTvObligations', label: `Settle ${money(s.payableNow)} of the ${money(s.outstanding)} owed on ${row.seriesTitle}`,
        detail: 'Pays the advance refund first, then the cancellation charge. No interest, refinancing or forgiveness.',
        action: { kind: 'settleTvObligations', agreementId: row.agreement.agreementId, expectedRemaining: s.outstanding, amount: s.payableNow } })
    }
  }
  const pending = state.television?.pilotPitches?.some(p => p.pilotSeasonId === null && p.expiresWeekExclusive > state.market.tick)
  for (const offer of pending ? tvPilotOffers(state).pitches : []) {
    if (offer.status !== 'offered') continue
    const outside = tvOutsideRolePreview(state, offer.pitchId)
    if (outside?.status === 'offered') {
      if (!outside.refusal && outside.requiredCash !== null) specs.push({
        targetId: offer.pitchId, kind: 'acceptTvOutsideRole', label: `Cast ${outside.name} in support and accept ${offer.title}`,
        detail: `Sign the pilot and pay ${outside.name} ${money(outside.fee)} now. Cash required including the pilot reserve: ${money(outside.requiredCash)}. The outlet adds ${money(outside.deliveryPremium)} on delivery.`,
        action: { kind: 'acceptTvOutsideRole', pitchId: offer.pitchId, talentId: outside.talentId, expectedFee: outside.fee },
      })
      specs.push({
        targetId: offer.pitchId, kind: 'declineTvOutsideRole', label: `Pass on ${outside.name} for ${offer.title}`,
        detail: 'Keep the original pilot offer open with its six named people. No performer fee is paid.',
        action: { kind: 'declineTvOutsideRole', pitchId: offer.pitchId },
      })
    }
    if (offer.refusal !== null) continue
    specs.push({
      targetId: offer.pitchId, kind: 'acceptTvPilot', label: 'Accept the pilot for ' + offer.title,
      detail: 'Book the six people named in the offer. The outlet advances ' + money(offer.terms.advance)
        + ' against a fee of ' + money(offer.terms.fee) + '. ' + (tvPilotPickupLabel(offer.terms) ?? '')
        + (outside?.status === 'offered' ? ` This passes on the paid alternative for ${outside.name}.` : ''),
      action: { kind: 'acceptTvPilot', pitchId: offer.pitchId },
    })
  }
  return specs.concat(renewalIntents(state))
}

export function televisionPage(state: GameState, targetId: string | null, page: number, pageSize: number, intents: readonly TvIntent[]): { television: TelevisionPage; totalRows: number; pageCount: number } {
  if (targetId !== null) throw new Error('The television view requires a null targetId.')
  if (state.hollywood === null) throw new Error('The television view requires an established player studio.')
  const view = tvView(state)
  const offers = tvPilotOffers(state)
  const totalRows = Math.max(view.seasons.length, offers.pitches.length, offers.firstSeasons.length)
  const pageCount = Math.ceil(totalRows / pageSize)
  const start = page * pageSize
  const end = start + pageSize
  if (page > 0 && page >= pageCount) throw new Error('That television page is outside this record.')
  const option = (targetId: string, kind: TvIntentSpec['kind']): AvailableIntent | null =>
    intents.find((intent) => intent.spec.targetId === targetId && intent.spec.kind === kind)?.option ?? null
  const seasons = view.seasons.slice(start, end).map((row) => {
    const episodeSchedule = episodeScheduleBoard(state, row.seasonId)
    const airing = tvFirstAiring(state.television, row.seasonId)
    return {
      ...(episodeSchedule ? { episodeSchedule } : {}),
      ...(airing ? { firstAiring: {
        week: airing.week, workId: airing.workId, licenceId: airing.licenceId,
        segments: airing.segments.map(({ segmentId, panel, watched, liked }) => ({ segmentId, panel, watched, liked })),
      } } : {}),
      workLabel: row.workLabel, seasonId: row.seasonId, seriesId: row.seriesId, seriesTitle: row.seriesTitle, propertyId: row.propertyId, status: row.status,
      block: row.block, blockLabel: TV_BLOCK_LABEL[row.block], creditedUnits: row.creditedUnits, totalUnits: row.totalUnits, stall: row.stall,
      commitWeek: row.commitWeek, dueWeek: row.dueWeek, finalWeek: row.finalWeek, deliveredWeek: row.deliveredWeek,
      cancellation: row.cancellation === null ? null : { ...row.cancellation },
      nextMilestone: row.nextMilestone === null ? null : { ...row.nextMilestone },
      agreement: { ...row.agreement, settlement: row.agreement.settlement === null ? null : { ...row.agreement.settlement } },
      distribution: { ...row.distribution },
      cancelPreview: row.cancelPreview === null ? null : { ...row.cancelPreview },
      settlePreview: row.settlePreview === null ? null : { ...row.settlePreview },
      cancelIntent: option(row.seasonId, 'cancelTvSeason'), settleIntent: option(row.seasonId, 'settleTvObligations'),
    }
  })
  const pilotOffers = offers.pitches.slice(start, end).map(offer => {
    const { firstSeasonCondition, ...terms } = offer.terms
    const outside = tvOutsideRolePreview(state, offer.pitchId)
    return {
      ...(outside ? { outsideRole: {
        talentId: outside.talentId, name: outside.name, slot: outside.slot, sourceSeasonId: outside.sourceSeasonId,
        sourceTitle: outside.sourceTitle, sourceWorkId: outside.sourceWorkId, airedWeek: outside.airedWeek,
        evidence: { ...outside.evidence }, fee: outside.fee, deliveryPremium: outside.deliveryPremium,
        earnedPremium: outside.earnedPremium, requiredCash: outside.requiredCash, status: outside.status,
        decisionWeek: outside.decisionWeek, fromWeek: outside.fromWeek, throughWeekExclusive: outside.throughWeekExclusive,
        refusal: outside.refusal, acceptIntent: option(offer.pitchId, 'acceptTvOutsideRole'),
        declineIntent: option(offer.pitchId, 'declineTvOutsideRole'),
      } } : {}),
      pitchId: offer.pitchId, status: offer.status, offeredWeek: offer.offeredWeek,
      expiresWeekExclusive: offer.expiresWeekExclusive, pilotSeasonId: offer.pilotSeasonId,
      commission: offer.commission, terms, requiredCash: offer.preview.quote.required,
      pickupLabel: firstSeasonCondition ? tvPilotPickupLabel(offer.terms) : null,
      refusal: offer.refusal, acceptIntent: option(offer.pitchId, 'acceptTvPilot'),
    }
  })
  return { totalRows, pageCount, television: {
    renewals: renewalPageRows(state, start, end, option),
    pilotOffers, firstSeasons: offers.firstSeasons.slice(start, end), pilotChoices: tvCommissionChoices(state, 'pilot'),
    title: 'Television',
    notice: 'Review outside pilot offers, season orders and signed agreements. The outlet pays as work is delivered. Cancelling early can leave a refund and cancellation charge due.',
    week: state.market.tick, commissionChoices: tvCommissionChoices(state), series: view.series, seasons,
  } }
}
