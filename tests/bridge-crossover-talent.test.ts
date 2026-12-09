import { expect, it } from 'vitest'
import { assignableForFilm } from '../src/core/employment.js'
import { PROTOCOL_VERSION, SCHEMA_ID } from '../bridge/protocol.ts'
import { BridgeSession } from '../bridge/session.ts'
import { industryManagedStudio } from './helpers/p16-fixtures.js'

it('creates a named crossover in the contract market once, with the selected age and star power', () => {
  const session = new BridgeSession(industryManagedStudio('crossover-market', {}), 'crossover-market')
  const before = session.snapshot()
  const option = before.availableIntents.find(item => item.kind === 'createCrossoverTalent')!
  expect(option).toBeDefined()
  const command = { protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID, sessionId: session.sessionId,
    expectedStateRevision: before.stateRevision, type: 'submitIntent' as const, commandId: 'add-star',
    payload: { intentId: option.intentId, crossover: { name: 'The Rock', age: 28, fame: 85, background: 'wrestling' as const } } }
  const receipt = session.command(command)
  if (!receipt.accepted) throw new Error(receipt.message)
  expect(session.command(command)).toEqual(receipt)
  expect(receipt.snapshot.casting.casting.board!.hiringCandidates.filter(row => row.name === 'The Rock')).toHaveLength(1)
  const restored = BridgeSession.fromSaveJson(session.exportSaveJson(), 'recovered')
  const profile = restored.snapshot().snapshot.talent.talent.profiles.find(row => row.name === 'The Rock')
  expect(profile).toMatchObject({ age: 28, starPower: 85, profession: 'actor', scouting: {
    originLabel: expect.stringMatching(/wrestl/i), beauty: expect.any(Number),
  } })
  expect(profile!.talentId).toMatch(/^authored-crossover-wrestling-/)
  const fresh = restored.snapshot()
  const noDraft = restored.command({ ...command, sessionId: restored.sessionId, commandId: 'empty', expectedStateRevision: fresh.stateRevision,
    payload: { intentId: fresh.availableIntents.find(row => row.kind === 'createCrossoverTalent')!.intentId } })
  expect(noDraft.accepted).toBe(false)
  expect(restored.stateRevision).toBe(fresh.stateRevision)

  const starId = profile!.talentId
  const envelope = { protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID, sessionId: restored.sessionId,
    expectedStateRevision: restored.stateRevision }
  const quote = restored.quote({ ...envelope, commandId: 'offer', type: 'quoteCasting', draft: {
    kind: 'signActor', projectId: null, signTalentId: starId, signTermWeeks: 52,
    slateLead: null, slateAntagonist: null, slateSupport: null, directorId: null, castLead: null,
    castAntagonist: null, castSupport: null, craftLeadId: null, budgetNegative: null, budgetMarketing: null,
  } })
  if (!quote.accepted) throw new Error(quote.message)
  const signed = restored.command({ ...envelope, commandId: 'hire', type: 'submitIntent', payload: { intentId: quote.quote.intentId } })
  if (!signed.accepted) throw new Error(signed.message)
  expect(assignableForFilm(restored.gameState, starId)).toBe(true)
  expect(signed.snapshot.talent.talent.roster.rows.find(row => row.talentId === starId)?.population).toBe('employed')
  expect(signed.snapshot.casting.casting.board!.hiringCandidates.some(row => row.talentId === starId)).toBe(false)
})
