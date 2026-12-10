import { applyActions } from '../../../src/core/actions.ts'
import { type ActorTrainingAction } from '../../../src/core/actorTraining.ts'
import type { GameState } from '../../../src/core/types.ts'
import type { ActionOutcome } from './adapter.ts'

export { actorTrainingBoard, actorTrainingCourses, actorTrainingPreview, type ActorTrainingAction, type TrainingSkill } from '../../../src/core/actorTraining.ts'

export function applyActorTraining(state: GameState, action: ActorTrainingAction): ActionOutcome {
  try {
    return { ok: true, next: applyActions(state, [action]) }
  } catch (error) {
    return { ok: false, error: (error as Error).message }
  }
}
