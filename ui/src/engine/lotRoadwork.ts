import { applyActions } from '../../../src/core/actions.ts'
import { propertyOf } from '../../../src/core/lot.ts'
import { lotFootpathRects, lotRoadworkQuote, lotWorksiteAccess, type LotRouteDraft } from '../../../src/core/lotRoadwork.ts'
import type { GameState, LotCell } from '../../../src/core/types.ts'
import type { ActionOutcome } from './adapter.ts'

export { propertyOf, lotFootpathRects, lotRoadworkQuote, lotWorksiteAccess, type LotRouteDraft }
export type CommitLotRoute = (before: GameState, draft: LotRouteDraft, expectedCost: number) => ActionOutcome

export const commitLotRoute: CommitLotRoute = (before, draft, expectedCost) => {
  try { return { ok: true, next: applyActions(before, [{ kind: 'editLotRoute', ...draft, expectedCost }]) } }
  catch (error) { return { ok: false, error: (error as Error).message } }
}

export { staffCommutes, type StaffCommute } from '../../../src/core/staffCommutes.ts'
export type CommitStaffWalk = (state: GameState, talentId: string, from: LotCell, to: LotCell) => ActionOutcome

export const commitStaffWalk: CommitStaffWalk = (state, talentId, from, to) => {
  try { return { ok: true, next: applyActions(state, [{ kind: 'walkToWork', talentId, from, to }]) } }
  catch (error) { return { ok: false, error: (error as Error).message } }
}
