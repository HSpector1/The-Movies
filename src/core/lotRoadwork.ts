import { canAfford } from './employment.js'
import { ownedLandRects, roadworkSurvey } from './landMarket.js'
import { parcelAt, structureCells } from './lot.js'
import { circulationRefusal, gateRoutes, hasVehicleFrontage, lotWorksites, worksiteRoutes } from './lotAccess.js'
import { applySurface, cellId, effectiveRoutes, inside, nearby, routeGrid, routeRates, segmentCells, type LotRouteDraft, type RouteGrid } from './lotRouteGrid.js'
import { isOperatingStudio } from './operatingState.js'
import { blueprintById, groundOccupiedCellKeys, parcelReservedBlueprintId, placementRegimeReady } from './placement.js'
import type { GameState, LotCell } from './types.js'
export type { LotRouteDraft, RouteSurface } from './lotRouteGrid.js'

type AccessChange = { id: string; label: string; before: number | null; after: number | null }
export const lotFootpathRects = (state: GameState) => effectiveRoutes(state, state.property).paths
const siteCache = new WeakMap<GameState, ReturnType<typeof worksiteRoutes>>()
export function lotWorksiteAccess(state: GameState) {
  let sites = siteCache.get(state)
  if (!sites) {
    sites = worksiteRoutes(state, effectiveRoutes(state, state.property).grid ?? routeGrid(state.property))
    siteCache.set(state, sites)
  }
  return sites
}
export const roadworkNote = (ordinal: number, draft: LotRouteDraft) =>
  'Lot ' + draft.surface + ' #' + ordinal + ' (' + cellId(draft.from) + ') to (' + cellId(draft.to) + ')'

function changedRoutes(state: GameState, original: RouteGrid, edited: RouteGrid) {
  const sites = lotWorksites(state)
  const before = worksiteRoutes(state, original, sites), after = worksiteRoutes(state, edited, sites)
  const changes: AccessChange[] = []
  for (let i = 0; i < before.length; i++) {
    const old = before[i]!, next = after[i]!
    if (old.route?.length === next.route?.length && !old.route?.some((cell, j) => cellId(cell) !== cellId(next.route![j]!))) continue
    changes.push({ id: old.id, label: old.label, before: old.route ? old.route.length - 1 : null, after: next.route ? next.route.length - 1 : null })
  }
  return changes
}
function accessRefusal(state: GameState, before: RouteGrid, after: RouteGrid, changed: LotCell[], draft: LotRouteDraft, access: AccessChange[]) {
  const severed = access.find(site => site.before !== null && site.after === null)
  if (severed) return 'This change would cut staff access to ' + severed.label + '. Build a detour first.'
  const meshError = circulationRefusal(state.property, before, after, changed, draft.surface)
  if (meshError) return meshError
  const roads = gateRoutes(state.property, after, true)
  const previousRoads = gateRoutes(state.property, before, true)
  const surveyedRoads = (grid: RouteGrid) => new Map([...grid].filter(([, surface]) => surface === 'road'))
  const originalRoads = surveyedRoads(before)
  const remainingRoads = surveyedRoads(after)
  for (const site of state.placement.facilities) {
    if (site.status === 'cancelled' || !blueprintById(site.blueprintId)?.requiresRoadAccess) continue
    const parcel = state.property.parcels.find(candidate => candidate.id === site.parcelId)
    if (!parcel || hasVehicleFrontage(parcel, roads)) continue
    // Older studios can already operate across a detached avenue. Keep their last vehicle frontage too.
    const lostFrontage = hasVehicleFrontage(parcel, previousRoads) ||
      (hasVehicleFrontage(parcel, originalRoads) && !hasVehicleFrontage(parcel, remainingRoads))
    if (lostFrontage) return 'Keep vehicle frontage for ' + (blueprintById(site.blueprintId)?.name ?? site.blueprintId) + '. Build a detour first.'
  }
  // The land grant adds the outside road. Preserve any live approach it already has inside the property.
  const bought = new Set(state.property.parcels.map(parcel => parcel.id))
  for (const tract of roadworkSurvey(state).tracts) {
    if (bought.has(tract.parcelId)) continue
    const serves = (network: Map<string, string | null>) => [...network.keys()].some(key => {
      const [gx, gy] = key.split(',').map(Number)
      return nearby({ gx: gx!, gy: gy! }).some(cell => inside(tract.road, cell))
    })
    if (serves(previousRoads) && !serves(roads)) return 'Keep the surveyed road approach to ' + tract.label + '.'
  }
  return null
}
export function lotRoadworkQuote(state: GameState, draft: LotRouteDraft) {
  const owned = ownedLandRects(state)
  const cells = segmentCells(draft, state.property.bounds)
  const original = effectiveRoutes(state, state.property).grid ?? routeGrid(state.property)
  const edited = new Map(original)
  const validSurface = Object.hasOwn(routeRates, draft.surface)
  const changedCells = validSurface ? applySurface(edited, cells, draft.surface) : []
  const cost = validSurface ? routeRates[draft.surface] * changedCells.length : 0
  let refusal: string | null = null
  let accessChanges: AccessChange[] = []
  if (!state.hollywood || !isOperatingStudio(state, state.hollywood.playerStudioId) || !placementRegimeReady(state))
    refusal = 'An operating, founded studio with managed construction is required.'
  else if (!validSurface) refusal = 'Choose a road, footpath or removal.'
  else if (!cells.length) refusal = 'Click two cells in the same row or column inside the property survey.'
  else if (!cells.every(cell => owned.some(rect => inside(rect, cell)))) refusal = 'This segment crosses land the studio does not own.'
  else if (!changedCells.length) refusal = 'There are no surface changes to make.'
  else {
    const occupied = groundOccupiedCellKeys(state.property, state.placement)
    const gate = state.property.structures.find(body => body.id === 'gate')
    const arch = new Set((gate ? structureCells(gate) : []).map(cellId))
    for (const cell of changedCells) {
      const parcel = parcelAt(state.property, cell)
      if (occupied.has(cellId(cell)) && !arch.has(cellId(cell))) { refusal = 'This segment runs through a building or construction site.'; break }
      if (parcel?.terrain === 'blocked' || (parcel && parcelReservedBlueprintId(parcel.id) !== null)) {
        refusal = 'This segment crosses protected or reserved ground.'; break
      }
    }
    if (!refusal) {
      accessChanges = changedRoutes(state, original, edited)
      refusal = accessRefusal(state, original, edited, changedCells, draft, accessChanges)
    }
  }
  if (!refusal) { const funds = canAfford(state, cost); if (!funds.ok) refusal = funds.reason }
  return { surface: draft.surface, from: draft.from, to: draft.to, cells, changedCells, cost, cashAfter: state.studio.cash - cost, refusal, accessChanges }
}
export function editLotRoute(state: GameState, draft: LotRouteDraft, expectedCost: number): GameState {
  const quote = lotRoadworkQuote(state, draft)
  if (quote.refusal) throw new Error(quote.refusal)
  if (quote.cost !== expectedCost) throw new Error('The reviewed roadwork cost changed. Review the segment again.')
  const change = { surface: draft.surface, from: { ...draft.from }, to: { ...draft.to }, week: state.market.tick }
  const lotRoadwork = [...(state.lotRoadwork ?? []), change]
  return {
    ...state, lotRoadwork, studio: { ...state.studio, cash: quote.cashAfter }, ledger: [...state.ledger,
    { kind: 'lotRoadwork', week: change.week, amount: -quote.cost, note: roadworkNote(lotRoadwork.length, change) }]
  }
}
