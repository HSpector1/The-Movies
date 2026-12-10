import { fundedStarTrailerStudio, outsideStarTrailerOpening } from './helpers/star-trailer-market.js'
import { describe, expect, it } from 'vitest'
import { applyActions } from '../src/core/actions.js'
import { facilityDemolitionRefusal } from '../src/core/placement.js'
import { convertP18ToPredecessor, exportCurrentState, importSave, migrateToLive, migrateToP18 } from '../src/core/save.js'
import { attachPromise } from '../src/core/promises.js'
import { signedStarTrailer, starTrailerBoard, starTrailerLotStatus } from '../src/core/starTrailers.js'
import { chooseProposal, currentProposals, submitProposal, withdrawProposal } from '../src/core/talentMarket.js'
import { advanceTo } from '../src/harness/p13a/fixtures.js'


describe('paid Star contract trailers', () => {
  it('reserves a named real slot through revision, withdrawal and an accepted contract, and frees it on release', () => {
    const { state: founded, player, placement, talentIds } = fundedStarTrailerStudio()
    const [first, second, near] = talentIds as [string, string, string]
    let state = advanceTo(founded, 40)
    const offer = (id: string) => ({issuerStudioId: player, talentId: id, termWeeks: 52, premiumTier: 1.25})
    const candidate = starTrailerBoard(state, first, 52, 52).find(r => r.placementId === placement.id)!
    expect(candidate).toMatchObject({ available: true, capex: 250_000, weeklyOperatingCost: 1_200 })
    expect(() => submitProposal(state, { ...offer(near), trailerPlacementId: placement.id })).toThrow(/Star/)
    state = submitProposal(state, { ...offer(first), trailerPlacementId: placement.id })
    expect(() => submitProposal(state, { ...offer(second), trailerPlacementId: placement.id })).toThrow(/Dana North/)
    expect(facilityDemolitionRefusal(state, {placementId: placement.id})).not.toBeNull()
    expect(starTrailerBoard(state, first, 52, 52)[0]?.occupantName).toBeNull()
    expect(starTrailerLotStatus(state, placement.id, placement.facilityId)).toContain('promised to Dana North')
    expect(currentProposals(submitProposal(state, { ...offer(first), premiumTier: 1.15 }), first).find(p => p.issuerStudioId === player)?.trailerPlacementId).toBe(placement.id)
    expect(starTrailerBoard(withdrawProposal(state, first, player), second, 52, 52)[0]?.available).toBe(true)
    expect(starTrailerBoard(submitProposal(state, { ...offer(first), trailerPlacementId: null }), second, 52, 52)[0]?.available).toBe(true)
    const reopen = (s: typeof state) => migrateToLive(importSave(exportCurrentState(s))).state
    state = advanceTo(reopen(state), 52)
    const occupied = starTrailerBoard(reopen(state), second, 52, 52)[0]!
    expect(occupied).toMatchObject({ occupantName: 'Dana North', available: false })
    expect(starTrailerLotStatus(state, placement.id, placement.facilityId)).toContain('reserved for Dana North through week 103')
    expect(starTrailerBoard(state, second, 104, 52)[0]?.available).toBe(true)
    state = applyActions(state, [{kind:'releaseTalent', talentId:first}])
    expect(starTrailerBoard(reopen(state), second, 52, 52)[0]?.available).toBe(true)
    expect(facilityDemolitionRefusal(state, {placementId: placement.id})).toBeNull()
    expect(starTrailerLotStatus(state, placement.id, placement.facilityId)).toContain('Vacant · $1,200/week')
  })
})

it('changes the real outside-versus-incumbent choice only when the Star’s higher-priority terms tie', () => {
  const {state, player, rival, talentId, placementId, rivalOffer} = outsideStarTrailerOpening()
  const draft = {issuerStudioId:player, talentId, termWeeks:rivalOffer.termWeeks, premiumTier:rivalOffer.premiumTier}
  const settle = (next: typeof state) => {
    const result = advanceTo(next, 416)
    return [...result.talentMarket.receipts].reverse().find(receipt => receipt.talentId === talentId && receipt.kind === 'settled')
  }
  expect(settle(submitProposal(state, draft))?.studioId).toBe(rival)
  const chosen = settle(submitProposal(state, {...draft, trailerPlacementId:placementId}))
  expect(chosen?.studioId).toBe(player)
  expect(chosen?.reasons.join(' ')).toContain('before incumbency')
  // Compare two outside bidders after admission. The unaltered weekly trial above separately proves the real seat gate and payout.
  const outsider = currentProposals(state, talentId).find(offer => offer.issuerStudioId !== rival)!
  const caseRow = state.talentMarket.cases.find(row => row.talentId === talentId && row.outcome === null)!
  const distinctOutsideTerms = { ...draft, termWeeks: outsider.termWeeks, premiumTier: outsider.premiumTier }
  const submitted = submitProposal(state, distinctOutsideTerms)
  const plainOutside = currentProposals(submitted, talentId).find(row => row.issuerStudioId === player)!
  const perkState = submitProposal(state, {...distinctOutsideTerms, trailerPlacementId: placementId})
  const perkOutside = currentProposals(perkState, talentId).find(row => row.issuerStudioId === player)!
  expect(caseRow.subjectStudioId).not.toBe(outsider.issuerStudioId)
  expect(chooseProposal(submitted, caseRow, [outsider, plainOutside], 416).winner?.issuerStudioId).toBe(outsider.issuerStudioId)
  expect(chooseProposal(perkState, caseRow, [outsider, perkOutside], 416).winner?.issuerStudioId).toBe(player)

  const higherPay = submitProposal(state, {...draft, issuerStudioId:rival, premiumTier:1.25})
  expect(settle(submitProposal(higherPay, {...draft, trailerPlacementId:placementId}))?.studioId).toBe(rival)
  expect(() => submitProposal(state, {...draft, issuerStudioId:rival, trailerPlacementId:placementId})).toThrow(/owns/)
})


it('charges capital once, opens a single slot in four weeks, and keeps charging operating costs while empty', () => {
  const { state, placement, talentIds: [talentId] } = fundedStarTrailerStudio()
  const canOccupy = (studio: typeof state) => starTrailerBoard(studio, talentId!, 52, 52)[0]!
  expect(canOccupy(state)).toMatchObject({ available: false, opensWeek: 4 })
  const open = advanceTo(state, 4)
  expect(canOccupy(open)).toMatchObject({ available: true, occupantName: null, placementId: placement.id })
  const operating = advanceTo(open, 6)
  const expense = operating.ledger.filter(row => row.kind === 'facilityOpex')
  expect(expense.map(row => [row.week, row.amount])).toEqual([[4, -1_200], [5, -1_200]])
  const funded = migrateToP18(importSave(exportCurrentState(state)))
  expect(() => convertP18ToPredecessor(funded)).toThrow(/funded Star dressing trailer/)
})

it('keeps the exact work commitment when adding a trailer, refuses overlapping promises, and rejects a damaged receipt', () => {
  const { state: founded, placement, player, talentIds: [talentId] } = fundedStarTrailerStudio()
  let state = advanceTo(founded, 40)
  const offer = { talentId: talentId!, issuerStudioId: player, termWeeks: 52, premiumTier: 1.25 }
  state = submitProposal(state, offer)
  state = attachPromise(state, talentId!, player, {
    family: 'APPEARANCE_COUNT', predicate: { count: 1 }, windowStartWeek: 52, dueWeekExclusive: 104,
  })
  const ids = currentProposals(state, talentId!).find(row => row.issuerStudioId === player)!.promises
  expect(ids).toHaveLength(1)
  state = submitProposal(state, { ...offer, trailerPlacementId: placement.id })
  const revised = currentProposals(state, talentId!).find(row => row.issuerStudioId === player)!
  expect(revised.promises).toEqual(ids)
  const signed = advanceTo(migrateToLive(importSave(exportCurrentState(state))).state, 52)
  expect(signedStarTrailer(signed, talentId!)?.placementId).toBe(placement.id)
  const contractId = signed.starTrailerAwards![0]!.contractId
  expect(signed.promises.find(row => row.promiseId === ids[0])?.contractId).toBe(contractId)
  const damaged = JSON.parse(exportCurrentState(signed))
  damaged.state.starTrailerAwards[0].placementId += 1
  expect(() => importSave(JSON.stringify(damaged))).toThrow(/winning proposal/)
})
