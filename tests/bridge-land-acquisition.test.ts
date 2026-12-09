import { expect, it } from 'vitest'
import { BridgeSession } from '../bridge/session.ts'
import { PROTOCOL_VERSION, SCHEMA_ID } from '../bridge/protocol.ts'
import { loadBridgeRuntimeCheckpoint } from '../bridge/runtime-checkpoint.ts'
import { industryManagedStudio } from './helpers/p16-fixtures.js'

it('publishes exact surveyed ground and only admits the reviewed price once', () => {
  const session = new BridgeSession(industryManagedStudio('land-bridge-proof', {}), 'land-bridge-proof')
  const initial = session.snapshot()
  const east = initial.snapshot.construction.landOffers.find(row => row.parcelId === 'land-east-yard')!
  const outer = initial.snapshot.construction.landOffers.find(row => row.parcelId === 'land-outer-east-yard')!
  expect(east).toMatchObject({ price: 240000, buildableCells: 96, owned: false, canBuy: true })
  expect(east.intent).toMatchObject({ kind: 'purchaseLandParcel', confirmation: 'required' })
  expect(initial.availableIntents).toContainEqual(east.intent)
  expect(outer).toMatchObject({ intent: null, reason: expect.stringContaining('East Yard first') })
  const cash = session.gameState.studio.cash
  const request = { protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID, sessionId: session.sessionId,
    expectedStateRevision: initial.stateRevision, commandId: 'buy-east', type: 'submitIntent' as const,
    payload: { intentId: east.intent!.intentId } }
  expect(session.command(request).accepted).toBe(true)
  expect(session.command(request).accepted).toBe(true)
  expect(session.command({ ...request, expectedStateRevision: session.stateRevision, commandId: 'repeat-east' }).accepted).toBe(false)
  expect(session.gameState.studio.cash).toBe(cash - east.price)
  const recovered = BridgeSession.fromRuntimeCheckpoint(loadBridgeRuntimeCheckpoint(session.exportRuntimeCheckpointEncoded().encoded).hydrated)
  const site = recovered.snapshot().snapshot.construction
  expect(site.ownedLandRects).toContainEqual(east.rect)
  expect(site.landOffers.find(row => row.parcelId === east.parcelId)).toMatchObject({ owned: true, intent: null })
  expect(site.landOffers.find(row => row.parcelId === outer.parcelId)?.canBuy).toBe(true)
  expect(site.placement.parcels.find(row => row.id === east.parcelId)?.rect).toEqual(east.rect)
})
