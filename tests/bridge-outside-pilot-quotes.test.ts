import { expect, it } from 'vitest'
import { PROTOCOL_VERSION, SCHEMA_ID, validateQuote } from '../bridge/protocol.ts'
import { BRIDGE_SCHEMA } from '../bridge/schema/bridge-schema.ts'
import { parseWireValue } from '../bridge/schema/runtime.ts'
import { BridgeSession } from '../bridge/session.ts'
import { applyActions } from '../src/core/actions.js'
import type { TvRoster, CommissionTvSeasonRequest } from '../src/core/tvTypes.js'
import { request, seasonRoute, tickUntil } from './helpers/p18-route.js'

function envelope(session: BridgeSession, commandId: string) {
  return { protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID, sessionId: session.sessionId,
    expectedStateRevision: session.stateRevision, commandId }
}

function readQuote(session: BridgeSession, type: 'quoteTvPilot' | 'quoteFirstTvSeason', draft: CommissionTvSeasonRequest | { pilotSeasonId: string; roster: TvRoster }) {
  const parsed = validateQuote({ ...envelope(session, type), type, draft })
  if (!parsed.ok) throw new Error('The television draft was rejected by the wire parser.')
  const result = session.quote(parsed.quote)
  if (!result.accepted || !(result.quote.kind === 'pitchTvPilot' || result.quote.kind === 'orderFirstTvSeason')) {
    throw new Error('The bridge did not return the requested pilot quote.')
  }
  expect(parseWireValue(BRIDGE_SCHEMA.$defs.StudioBridgeQuoteResponse, result)).toEqual(result)
  return result.quote
}

function commit(session: BridgeSession, commandId: string, intentId: string) {
  return session.command({ ...envelope(session, commandId), type: 'submitIntent', payload: { intentId } })
}

it('binds the pilot pitch to its session, revision, property, roster and title without paying the production advance', () => {
  const route = seasonRoute()
  const session = new BridgeSession(route.state, 'pitch-room')
  const other = new BridgeSession(route.state, 'other-pitch-room')
  const original = request(route)
  const pitch = readQuote(session, 'quoteTvPilot', original)
  expect(pitch).toMatchObject({ ok: true, startsNow: false, kind: 'pitchTvPilot', quote: { weeks: 12, floor: 75_000 }, terms: { fee: 150_000 } })
  expect(pitch.pilotPickupLabel).toContain(String(route.state.market.tick + 8))
  expect(readQuote(other, 'quoteTvPilot', original).intentId).not.toBe(pitch.intentId)
  const renamed = readQuote(session, 'quoteTvPilot', { ...original, seriesTitle: 'A second draft' })
  expect(renamed.intentId).not.toBe(pitch.intentId)
  expect(commit(other, 'foreign', pitch.intentId).accepted).toBe(false)
  expect(commit(session, 'pitch', pitch.intentId).accepted).toBe(true)
  expect(session.stateRevision).toBe(1)
  expect(commit(session, 'stale', renamed.intentId).accepted).toBe(false)
  expect(readQuote(session, 'quoteTvPilot', original).ok).toBe(false)
  const saved = JSON.parse(session.exportSaveJson()).state
  expect(saved.studio.cash).toBe(route.state.studio.cash)
  expect(saved.television.pilotPitches).toHaveLength(1)
  expect(saved.television.seasons).toEqual([])
})

it('freezes the chosen returning or replacement roster and refuses an unrelated or unavailable pilot', () => {
  const route = seasonRoute()
  const commission = request(route)
  let state = applyActions(route.state, [{ kind: 'pitchTvPilot', commission }])
  state = applyActions(state, [{ kind: 'acceptTvPilot', pitchId: state.television!.pilotPitches![0]!.pitchId }])
  const pilot = state.television!.seasons[0]!
  const draft = { pilotSeasonId: pilot.seasonId, roster: commission.roster }
  const pending = new BridgeSession(state, 'pilot-in-production')
  expect(readQuote(pending, 'quoteFirstTvSeason', draft)).toMatchObject({ ok: false, startsNow: false })
  const grant = state.rights.licences.find(row => row.id === pilot.distributionLicenceId)!
  state = tickUntil(state, current => current.market.tick === grant.endWeekExclusive, 18, 'first-season order')
  const session = new BridgeSession(state, 'season-order')
  const wrong = readQuote(session, 'quoteFirstTvSeason', { ...draft, pilotSeasonId: 'missing-pilot' })
  expect(wrong.ok).toBe(false)
  expect(commit(session, 'unknown', wrong.intentId).accepted).toBe(false)
  const returning = readQuote(session, 'quoteFirstTvSeason', draft)
  const roster = { ...draft.roster, cast: { ...draft.roster.cast, lead: route.crews[0]!.cast.lead } }
  const recast = readQuote(session, 'quoteFirstTvSeason', { ...draft, roster })
  expect(recast).toMatchObject({ ok: true, startsNow: true, kind: 'orderFirstTvSeason', terms: { fee: 600_000 } })
  expect(returning.intentId).not.toBe(recast.intentId)
  expect(commit(session, 'order', recast.intentId).accepted).toBe(true)
  expect(commit(session, 'already-ordered', returning.intentId).accepted).toBe(false)
  const television = JSON.parse(session.exportSaveJson()).state.television
  expect(television.series[0].seasonIds).toHaveLength(2)
  expect(television.seasons[0].roster).toEqual(draft.roster)
  expect(television.seasons[1].roster).toEqual(roster)
})
