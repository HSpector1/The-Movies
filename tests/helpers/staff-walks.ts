import { applyActions } from '../../src/core/actions.js'
import { landOffers } from '../../src/core/landMarket.js'
import { lotRoadworkQuote } from '../../src/core/lotRoadwork.js'
import type { GameState } from '../../src/core/types.js'
import { beginFounding, FOUNDING_MINIMUMS } from '../../src/core/employment.js'
import { generateWorld } from '../../src/core/worldgen.js'

export const builder = 'lot-builder-01'
export function builderCommuteOpening() {
  let state = beginFounding(generateWorld('expanded-land'))
  const applicants = state.founding!.applicantIds.map(id => state.talent.find(person => person.id === id)!)
  for (const role of ['actor', 'director', 'writer', 'craft'] as const) {
    const recruits = applicants.filter(person => person.role === role)
    for (const person of recruits.slice(0, FOUNDING_MINIMUMS[role])) {
      state = applyActions(state, [{ kind: 'signContract', talentId: person.id, termWeeks: 104 }])
    }
  }
  state = applyActions(state, [{ kind: 'foundStudio' }, { kind: 'activateStudioOperations' },
    { kind: 'activateScriptDevelopment' }, { kind: 'activateCastingSessions' }])
  const east = landOffers(state).find(row => row.label === 'East Yard')!
  state = applyActions(state, [
    { kind: 'purchaseLandParcel', parcelId: east.parcelId, expectedPrice: east.price },
    { kind: 'signContract', talentId: builder, termWeeks: 104 },
    { kind: 'placeFacility', placement: { blueprintId: 'research-laboratory', origin: { gx: east.rect.x0, gy: east.rect.y0 } } },
    { kind: 'assignConstructionBuilder', placementId: 1, talentId: builder },
  ])
  return state
}

export function connectEastYard(state: GameState) {
  const draft = { surface: 'road' as const, from: { gx: 10, gy: 21 }, to: { gx: 14, gy: 21 } }
  const quote = lotRoadworkQuote(state, draft)
  return applyActions(state, [{ kind: 'editLotRoute', ...draft, expectedCost: quote.cost }])
}

export function addSecondBuilderSite(state: GameState) {
  return applyActions(state, [{ kind: 'placeFacility', placement: { blueprintId: 'development-casting-annex', origin: { gx: 0, gy: 9 } } }])
}
