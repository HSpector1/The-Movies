import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { expect, it } from 'vitest'
import { BRIDGE_SCHEMA } from '../bridge/schema/bridge-schema.ts'
import { parseWireValue } from '../bridge/schema/runtime.ts'
import { BridgeSession } from '../bridge/session.ts'
import { importSave, migrateToLive } from '../src/core/save.ts'
import { tick } from '../src/core/tick.ts'
import { advanceNamedPartProduction } from './helpers/named-part-film.js'
import { starBreakthroughOpening } from './helpers/star-breakthrough.js'
import type { GameState } from '../src/core/types.ts'

function recordedProfiles(state: GameState) {
  const response = new BridgeSession(state, 'recorded-peaks').snapshot()
  parseWireValue(BRIDGE_SCHEMA.$defs.StudioBridgeSnapshotResponse, response)
  const desk = response.snapshot.talent.talent
  expect(desk.profiles.every(person => person.starPower === person.recordedStarPowerPeak?.current)).toBe(true)
  expect(desk.roster.rows.every(person => !Object.hasOwn(person, 'recordedStarPowerPeak'))).toBe(true)
  return desk.profiles
}

function archivedState(stage: string) {
  const file = new URL('./fixtures/p14/genuine-v37-c3-corpus/genuine-v37-c3-' + stage + '.json.gz', import.meta.url)
  return migrateToLive(importSave(gunzipSync(readFileSync(file)).toString('utf8'))).state
}

it('publishes both dated observations from Inez’s paid release while keeping her current title and first crossing', () => {
  const { state, productionId, talentId, title } = starBreakthroughOpening()
  const before = recordedProfiles(state).find(person => person.talentId === talentId)!
  expect(before.recordedStarPowerPeak).toEqual({ current: 70, value: 70, hasReleaseRatings: false, observation: null })
  expect(before.starRecognition).toEqual({ title: null, firstBreakthrough: null })

  const after = recordedProfiles(advanceNamedPartProduction(state, productionId)).find(person => person.talentId === talentId)!
  const value = 70.29689347894464
  expect(after.recordedStarPowerPeak).toEqual({ current: value, value, hasReleaseRatings: true,
    observation: { filmId: productionId, filmTitle: title, week: 9, timing: 'after', before: 70, after: value } })
  expect(after.starRecognition).toEqual({ title: 'Star', firstBreakthrough: { filmId: productionId, filmTitle: title, week: 9, starPower: value } })
})

it('reports the earlier high after two paid rival releases reduce the current rating', () => {
  let state = archivedState('preannouncement-week103')
  while (state.market.tick < 106) state = tick(state, { develop: true })
  const olive = recordedProfiles(state).find(person => person.name === 'Olive Hart')!
  expect(olive.recordedStarPowerPeak).toMatchObject({ current: 47.32539728370422, value: 47.41386783794724,
    hasReleaseRatings: true, observation: { filmTitle: 'The Restless Estuary', week: 87, timing: 'after', before: 47.08483002152615, after: 47.41386783794724 } })
  expect(olive.starRecognition?.title).toBeNull()
})

it('separates a later high from a Star’s first crossing and preserves an alum’s three undated film ratings', () => {
  const profiles = recordedProfiles(archivedState('retired-week208'))
  const cecil = profiles.find(person => person.name === 'Cecil Arden')!
  expect(cecil.starRecognition?.firstBreakthrough).toMatchObject({ filmTitle: 'Return to Boulevard', week: 75 })
  expect(cecil.recordedStarPowerPeak).toMatchObject({ value: 75.73340953416525,
    observation: { filmTitle: 'The Wild Cascade', week: 201, timing: 'after' } })

  const retired = profiles.find(person => person.talentId === 'authored-0000')!
  expect(retired.career.creditsWithoutEvents).toBe(3)
  expect(retired.recordedStarPowerPeak).toEqual({ current: 25, value: 25, hasReleaseRatings: false, observation: null })
})
