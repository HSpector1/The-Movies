import { castingOutreachBoard, type OutreachAction } from '../src/core/castingOutreach.js'
import type { GameState } from '../src/core/types.js'
import type { BridgeCastingOutreachBoard, BridgeCrossoverOutreachQuote } from './schema/bridge-schema.ts'

export function outreachRosterSnapshot(state: GameState): BridgeCastingOutreachBoard {
  const { projects, candidates, contacts } = castingOutreachBoard(state)
  return { projects, eligibleTalentIds: candidates.map(candidate => candidate.talentId), contacts }
}

export function outreachQuoteSnapshot(state: GameState, action: OutreachAction, intentId: string): BridgeCrossoverOutreachQuote {
  const invite = action.kind === 'inviteCrossover'
  const board = castingOutreachBoard(state, invite ? action.projectId : undefined, invite ? action.slot : undefined)
  const contact = invite ? undefined : board.contacts.find(row => row.id === action.contactId)
  const candidate = invite ? board.candidates.find(row => row.talentId === action.talentId) : undefined
  const project = invite ? board.projects.find(row => row.projectId === action.projectId) : undefined
  let refusal: string | null
  let commitLabel: string
  if (invite) {
    refusal = candidate ? candidate.inviteRefusal : 'Choose an available adult crossover performer.'
    commitLabel = 'Send invitation'
  } else if (action.kind === 'requestCrossoverAudition') {
    refusal = contact ? contact.auditionRefusal : 'This casting contact is unavailable.'
    commitLabel = 'Request self-tape'
  } else {
    refusal = contact?.canClose ? null : 'This casting approach is already closed or unavailable.'
    commitLabel = 'Close approach'
  }
  return {
    kind: action.kind, intentId, commitLabel, startsNow: refusal === null, ok: refusal === null,
    queues: false, queueNote: null, refusalReason: refusal, contactId: invite ? null : action.contactId,
    talentId: invite ? action.talentId : contact?.talentId ?? null,
    projectId: invite ? action.projectId : contact?.projectId ?? null, slot: invite ? action.slot : contact?.slot ?? null,
    personName: candidate?.name ?? contact?.name ?? null, title: project?.title ?? contact?.title ?? null,
  }
}
