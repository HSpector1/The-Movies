import { expect, it } from 'vitest'
import { BridgeSession } from '../bridge/session.ts'
import { PROTOCOL_VERSION, SCHEMA_ID } from '../bridge/protocol.ts'
import { BRIDGE_SCHEMA } from '../bridge/schema/bridge-schema.ts'
import { parseWireValue } from '../bridge/schema/runtime.ts'
import { industryManagedStudio } from './helpers/p16-fixtures.js'

it('reviews a studio entrance link, binds exactly those cells and reopens the paid route', () => {
  const state = industryManagedStudio('roads-to-the-lot', {})
  const session = new BridgeSession(state, 'player-roads')
  const envelope = (id: string) => ({ protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID,
    sessionId: session.sessionId, expectedStateRevision: session.stateRevision, commandId: id })
  const submit = (id: string, intentId: string) => session.command({
    ...envelope(id), type: 'submitIntent', payload: { intentId },
  })
  const draft = { surface: 'road' as const, from: { gx: 10, gy: 21 }, to: { gx: 14, gy: 21 } }
  const review = session.quote({ ...envelope('review'), type: 'quoteLotRoadwork', draft })
  if (!review.accepted) throw new Error('Missing route review')
  expect(parseWireValue(BRIDGE_SCHEMA.$defs.StudioLotRoadworkQuote, review.quote)).toEqual(review.quote)
  expect(review.quote).toMatchObject({ ok: true, cost: 2000, cashAfter: state.studio.cash - 2000 })
  expect(review.quote.changedCells).toHaveLength(2)
  expect(review.quote.accessChanges).toContainEqual(expect.objectContaining({ before: null, after: 27 }))
  const crooked = session.quote({ ...envelope('crooked'), type: 'quoteLotRoadwork',
    draft: { ...draft, to: { gx: 12, gy: 20 } } })
  if (!crooked.accepted) throw new Error('Missing refused review')
  expect(crooked.quote).toMatchObject({ ok: false, changedCells: [], cost: 0 })
  expect(submit('invalid-edit', crooked.quote.intentId).accepted).toBe(false)
  draft.from.gx = 0
  expect(review.quote.draft.from.gx).toBe(10)
  const request = { ...envelope('pay'), type: 'submitIntent' as const, payload: { intentId: review.quote.intentId } }
  expect(session.command(request).accepted).toBe(true)
  expect(session.command(request).accepted).toBe(true)
  expect(submit('now-stale', review.quote.intentId).accepted).toBe(false)
  const recovered = BridgeSession.fromSaveJson(session.exportSaveJson(), 'return-to-the-lot')
  const board = recovered.snapshot().snapshot.construction
  expect(recovered.gameState.studio.cash).toBe(review.quote.cashAfter)
  expect(recovered.gameState.ledger.filter(entry => entry.kind === 'lotRoadwork')).toHaveLength(1)
  expect(board.roadwork!.worksites).toContainEqual(expect.objectContaining({ connected: true, route: expect.any(Array) }))
  expect(board.landOffers.find(tract => tract.parcelId === 'land-east-yard')?.canBuy).toBe(true)
})
