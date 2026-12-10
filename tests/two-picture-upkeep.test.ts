import { expect, it } from 'vitest'
import { applyActions } from '../src/core/actions.js'
import { tvPilotPreview } from '../src/core/tvPilot.js'
import { tvCommissionChoices } from '../src/core/tvView.js'
import { tvSeasonHoldingSet } from '../src/core/tvReaders.js'
import { contractOffer, weeklyPayroll, weeklySalary } from '../src/core/employment.js'
import { lotUpkeepForecast } from '../src/core/lotStaff.js'
import { exportCurrentState, importSave, migrateToLive } from '../src/core/save.js'
import { tick } from '../src/core/tick.js'
import type { GameState } from '../src/core/types.js'
import { advanceFilmWeek, hireTrade, startSupportPictures, supportStudioOpening, wornSupportStudio } from './helpers/support-upkeep.js'

const cleaner = 'lot-cleaner-01'
const builder = 'lot-builder-01'
const reopen = (state: GameState) => migrateToLive(importSave(exportCurrentState(state))).state

it('keeps the last shooting shift exclusive while two sets are occupied, then makes the freed sets available for paid upkeep', () => {
  let state = startSupportPictures(supportStudioOpening(), 2)
  while (state.market.tick < 6299) state = advanceFilmWeek(state)
  const paid = hireTrade(state, cleaner)
  const standby = lotUpkeepForecast(paid, cleaner)!
  expect(standby).toMatchObject({ kind: 'standby', label: expect.stringContaining('Stage 7 House Set is in use by The Iron Insurgent') })
  let working = paid
  while (working.market.tick < 6304) {
    const shift = lotUpkeepForecast(working, cleaner)!
    const next = advanceFilmWeek(working)
    const control = advanceFilmWeek(state)
    if (shift.kind === 'standby')
      expect(next.sets.map(set => set.condition)).toEqual(control.sets.map(set => set.condition))
    else {
      expect(shift.setId).toBe('set-0')
      expect(next.sets[0]!.condition).toBe(shift.after)
      expect(next.sets[1]!.condition).toBe(control.sets[1]!.condition)
    }
    working = next
    state = control
  }
  expect(working.studio.activeProductions).toHaveLength(0)
})

it('repairs a genuinely exhausted stage and cleans the other with one paid shift per employee, and returns the Builder to upkeep after withdrawing a construction booking', () => {
  const state = wornSupportStudio()
  expect(state.market.tick).toBe(6358)
  expect(state.sets.map(set => set.condition)).toEqual([28, 91])
  const cleanerTerms = contractOffer(state, cleaner, 52)
  const builderTerms = contractOffer(state, builder, 52)
  const paid = reopen(hireTrade(hireTrade(state, cleaner), builder))
  expect(paid.studio.cash).toBeCloseTo(state.studio.cash - cleanerTerms.signingBonus - builderTerms.signingBonus, 5)
  expect(lotUpkeepForecast(paid, cleaner)).toMatchObject({ kind: 'upkeep', setId: 'set-1', before: 91, after: 93 })
  expect(lotUpkeepForecast(paid, builder)).toMatchObject({ kind: 'upkeep', setId: 'set-0', before: 28, after: 32 })
  const placed = applyActions(paid, [{ kind: 'placeFacility',
    placement: { blueprintId: 'development-casting-annex', origin: { gx: 23, gy: 20 } } }])
  const placementId = placed.placement.facilities.at(-1)!.id
  const booked = reopen(applyActions(placed, [{ kind: 'assignConstructionBuilder', placementId, talentId: builder }]))
  expect(lotUpkeepForecast(booked, builder)).toMatchObject({ kind: 'engaged', label: expect.stringContaining('Building') })
  expect(tick(booked).sets.map(set => set.condition)).toEqual([28, 93])
  const withdrawn = applyActions(booked, [{ kind: 'unassignConstructionBuilder', placementId }])
  expect(tick(withdrawn).sets.map(set => set.condition)).toEqual([32, 93])
  const next = reopen(tick(paid))
  expect(next.sets.map(set => set.condition)).toEqual([32, 93])
  expect(tick(state).sets.map(set => set.condition)).toEqual([28, 91])
  const shootable = tick(next)
  expect(shootable.sets.map(set => set.condition)).toEqual([36, 95])
  expect(lotUpkeepForecast(shootable, cleaner)).toMatchObject({ setId: 'set-0', before: 36, after: 38 })
  expect(lotUpkeepForecast(shootable, builder)).toMatchObject({ kind: 'standby', setId: null })
  let pristine = shootable
  while (pristine.market.tick < 6395) pristine = tick(pristine)
  expect(pristine.sets.map(set => set.condition)).toEqual([100, 100])
  expect(lotUpkeepForecast(pristine, cleaner)).toMatchObject({ kind: 'standby', setId: null })
  expect(tick(pristine).sets).toEqual(pristine.sets)
  const payroll = (world: GameState) => world.ledger.filter(entry => entry.kind === 'payroll' && entry.week === 6358)
  expect(payroll(next)).toHaveLength(1)
  expect(payroll(next)[0]!.amount).toBe(-weeklyPayroll(paid))
  expect(weeklyPayroll(paid) - weeklyPayroll(state)).toBe(weeklySalary(cleanerTerms.annualSalary) + weeklySalary(builderTerms.annualSalary))
})

it('reserves a working TV stage, keeps lot staff out of the craft seat and resumes cleaning after the pilot frees it', () => {
  let state = supportStudioOpening()
  const request = {
    seriesTitle: 'After the Last Reel Television', propertyId: 'story-property:concept-orig-0000',
    adoptionId: 'studio-fa1c1996-player:sound-adoption:0',
    roster: { writerId: 'intake-120-writer', directorId: 'intake-120-director', craftId: 'person-cohort-6240-craft-1',
      cast: { lead: 'intake-120-comedy', antagonist: 'intake-121-drama', support: 'intake-121-comedy' } },
  }
  const audition = hireTrade(hireTrade(state, cleaner), builder)
  for (const id of [cleaner, builder]) {
    expect(tvCommissionChoices(audition, 'pilot').people.craft.some(person => person.talentId === id)).toBe(false)
    expect(tvPilotPreview(audition, { ...request, roster: { ...request.roster, craftId: id } }).refusal)
      .toContain('Lot staff cannot take a production role')
  }
  state = applyActions(state, [{ kind: 'pitchTvPilot', commission: request }])
  state = applyActions(state, [{ kind: 'acceptTvPilot', pitchId: state.television!.pilotPitches![0]!.pitchId }])
  while (!tvSeasonHoldingSet(state.television, 'set-0') && state.market.tick < 6301) state = tick(state)
  expect(tvSeasonHoldingSet(state.television, 'set-0')).toBeTruthy()
  const paid = reopen(hireTrade(state, cleaner))
  expect(lotUpkeepForecast(paid, cleaner)?.label).toContain('Stage 7 House Set is in use by After the Last Reel Television')
  expect(tick(paid).sets).toEqual(tick(state).sets)
  let reopened = paid
  while (tvSeasonHoldingSet(reopened.television, 'set-0')) reopened = tick(reopened)
  expect(lotUpkeepForecast(reopened, cleaner)).toMatchObject({ kind: 'upkeep', setId: 'set-0' })
  const restored = tick(reopened)
  expect(restored.sets[0]!.condition).toBe(lotUpkeepForecast(reopened, cleaner)!.after)
})
