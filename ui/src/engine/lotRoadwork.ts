import { applyActions } from '../../../src/core/actions.ts'
import { propertyOf } from '../../../src/core/lot.ts'
import { lotFootpathRects, lotRoadworkQuote, lotWorksiteAccess, type LotRouteDraft } from '../../../src/core/lotRoadwork.ts'
import type { GameState } from '../../../src/core/types.ts'
import type { ActionOutcome } from './adapter.ts'

export { propertyOf, lotFootpathRects, lotRoadworkQuote, lotWorksiteAccess, type LotRouteDraft }
export type CommitLotRoute = (before: GameState, draft: LotRouteDraft, expectedCost: number) => ActionOutcome

export const commitLotRoute: CommitLotRoute = (before, draft, expectedCost) => {
  try { return { ok: true, next: applyActions(before, [{ kind: 'editLotRoute', ...draft, expectedCost }]) } }
  catch (error) { return { ok: false, error: (error as Error).message } }
}
