import { expect, it } from 'vitest'
import { BridgeSession } from '../bridge/session.ts'
import { PROTOCOL_VERSION, SCHEMA_ID, validateQuote } from '../bridge/protocol.ts'
import { BRIDGE_SCHEMA } from '../bridge/schema/bridge-schema.ts'
import { parseWireValue } from '../bridge/schema/runtime.ts'
import { addSecondBuilderSite, builder, builderCommuteOpening, connectEastYard } from './helpers/staff-walks.js'
import { applyActions } from '../src/core/actions.js'

it('quotes one employee from their real cell, refuses shortcuts, and resumes their changed workplace from the saved step', () => {
  let session = new BridgeSession(builderCommuteOpening(), 'paid-east-yard')
  const envelope = (commandId: string) => ({ commandId, protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID,
    sessionId: session.sessionId, expectedStateRevision: session.stateRevision })
  const worker = () => session.snapshot().snapshot.construction.staffCommutes!.find(row => row.talentId === builder)!
  const submit = (id: string, intentId: string) => session.command({ ...envelope(id), type:'submitIntent', payload:{intentId} })
  const offer = (id: string, from: {gx:number;gy:number}, to: {gx:number;gy:number}, talentId = builder) => {
    const req = { ...envelope(id), type:'quoteStaffWalk' as const, draft:{talentId,from,to} }
    expect(validateQuote(req).ok).toBe(true)
    const response = session.quote(req)
    if (!response.accepted) throw new Error(response.message)
    expect(parseWireValue(BRIDGE_SCHEMA.$defs.StudioStaffWalkQuote, response.quote)).toEqual(response.quote)
    return response.quote
  }
  const blocked = worker()
  expect(blocked.status).toBe('blocked')
  const noWay = offer('no-way',blocked.current!,blocked.destination ?? blocked.current!)
  expect(noWay.ok).toBe(false)
  expect(submit('try-blocked',noWay.intentId).accepted).toBe(false)
  session = new BridgeSession(addSecondBuilderSite(connectEastYard(session.gameState)),'connected-two-buildings')
  const row = worker()
  expect(row.status).toBe('walking')
  const next = row.route[1]!
  const all = offer('all',row.current!,row.destination!)
  expect(all.path).toEqual(row.route)
  const other = offer('other',row.current!,row.destination!,'not-employed-here')
  expect(other.ok).toBe(false)
  const shortcut = offer('shortcut',row.current!,row.route[2]!)
  expect(shortcut.ok).toBe(false)
  expect(submit('try-shortcut',shortcut.intentId).accepted).toBe(false)
  const step = offer('one',row.current!,{...next})
  expect(step).toMatchObject({ ok:true, facilityId:row.facilityId, assignmentId:row.assignmentId, path:row.route.slice(0,2) })
  const originalCash = session.gameState.studio.cash
  expect(submit('take-step',step.intentId).accepted).toBe(true)
  expect(submit('stale-walk-all',all.intentId).accepted).toBe(false)
  expect(worker().current).toEqual(next)
  const obsolete = offer('moved',row.current!,row.destination!)
  expect(obsolete.ok).toBe(false)
  session = BridgeSession.fromSaveJson(session.exportSaveJson(),'checkpoint')
  expect(worker().lastWalk?.path).toEqual(row.route.slice(0,2))
  const moved = applyActions(session.gameState, [
    {kind:'unassignConstructionBuilder',placementId:1},
    {kind:'assignConstructionBuilder',placementId:2,talentId:builder},
  ])
  session = new BridgeSession(moved,'new-job')
  const reassigned = worker()
  expect(reassigned.facilityId).not.toBe(row.facilityId)
  expect(reassigned.current).toEqual(next)
  const finish = offer('walk-to-second-job',reassigned.current!,reassigned.destination!)
  expect(finish.ok).toBe(true)
  expect(finish.facilityId).toBe(reassigned.facilityId)
  expect(finish.path[0]).toEqual(next)
  expect(submit('arrive',finish.intentId).accepted).toBe(true)
  session = BridgeSession.fromSaveJson(session.exportSaveJson(),'second-restart')
  expect(worker()).toMatchObject({ status:'arrived', current:reassigned.destination, lastWalk:{path:finish.path,facilityId:reassigned.facilityId} })
  expect(session.gameState.market.tick).toBe(moved.market.tick)
  expect(session.gameState.studio.cash).toBe(originalCash)
})
