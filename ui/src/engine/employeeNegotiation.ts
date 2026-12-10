export { signedStarTrailer } from '../../../src/core/starTrailers.ts'
import { promiseHistoryFor } from '../../../bridge/promises.ts'
import { trustDescriptor } from '../../../src/core/promises.ts'
import type { GameState } from './adapter.ts'
import { marketProposalDraftToEngine, type MarketPromiseDraft, type MarketProposalDraft } from '../../../bridge/contract.ts'
import { marketCaseProjection } from '../../../bridge/people.ts'
import { caseForTalent, caseOpenForTalent, currentProposals } from '../../../src/core/talentMarket.ts'
import { campaignDate } from '../../../src/core/calendar.ts'
import { TUNING } from '../../../src/core/tuning.ts'

export const negotiationTerms = TUNING.CONTRACT_TERM_OPTIONS
export const compensationTiers = TUNING.MARKET_PREMIUM_TIERS

export function employeeDecision(state: GameState, id: string) {
  if (!state.hollywood || !caseOpenForTalent(state, id)) return null
  const week = caseForTalent(state, id)!.decisionWeek
  const competitors = currentProposals(state, id).filter(p => p.issuerStudioId !== state.hollywood!.playerStudioId).length
  return { date: campaignDate(week).label, competitors }
}

export function readEmployeeCase(state: GameState, id: string) {
  return marketCaseProjection(state, id, state.hollywood!.playerStudioId)!
}

type OwnOffer = Extract<ReturnType<typeof readEmployeeCase>['proposals'][number], { disclosure: 'own' }>
export type ExistingPromise = NonNullable<OwnOffer['promise']>

export function keepOfferedPromise(p: ExistingPromise): MarketPromiseDraft | undefined {
  const terms = { count: p.count, windowStartWeek: p.windowStartWeek, dueWeekExclusive: p.dueWeekExclusive }
  switch (p.family) {
    case 'APPEARANCE_COUNT': return { family: p.family, ...terms }
    case 'DIRECTING_COUNT': return p.qualifyingRole === 'director' ? { family: p.family, ...terms } : undefined
    case 'LEAD_OR_SIGNIFICANT_ROLE_COUNT':
      return p.seatClass === 'lead' || p.seatClass === 'leadOrAntagonist' ? { family: p.family, seatClass: p.seatClass, ...terms } : undefined
    case 'PREFERRED_GENRE_OPPORTUNITY':
      return p.count === 1 && p.genre && p.seatClass ? { family: p.family, genre: p.genre, seatClass: p.seatClass, ...terms, count: 1 } : undefined
    case 'SPECIFIC_PROJECT':
      return p.count === 1 && p.scriptProjectId && p.seatClass ? { family: p.family, scriptProjectId: p.scriptProjectId, seatClass: p.seatClass, ...terms, count: 1 } : undefined
  }
}

export function employeeProposal(state: GameState, draft: Omit<MarketProposalDraft, 'issuerStudioId'>) {
  return marketProposalDraftToEngine(state, { ...draft, issuerStudioId: state.hollywood!.playerStudioId })
}

export function employeePromiseRecord(state: GameState, id: string) {
  if (!state.hollywood) return null
  const player = state.hollywood.playerStudioId
  const history = promiseHistoryFor(state, id, player)
  if (!history.length) return null
  return { history, trust: trustDescriptor(state, id, player, state.market.tick).label }
}
