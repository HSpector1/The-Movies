import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { expect, it } from 'vitest'
import { applyActions } from '../src/core/actions.js'
import { exportCurrentState, importSave, migrateToLive } from '../src/core/save.js'
import { tick } from '../src/core/tick.js'
import { recordTvFirstAirings, tvAudienceRecognition, tvFirstAiring } from '../src/core/tvAiring.js'
import { tvDistributionAvailable } from '../src/core/tvCommission.js'
import type { GameState } from '../src/core/types.js'
import { commissioned, seasonRoute, tickUntil } from './helpers/p18-route.js'

const reload = (state: GameState) => migrateToLive(importSave(exportCurrentState(state))).state
const deliver = (state: GameState) => tickUntil(state, s => s.television!.seasons[0]!.status === 'delivered', 26, 'delivered TV master')

it('airs the delivered master through its licensed outlet and records a dated audience for each signed screen performer', () => {
  const delivered = deliver(commissioned(seasonRoute()))
  const season = delivered.television!.seasons[0]!
  expect(season.firstAiring).toBeUndefined()
  expect(tvDistributionAvailable(delivered, season, delivered.television!.agreements[0]!.terms, delivered.market.tick)).toBe(true)
  const aired = tick(reload(delivered), { develop: true })
  const result = aired.television!.seasons[0]!.firstAiring
  expect(result).toBeDefined()
  expect(result).toEqual(tvFirstAiring(aired.television, season.seasonId))
  expect(result).toMatchObject({ week: delivered.market.tick, workId: season.workId, licenceId: season.distributionLicenceId })
  expect(result!.segments.map(row => row.segmentId)).toEqual(delivered.market.segments.map(segment => segment.id))
  expect(result!.segments.reduce((total, row) => total + row.panel, 0)).toBe(1000)
  expect(new Set(result!.segments.map(row => row.liked / row.watched)).size).toBeGreaterThan(1)
  for (const segment of result!.segments) {
    expect(segment.watched).toBeGreaterThan(0)
    expect(segment.watched).toBeLessThanOrEqual(segment.panel)
    expect(segment.liked).toBeLessThanOrEqual(segment.watched)
    expect(segment.recognition.map(credit => credit.talentId)).toEqual([season.roster.cast.lead, season.roster.cast.antagonist, season.roster.cast.support])
    for (const credit of segment.recognition) {
      expect(credit.recognized).toBeGreaterThan(0)
      expect(credit.recognized).toBeLessThanOrEqual(segment.watched)
    }
  }
  const lead = season.roster.cast.lead
  expect(tvAudienceRecognition(aired.television, season.seasonId, lead)).toMatchObject({
    week: result!.week, role: 'lead', talentId: lead, segments: result!.segments.map(row => ({
      segmentId: row.segmentId, watched: row.watched, recognized: row.recognition[0]!.recognized,
    })),
  })
  expect(tvAudienceRecognition(aired.television, season.seasonId, season.roster.writerId)).toBeNull()
  expect(tick(reload(aired), { develop: true }).television!.seasons[0]!.firstAiring).toEqual(result)
  expect(tick(delivered, { develop: true }).television!.seasons[0]!.firstAiring).toEqual(result)
})

it('keeps old orders and cancelled masters unaired and a second ordinary week never pays a second fee or changes a prior broadcast', () => {
  const opening = commissioned(seasonRoute())
  const id = opening.television!.seasons[0]!.seasonId
  const cancelled = applyActions(opening, [{ kind: 'cancelTvSeason', seasonId: id }])
  expect(tick(reload(cancelled), { develop: true }).television!.seasons[0]!.firstAiring).toBeUndefined()
  const legacy = structuredClone(opening)
  delete legacy.television!.airingFromSeasonId
  const old = tick(deliver(reload(legacy)), { develop: true })
  const aired = tick(deliver(reload(opening)), { develop: true })
  expect(old.television!.seasons[0]!.firstAiring).toBeUndefined()
  expect(aired.television!.seasons[0]!.firstAiring).toBeDefined()
  expect(aired.ledger).toEqual(old.ledger)
  expect(aired.talent).toEqual(old.talent)
  expect(aired.rngState).toBe(old.rngState)
})

it('refuses forged survey counts, dates, people, unaired work and erased current evidence', () => {
  const aired = tick(deliver(commissioned(seasonRoute())), { develop: true })
  const edits: ((state: GameState) => void)[] = [
    state => state.television!.seasons[0]!.firstAiring!.week++,
    state => state.television!.seasons[0]!.firstAiring!.segments[0]!.watched++,
    state => { state.television!.seasons[0]!.firstAiring!.segments[0]!.recognition[0]!.talentId = 'invented' },
    state => { delete state.television!.seasons[0]!.firstAiring },
    state => { delete state.television!.airingFromSeasonId },
  ]
  for (const edit of edits) {
    const state = structuredClone(aired)
    edit(state)
    expect(() => reload(state)).toThrow(/airing|audience/i)
  }
})

it('requires the same exclusive licence at exhibition and never screens a master beyond its exclusive term', () => {
  const state = deliver(commissioned(seasonRoute()))
  const root = state.television!
  const season = root.seasons[0]!
  const missingGrant = { ...state, rights: { ...state.rights,
    licences: state.rights.licences.filter(grant => grant.id !== season.distributionLicenceId) } }
  expect(recordTvFirstAirings(missingGrant, root)).toBe(root)
  const expired = { ...state, market: { ...state.market,
    tick: season.deliveredWeek! + root.agreements[0]!.terms.distributionWeeks } }
  expect(recordTvFirstAirings(expired, root)).toBe(root)
  expect(recordTvFirstAirings(state, root)!.seasons[0]!.firstAiring!.licenceId).toBe(season.distributionLicenceId)
})

it('reopens the genuine signed Mac pilot with observed skill practice and never invents an earlier broadcast', () => {
  const library = JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/bridge/genuine-projection87-runtime/outgoing87.library.json.gz', import.meta.url))).toString())
  const working = library.workingCheckpointJson
  const checkpoint = JSON.parse(gunzipSync(Buffer.from(working.data, 'base64')).toString('utf8'))
  const saved = migrateToLive(importSave(checkpoint.currentSaveJson)).state
  const pilot = saved.television!.seasons.find(season => season.status === 'delivered')!
  expect(pilot.practice).toHaveLength(6)
  expect(saved.television!.airingFromSeasonId).toBeUndefined()
  const next = reload(tick(saved, { develop: true }))
  expect(tvFirstAiring(next.television, pilot.seasonId)).toBeNull()
  expect(tvAudienceRecognition(next.television, pilot.seasonId, pilot.roster.cast.lead)).toBeNull()
})

it('attributes panel recognition to the performer who actually took the part in each otherwise identical production', () => {
  const route = seasonRoute()
  const first = commissioned(route)
  const cast = route.roster.cast
  const alternate = commissioned(route, { roster: { ...route.roster,
    cast: { lead: cast.support, antagonist: cast.antagonist, support: cast.lead } } })
  const screen = (state: GameState) => tick(deliver(state), { develop: true }).television!
  const regular = screen(first)
  const recast = screen(alternate)
  const id = regular.seasons[0]!.seasonId
  expect(tvAudienceRecognition(regular, id, cast.lead)?.role).toBe('lead')
  expect(tvAudienceRecognition(recast, id, cast.lead)?.role).toBe('support')
  expect(tvAudienceRecognition(recast, id, cast.support)?.role).toBe('lead')
  const recognized = (root: typeof regular) => tvAudienceRecognition(root, id, cast.lead)!.segments.reduce((sum, row) => sum + row.recognized, 0)
  expect(recognized(regular)).toBeGreaterThan(recognized(recast))
})
