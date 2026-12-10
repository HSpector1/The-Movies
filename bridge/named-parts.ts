import { namedPartActionRefusal, namedPartBoard, type NamedPartAction } from '../src/core/namedParts.js'
import { findConcept } from '../ui/src/engine/adapter.ts'
import type { GameState } from '../src/core/types.js'
import type { BridgeNamedPartQuote, BridgeQuoteAuthorNamedPartRequest, BridgeQuoteChooseNamedPartRequest } from './schema/bridge-schema.ts'

export function namedPartQuote(state: GameState, request: BridgeQuoteAuthorNamedPartRequest | BridgeQuoteChooseNamedPartRequest,
  intentId: string): { action: NamedPartAction; quote: BridgeNamedPartQuote } {
  const action: NamedPartAction = request.type === 'quoteAuthorNamedPart'
    ? { kind: 'authorNamedPart', ...request.draft }
    : { kind: 'chooseNamedPart', ...request.draft }
  const { projectId } = action
  const project = state.scriptDevelopment.projects.find(row => row.id === projectId)
  const title = project ? findConcept(state, project.conceptId)?.title ?? null : null
  const refusalReason = namedPartActionRefusal(state, action)
  const common = { intentId, projectId, title, ok: !refusalReason, refusalReason, startsNow: !refusalReason, queues: false, queueNote: null }
  if (action.kind === 'authorNamedPart') return { action, quote: { ...common, kind: action.kind, commitLabel: 'Add character to screenplay',
    characterName: action.characterName.trim(), characterId: null, talentId: null, talentName: null, fee: 0, retained: 0, refundable: 0, workWeek: null } }

  const { part, candidates } = namedPartBoard(state, projectId)
  const candidate = candidates.find(person => person.talentId === action.talentId)
  return { action, quote: { ...common, kind: action.kind, commitLabel: action.talentId === null ? 'Omit character' : 'Select performer',
    characterId: action.characterId, characterName: part?.characterId === action.characterId ? part.characterName : null,
    talentId: action.talentId, talentName: candidate?.name ?? null, fee: candidate?.fee ?? 0, retained: candidate?.retained ?? 0,
    refundable: candidate?.refundable ?? 0, workWeek: candidate?.workWeek ?? null } }
}
