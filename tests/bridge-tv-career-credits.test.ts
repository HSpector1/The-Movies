import { expect, it } from 'vitest'
import { industryPage } from '../bridge/industry.ts'
import { peopleProjection } from '../bridge/people.ts'
import { parseWireValue } from '../bridge/schema/runtime.ts'
import { BRIDGE_SCHEMA, PROTOCOL_VERSION, SCHEMA_ID } from '../bridge/protocol.ts'
import type { IndustryQuery } from '../bridge/schema/industry-schema.ts'
import { applyActions } from '../src/core/actions.js'
import { commitPictureToReleaseRefusal } from '../src/core/releaseAuthority.js'
import { tick } from '../src/core/tick.js'
import { deliveredTvCreditsByPerson } from '../src/core/tvReaders.js'
import type { GameState } from '../src/core/types.js'
import { exportSave, importSave, makeSave, migrateToLive } from '../src/core/save.js'
import { commissioned, seasonRoute, tickUntil } from './helpers/p18-route.js'
import { greenlightWith } from './helpers/p18-season-world.js'

it('keeps credited TV work and a later film distinct across release of the actor and save reload', () => {
  const route = seasonRoute()
  const live = commissioned(route, {seriesTitle: 'The Long Night'})
  const lead = route.roster.cast.lead
  const credits = (state: GameState) => deliveredTvCreditsByPerson(state.television)
  const first = live.television!.seasons[0]!
  expect(credits(live).size).toBe(0)
  const cancelled = applyActions(live, [{kind:'cancelTvSeason', seasonId:first.seasonId}])
  expect(credits(cancelled).size).toBe(0)
  const delivered = tickUntil(live, s => s.television!.seasons[0]!.status === 'delivered', 21, 'delivery')
  const week = delivered.market.tick
  const company = credits(delivered)
  expect(company.size).toBe(6)
  for (const member of first.credits) {
    expect(company.get(member.talentId)).toMatchObject([{role:member.role, seasonId:first.seasonId,
      seriesTitle:'The Long Night', seasonNumber:1, deliveredWeek:week}])
  }
  const tvCredit = company.get(lead)![0]!
  const film = greenlightWith(delivered, route.roster)
  let state = film.state
  for (let n = 0; n < 52 && !state.studio.releasedFilms.some(f => f.productionId === film.productionId); n++) {
    const task = () => state.operations.workflows.find(w => w.productionId === film.productionId)?.shootingTask?.status
    if (task() === 'unassigned') state = applyActions(state, [{kind:'assignShootingDirector', productionId:film.productionId, directorId:route.roster.directorId}])
    if (task() === 'blocked') state = applyActions(state, [{kind:'clearSceneryLoadIn', productionId:film.productionId}])
    if (task() === 'ready') state = applyActions(state, [{kind:'scheduleShootingTake', productionId:film.productionId}])
    if (commitPictureToReleaseRefusal(state, film.productionId) === null) {
      state = applyActions(state, [{kind:'commitPictureToRelease', productionId:film.productionId}])
    }
    state = tick(state, { develop:true })
  }
  expect(state.studio.releasedFilms.some(f => f.productionId === film.productionId)).toBe(true)
  state = applyActions(state, [{kind:'releaseTalent', talentId:lead}])
  state = migrateToLive(importSave(exportSave(makeSave(state)))).state
  expect(credits(state).get(lead)).toEqual([tvCredit])
  const profile = peopleProjection(state).profiles.find(p => p.talentId === lead)!
  expect(profile.career.provenanceNotice).toContain(`The Long Night, season 1 · Lead actor · Delivered week ${week}`)
  expect(profile.career.television).toMatchObject([{
    seasonId: first.seasonId, role: 'lead', practice: {
      discipline: 'acting', workUnits: 5, returningRole: false,
      skills: [{key:'actingTechnique', before:expect.any(Number), after:expect.any(Number)}, {key:'screenPresence'}],
    },
  }])
  expect(parseWireValue(BRIDGE_SCHEMA.$defs.StudioPersonCareerSnapshot, profile.career)).toEqual(profile.career)
  expect(profile.career.rows.map(row => row.filmId)).toContain(film.productionId)
  expect(profile.career.rows.map(row => row.filmId)).not.toContain(first.seasonId)
  const browse = (page: number, period: IndustryQuery['period'] = 'all') => industryPage(state, 'read', 0, {
    protocolVersion:PROTOCOL_VERSION, schemaId:SCHEMA_ID, sessionId:'read', requestId:'credits',
    expectedStateRevision:0, type:'industryQuery', view:'person', targetId:lead, page, pageSize:1, lane:'recent', period,
  })
  const newest = browse(0)
  expect(newest.films[0]?.filmId).toBe(film.productionId)
  const older = browse(1)
  expect(older.totalRows).toBe(newest.totalRows)
  expect(older.activities).toMatchObject([{headline:'The Long Night · Television, season 1', week, filmId:null, detail:expect.stringContaining(`Lead actor · Delivered week ${week}`)}])
  expect(parseWireValue(BRIDGE_SCHEMA.$defs.StudioIndustryResponse, older)).toEqual(older)
  expect(browse(0,'authored').activities).toEqual([])
  expect(browse(1,'live').activities).toEqual(older.activities)
  expect(browse(1,'recent').activities).toEqual(older.activities)
  const lastWeek = week + 52
  while (state.market.tick < lastWeek) state = tick(state)
  expect(browse(0,'recent').activities).toEqual([])
  expect(browse(1,'all').activities).toEqual(older.activities)
}, 300_000)
