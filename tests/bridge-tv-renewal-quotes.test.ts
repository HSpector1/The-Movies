import { expect, it } from 'vitest'
import { PROTOCOL_VERSION, SCHEMA_ID, validateQuote } from '../bridge/protocol.ts'
import { BRIDGE_SCHEMA } from '../bridge/schema/bridge-schema.ts'
import { parseWireValue } from '../bridge/schema/runtime.ts'
import { BridgeSession } from '../bridge/session.ts'
import { applyActions } from '../src/core/actions.js'
import { tvRenewalBoard, tvReturnPreview, type TvReturnDraft } from '../src/core/tvRenewal.js'
import { liveOutsideSeason } from './helpers/outside-season-renewal.js'
import { tickUntil, withCash } from './helpers/p18-route.js'

function envelope(session: BridgeSession, commandId: string) {
  return { protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID, sessionId: session.sessionId,
    expectedStateRevision: session.stateRevision, commandId }
}

function quoteReturn(session: BridgeSession, draft: TvReturnDraft) {
  const request = { ...envelope(session, 'review-offer'), type: 'quoteTvReturn' as const, draft }
  expect(validateQuote(request).ok).toBe(true)
  const result = session.quote(request)
  if (!result.accepted) throw new Error('Expected a return offer review')
  expect(parseWireValue(BRIDGE_SCHEMA.$defs.StudioBridgeQuoteResponse, result)).toEqual(result)
  return result.quote
}

function commit(session: BridgeSession, intentId: string) {
  return session.command({ ...envelope(session, 'submit-' + intentId), type: 'submitIntent', payload: { intentId } })
}

it('quotes an actor, role, option premium and service dates without committing or revealing the response', () => {
  const { state, first } = liveOutsideSeason()
  const session = new BridgeSession(state, 'return-room')
  const other = new BridgeSession(state, 'another-return-room')
  const draft: TvReturnDraft = { firstSeasonId: first.seasonId, talentId: first.roster.cast.support,
    slot: 'support', form: 'option', fee: 0 }
  draft.fee = tvReturnPreview(state, draft).ask
  const quote = quoteReturn(session, draft)
  expect(quote).toMatchObject({ draft, ok: true, ask: draft.fee, kind: 'offerTvReturn',
    fromWeek: tvRenewalBoard(state)[0]!.fromWeek })
  expect(quote.optionFee).toBeGreaterThan(0)
  expect(quote).not.toHaveProperty('response')
  expect(session.gameState.studio.cash).toBe(state.studio.cash)
  expect(quoteReturn(other, draft).intentId).not.toBe(quote.intentId)
  expect(commit(other, quote.intentId).accepted).toBe(false)
  const changed = quoteReturn(session, { ...draft, fee: draft.fee - 1 })
  expect(changed.intentId).not.toBe(quote.intentId)
  const wrongPart = quoteReturn(session, { ...draft, slot: 'lead' })
  expect(wrongPart.ok).toBe(false)
  expect(commit(session, wrongPart.intentId).accepted).toBe(false)
  draft.fee = 0
  expect(commit(session, quote.intentId).accepted).toBe(true)
  expect(commit(session, changed.intentId).accepted).toBe(false)
  expect(session.gameState.studio.cash).toBe(state.studio.cash - quote.optionFee)
  expect(session.gameState.television!.renewals!.deals[0]).toMatchObject({ fee: quote.ask, signedWeek: state.market.tick })
})

it('binds the second-season order to the reviewed roster, pays only the three agreed fees and preserves all three works', () => {
  const { state, first } = liveOutsideSeason()
  const window = tvRenewalBoard(state)[0]!.fromWeek
  let open = withCash(tickUntil(state, current => current.market.tick === window, 85, 'broadcaster grant expires'), 30_000_000)
  const draft = { firstSeasonId: first.seasonId, roster: structuredClone(first.roster) }
  for (const slot of ['lead', 'antagonist', 'support'] as const) {
    const offer = { firstSeasonId: first.seasonId, slot, talentId: first.roster.cast[slot], form: 'fresh' as const, fee: 0 }
    const terms = tvReturnPreview(open, offer)
    expect(terms.refusal).toBeNull()
    open = applyActions(open, [{ kind: 'offerTvReturn', ...offer, fee: terms.ask }])
  }
  const session = new BridgeSession(open, 'release-order')
  const request = { ...envelope(session, 'order-review'), type: 'quoteSecondTvSeason' as const, draft }
  expect(validateQuote(request).ok).toBe(true)
  const result = session.quote(request)
  if (!result.accepted) throw new Error('Expected second season review')
  const quote = result.quote
  expect(parseWireValue(BRIDGE_SCHEMA.$defs.StudioBridgeQuoteResponse, result)).toEqual(result)
  expect(quote).toMatchObject({ ok: true, kind: 'orderSecondTvSeason', secondSeasonDraft: draft })
  const fees = tvRenewalBoard(open)[0]!.deals.reduce((sum, deal) => sum + deal.agreedFee, 0)
  expect(quote.castFees).toBe(fees)
  expect(quote.totalRequired).toBe(quote.quote.required + fees)
  draft.roster.cast.lead = draft.roster.cast.support
  const wrong = session.quote({ ...request, commandId: 'wrong-roster' })
  if (!wrong.accepted) throw new Error('Expected a refused review')
  expect(wrong.quote.ok).toBe(false)
  expect(commit(session, wrong.quote.intentId).accepted).toBe(false)
  expect(commit(session, quote.intentId).accepted).toBe(true)
  const final = session.gameState
  expect(final.television!.seasons.map(row => row.seasonNumber)).toEqual([0, 1, 2])
  expect(final.television!.seasons[2]!.roster).toEqual(first.roster)
  expect(final.television!.receipts.filter(row => row.kind === 'returnRoleFee')).toHaveLength(3)
  expect(final.contracts).toEqual(open.contracts)
})
