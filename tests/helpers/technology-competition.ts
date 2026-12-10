import { readFileSync } from 'node:fs'
import { URL } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { applyActions } from '../../src/core/actions.js'
import { commitPlacement } from '../../src/core/placement.js'
import { exportCurrentState, importSave, migrateToLive } from '../../src/core/save.js'
import { researchCandidates } from '../../src/core/technology.js'
import { tick } from '../../src/core/tick.js'
import type { GameState } from '../../src/core/types.js'

/** Replay the genuine week-20 world. Later openings all descend from the same paid studio decisions. */
export function technologyCompetitionCampaign(throughWeek: number): GameState {
  const source = new URL('../fixtures/p13b/legacy-v27-natural-rival-labs-20.json.gz', import.meta.url)
  let state = migrateToLive(importSave(gunzipSync(readFileSync(source)).toString('utf8'))).state
  function advance(week: number) {
    while (state.market.tick < Math.min(throughWeek, week)) state = tick(state, { develop: true })
  }
  advance(240)
  if (throughWeek < 240) return state
  state = commitPlacement(state, { blueprintId: 'research-laboratory', origin: { gx: 0, gy: 9 } })
  const laboratoryFacilityId = state.placement.facilities[0]!.facilityId
  advance(252)
  if (throughWeek < 252) return state
  state = applyActions(state, [{ kind: 'installAcousticInstruments', laboratoryFacilityId }])
  advance(266)
  if (throughWeek < 266) return state
  const scientistId = researchCandidates(state)[0]!.id
  state = applyActions(state, [
    { kind: 'recruitScientist', scientistId, laboratoryFacilityId },
    { kind: 'assignResearchScientist', scientistId, laboratoryFacilityId, technologyId: 'synchronized-sound', useScientistRatings: true },
  ])
  const projectId = state.technology.projects.find(project => project.studioId === state.hollywood!.playerStudioId)!.id
  state = applyActions(state, [{ kind: 'beginResearch', projectId, budgetPerWeek: 2_500 }])
  advance(274)
  if (throughWeek < 274) return state
  state = applyActions(state, [{ kind: 'pauseResearch', projectId }, { kind: 'waitForTechnology', technologyId: 'synchronized-sound' }])
  advance(416)
  if (throughWeek > 416) state = applyActions(state, [{ kind: 'purchaseTechnology', technologyId: 'synchronized-sound' }])
  advance(throughWeek)
  return migrateToLive(importSave(exportCurrentState(state))).state
}
