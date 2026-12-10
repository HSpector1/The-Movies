import { expect, it } from 'vitest'
import { PROTOCOL_VERSION, SCHEMA_ID } from '../bridge/protocol.ts'
import { BRIDGE_SCHEMA } from '../bridge/schema/bridge-schema.ts'
import { parseWireValue } from '../bridge/schema/runtime.ts'
import { BridgeSession } from '../bridge/session.ts'
import { applyActions } from '../src/core/actions.js'
import { tick } from '../src/core/tick.js'
import { paidEpisodeSeason } from './helpers/episode-season.js'

function envelope(session: BridgeSession) {
  return { protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID, sessionId: session.sessionId, expectedStateRevision: session.stateRevision }
}

function seasons(session: BridgeSession) {
  const page = session.industry({ ...envelope(session), requestId: 'episode-desk', type: 'industryQuery', view: 'television',
    targetId: null, page: 0, pageSize: 50, lane: 'recent', period: 'all' })
  if (!('television' in page) || !page.television) throw new Error('Expected a television page.')
  expect(parseWireValue(BRIDGE_SCHEMA.$defs.StudioIndustryResponse, page)).toEqual(page)
  return page.television.seasons
}

function quote(session: BridgeSession, seasonId: string, doubleBills: number[]) {
  const response = session.quote({ ...envelope(session), type: 'quoteTvEpisodeSchedule', commandId: 'calendar-review', draft: { seasonId, doubleBills } })
  if (!response.accepted || response.quote.kind !== 'fileTvEpisodeSchedule') throw new Error('Expected an episode schedule review.')
  expect(parseWireValue(BRIDGE_SCHEMA.$defs.StudioBridgeQuoteResponse, response)).toEqual(response)
  return response.quote
}

function submit(session: BridgeSession, commandId: string, intentId: string) {
  return session.command({ ...envelope(session), type: 'submitIntent', commandId, payload: { intentId } })
}

it('files exactly the reviewed six-episode calendar for this session and revision, preserving payroll and the pilot record', () => {
  const opening = paidEpisodeSeason()
  const session = new BridgeSession(opening, 'studio-episode-desk')
  const rows = seasons(session)
  expect(rows.find(s => s.status === 'delivered')?.episodeSchedule).toBeUndefined()
  const live = rows.find(s => s.status === 'live')!
  expect(live.episodeSchedule).toMatchObject({ canFile: true, filedWeek: null, doubleBills: [], dates: Array.from({ length: 6 }, (_, i) =>
    ({ episode: i + 1, offset: i, week: null, status: 'proposed' })) })
  expect(session.snapshot().availableIntents.some(i => i.kind === 'fileTvEpisodeSchedule')).toBe(false)
  for (const invalid of [[2,3], [7], [2,2]]) {
    const refused = quote(session, live.seasonId, invalid)
    expect(refused).toMatchObject({ ok: false, dates: [] })
    expect(submit(session, 'invalid-' + invalid.join('-'), refused.intentId).accepted).toBe(false)
  }
  const earlier = quote(session, live.seasonId, [])
  const pairs = [2,5]
  const reviewed = quote(session, live.seasonId, pairs)
  expect(reviewed).toMatchObject({ ok: true, draft: { seasonId: live.seasonId, doubleBills: [2,5] } })
  expect(reviewed.dates.map(r => r.offset)).toEqual([0,0,1,2,2,3])
  const other = new BridgeSession(opening, 'another-studio-session')
  expect(submit(other, 'foreign', reviewed.intentId).accepted).toBe(false)
  pairs[0] = 4
  reviewed.draft.doubleBills[0] = 6
  expect(submit(session, 'file-running-order', reviewed.intentId).accepted).toBe(true)
  expect(submit(session, 'stale', earlier.intentId).accepted).toBe(false)
  expect(session.gameState.studio.cash).toBe(opening.studio.cash)
  const reopened = BridgeSession.fromSaveJson(session.exportSaveJson())
  expect(seasons(reopened).find(s => s.seasonId === live.seasonId)?.episodeSchedule)
    .toMatchObject({ filedWeek: opening.market.tick, doubleBills: [2,5] })
  let state = reopened.gameState
  for (let weeks = 0; state.television!.seasons.at(-1)!.status === 'live' && weeks < 21; weeks++) {
    state = tick(state, { develop: true })
  }
  expect(state.television!.seasons.at(-1)!.status).toBe('delivered')
  const delivery = state.market.tick
  state = tick(state, { develop: true })
  const midrun = BridgeSession.fromSaveJson(new BridgeSession(state).exportSaveJson())
  const schedule = seasons(midrun).find(s => s.seasonId === live.seasonId)!.episodeSchedule!
  expect(schedule.canFile).toBe(false)
  expect(schedule.dates.map(r => [r.week, r.status])).toEqual([
    [delivery, 'aired'], [delivery, 'aired'], [delivery + 1, 'scheduled'], [delivery + 2, 'scheduled'],
    [delivery + 2, 'scheduled'], [delivery + 3, 'scheduled']])
  expect(quote(midrun, live.seasonId, []).ok).toBe(false)
  expect(quote(midrun, rows.find(s => s.status === 'delivered')!.seasonId, []).ok).toBe(false)
}, 30_000)


it('retains a cancelled running order as six unserved episodes and leaves a past unfiled season without a calendar', () => {
  const opening = paidEpisodeSeason()
  const seasonId = opening.television!.seasons.at(-1)!.seasonId
  const cancelled = applyActions(opening, [
    { kind: 'fileTvEpisodeSchedule', seasonId, doubleBills: [2, 5] },
    { kind: 'cancelTvSeason', seasonId },
  ])
  const cancelledSession = BridgeSession.fromSaveJson(new BridgeSession(cancelled).exportSaveJson())
  const board = seasons(cancelledSession).find(s => s.seasonId === seasonId)!.episodeSchedule!
  expect(board).toMatchObject({ canFile: false, filedWeek: opening.market.tick, doubleBills: [2, 5] })
  expect(board.dates).toHaveLength(6)
  expect(board.dates.every(row => row.week === null && row.status === 'cancelled')).toBe(true)
  expect(quote(cancelledSession, seasonId, []).ok).toBe(false)
  let state = opening
  for (let weeks = 0; state.television!.seasons.at(-1)!.status === 'live' && weeks < 21; weeks++) {
    state = tick(state, { develop: true })
  }
  expect(state.television!.seasons.at(-1)!.status).toBe('delivered')
  const afterPremiere = new BridgeSession(tick(state, { develop: true }))
  expect(seasons(afterPremiere).find(s => s.seasonId === seasonId)!.episodeSchedule).toBeUndefined()
  expect(quote(afterPremiere, seasonId, []).ok).toBe(false)
})
