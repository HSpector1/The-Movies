import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { expect, it } from 'vitest'
import { exportCurrentState, generateWorld, importSave, migrateToLive, tick } from '../../../src/core/index.js'
import { talentHubRoster, talentProfile } from './adapter.ts'
import { industryManagedStudio } from '../../../tests/helpers/p16-fixtures.js'

it('dates an opening professional’s first record and keeps that same biography after a birthday and reload', () => {
  let state = generateWorld('opening-personnel-register')
  const writer = state.talent.find(person => person.role === 'writer' && person.age >= 30)!
  const report = talentProfile(state, writer.id)!.scouting
  expect(report.biography).toContain(`The opening industry register lists this writer at age ${Math.floor(writer.age)} (1920 · Week 1).`)
  expect(report.originLabel).toBe('Opening industry roster')
  expect(report.arrivalWeek).toBeNull()
  expect(talentHubRoster(state).find(person => person.id === writer.id)!.scouting).toEqual(report)
  for (let week = 0; week < 52; week++) state = tick(state)
  const reopened = migrateToLive(importSave(exportCurrentState(state))).state
  expect(talentProfile(reopened, writer.id)!.scouting.biography).toBe(report.biography)
})

it('keeps the intake’s background, exact entry age and date distinct from the opening register', () => {
  let state = industryManagedStudio('new-career-record', {})
  while (state.market.tick < 52) state = tick(state)
  const newcomer = talentProfile(state, 'intake-1-comedy')!.scouting
  expect(newcomer.originLabel).toBe('Background performer')
  expect(newcomer.biography).toContain('Entered the industry register as an actor at age 18 (1921 · Week 1).')
  expect(newcomer.arrivalWeek).toBe(52)
})

it('shows the surviving date for Otto Salazar in an actual older campaign', () => {
  const save = gunzipSync(readFileSync('tests/fixtures/p14/genuine-v32-c1-corpus/genuine-v32-scientist.json.gz')).toString('utf8')
  const recovered = migrateToLive(importSave(save)).state
  const profile = talentProfile(recovered, 't-sci-00')!
  expect(profile.name).toBe('Otto Salazar')
  expect(profile.scouting.biography).toContain('The surviving age record begins in 1925 · Week 1 at age 56.')
  expect(profile.scouting.biography).not.toMatch(/Entered the industry register|opening industry register/)
  expect(profile.scouting.arrivalWeek).toBeNull()
})
