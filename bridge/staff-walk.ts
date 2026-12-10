import { staffCommutes, staffWalkRefusal, type StaffWalkDraft } from '../src/core/staffCommutes.js'
import type { GameState } from '../src/core/types.js'
import type { BridgeStaffWalkQuote } from './schema/bridge-schema.ts'

export function staffWalkQuote(state: GameState, draft: StaffWalkDraft, intentId: string): BridgeStaffWalkQuote {
  const person = staffCommutes(state).find(row => row.talentId === draft.talentId)
  const refusalReason = staffWalkRefusal(state, draft)
  const arrived = person?.destination?.gx === draft.to.gx && person.destination.gy === draft.to.gy
  const through = person?.route.findIndex(cell => cell.gx === draft.to.gx && cell.gy === draft.to.gy) ?? -1
  return {
    intentId, kind: 'walkToWork', commitLabel: arrived ? 'Walk to work' : 'Take one step',
    ok: refusalReason === null, refusalReason, startsNow: refusalReason === null, queues: false, queueNote: null,
    draft: { talentId: draft.talentId, from: { ...draft.from }, to: { ...draft.to } },
    name: person?.name ?? null, job: person?.job ?? null, assignmentId: person?.assignmentId ?? null, facilityId: person?.facilityId ?? null,
    facilityLabel: person?.facilityLabel ?? null, destination: person?.destination ? { ...person.destination } : null,
    path: refusalReason === null && person ? person.route.slice(0, through + 1).map(cell => ({ ...cell })) : [],
  }
}
