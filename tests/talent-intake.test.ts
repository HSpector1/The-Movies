import { expect, it } from 'vitest'
import { exportSave, hiringMarketView, importSave, makeSave, migrateToLive, prospectArrivalWeeks, roleOVR, scoutingReport, tick } from '../src/core/index.js'
import { openTalentIntake } from '../src/core/talentIntake.js'
import { industryManagedStudio } from './helpers/p16-fixtures.js'

it('two 18-year-olds offer distinct comedy and drama skills before their first credit', () => {
  const state = industryManagedStudio('first-look', {})
  const actors = ['comedy', 'drama'].map(kind => state.talent.find(p => p.id === 'intake-0-' + kind)!)
  const [comic, dramatic] = actors
  const reports = actors.map(person => scoutingReport(person, state.seed))
  for (const [i, person] of actors.entries()) {
    expect(person.age).toBe(18)
    expect(person.workHistory.acting).toBe(0)
    expect(person.fame).toBeLessThan(7)
    expect(hiringMarketView(state).some(r => r.talentId === person.id)).toBe(true)
    expect(reports[i]!.originLabel).toBe('Background performer')
    expect(reports[i]!.beauty).toBeTypeOf('number')
    expect(reports[i]!.attributes).toHaveLength(6)
    expect(reports[i]!.genres).toHaveLength(6)
    expect(reports[i]!.attributes[3]!.rating).toBe(Math.round(person.skills.acting.comicTiming!.perceived))
  }
  const aptitude = (i: number, genre: string) => reports[i]!.genres.find(g => g.genre === genre)!.rating
  expect(aptitude(0, 'comedy')).toBeGreaterThan(aptitude(1, 'comedy'))
  expect(aptitude(1, 'drama')).toBeGreaterThan(aptitude(0, 'drama'))
  expect(Math.abs(roleOVR(comic!, 'acting') - roleOVR(dramatic!, 'acting'))).toBeLessThan(9)
  const changed = { ...comic!, fame: 98, skills: dramatic!.skills }
  expect(scoutingReport(changed, state.seed).beauty).toBe(reports[0]!.beauty)
  const writer = state.talent.find(p => p.role === 'writer')!
  expect(scoutingReport(writer, state.seed).beauty).toBeNull()
})

it('replenishes a full industry annually, occasionally introduces a famous crossover and replays its save', () => {
  let state = industryManagedStudio('seasons-of-talent', {})
  const original = state.talent.filter(p => p.id.startsWith('intake-0-'))
  expect(original).toHaveLength(5)
  const crossover = original.find(p => p.fame >= 40)!
  expect(crossover.role).toBe('actor')
  expect(crossover.age).toBeGreaterThanOrEqual(27)
  expect(scoutingReport(crossover, state.seed).originLabel).toBeTruthy()
  expect(openTalentIntake(state)).toBe(state)
  for (let i = 0; i < 52; i++) state = tick(state)
  const next = state.talent.filter(p => p.id.startsWith('intake-1-'))
  expect(next.map(p => p.role)).toEqual(['actor', 'actor', 'writer', 'director'])
  expect(state.talent.find(p => p.id === 'intake-0-comedy')!.age).toBe(19)
  expect(state.talent.find(p => p.id === 'intake-1-comedy')!.age).toBe(18)
  const reloaded = migrateToLive(importSave(exportSave(makeSave(state)))).state
  expect(openTalentIntake(reloaded)).toBe(reloaded)
  expect(reloaded.talent.filter(p => p.id.startsWith('intake-'))).toEqual(state.talent.filter(p => p.id.startsWith('intake-')))
  state = reloaded
  while (state.market.tick < 156) state = tick(state)
  expect(state.talent.filter(person => person.id.startsWith('intake-2-'))).toHaveLength(4)
  const arrivals = state.talent.filter(p => p.id.startsWith('intake-3-'))
  expect(arrivals).toHaveLength(5)
  expect(prospectArrivalWeeks(state).get('intake-3-comedy')).toBe(156)
  expect(prospectArrivalWeeks(state).get('intake-0-comedy')).toBe(0)
  expect(scoutingReport(state.talent.find(person => person.id === 'intake-0-comedy')!, state.seed).biography)
    .toBe(scoutingReport(original.find(person => person.id === 'intake-0-comedy')!, state.seed).biography)
  expect(scoutingReport(original.find(person => person.id === 'intake-0-comedy')!, state.seed).biography)
    .not.toBe(scoutingReport(original.find(person => person.id === 'intake-0-drama')!, state.seed).biography)
  const nextCrossover = arrivals.find(p => p.fame >= 40)!
  expect(scoutingReport(nextCrossover, state.seed).originLabel).not.toBe(scoutingReport(crossover, state.seed).originLabel)
  expect(openTalentIntake(state)).toBe(state)
})
