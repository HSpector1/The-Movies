import { expect, it } from 'vitest'
import { PROTOCOL_VERSION, SCHEMA_ID } from '../bridge/protocol.ts'
import { BRIDGE_SCHEMA } from '../bridge/schema/bridge-schema.ts'
import { parseWireValue } from '../bridge/schema/runtime.ts'
import { BridgeSession } from '../bridge/session.ts'
import { applyActions } from '../src/core/actions.js'
import { tvReturnPreview } from '../src/core/tvRenewal.js'
import { liveOutsideSeason } from './helpers/outside-season-renewal.js'
import { tickUntil } from './helpers/p18-route.js'

function readRenewal(session: BridgeSession) {
  const result = session.industry({
    protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID, sessionId: session.sessionId, requestId: 'renewal-desk',
    expectedStateRevision: session.stateRevision, type: 'industryQuery', view: 'television', targetId: null,
    page: 0, pageSize: 50, lane: 'recent', period: 'all',
  })
  expect(parseWireValue(BRIDGE_SCHEMA.$defs.StudioIndustryResponse, result)).toEqual(result)
  if (!('television' in result) || !result.television) throw new Error('Expected the studio television desk.')
  return result.television.renewals[0]!
}

function commit(session: BridgeSession, commandId: string, intentId: string) {
  return session.command({
    protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID, sessionId: session.sessionId, commandId,
    expectedStateRevision: session.stateRevision, type: 'submitIntent', payload: { intentId },
  })
}

it('quotes the incumbent and replacement choices and resolves the displayed counter, waiver and outlet decision once', () => {
  const { state, first, replacement } = liveOutsideSeason()
  const row = readRenewal(new BridgeSession(state, 'tv-live-renewal'))
  expect(row).toMatchObject({ firstSeasonId: first.seasonId, status: 'inProduction', declineIntent: null, deals: [] })
  const draft = { firstSeasonId: first.seasonId, slot: 'lead', talentId: first.roster.cast.lead, form: 'option' } as const
  const terms = tvReturnPreview(state, { ...draft, fee: 0 })
  expect(row.choices.lead.find(actor => actor.talentId === draft.talentId)).toMatchObject({
    returning: true, ask: terms.ask, optionFee: terms.optionFee, refusal: null,
  })
  expect(row.choices.lead.find(actor => actor.talentId === replacement)?.refusal).toMatch(/option/)
  const proposed = applyActions(state, [{ kind: 'offerTvReturn', ...draft, fee: Math.ceil(terms.ask / 2) }])
  const session = new BridgeSession(proposed, 'tv-counter')
  const counter = readRenewal(session).deals[0]!.counterIntent!
  expect(counter).toMatchObject({ kind: 'acceptTvReturnCounter', confirmation: 'required' })
  expect(commit(session, 'counter', counter.intentId).accepted).toBe(true)
  expect(commit(session, 'repeated-counter', counter.intentId).accepted).toBe(false)
  const signed = readRenewal(session).deals[0]!
  expect(signed).toMatchObject({ status: 'signed', agreedFee: terms.ask, counterIntent: null,
    waiveIntent: { kind: 'waiveTvReturn', confirmation: 'required' } })
  const cash = session.gameState.studio.cash
  expect(commit(session, 'release', signed.waiveIntent!.intentId).accepted).toBe(true)
  expect(readRenewal(session).deals[0]!).toMatchObject({ status: 'waived', waiveIntent: null })
  expect(session.gameState.studio.cash).toBe(cash)

  const delivered = tickUntil(session.gameState, next => next.television!.seasons[1]!.status === 'delivered', 20, 'Season 1 delivery')
  const offered = new BridgeSession(delivered, 'tv-order')
  const opening = readRenewal(offered)
  expect(opening.choices.lead.find(actor => actor.talentId === replacement)).toMatchObject({ returning: false, optionFee: 0, refusal: null })
  expect(opening.declineIntent).toMatchObject({ kind: 'declineTvRenewal', confirmation: 'required' })
  expect(commit(offered, 'decline', opening.declineIntent!.intentId).accepted).toBe(true)
  expect(readRenewal(offered)).toMatchObject({ status: 'declined', declineIntent: null, choices: { lead: [], antagonist: [], support: [] } })
})
