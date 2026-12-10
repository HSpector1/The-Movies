// The browser and native client share the same per-building quotes and projected research facts.
import { laboratoryActionSpecs, laboratoryPage, type LaboratoryActionSpec } from '../../../bridge/laboratory.ts'
import { applyActions } from '../../../src/core/actions.ts'
import type { ActionOutcome, GameState } from './adapter.ts'

export { technologyHistory } from '../../../src/core/technologyTimeline.ts'

export type LaboratoryDecision = LaboratoryActionSpec

export function hasPlacedLaboratory(state: GameState, buildingId: string) {
  return state.founding === null && state.operations.mode === 'managed' && state.placement.mode === 'managed' &&
    state.placement.facilities.some(p => 'placed-' + p.id === buildingId &&
      p.blueprintId === 'research-laboratory' && p.installation === undefined)
}

function decisionsFor(state: GameState, buildingId: string) {
  return laboratoryActionSpecs(state).filter(choice => choice.buildingId === null || choice.buildingId === buildingId)
}

export function readLaboratory(state: GameState, buildingId: string) {
  if (!hasPlacedLaboratory(state, buildingId) || !state.hollywood) return null
  // Native intent tokens bind remote commands. The browser binds to its immutable GameState
  // and uses the same underlying action specs, never the page's remote command tokens.
  const { laboratory } = laboratoryPage(state, buildingId, [], 0, 1)
  return { laboratory, choices: decisionsFor(state, buildingId) }
}

export function confirmLaboratoryDecision(state: GameState, buildingId: string, choiceId: string): ActionOutcome {
  if (!hasPlacedLaboratory(state, buildingId)) return { ok: false, error: 'This laboratory is no longer on the lot.' }
  const current = decisionsFor(state, buildingId).find(choice => choice.id === choiceId)
  if (!current?.enabled) return { ok: false, error: current?.disabledReason ?? 'This decision is no longer available.' }
  try {
    return { ok: true, next: applyActions(state, [current.action]) }
  } catch (cause) {
    return { ok: false, error: cause instanceof Error ? cause.message : 'The decision could not be completed.' }
  }
}
