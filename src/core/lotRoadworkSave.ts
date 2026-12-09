import { roadworkSurvey } from './landMarket.js'
import { circulationRefusal } from './lotAccess.js'
import { parcelAt, structureCells } from './lot.js'
import { applySurface, cellId, inside, routeGrid, routeRates, segmentCells } from './lotRouteGrid.js'
import { roadworkNote } from './lotRoadwork.js'
import { assertPropertyInvariants, parcelReservedBlueprintId } from './placement.js'
import type { GameState, LotRect } from './types.js'

const fields = (value: unknown, keys: string[]) => !!value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))

/** Reprice every paid edit against the land and ground the studio actually had at that point in the ledger. */
export function validateLotRoadwork(state: GameState) {
  function requireFact(value: unknown, why: string): asserts value { if (!value) throw new Error('Invalid studio roadwork: ' + why) }
  const edits = state.lotRoadwork
  if (!Object.hasOwn(state, 'lotRoadwork')) {
    requireFact(!state.ledger.some(row => row.kind === 'lotRoadwork'), 'charge without its route')
    return
  }
  requireFact(Array.isArray(edits) && edits.length, 'expected recorded changes')
  assertPropertyInvariants(state.property)
  const { original, tracts } = roadworkSurvey(state)
  let bounds = { ...original.bounds }
  let roads = [...original.roads]
  const owned: LotRect[] = [{ x0: 0, y0: 0, x1: bounds.width - 1, y1: bounds.depth - 1 }]
  const bodies = new Set(state.property.structures.filter(b => b.id !== 'gate').flatMap(b => structureCells(b).map(cellId)))
  let grid = routeGrid(original), ordinal = 0
  for (const row of state.ledger) {
    if (row.kind === 'landPurchase') {
      const tract = tracts.find(t => t.receiptNote === row.note)
      requireFact(tract, 'unknown land grant')
      roads = [...roads, tract.road]
      bounds = { width: Math.max(bounds.width, tract.rect.x1 + 1), depth: Math.max(bounds.depth, tract.rect.y1 + 1) }
      owned.push(tract.rect, tract.road)
      grid = routeGrid({ ...original, roads, bounds }, edits.slice(0, ordinal))
    } else if (row.kind === 'lotRoadwork') {
      const edit = edits[ordinal++]
      requireFact(edit && fields(edit, ['week', 'surface', 'from', 'to']) && fields(edit.from, ['gx', 'gy']) && fields(edit.to, ['gx', 'gy']) &&
        Number.isSafeInteger(edit.week) && edit.week >= 0 && edit.week <= state.market.tick && edit.week === row.week &&
        Object.hasOwn(routeRates, edit.surface), 'malformed edit or charge date')
      const cells = segmentCells(edit, bounds)
      requireFact(cells.length && cells.every(cell => owned.some(rect => inside(rect, cell))), 'segment off the owned survey')
      const before = new Map(grid)
      const changed = applySurface(grid, cells, edit.surface)
      const disconnected = circulationRefusal(original, before, grid, changed, edit.surface)
      requireFact(!disconnected, disconnected ?? 'disconnected route')
      requireFact(changed.length && changed.every(cell => {
        const parcel = parcelAt(state.property, cell)
        return !bodies.has(cellId(cell)) && parcel?.terrain !== 'blocked' && (!parcel || parcelReservedBlueprintId(parcel.id) === null)
      }), 'no change, occupied landmark or protected ground')
      requireFact(row.note === roadworkNote(ordinal, edit) && row.amount === -changed.length * routeRates[edit.surface], 'wrong quantity, amount or receipt')
    }
  }
  requireFact(ordinal === edits.length, 'change without its construction charge')
  const originalGrid = routeGrid(state.property)
  for (const facility of state.placement.facilities) {
    if (facility.status === 'cancelled') continue
    requireFact(facility.cells.every(cell => {
      const key = cellId(cell)
      return !grid.has(key) || grid.get(key) === originalGrid.get(key)
    }), 'paid route overlaps a standing building')
  }
}
