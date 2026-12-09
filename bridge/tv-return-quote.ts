import { tvReturnPreview } from '../src/core/tvRenewal.js'
import type { GameState } from '../src/core/types.js'
import type { BridgeTvReturnDraft, BridgeTvReturnQuoteSnapshot } from './schema/bridge-schema.ts'

export function tvReturnQuote(state: GameState, draft: BridgeTvReturnDraft, intentId: string): BridgeTvReturnQuoteSnapshot {
  const { refusal, ...terms } = tvReturnPreview(state, draft)
  const first = state.television?.seasons.find(season => season.seasonId === draft.firstSeasonId)
  const seriesTitle = state.television?.series.find(series => series.seriesId === first?.seriesId)?.title ?? ''
  const personName = state.talent.find(person => person.id === draft.talentId)?.name ?? ''
  return {
    ...terms, intentId, draft: { ...draft }, kind: 'offerTvReturn', seriesTitle, personName,
    commitLabel: draft.form === 'option' ? 'Offer the paid return option' : 'Offer the role fee',
    startsNow: refusal === null, queues: false, queueNote: null, ok: refusal === null, refusalReason: refusal,
  }
}
