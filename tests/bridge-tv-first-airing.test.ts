import { expect, it } from 'vitest'
import { PROTOCOL_VERSION, SCHEMA_ID } from '../bridge/protocol.ts'
import { BRIDGE_SCHEMA } from '../bridge/schema/bridge-schema.ts'
import { parseWireValue } from '../bridge/schema/runtime.ts'
import { BridgeSession } from '../bridge/session.ts'
import { exportCurrentState } from '../src/core/save.js'
import { tick } from '../src/core/tick.js'
import { tvAudienceRecognition, tvFirstAiring } from '../src/core/tvAiring.js'
import type { GameState } from '../src/core/types.js'
import { commissioned, seasonRoute, tickUntil } from './helpers/p18-route.js'

function publicRecords(state: GameState) {
  const session = BridgeSession.fromSaveJson(exportCurrentState(state))
  const season = state.television!.seasons[0]!
  const actor = season.credits.find(row => row.role === 'lead')!.talentId
  const snapshot = session.snapshot()
  const request = { protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID, sessionId: session.sessionId, requestId: 'audience',
    expectedStateRevision: session.stateRevision, type: 'industryQuery', page: 0, pageSize: 50, lane: 'recent', period: 'all' } as const
  const desk = session.industry({ ...request, view: 'television', targetId: null })
  const industry = session.industry({ ...request, view: 'person', targetId: actor })
  expect(parseWireValue(BRIDGE_SCHEMA.$defs.StudioIndustryResponse, desk)).toEqual(desk)
  expect(parseWireValue(BRIDGE_SCHEMA.$defs.StudioBridgeSnapshotResponse, snapshot)).toEqual(snapshot)
  if (!('television' in desk) || !desk.television || !('activities' in industry)) throw new Error('Missing actual TV or Industry record')
  const profiles = snapshot.snapshot.talent.talent.profiles
  const byPerson = (id: string) => profiles.find(person => person.talentId === id)!.career.television!.find(credit => credit.seasonId === season.seasonId)!
  return { season, actor, airing: desk.television.seasons[0]!.firstAiring, byPerson, industry: industry.activities.find(row => row.eventId.startsWith('tv-credit:'))!.detail }
}

it('publishes only the real dated survey across TV, personal career, and Industry history', () => {
  const delivered = tickUntil(commissioned(seasonRoute()), state => state.television!.seasons[0]!.status === 'delivered', 26, 'completed broadcast master')
  const initial = publicRecords(delivered)
  expect(initial.airing).toBeUndefined()
  expect(initial.byPerson(initial.actor).audienceRecognition).toBeUndefined()
  const aired = tick(delivered, { develop: true })
  const row = publicRecords(aired)
  const source = tvFirstAiring(aired.television, row.season.seasonId)!
  expect(row.airing).toEqual({ ...source, segments: source.segments.map(({ recognition: _people, ...counts }) => counts) })
  const personal = tvAudienceRecognition(aired.television, row.season.seasonId, row.actor)!
  expect(row.byPerson(row.actor).audienceRecognition).toEqual(personal)
  expect(row.byPerson(row.season.credits.find(person => person.role === 'writer')!.talentId).audienceRecognition).toBeUndefined()
  expect(row.industry).toContain(`First airing week ${source.week}`)
  for (const segment of personal.segments) expect(row.industry).toContain(`${segment.recognized} of ${segment.watched} viewers recognized`)
})
