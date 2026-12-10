import {
  actorTrainingBoard, actorTrainingPreview, TRAINING_WEEKS, TRAINING_WEEKLY_COST, type ActorTrainingAction,
} from '../src/core/actorTraining.js'
import type { GameState } from '../src/core/types.js'
import type {
  BridgeActorTrainingBoard, BridgeActorTrainingQuote, BridgeQuoteActorTrainingRequest, BridgeQuoteCancelActorTrainingRequest,
} from './schema/bridge-schema.ts'

export function trainingRosterSnapshot(state: GameState): BridgeActorTrainingBoard {
  const { facilities, actors, courses } = actorTrainingBoard(state)
  return { facilities, actors: actors.map(({ talentId, name, skills }) => ({ talentId, name, focusOptions: skills })), courses }
}

export function actorTrainingQuote(state: GameState, request: BridgeQuoteActorTrainingRequest | BridgeQuoteCancelActorTrainingRequest,
  intentId: string): { quote: BridgeActorTrainingQuote; action: ActorTrainingAction } {
  const { talentId } = request.draft
  const personName = state.talent.find(person => person.id === talentId)?.name ?? null
  const common = { intentId, talentId, personName, queues: false, queueNote: null }
  if (request.type === 'quoteActorTraining') {
    const p = actorTrainingPreview(state, request.draft)
    const ok = p.refusal === null
    return {
      action: { kind: 'startActorTraining', ...request.draft, expectedPrice: p.price },
      quote: { ...common, kind: 'startActorTraining', commitLabel: 'Pay for training', ok, startsNow: ok, refusalReason: p.refusal,
        courseId: null, facilityId: p.facilityId, facilityName: p.facilityName, slot: p.slot, capacity: p.capacity, freeSlots: p.freeSlots,
        skill: p.skill, focusLabel: p.focusLabel, currentRating: p.currentRating, minimumGain: p.minimumGain, maximumGain: p.maximumGain,
        startWeek: p.startWeek, throughWeekExclusive: p.throughWeekExclusive, durationWeeks: p.durationWeeks, workedWeeks: 0,
        weeklyCost: p.weeklyCost, price: p.price, refund: 0 },
    }
  }
  const { courseId } = request.draft
  const board = actorTrainingBoard(state)
  const course = board.courses.find(row => row.courseId === courseId && row.talentId === talentId)
  const stage = board.facilities.find(row => row.facilityId === course?.facilityId)
  const ok = course?.status === 'active'
  return {
    action: { kind: 'cancelActorTraining', courseId },
    quote: { ...common, kind: 'cancelActorTraining', commitLabel: 'Cancel course', ok, startsNow: ok,
      refusalReason: ok ? null : 'Select an active course for this actor.', courseId, facilityId: course?.facilityId ?? null,
      facilityName: course?.facilityName ?? null, slot: course?.slot ?? null, capacity: stage?.capacity ?? 0, freeSlots: stage?.freeSlots ?? 0,
      skill: course?.skill ?? null, focusLabel: course?.skillLabel ?? null, currentRating: null, minimumGain: null, maximumGain: null,
      startWeek: course?.startWeek ?? null, throughWeekExclusive: course?.throughWeekExclusive ?? null, durationWeeks: TRAINING_WEEKS,
      workedWeeks: course?.workedWeeks ?? 0, weeklyCost: TRAINING_WEEKLY_COST, price: course?.pricePaid ?? 0, refund: course?.activeRefund ?? 0 },
  }
}
