import { expect, it } from 'vitest'
import { PROTOCOL_VERSION, SCHEMA_ID } from '../bridge/protocol.ts'
import { BRIDGE_SCHEMA } from '../bridge/schema/bridge-schema.ts'
import { parseWireValue } from '../bridge/schema/runtime.ts'
import { BridgeSession } from '../bridge/session.ts'
import { tickUntil } from './helpers/p18-route.js'
import { independentPitch } from './helpers/tv-outside-role.js'

function envelope(session: BridgeSession) {
  return { protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID, sessionId: session.sessionId, expectedStateRevision: session.stateRevision }
}
function pitch(session: BridgeSession) {
  const result = session.industry({ ...envelope(session), type: 'industryQuery', requestId: 'tv', view: 'television', targetId: null,
    period: 'all', lane: 'recent', page: 0, pageSize: 50 })
  expect(parseWireValue(BRIDGE_SCHEMA.$defs.StudioIndustryResponse, result)).toEqual(result)
  if (!('television' in result) || !result.television) throw new Error('Missing the public television desk')
  expect(result.television.pilotOffers.find(row => row.pitchId !== 'tv-pitch-26')?.outsideRole).toBeUndefined()
  return result.television.pilotOffers.find(row => row.pitchId === 'tv-pitch-26')!
}
function submit(session: BridgeSession, intentId: string, commandId: string) {
  return session.command({ ...envelope(session), type: 'submitIntent', commandId, payload: { intentId } })
}

it('publishes distinct casting decisions, binds the performer and fee and pays the delivery premium exactly once', () => {
  const session = new BridgeSession(independentPitch(), 'vera-offer')
  const offer = pitch(session)
  const option = offer.outsideRole!
  expect(option).toMatchObject({ name: 'Vera Fenwick', talentId: 'intake-120-comedy', slot: 'support', status: 'offered',
    sourceTitle: 'After the Last Reel Television', airedWeek: 6301, evidence: { segmentId: 'adult', recognized: 109, watched: 184, liked: 124 },
    fee: 4640, deliveryPremium: 6960, requiredCash: 1376636, earnedPremium: 0 })
  expect(offer.commission.seriesTitle).toBe('The Iron Insurgent on Television')
  expect(offer.acceptIntent?.detail).toContain('passes on the paid alternative for Vera Fenwick')
  for (const intent of [option.acceptIntent!, option.declineIntent!]) {
    expect(intent.confirmation).toBe('required')
    expect(session.snapshot().availableIntents).toContainEqual(intent)
  }
  expect(submit(session, option.acceptIntent!.intentId + '-altered', 'fabricated').accepted).toBe(false)
  expect(submit(session, option.acceptIntent!.intentId, 'cast-vera').accepted).toBe(true)
  const accepted = pitch(session)
  expect(accepted.outsideRole).toMatchObject({ status: 'accepted', decisionWeek: 6311, acceptIntent: null, declineIntent: null, earnedPremium: 0 })
  expect(submit(session, option.declineIntent!.intentId, 'stale-pass').accepted).toBe(false)
  const delivered = tickUntil(session.gameState, state => state.television!.seasons.at(-1)!.status === 'delivered', 15, 'outside pilot delivery')
  const reopened = BridgeSession.fromSaveJson(new BridgeSession(delivered, 'delivered').exportSaveJson())
  expect(pitch(reopened).outsideRole?.earnedPremium).toBe(6960)
  const talent = reopened.snapshot().snapshot.talent.talent
  const vera = talent.profiles.find(person => person.talentId === option.talentId)!
  expect(vera.careerIdentityLabel).toBe('2 television credits · Supporting actor, Lead actor')
  expect(vera.disciplines.find(row => row.discipline === 'acting')!.workHistory).toBe(0)
  const craft = talent.profiles.find(person => person.name === 'Norma Hartwell')!
  expect(craft.careerIdentityLabel).toContain('Film · Craft')
  expect(craft.careerIdentityLabel).toMatch(/television credit.*Craft lead/)
  expect(talent.profiles.some(person => !person.career.television && person.careerIdentityLabel === 'Career identity not yet established')).toBe(true)
  expect(reopened.gameState.television!.receipts.filter(row => row.kind === 'outsideRoleFee').map(row => row.amount)).toEqual([4640])
  expect(reopened.gameState.television!.seasons.at(-1)!.credits).toContainEqual(expect.objectContaining({ role: 'support', talentId: option.talentId }))
})

it('passing preserves the original cast, its funding and the original-cast signing choice', () => {
  const session = new BridgeSession(independentPitch(), 'original-cast')
  const offer = pitch(session)
  const cash = session.gameState.studio.cash
  expect(submit(session, offer.outsideRole!.declineIntent!.intentId, 'pass').accepted).toBe(true)
  const passed = pitch(session)
  expect(passed.outsideRole).toMatchObject({ status: 'declined', acceptIntent: null, declineIntent: null })
  expect(session.gameState.studio.cash).toBe(cash)
  expect(submit(session, offer.outsideRole!.acceptIntent!.intentId, 'stale-fee').accepted).toBe(false)
  expect(submit(session, passed.acceptIntent!.intentId, 'original').accepted).toBe(true)
  expect(session.gameState.television!.seasons.at(-1)!.roster.cast.support).toBe(offer.commission.roster.cast.support)
  expect(session.gameState.television!.receipts.some(row => row.kind === 'outsideRoleFee')).toBe(false)
})
