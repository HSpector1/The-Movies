import { expect, it } from 'vitest'
import { BridgeSession } from '../bridge/session.ts'
import { PROTOCOL_VERSION, SCHEMA_ID } from '../bridge/protocol.ts'
import { BRIDGE_SCHEMA } from '../bridge/schema/bridge-schema.ts'
import { parseWireValue } from '../bridge/schema/runtime.ts'
import { tick } from '../src/core/tick.js'
import { crossoverOutreachOpening } from './helpers/crossover-outreach.js'

function envelope(session: BridgeSession, commandId: string) {
  return { protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID, expectedStateRevision: session.stateRevision,
    sessionId: session.sessionId, commandId }
}

function submit(session: BridgeSession, intentId: string, commandId: string) {
  return session.command({ ...envelope(session, commandId), type: 'submitIntent', payload: { intentId } })
}

it('requests a representative for a named part and shows the returned performer in the existing free agent directory', () => {
  const { state, projectId } = crossoverOutreachOpening()
  const session = new BridgeSession(state, 'inbound-player')
  const draft = { projectId, slot: 'support' as const }
  const request = { ...envelope(session, 'read'), type: 'quoteTalentRecommendation' as const, draft }
  const quote = session.quote(request)
  if (!quote.accepted) throw new Error('Missing representative review')
  expect(parseWireValue(BRIDGE_SCHEMA.$defs.StudioBridgeQuoteResponse, quote)).toEqual(quote)
  expect(quote.quote).toMatchObject({ ok: true, projectId, slot: 'support', personName: null,
    talentId: null, expectedReplyWeek: state.market.tick + 1 })
  const other = new BridgeSession(state, 'another-studio-session')
  expect(submit(other, quote.quote.intentId, 'foreign').accepted).toBe(false)
  const stale = session.quote({ ...request, commandId: 'lead', draft: { projectId, slot: 'lead' } })
  if (!stale.accepted) throw new Error('Missing alternate role review')
  expect(stale.quote.intentId).not.toBe(quote.quote.intentId)
  expect(submit(session, quote.quote.intentId, 'send').accepted).toBe(true)
  expect(submit(session, stale.quote.intentId, 'stale').accepted).toBe(false)
  expect(session.gameState.contracts).toEqual(state.contracts)
  const arrived = new BridgeSession(tick(session.gameState), 'dated-submission')
  const market = arrived.snapshot().snapshot.talent.talent.roster
  const row = market.submissions!.submissions.find(s => s.source === 'representative')!
  expect(parseWireValue(BRIDGE_SCHEMA.$defs.StudioTalentSubmissionsBoard, market.submissions)).toEqual(market.submissions)
  expect(row).toMatchObject({ projectId, slot: 'support', receivedWeek: state.market.tick + 1, status: 'available' })
  expect(market.rows.find(person => person.talentId === row.talentId)?.name).toBe(row.name)
  expect(market.submissions!.requests[0]).toMatchObject({ status: 'recommended', submissionId: row.id })
  const before = arrived.gameState.freeAgents
  const dismiss = arrived.quote({ ...envelope(arrived, 'review-dismiss'), type: 'quoteDismissSubmission', draft: { submissionId: row.id } })
  if (!dismiss.accepted) throw new Error('Missing dismissal review')
  expect(dismiss.quote).toMatchObject({ ok: true, talentId: row.talentId, submissionId: row.id, expectedReplyWeek: null })
  expect(submit(arrived, dismiss.quote.intentId, 'file-away').accepted).toBe(true)
  const recovered = BridgeSession.fromSaveJson(arrived.exportSaveJson(), 'filed-submission')
  expect(recovered.gameState.freeAgents).toEqual(before)
  expect(recovered.snapshot().snapshot.talent.talent.roster.submissions!.submissions.find(s => s.id === row.id))
    .toMatchObject({ status: 'dismissed', talentId: row.talentId, dismissedWeek: state.market.tick + 1 })
})
