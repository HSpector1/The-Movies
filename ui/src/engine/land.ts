import { applyActions } from '../../../src/core/actions.ts'
import { landOffers, type LandOffer } from '../../../src/core/landMarket.ts'
import type { GameState } from '../../../src/core/types.ts'
import type { ActionOutcome } from './adapter.ts'

export { landOffers }
export type { LandOffer }
export type BuyStudioLand = (before: GameState, parcelId: string, price: number) => ActionOutcome
export const buyStudioLand: BuyStudioLand = (before, parcelId, expectedPrice) => {
  try { return { ok: true, next: applyActions(before, [{ kind: 'purchaseLandParcel', parcelId, expectedPrice }]) } }
  catch (error) { return { ok: false, error: (error as Error).message } }
}
