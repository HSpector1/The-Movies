import { expect, it } from 'vitest'
import { PROTOCOL_VERSION, SCHEMA_ID, validateQuote } from '../bridge/protocol.ts'
import { BRIDGE_SCHEMA } from '../bridge/schema/bridge-schema.ts'
import { parseWireValue } from '../bridge/schema/runtime.ts'
import { BridgeSession } from '../bridge/session.ts'
import { tick } from '../src/core/tick.js'
import { crossoverOutreachOpening } from './helpers/crossover-outreach.js'

const envelope = (session: BridgeSession, commandId: string) => ({
  protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID, sessionId: session.sessionId,
  expectedStateRevision: session.stateRevision, commandId,
})

function quote(session: BridgeSession, type: 'quoteCrossoverInvitation' | 'quoteCrossoverContact', draft: object) {
  const parsed = validateQuote({ ...envelope(session, type), type, draft })
  if (!parsed.ok) throw new Error('The outreach request did not parse.')
  const response = session.quote(parsed.quote)
  if (!response.accepted || !('personName' in response.quote)) throw new Error('Expected a casting outreach quote.')
  expect(parseWireValue(BRIDGE_SCHEMA.$defs.StudioBridgeQuoteResponse, response)).toEqual(response)
  return response.quote
}

function commit(session: BridgeSession, key: string, intentId: string) {
  return session.command({ ...envelope(session, key), type: 'submitIntent', payload: { intentId } })
}

it('binds the invitation to the person, screenplay, part and current studio session', () => {
  const { state, projectId, artist } = crossoverOutreachOpening()
  const session = new BridgeSession(state, 'casting-office')
  const second = new BridgeSession(state, 'another-office')
  const board = session.snapshot().snapshot.talent.talent.roster.outreach
  expect(board.projects.map(project => project.projectId)).toContain(projectId)
  expect(board.eligibleTalentIds).toContain(artist.id)
  expect(board.contacts).toEqual([])
  const draft = { projectId, slot: 'support', talentId: artist.id } as const
  const invite = quote(session, 'quoteCrossoverInvitation', draft)
  const alternate = quote(session, 'quoteCrossoverInvitation', { ...draft, slot: 'lead' })
  expect(invite).toMatchObject({ ok: true, startsNow: true, personName: artist.name, ...draft })
  expect(alternate.intentId).not.toBe(invite.intentId)
  expect(quote(second, 'quoteCrossoverInvitation', draft).intentId).not.toBe(invite.intentId)
  expect(commit(second, 'foreign', invite.intentId).accepted).toBe(false)
  expect(commit(session, 'send', invite.intentId).accepted).toBe(true)
  expect(commit(session, 'stale', alternate.intentId).accepted).toBe(false)
  const contact = session.snapshot().snapshot.talent.talent.roster.outreach.contacts[0]!
  expect(contact).toMatchObject({ ...draft, status: 'checking', availableWeek: null, commitmentLabel: null, result: null })
  expect(contact).not.toHaveProperty('outsideThroughWeek')
  expect(quote(session, 'quoteCrossoverContact', { action: 'requestCrossoverAudition', contactId: contact.id }).ok).toBe(false)
  const close = quote(session, 'quoteCrossoverContact', { action: 'closeCrossoverContact', contactId: contact.id })
  expect(close).toMatchObject({ ok: true, contactId: contact.id, ...draft })
  expect(commit(session, 'close', close.intentId).accepted).toBe(true)
  const reloaded = BridgeSession.fromSaveJson(session.exportSaveJson())
  expect(reloaded.snapshot().snapshot.talent.talent.roster.outreach.contacts[0]!.status).toBe('closed')
  expect(quote(reloaded, 'quoteCrossoverContact', { action: 'closeCrossoverContact', contactId: contact.id }).ok).toBe(false)
})

it('reveals outside dates only on reply and delivers scouted self-tape evidence for the chosen part', () => {
  const { state, projectId, artist } = crossoverOutreachOpening()
  for (const slot of ['lead', 'antagonist', 'support'] as const) {
    let session = new BridgeSession(state)
    const invite = quote(session, 'quoteCrossoverInvitation', { projectId, slot, talentId: artist.id })
    expect(commit(session, 'invite', invite.intentId).accepted).toBe(true)
    session = new BridgeSession(tick(session.gameState))
    const contact = session.snapshot().snapshot.talent.talent.roster.outreach.contacts[0]!
    if (contact.status !== 'interested') continue
    expect(contact.commitmentLabel).toBeTruthy()
    while (session.gameState.market.tick < contact.availableWeek!) session = new BridgeSession(tick(session.gameState))
    const tape = quote(session, 'quoteCrossoverContact', { action: 'requestCrossoverAudition', contactId: contact.id })
    expect(tape).toMatchObject({ ok: true, slot, talentId: artist.id, projectId })
    expect(commit(session, 'tape', tape.intentId).accepted).toBe(true)
    session = new BridgeSession(tick(session.gameState))
    const result = session.snapshot().snapshot.talent.talent.roster.outreach.contacts[0]!
    expect(result).toMatchObject({ status: 'tested', slot, result: { talentId: artist.id } })
    expect(result.result!.low).toBeLessThanOrEqual(result.result!.estimate)
    expect(result.result!.high).toBeGreaterThanOrEqual(result.result!.estimate)
    return
  }
  throw new Error('The fixture supplied no willing part.')
})
