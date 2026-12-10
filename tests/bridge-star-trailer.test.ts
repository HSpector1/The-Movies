import { expect, it } from 'vitest'
import { marketProposalDraftToEngine, marketProposalQuoteSnapshot, playerProposalDraft } from '../bridge/contract.ts'
import { marketCaseProjection } from '../bridge/people.ts'
import { BRIDGE_SCHEMA } from '../bridge/schema/bridge-schema.ts'
import { parseWireValue } from '../bridge/schema/runtime.ts'
import { attachPromise } from '../src/core/promises.ts'
import { currentProposals, submitProposal } from '../src/core/talentMarket.ts'
import { advanceTo } from '../src/harness/p13a/fixtures.ts'
import { fundedStarTrailerStudio, outsideStarTrailerOpening } from './helpers/star-trailer-market.ts'

it('quotes a physical benefit with private terms, and preserves an existing work commitment until explicitly removed', () => {
  const {state: founded, player, talentIds, placement} = fundedStarTrailerStudio()
  const state = advanceTo(founded, 40)
  const talentId = talentIds[0]!
  const placementId = placement.id
  const rival = state.hollywood!.businesses[0]!.studioId
  const request = { verb: 'propose' as const, talentId, termWeeks: 52, premiumTier: 1 }
  const plain = submitProposal(state, { ...request, issuerStudioId: player })
  const withWork = attachPromise(plain, talentId, player, {
    family: 'APPEARANCE_COUNT', predicate: {count: 1}, windowStartWeek: 52, dueWeekExclusive: 104,
  })
  const standing = currentProposals(withWork, talentId).find(row => row.issuerStudioId === player)!
  expect(standing.promises).toHaveLength(1)
  const draft = playerProposalDraft(withWork, { ...request, verb: 'revise', trailerSelection: { placementId } })
  const quote = marketProposalDraftToEngine(withWork, draft)
  if (!quote.ok) throw new Error(quote.error)
  const sheet = marketProposalQuoteSnapshot(withWork, draft, quote, 'test-quote')
  expect(parseWireValue(BRIDGE_SCHEMA.$defs.StudioMarketProposalQuoteSnapshot, sheet)).toEqual(sheet)
  expect(sheet).toMatchObject({ok: true, trailer: {placementId, capex:250_000, weeklyOperatingCost:1_200}})
  const filed = quote.apply(withWork)
  if (!filed.ok) throw new Error(filed.error)
  expect(currentProposals(filed.next, talentId).find(row => row.issuerStudioId === player)).toMatchObject({
    promises: standing.promises, trailerPlacementId: placementId,
  })
  const own = marketCaseProjection(filed.next, talentId, player)!
  expect(own.termWeeksOptions).toContain(52)
  expect(own.premiumTierOptions).toContain(1)
  const rivalView = marketCaseProjection(filed.next, talentId, rival)!
  expect(rivalView.trailerOffers).toBeUndefined()
  const privateOffer = rivalView.proposals.find(row => row.issuerStudioId === player)!
  expect(privateOffer).not.toHaveProperty('trailerPlacementId')
  expect(privateOffer.promise).toBe('UNKNOWN')
  const explicit = playerProposalDraft(filed.next, {...request, verb:'revise', trailerSelection:{placementId:null}})
  const removal = marketProposalDraftToEngine(filed.next, explicit)
  if (!removal.ok) throw new Error(removal.error)
  const amended = removal.apply(filed.next)
  if (!amended.ok) throw new Error(amended.error)
  const after = currentProposals(amended.next, talentId).find(row => row.issuerStudioId === player)!
  expect(after.promises).toEqual(standing.promises)
  expect(after.trailerPlacementId).toBeUndefined()
  const ordinary = playerProposalDraft(amended.next, { ...request, verb: 'revise' })
  const payOnly = marketProposalDraftToEngine(amended.next, ordinary)
  if (!payOnly.ok) throw new Error(payOnly.error)
  const withoutWork = payOnly.apply(amended.next)
  if (!withoutWork.ok) throw new Error(withoutWork.error)
  expect(currentProposals(withoutWork.next, talentId).find(row => row.issuerStudioId === player)?.promises).toEqual([])
})


it('publishes the studio name and term while protecting the outside studio’s compensation and private benefits', () => {
  const {state, player, rival, talentId, placementId} = outsideStarTrailerOpening()
  const market = marketCaseProjection(state, talentId, player)!
  const offer = market.proposals.find(row => row.issuerStudioId === rival)!
  expect(offer).toMatchObject({ issuerStudioName:'Silver Current Pictures', termWeeks:208,
    annualSalary:'UNKNOWN', signingBonus:'UNKNOWN', promise:'UNKNOWN' })
  expect(offer).not.toHaveProperty('trailerPlacementId')
  const draft = playerProposalDraft(state, { verb: 'propose', talentId, termWeeks: 208, premiumTier: 1, trailerSelection: { placementId } })
  const conversion = marketProposalDraftToEngine(state, draft)
  if (!conversion.ok) throw new Error(conversion.error)
  const sheet = marketProposalQuoteSnapshot(state, draft, conversion, 'weekly-rate')
  expect(sheet.consequence).toContain('100% of the ask at the decision')
  expect(sheet.consequence).toContain('Both amounts are recalculated in Week 416')
  expect([sheet.annualSalary, sheet.signingBonus]).toEqual([1_171_256, 210_826])
  const filed = conversion.apply(state)
  if (!filed.ok) throw new Error(filed.error)
  const signed = advanceTo(filed.next, 416).contracts.find(contract => contract.talentId === talentId)
  expect(signed).toMatchObject({ annualSalary: 1_168_708, signingBonus: 210_367, termWeeks: 208 })
})
