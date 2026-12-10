import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { applyActions } from '../../src/core/actions.js'
import { importSave, migrateToLive } from '../../src/core/save.js'
import { nextStudioDecision } from '../../src/core/scriptReadModel.js'
import { tick } from '../../src/core/tick.js'
import type { GameState } from '../../src/core/types.js'
import { freePackage } from '../_m4Fixtures.js'

export function supportStudioOpening(): GameState {
  const path = new URL('../fixtures/overlapping-pictures-2041.save.json.gz', import.meta.url)
  return migrateToLive(importSave(gunzipSync(readFileSync(path)).toString())).state
}

export function startSupportPictures(state: GameState, count: number): GameState {
  for (const project of state.scriptDevelopment.projects.filter(row => row.status === 'ready')) {
    if (state.studio.activeProductions.some(film => film.writerId === project.writerId)) continue
    state = applyActions(state, [{ kind: 'greenlightScriptProject', production: freePackage(state, project.id) }])
    if (state.studio.activeProductions.length === count) return state
  }
  throw new Error('The saved studio did not have enough ready screenplays.')
}

export function advanceFilmWeek(state: GameState): GameState {
  for (let step = 0; step < 10; step++) {
    const decision = nextStudioDecision(state)
    if (decision?.kind !== 'productionOperation') break
    state = applyActions(state, [decision.command])
  }
  for (const film of state.studio.activeProductions) {
    if (film.remainingTicks === 1) state = applyActions(state, [{ kind: 'commitPictureToRelease', productionId: film.id }])
  }
  return tick(state)
}

export function hireTrade(state: GameState, talentId: string) {
  return applyActions(state, [{ kind: 'signContract', talentId, termWeeks: 52 }])
}

export function wornSupportStudio(): GameState {
  let state = supportStudioOpening()
  for (let batch = 0; batch < 7; batch++) {
    state = startSupportPictures(state, batch === 0 ? 2 : 1)
    for (let week = 0; week < 15 && state.studio.activeProductions.length; week++) state = advanceFilmWeek(state)
    if (state.studio.activeProductions.length) throw new Error('The film failed to release within 15 weeks.')
  }
  return state
}
