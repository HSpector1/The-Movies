import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { importSave, migrateToLive } from '../src/core/save.js'
import { nextLaboratoryOrigin } from '../src/harness/p13b/fixtures.js'
import { laboratoryActionSpecs } from '../bridge/laboratory.js'
import { applyActions } from '../src/core/actions.js'
import { activeContract, hiringMarketIds, weeklyPayroll } from '../src/core/employment.js'
import { rivalEmployment } from '../src/core/hollywood.js'
import { advanceTo } from '../src/harness/p13a/fixtures.js'
import { prospectArrivalWeeks, scoutingReport } from '../src/core/scouting.js'
import { eligibleSeatIds, researchCandidates, researchWeekQuote } from '../src/core/technology.js'
import { tick } from '../src/core/tick.js'
import { labId, project, saveRoundTrip, SCI, scientistAt, scientistWorld } from './helpers/p14c2s-fixtures.js'

describe('long-running laboratory recruitment', () => {
  it('fills the lab on two consecutive generations after all eight original scientists retire in a funded studio', () => {
    const source = new URL('./fixtures/television/after-first-airing.save.json.gz', import.meta.url)
    let state = migrateToLive(importSave(gunzipSync(readFileSync(source)).toString('utf8'))).state
    expect(state.talent.some(p => /^t-sci-/.test(p.id))).toBe(false)
    state = applyActions(state, [{ kind: 'placeFacility', placement: { blueprintId: 'research-laboratory', origin: nextLaboratoryOrigin(state) } }])
    while (!state.operations.facilities.some(f => f.capability === 'laboratory')) state = tick(state)
    const observed = state.market.tick
    const first = researchCandidates(state)
    for (const p of first) {
      expect(prospectArrivalWeeks(state).get(p.id)).toBe(observed)
      state = applyActions(state, [{ kind: 'recruitScientist', scientistId: p.id, laboratoryFacilityId: labId(state) }])
    }
    // Observe one further generation from the same position after every founder retires.
    const generations = new Map(first.map((p, slot) => [slot, new Set([p.id])]))
    const paid = new Set<string>()
    for (let i = 0; i < 5_000; i++) {
      state = tick(state)
      const successors = researchCandidates(state)
      successors.forEach((p, slot) => {
        const seen = generations.get(slot)!
        if (seen.has(p.id)) return
        seen.add(p.id)
        expect(prospectArrivalWeeks(state).get(p.id)).toBe(state.market.tick)
        const desk = paid.size % 2 === 0 ? 'recruitScientist' : 'signContract'
        state = applyActions(state, [desk === 'recruitScientist'
          ? { kind: desk, scientistId: p.id, laboratoryFacilityId: labId(state) }
          : { kind: desk, talentId: p.id, termWeeks: 208 }])
        expect(activeContract(state, p.id)?.signingBonus).toBe(18_720)
        paid.add(p.id)
      })
      if ([...generations.values()].every(ids => ids.size >= 2) && [...generations.values()].some(ids => ids.size >= 3)) break
    }
    expect(paid.size).toBeGreaterThan(8)
    expect(first.every(p => state.careerLifecycle.records.some(r => r.personId === p.id && r.status === 'retired'))).toBe(true)
    const restored = saveRoundTrip(state)
    expect(researchCandidates(restored).map(p => p.id)).toEqual(researchCandidates(state).map(p => p.id))
    expect(restored.studio.cash).toBeGreaterThan(0)
    expect(restored.hollywood!.employment.filter(r => paid.has(r.terms.talentId) && r.studioId === state.hollywood!.playerStudioId)).toHaveLength(paid.size)
  }, 180_000)

  it('keeps a rival’s paid scientists out of both desks and preserves Otto’s original offer', () => {
    const archive = new URL('./fixtures/p13b/legacy-v27-natural-rival-labs-20.json.gz', import.meta.url)
    let state = migrateToLive(importSave(gunzipSync(readFileSync(archive)).toString('utf8'))).state
    state = advanceTo(state, 240)
    state = applyActions(state, [{ kind: 'placeFacility', placement: { blueprintId: 'research-laboratory', origin: { gx: 0, gy: 9 } } }])
    state = advanceTo(state, 266)
    const rival = state.talent.find(p => p.role === 'scientist' && rivalEmployment(state, p.id, 266))!
    expect(rival).toBeDefined()
    expect(hiringMarketIds(state)).not.toContain(rival.id)
    const actions = laboratoryActionSpecs(state)
    expect(actions.some(s => s.action.kind === 'recruitScientist' && s.action.scientistId === rival.id)).toBe(false)
    expect(() => applyActions(state, [{ kind: 'recruitScientist', scientistId: rival.id, laboratoryFacilityId: labId(state) }]))
      .toThrow(/another studio/)
    const original = researchCandidates(state)[0]!
    expect(original).toMatchObject({ name: 'Otto Salazar', id: 't-sci-00' })
    expect(hiringMarketIds(state)).toContain(original.id)
    expect(actions.find(s => s.action.kind === 'recruitScientist' && s.action.scientistId === original.id)?.enabled).toBe(true)
  })

  it('first observes legacy applicants on the current calendar and both hiring desks charge the identical contract', () => {
    const old = scientistWorld()
    const original = researchCandidates(old)
    const missing = original.filter(p => !old.talent.includes(p))
    expect(missing).toHaveLength(7)
    expect(missing.every(p => !prospectArrivalWeeks(old).has(p.id))).toBe(true)
    const state = tick(saveRoundTrip(old))
    const actual = researchCandidates(state)
    expect(actual.map(p => [p.id, p.name])).toEqual(original.map(p => [p.id, p.name]))
    for (const p of missing) {
      expect(prospectArrivalWeeks(state).get(p.id)).toBe(521)
      expect(hiringMarketIds(state)).toContain(p.id)
    }
    const person = actual.find(p => p.id === missing[0]!.id)!
    const row = laboratoryActionSpecs(state).find(s => s.action.kind === 'recruitScientist' && s.action.scientistId === person.id)!
    expect(row.enabled).toBe(true)
    expect(row.detail).toContain('$18,720 signing bonus')
    const lab = applyActions(state, [row.action])
    const market = applyActions(state, [{ kind: 'signContract', talentId: person.id, termWeeks: 208 }])
    expect(lab).toEqual(market)
    expect(weeklyPayroll(market) - weeklyPayroll(state)).toBe(2_000)
    expect(state.studio.cash - market.studio.cash).toBe(18_720)
    const reopened = saveRoundTrip(lab)
    expect(activeContract(reopened, person.id)).toMatchObject({ startWeek: 521, endWeekExclusive: 729 })
    expect(prospectArrivalWeeks(reopened).get(person.id)).toBe(521)
    expect(reopened.talent.filter(t => t.id === person.id)).toHaveLength(1)
  })

  it('replaces an announced incumbent without freeing their paid position or exceeding the eight existing positions', () => {
    let state = scientistAt('hardResearch', 567)
    const replacement = researchCandidates(state).find(p => p.id.startsWith('intake-') && p.id.endsWith('-scientist-0'))!
    expect(prospectArrivalWeeks(state).get(replacement.id)).toBe(567)
    expect(scoutingReport(replacement, state.seed).originLabel).toBe('Research recruit')
    expect(activeContract(state, SCI)).toBeDefined()
    for (const p of researchCandidates(state).filter(p => p.id !== replacement.id)) {
      state = applyActions(state, [{ kind: 'signContract', talentId: p.id, termWeeks: 208 }])
    }
    expect(state.talent.filter(p => p.role === 'scientist' && activeContract(state, p.id))).toHaveLength(8)
    expect(hiringMarketIds(state)).not.toContain(replacement.id)
    expect(() => applyActions(state, [{ kind: 'signContract', talentId: replacement.id, termWeeks: 208 }])).toThrow(/already employs its eight/)
    expect(() => applyActions(state, [{ kind: 'recruitScientist', laboratoryFacilityId: labId(state), scientistId: replacement.id }])).toThrow(/already employs its eight/)
    expect(state.technology.projects.find(p => p.id === project(state).id)?.seats.some(s => s.talentId === SCI)).toBe(true)
  })

  it('releases a lapsed laboratory reservation and seats a paid replacement without losing a verified week', () => {
    let state = scientistAt('hardResearch', 728)
    const prior = project(state)
    expect(prior.weeks.length).toBeGreaterThan(0)
    expect(activeContract(state, SCI)).toBeUndefined()
    expect(eligibleSeatIds(state, prior)).not.toContain(SCI)
    expect(researchWeekQuote(state, prior)).toMatchObject({ output: 0, spend: 0 })
    const release = laboratoryActionSpecs(state).find(s => s.action.kind === 'releaseResearchSeat' && s.action.scientistId === SCI)!
    expect(release.enabled).toBe(true)
    state = applyActions(state, [release.action])
    const replacement = researchCandidates(state).find(p => p.id.startsWith('intake-') && p.id.endsWith('-scientist-0'))!
    state = applyActions(state, [
      { kind: 'recruitScientist', scientistId: replacement.id, laboratoryFacilityId: labId(state) },
      { kind: 'assignResearchScientist', scientistId: replacement.id, laboratoryFacilityId: labId(state) },
    ])
    const after = project(saveRoundTrip(state))
    expect(after.seats.find(s => s.talentId === SCI)?.releasedWeek).toBe(728)
    expect(after.seats.at(-1)).toMatchObject({ talentId: replacement.id, assignedWeek: 728, releasedWeek: null })
    expect(after.weeks).toEqual(prior.weeks)
    expect(after.verifiedWork).toBe(prior.verifiedWork)
    expect(eligibleSeatIds(state, after)).toEqual([replacement.id])

  })
})
