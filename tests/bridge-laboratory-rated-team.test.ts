import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { beforeAll, expect, it } from 'vitest'
import { laboratoryActionSpecs } from '../bridge/laboratory.ts'
import { applyActions } from '../src/core/actions.js'
import { exportSave, importSave, makeSave, migrateToLive } from '../src/core/save.js'
import { researchWeekQuote, scientistResearchRating, validateTechnology } from '../src/core/technology.js'
import { tick } from '../src/core/tick.js'
import type { GameState } from '../src/core/types.js'
import { p13aResearchEntry } from '../src/harness/p13a/fixtures.js'

let ready: GameState
let laboratoryFacilityId: string
let scientistId: string

beforeAll(() => {
  const entry = p13aResearchEntry()
  laboratoryFacilityId = entry.operations.facilities.find(f => f.capability === 'laboratory')!.id
  ready = applyActions(entry, [{ kind: 'recruitScientist', laboratoryFacilityId }])
  scientistId = ready.talent.find(p => p.role === 'scientist' && ready.contracts.some(c => c.talentId === p.id))!.id
})

function assignedFromLaboratory(state: GameState) {
  const spec = laboratoryActionSpecs(state).find(s => s.action.kind === 'assignResearchScientist' &&
    s.action.scientistId === scientistId && s.action.technologyId === 'synchronized-sound')!
  expect(spec.enabled).toBe(true)
  expect(spec.detail).toContain('Scouted fit')
  return applyActions(state, [spec.action])
}

function project(state: GameState) {
  return state.technology.projects.find(p => p.studioId === state.hollywood!.playerStudioId)!
}

it('seats the real published candidate, spends the quoted budget, preserves the credited grade and rejects fabricated output', () => {
  let state = assignedFromLaboratory(ready)
  const available = laboratoryActionSpecs(ready).find(spec => spec.action.kind === 'recruitScientist')
  expect(available?.detail).toMatch(/Lighting control \d+\/99 · Programmable lighting cues \d+\/99 · Synchronized sound \d+\/99 · Work ethic \d+\/99/)
  const initial = project(state)
  const person = state.talent.find(p => p.id === scientistId)!
  const grade = scientistResearchRating(person, initial.technologyId, 'actual')
  expect(initial.seats[0]!.researchRating).toBe(grade)
  state = applyActions(state, [{ kind: 'beginResearch', projectId: initial.id, budgetPerWeek: 10_000 }])
  const forecast = researchWeekQuote(state, project(state))
  expect(forecast.output).toBeCloseTo(1.5 + grade / 100)
  expect(forecast.remainingWeeks).toBe(Math.ceil(64 / forecast.output))
  const earned = tick(state)
  expect(project(earned).verifiedWork).toBe(forecast.output)
  expect(project(earned).weeks[0]).toMatchObject({ units: Math.round(forecast.output * 160_000), spend: 10_000 })
  const bytes = exportSave(makeSave(earned))
  const restored = migrateToLive(importSave(bytes)).state
  expect(exportSave(makeSave(restored))).toBe(bytes)
  expect(project(tick(restored))).toEqual(project(tick(earned)))
  const forged = structuredClone(earned)
  project(forged).seats[0]!.researchRating = grade === 99 ? 98 : grade + 1
  expect(() => validateTechnology(forged)).toThrow(/raw research output/)
  expect(() => validateTechnology(earned, true, new Map(), false)).toThrow()
})

it('retains the original rate for a project opened under the old rules even when the same scientist rejoins from the current UI', () => {
  const original = applyActions(ready, [{ kind: 'assignResearchScientist', scientistId, laboratoryFacilityId }])
  const id = project(original).id
  const oldBytes = exportSave(makeSave(original))
  const old = migrateToLive(importSave(oldBytes)).state
  expect(exportSave(makeSave(old))).toBe(oldBytes)
  const released = applyActions(old, [{ kind: 'releaseResearchSeat', projectId: id, scientistId }])
  const reseated = assignedFromLaboratory(released)
  const resumed = applyActions(reseated, [{ kind: 'beginResearch', projectId: id, budgetPerWeek: 10_000 }])
  expect(project(resumed).seats.every(s => s.researchRating === undefined)).toBe(true)
  expect(researchWeekQuote(resumed, project(resumed)).output).toBe(1.5)
})

it('turns higher actual skills and work ethic into faster funded and unfunded results while preserving the public scouting estimate', () => {
  const person = ready.talent.find(t => t.id === scientistId)!
  const altered = (acoustics: number, ethic: number) => {
    const scientist = { ...person, workEthic: ethic, skills: { ...person.skills,
      research: { ...person.skills.research, acoustics: { actual: acoustics, perceived: 55 }, engineering: { actual: 55, perceived: 55 } } } }
    const assigned = assignedFromLaboratory({ ...ready, talent: ready.talent.map(t => t.id === person.id ? scientist : t) })
    const work = (budget: number) => researchWeekQuote(assigned, { ...project(assigned), status: 'active', budgetPerWeek: budget }).output
    return { scientist, base: work(0), funded: work(10_000) }
  }
  const expert = altered(95, 70), novice = altered(15, 70), dedicated = altered(95, 95)
  expect(expert.base).toBeGreaterThan(novice.base)
  expect(dedicated.funded).toBeGreaterThan(expert.funded)
  expect(expert.funded - expert.base).toBeCloseTo(0.5)
  expect(scientistResearchRating(expert.scientist, 'synchronized-sound')).toBe(scientistResearchRating(novice.scientist, 'synchronized-sound'))
  expect(scientistResearchRating(expert.scientist, 'lighting-control-01', 'actual')).toBe(scientistResearchRating(novice.scientist, 'lighting-control-01', 'actual'))
})

it('reopens and continues the genuine two-laboratory predecessor without re-pricing its work history', () => {
  const source = gunzipSync(readFileSync(new URL('./fixtures/p13b/legacy-v22-two-labs-cooperating-782.json.gz', import.meta.url))).toString('utf8')
  const historical = JSON.parse(source).state.technology.projects[0]
  const restored = migrateToLive(importSave(source)).state
  const before = project(restored)
  expect(before.weeks).toEqual(historical.weeks)
  expect(before.verifiedWork).toBe(19.5)
  expect(researchWeekQuote(restored, before).output).toBe(9.75)
  const advanced = project(tick(restored))
  expect(advanced.weeks.slice(0, 2)).toEqual(historical.weeks)
  expect(advanced.verifiedWork).toBe(29.25)
})
