import { demolishedFacilityHistory } from './placement.js'
import { attachedPromiseDigest, proposalDigest } from './promises.js'
import { STAR_DRESSING_TRAILER } from './tuning.js'
import type { GameState } from './types.js'

function requireTrailer(condition: unknown, reason: string): asserts condition {
  if (!condition) throw new Error('Invalid Star dressing trailer: ' + reason)
}

/** Restore reservations from the same owned facility, issued contract and settlement receipt. */
export function validateStarTrailers(state: GameState): void {
  const proposals = state.talentMarket.proposals.filter(proposal => Object.hasOwn(proposal, 'trailerPlacementId'))
  const receipts = state.talentMarket.receipts.filter(receipt => Object.hasOwn(receipt, 'trailerPlacementId'))
  if (!Object.hasOwn(state, 'starTrailerAwards')) {
    requireTrailer(proposals.length === 0 && receipts.length === 0, 'missing contract benefit history')
    return
  }
  const awards = state.starTrailerAwards
  requireTrailer(Array.isArray(awards), 'contract benefit history must be a list')
  const industry = state.hollywood
  requireTrailer(industry, 'a dressing trailer benefit needs its employing studio')
  requireTrailer(awards.length === receipts.length, 'every accepted benefit needs its own settlement receipt')

  const reservations = new Map<number, { start: number; end: number }[]>()
  function reserve(placementId: number, start: number, end: number) {
    requireTrailer(Number.isSafeInteger(placementId) && placementId > 0, 'invalid placement identity')
    if (start === end) return // Hiring and releasing during the same week uses no operating interval.
    const intervals = reservations.get(placementId) ?? []
    requireTrailer(!intervals.some(row => start < row.end && row.start < end), 'overlapping reservations on one trailer')
    intervals.push({ start, end })
    reservations.set(placementId, intervals)
  }

  const contractIds = new Set<string>()
  const removed = demolishedFacilityHistory(state.ledger, state.placement)
  const operational = state.placement.facilities.filter(site => site.blueprintId === STAR_DRESSING_TRAILER.id && site.status === 'operational')
  for (const award of awards) {
    requireTrailer(award && typeof award === 'object' && Object.keys(award).length === 3, 'invalid awarded contract record')
    const employment = industry.employment.find(row => row.contractId === award.contractId && row.studioId === industry.playerStudioId)
    requireTrailer(employment && !contractIds.has(award.contractId), 'missing or repeated employee contract')
    contractIds.add(award.contractId)
    const { startWeek, endWeekExclusive, talentId } = employment.terms
    const end = Math.min(endWeekExclusive, employment.endedWeek ?? endWeekExclusive)
    const winningReceipt = receipts.find(row => row.kind === 'settled' && row.studioId === industry.playerStudioId
      && row.talentId === talentId && row.week === startWeek && row.trailerPlacementId === award.placementId)
    requireTrailer(winningReceipt, 'mismatched winning proposal')
    const standing = operational.find(site => site.id === award.placementId && site.projectId === award.projectId)
    const demolished = removed.find(site => site.projectId === award.projectId && site.blueprint.id === STAR_DRESSING_TRAILER.id)
    const opened = standing?.completesWeek ?? demolished?.completesWeek
    requireTrailer(opened !== undefined && opened <= startWeek && (!demolished || demolished.demolishedWeek >= end),
      'the trailer must exist and be open throughout the contract')
    reserve(award.placementId, startWeek, end)
  }
  for (const proposal of proposals) {
    const placementId = proposal.trailerPlacementId
    const site = operational.find(trailer => trailer.id === placementId)
    requireTrailer(placementId !== undefined && proposal.issuerStudioId === industry.playerStudioId && site && site.completesWeek <= proposal.submittedWeek,
      'open benefit must name a completed trailer belonging to the offering studio')
    const marketCase = state.talentMarket.cases.find(row => row.talentId === proposal.talentId && row.outcome === null)
    requireTrailer(marketCase && marketCase.variant !== 'retirementExtension', 'a trailer must belong to an ordinary open proposal')
    const digest = proposalDigest(proposal.talentId, proposal.issuerStudioId, proposal.termWeeks, proposal.startWeek,
      proposal.premiumTier, attachedPromiseDigest(state, proposal.promises), placementId)
    requireTrailer(digest === proposal.digest, 'the proposal digest must cover the trailer and promised work')
    reserve(placementId, proposal.startWeek, proposal.startWeek + proposal.termWeeks)
  }
}
