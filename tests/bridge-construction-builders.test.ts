import { describe, expect, it } from 'vitest'
import { BridgeSession } from '../bridge/session.ts'
import { PROTOCOL_VERSION, SCHEMA_ID } from '../bridge/protocol.ts'
import { StudioIndustryResponse } from '../bridge/schema/industry-schema.ts'
import { parseWireValue } from '../bridge/schema/runtime.ts'
import { loadBridgeRuntimeCheckpoint } from '../bridge/runtime-checkpoint.ts'
import { applyActions, type GameState } from '../src/core/index.js'
import { industryManagedStudio } from './helpers/p16-fixtures.js'

const builder = 'lot-builder-01'
function studio(hire: boolean) {
  let state = industryManagedStudio('bridge-construction-crew', {})
  if (hire) state = applyActions(state, [{ kind: 'signContract', talentId: builder, termWeeks: 52 }])
  return applyActions(state, [
    { kind: 'placeFacility', placement: { blueprintId: 'development-casting-annex', origin: { gx: 0, gy: 9 } } },
    { kind: 'placeFacility', placement: { blueprintId: 'development-casting-annex', origin: { gx: 15, gy: 16 } } },
  ])
}

const sessionFor = (state: GameState) => new BridgeSession(state, 'construction-crew')
const query = (session: BridgeSession, targetId: string | null) => session.industry({
  protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID, type: 'industryQuery', view: 'plans',
  targetId, page: 0, pageSize: 12, lane: 'audienceAwareness', period: 'all',
  requestId: 'read-crew', sessionId: session.sessionId, expectedStateRevision: session.stateRevision,
})
function crew(session: BridgeSession, target: string | null) {
  const response = query(session, target)
  if (!('plans' in response) || response.type !== 'industryPage' || !response.plans) throw new Error(JSON.stringify(response))
  parseWireValue(StudioIndustryResponse, response)
  return response.plans
}
const submit = (s: BridgeSession, id: string, commandId: string) => s.command({
  protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID, type: 'submitIntent', commandId,
  sessionId: s.sessionId, expectedStateRevision: s.stateRevision, payload: { intentId: id },
})

describe('live physical construction crew', () => {
  it('assigns and withdraws the same named Builder through the reviewed site, preserving the other site and the saved booking', () => {
    const state = studio(true)
    const first = sessionFor(state)
    const assignment = crew(first, 'placed-1').actions[0]!
    expect(assignment.label).toContain(state.talent.find(p => p.id === builder)!.name)
    expect(assignment.detail).toMatch(/week 13 to week 7/)
    expect(assignment.detail).toContain('Capital paid')
    expect(assignment.intent).toMatchObject({ kind: 'physicalPlanAction', confirmation: 'required' })
    expect(crew(first, null).actions).not.toContainEqual(assignment)
    const other = crew(first, 'placed-2').actions[0]!
    expect(other.intent!.intentId).not.toBe(assignment.intent!.intentId)
    expect(submit(first, assignment.intent!.intentId, 'hire-first').accepted).toBe(true)
    const recovered = BridgeSession.fromRuntimeCheckpoint(loadBridgeRuntimeCheckpoint(first.exportRuntimeCheckpointEncoded().encoded).hydrated)
    const employee = recovered.snapshot().snapshot.talent.talent.roster.rows.find(row => row.talentId === builder)
    expect(employee?.currentWork).toMatch(/Building .*site 1/)
    const held = crew(recovered, 'placed-2').actions[0]!
    expect(held.enabled).toBe(false)
    expect(held.disabledReason).toContain('another construction site')
    expect(held.intent).toBeNull()
    expect(submit(recovered, other.intent!.intentId, 'stale-other-site').accepted).toBe(false)
    const release = crew(recovered, 'placed-1').actions[0]!
    expect(release.intent?.confirmation).toBe('required')
    expect(release.detail).toMatch(/week 7 to week 13/)
    expect(submit(recovered, release.intent!.intentId, 'release-builder').accepted).toBe(true)
    expect(crew(recovered, 'placed-1').notice).toContain('week 13')
    expect(crew(recovered, 'placed-2').actions[0]?.enabled).toBe(true)
  })
  it('points an unstaffed site to hiring and rejects mistaken identities', () => {
    const session = sessionFor(studio(false))
    expect(crew(session, 'placed-1')).toMatchObject({ actions: [], notice: expect.stringContaining('hire a Builder from Free Agents') })
    for (const id of ['placed-01', 'placed-3', 'not-a-site']) expect(query(session, id)).not.toMatchObject({ type: 'industryPage' })
  })
})
