import { applyActions } from '../../../src/core/actions.ts'
import { namedPartBoard, type NamedPartAction } from '../../../src/core/namedParts.ts'
import type { GameState, ActionOutcome } from './adapter.ts'

export { namedPartBoard, namedPartCredits, type NamedPartAction, type NamedPartCredit } from '../../../src/core/namedParts.ts'
export type NamedPartBoard = ReturnType<typeof namedPartBoard>

export function hasScriptCharacter(state: GameState, projectId: string) {
  return state.namedParts?.some(part => part.projectId === projectId) ?? false
}

export function chooseScreenplayCharacter(state: GameState, action: NamedPartAction): ActionOutcome {
  try {
    return { ok: true, next: applyActions(state, [action]) }
  } catch (error) {
    return { ok: false, error: (error as Error).message }
  }
}
