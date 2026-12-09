import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { applyActions, hiringMarketView, exportCurrentState, importSave, migrateToLive, prospectArrivalWeeks, scoutingReport, tick } from '../src/core/index.js'
import { historicalProspectClass, historicalProspectProfile } from '../src/core/historicalProspects.js'
import { openTalentIntake } from '../src/core/talentIntake.js'
import { liveFromGenuine } from './helpers/p16-fixtures.js'
import { crossoverBackground } from '../src/core/crossoverTalent.js'
import { crossoverOutreachOpening } from './helpers/crossover-outreach.js'

it('introduces decades of distinct fictional adults with stable names and independent skills, scouting and ceilings', () => {
  const names = new Set<string>()
  for (let year = 1920; year <= 2010; year += 10) {
    const actors = historicalProspectClass('first history', year)
    const alternate = historicalProspectClass('second history', year)
    expect(actors.map(person => person.id)).toEqual(alternate.map(person => person.id))
    expect(actors.map(person => person.name)).toEqual(alternate.map(person => person.name))
    expect(actors).toEqual(historicalProspectClass('first history', year))
    expect(actors).toHaveLength(2)
    for (const [index, person] of actors.entries()) {
      names.add(person.name)
      const profile = historicalProspectProfile(person.id)!
      expect(profile.year).toBe(year)
      expect(person.age).toBeGreaterThanOrEqual(18)
      expect(person.fame).toBeLessThan(6)
      expect(person.workHistory.acting).toBe(0)
      expect(person.skills.acting).not.toEqual(alternate[index]!.skills.acting)
      expect(person.ceilings.acting).not.toEqual(alternate[index]!.ceilings.acting)
      expect(crossoverBackground(person)).toBeNull()
      const report = scoutingReport(person, 'first history')
      expect(report.originLabel).toBe(year + ' prospect · ' + profile.craft)
      expect(report.biography).toBe(profile.biography)
      expect(report.genres).toHaveLength(6)
      expect(report.attributes).toHaveLength(6)
    }
  }
  expect(names.size).toBe(20)
  for (const year of [1921, 1949, 2019, 2020, 2040, 2120]) expect(historicalProspectClass('first history', year)).toEqual([])
})

it('finds the original prospect on the ordinary comparison board, signs once and reopens the same contract and profile', () => {
  const { state } = crossoverOutreachOpening()
  const nell = state.talent.find(talent => talent.name === 'Nell Aldermere')!
  expect(hiringMarketView(state).filter(row => row.talentId === nell.id)).toHaveLength(1)
  expect(prospectArrivalWeeks(state).get(nell.id)).toBe(0)
  const signed = applyActions(state, [{ kind: 'signContract', talentId: nell.id, termWeeks: 52 }])
  const reopened = migrateToLive(importSave(exportCurrentState(signed))).state
  expect(openTalentIntake(reopened)).toBe(reopened)
  expect(reopened.talent.find(person => person.id === nell.id)).toEqual(nell)
  expect(reopened.contracts.filter(contract => contract.talentId === nell.id)).toHaveLength(1)
  expect(hiringMarketView(reopened).some(row => row.talentId === nell.id)).toBe(false)
  expect(prospectArrivalWeeks(reopened).get(nell.id)).toBe(0)
})

it('keeps completed earlier classes when an existing career enters the next calendar year', () => {
  const historical = readFileSync(new URL('../ui/e2e/world-first-scenery-load-in-v1/week-30-nights-of-watchtower-stage-7-ready.save.json', import.meta.url), 'utf8')
  let state = migrateToLive(importSave(historical)).state
  const priorNames = new Map(state.talent.map(person => [person.id, person.name]))
  while (state.market.tick < 53) state = tick(state)
  expect(state.talent.some(person => historicalProspectProfile(person.id))).toBe(false)
  for (const [id, name] of priorNames) expect(state.talent.find(person => person.id === id)?.name).toBe(name)
  expect(prospectArrivalWeeks(state).get('intake-1-drama')).toBe(52)
  expect(state.talent.find(person => person.id === 'intake-1-drama')).toMatchObject({ age: 18, workHistory: { acting: 0 } })
})


it('continues ordinary prospect intake in 2120 in a solvent, historical player campaign', () => {
  let state = liveFromGenuine('routeL6240')
  while (state.market.tick < 10400) state = tick(state)
  const arrivals = prospectArrivalWeeks(state)
  for (const kind of ['comedy', 'drama', 'director', 'writer']) {
    const id = 'intake-200-' + kind
    expect(arrivals.get(id)).toBe(10400)
    expect(state.talent.find(person => person.id === id)).toBeDefined()
  }
  expect(state.talent.some(person => historicalProspectProfile(person.id))).toBe(false)
}, 45_000)
