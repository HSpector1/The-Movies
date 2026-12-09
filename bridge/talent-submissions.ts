import { talentSubmissionsBoard, type TalentSubmissionAction } from '../src/core/talentSubmissions.js'
import type { GameState } from '../src/core/types.js'
import type { BridgeTalentSubmissionQuote, BridgeTalentSubmissionsBoard } from './schema/bridge-schema.ts'

export function submissionRosterSnapshot(state: GameState): { submissions?: BridgeTalentSubmissionsBoard } {
  const board = talentSubmissionsBoard(state)
  return board.submissions.length || board.requests.length || board.briefs.length ? { submissions: board } : {}
}

export function submissionQuote(state: GameState, action: TalentSubmissionAction, intentId: string): BridgeTalentSubmissionQuote {
  const board = talentSubmissionsBoard(state)
  const request = action.kind === 'requestTalentRecommendation'
  const brief = request ? board.briefs.find(row => row.projectId === action.projectId && row.slot === action.slot) : undefined
  const submission = request ? undefined : board.submissions.find(row => row.id === action.submissionId)
  const refusal = request ? (brief ? brief.refusal : 'Choose a ready screenplay and a principal part.')
    : submission?.canDismiss ? null : 'This submission cannot be dismissed.'
  return {
    intentId, kind: action.kind, startsNow: refusal === null, queues: false, queueNote: null,
    ok: refusal === null, refusalReason: refusal, commitLabel: request ? 'Request recommendation' : 'Dismiss submission',
    projectId: request ? action.projectId : submission?.projectId ?? null, slot: request ? action.slot : submission?.slot ?? null,
    title: brief?.title ?? submission?.title ?? null, submissionId: request ? null : action.submissionId,
    talentId: submission?.talentId ?? null, personName: submission?.name ?? null,
    expectedReplyWeek: request && refusal === null ? state.market.tick + 1 : null,
  }
}
