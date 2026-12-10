import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { expect, it } from 'vitest'
import { importSave, migrateToLive, exportCurrentState } from '../src/core/save.js'
import { recordedStarPowerPeak, starRecognition } from '../src/core/starRecognition.js'
import { tick } from '../src/core/tick.js'
import { advanceNamedPartProduction } from './helpers/named-part-film.js'
import { starBreakthroughOpening } from './helpers/star-breakthrough.js'

function archivedStudio(filename: string) {
  const file = new URL('./fixtures/p14/genuine-v37-c3-corpus/genuine-v37-c3-' + filename + '.json.gz', import.meta.url)
  return migrateToLive(importSave(gunzipSync(readFileSync(file)).toString())).state
}

it('attributes a dated peak to an actual paid performance, separate from title eligibility and the first crossing', () => {
  const { state, talentId, productionId, title } = starBreakthroughOpening()
  expect(recordedStarPowerPeak(state, talentId)).toEqual({ value: 70, observation: null, hasReleaseRatings: false })
  const released = advanceNamedPartProduction(state, productionId)
  const result = recordedStarPowerPeak(released, talentId)!
  expect(result).toEqual({ value: 70.29689347894464, hasReleaseRatings: true, observation: { filmId: productionId, filmTitle: title, week: 9, before: 70, after: 70.29689347894464, timing: 'after' } })
  expect(starRecognition(released, talentId)).toEqual({ title: 'Star', firstBreakthrough: {
    filmId: productionId, filmTitle: title, starPower: result.value, week: 9,
  } })
  expect(recordedStarPowerPeak(released, 'missing')).toBeNull()
})

it('retains the earlier high after two real lower releases for a contracted rival and survives reopening', () => {
  let state = archivedStudio('preannouncement-week103')
  while (state.market.tick < 106) state = tick(state, { develop: true })
  const writer = state.talent.find(person => person.name === 'Olive Hart')!
  expect(writer.fame).toBeCloseTo(47.32539728370422, 10)
  expect(state.hollywood!.employment.find(job => job.terms.talentId === writer.id)?.terms.annualSalary).toBe(488_850)
  const peak = recordedStarPowerPeak(state, writer.id)!
  expect(peak).toMatchObject({ value: 47.41386783794724, observation: { filmTitle: 'The Restless Estuary', week: 87, timing: 'after' } })
  expect(starRecognition(state, writer.id)).toEqual({ title: null, firstBreakthrough: null })
  // If a record begins with the later loss, it proves only the date the old reading was observed.
  const partial = { ...state, hollywood: { ...state.hollywood!,
    careerEvents: state.hollywood!.careerEvents.filter(event => event.releaseWeek >= 96) } }
  expect(recordedStarPowerPeak(partial, writer.id)).toMatchObject({ value: peak.value,
    observation: { filmTitle: 'The Golden Prizefighter', week: 96, timing: 'before' } })
  const restored = migrateToLive(importSave(exportCurrentState(state))).state
  expect(recordedStarPowerPeak(restored, writer.id)).toEqual(peak)
})

it('keeps the first Star breakthrough when a different paid film sets a later high', () => {
  const state = archivedStudio('retired-week208')
  const cecil = state.talent.find(person => person.name === 'Cecil Arden')!
  expect(starRecognition(state, cecil.id)).toMatchObject({ title: 'Star', firstBreakthrough: {
    filmTitle: 'Return to Boulevard', week: 75, starPower: 70.10236180673488,
  } })
  expect(recordedStarPowerPeak(state, cecil.id)).toMatchObject({
    value: 75.73340953416525, observation: { filmTitle: 'The Wild Cascade', week: 201, timing: 'after' },
  })
})

it('preserves the only recorded rating for a legacy alumnus without attributing it to an earlier film', () => {
  const retired = archivedStudio('retired-week208')
  expect(recordedStarPowerPeak(retired, 'authored-0000')).toEqual({ value: 25, observation: null, hasReleaseRatings: false })
})
