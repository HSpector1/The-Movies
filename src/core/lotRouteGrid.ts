import type { GameState, LotCell, LotRect, PropertyState } from './types.js'

export type RouteSurface = 'road' | 'path' | 'clear'
export type LotRouteDraft = { surface: RouteSurface; from: LotCell; to: LotCell }
export type LotRoadwork = LotRouteDraft & { week: number }
export const routeRates: Record<RouteSurface, number> = { road: 1000, path: 250, clear: 100 }

export function cellId(cell: LotCell) { return cell.gx + ',' + cell.gy }
export function cellFromId(id: string): LotCell {
  const [gx, gy] = id.split(',').map(Number)
  return { gx: gx!, gy: gy! }
}
export function inside(rect: LotRect, cell: LotCell) {
  return rect.x0 <= cell.gx && cell.gx <= rect.x1 && rect.y0 <= cell.gy && cell.gy <= rect.y1
}
export function nearby(cell: LotCell): LotCell[] {
  return [{ gx: cell.gx + 1, gy: cell.gy }, { gx: cell.gx, gy: cell.gy + 1 }, { gx: cell.gx - 1, gy: cell.gy }, { gx: cell.gx, gy: cell.gy - 1 }]
}
export function segmentCells(draft: LotRouteDraft, bounds: PropertyState['bounds']): LotCell[] {
  const valid = (cell: LotCell) => cell && Number.isSafeInteger(cell.gx) && Number.isSafeInteger(cell.gy) &&
    cell.gx >= 0 && cell.gy >= 0 && cell.gx < bounds.width && cell.gy < bounds.depth
  const { from, to } = draft
  if (!valid(from) || !valid(to) || (from.gx !== to.gx && from.gy !== to.gy)) return []
  const length = Math.abs(to.gx - from.gx) + Math.abs(to.gy - from.gy)
  return Array.from({ length: length + 1 }, (_, index) => ({
    gx: from.gx + index * Math.sign(to.gx - from.gx), gy: from.gy + index * Math.sign(to.gy - from.gy),
  }))
}
export type RouteGrid = Map<string, 'road' | 'path'>
export function addSurveyRoad(grid: RouteGrid, rect: LotRect) {
  for (let y = rect.y0; y <= rect.y1; y++) for (let x = rect.x0; x <= rect.x1; x++) grid.set(x + ',' + y, 'road')
}
export function applySurface(grid: RouteGrid, cells: LotCell[], surface: RouteSurface) {
  const changed = cells.filter(cell => (grid.get(cellId(cell)) ?? 'clear') !== surface)
  for (const cell of changed) {
    const key = cellId(cell)
    if (surface === 'clear') grid.delete(key)
    else grid.set(key, surface)
  }
  return changed
}
/** Surveyed roads remain the pre-edit property record. The paid changes determine the live surfaces. */
export function routeGrid(property: PropertyState, changes: readonly LotRoadwork[] = []): RouteGrid {
  const grid: RouteGrid = new Map()
  for (const road of property.roads) addSurveyRoad(grid, road)
  for (const change of changes) applySurface(grid, segmentCells(change, property.bounds), change.surface)
  return grid
}
export function surfaceRects(grid: RouteGrid, surface: 'road' | 'path'): LotRect[] {
  const cells = [...grid].filter(([, value]) => value === surface).map(([id]) => cellFromId(id))
    .sort((a, b) => a.gy - b.gy || a.gx - b.gx)
  const result: LotRect[] = []
  for (const cell of cells) {
    const last = result.at(-1)
    if (last && last.y0 === cell.gy && last.x1 + 1 === cell.gx) last.x1 = cell.gx
    else result.push({ x0: cell.gx, x1: cell.gx, y0: cell.gy, y1: cell.gy })
  }
  return result
}
type RouteState = { property?: PropertyState; lotRoadwork?: GameState['lotRoadwork'] }
const cache = new WeakMap<LotRoadwork[], WeakMap<PropertyState, { property: PropertyState; paths: LotRect[]; grid: RouteGrid }>>()
export function effectiveRoutes(state: RouteState, base: PropertyState) {
  if (!state.lotRoadwork) return { property: base, paths: [] as LotRect[], grid: null }
  let byProperty = cache.get(state.lotRoadwork)
  if (!byProperty) { byProperty = new WeakMap(); cache.set(state.lotRoadwork, byProperty) }
  let map = byProperty.get(base)
  if (!map) {
    const grid = routeGrid(base, state.lotRoadwork)
    map = { property: { ...base, roads: surfaceRects(grid, 'road') }, paths: surfaceRects(grid, 'path'), grid }
    byProperty.set(base, map)
  }
  return map
}
