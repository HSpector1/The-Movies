import { parcelAt, structureCells } from './lot.js'
import { cellFromId, cellId, inside, nearby, type RouteGrid, type RouteSurface } from './lotRouteGrid.js'
import { FACILITY_BLUEPRINTS } from './tuning.js'
import type { GameState, LotCell, LotParcel, PropertyState } from './types.js'

type Worksite = { id: string; label: string; cells: LotCell[]; parcel: LotParcel | undefined }
export type WorksiteAccess = { id: string; label: string; route: LotCell[] | null }

export function lotWorksites(state: GameState): Worksite[] {
  const property = state.property
  const sites: Worksite[] = property.structures.filter(body => body.id !== 'gate').map(body => ({
    id: body.id, label: body.label, cells: structureCells(body), parcel: undefined,
  }))
  for (const placed of state.placement.facilities) {
    if (placed.status === 'cancelled' || placed.installation) continue
    sites.push({
      id: placed.facilityId, label: FACILITY_BLUEPRINTS.find(blueprint => blueprint.id === placed.blueprintId)?.name ?? placed.blueprintId, cells: placed.cells,
      parcel: property.parcels.find(parcel => parcel.id === placed.parcelId)
    })
  }
  return sites
}

/** Orthogonal travel from the actual gate. Footpaths are excluded from vehicle access. */
export function gateRoutes(property: PropertyState, grid: RouteGrid, vehicle: boolean) {
  const gate = property.structures.find(body => body.id === 'gate')
  const parents = new Map<string, string | null>()
  const queue: LotCell[] = []
  const track = (cell: LotCell) => vehicle ? grid.get(cellId(cell)) === 'road' : grid.has(cellId(cell))
  if (gate) for (const cell of structureCells(gate)) if (track(cell)) {
    parents.set(cellId(cell), null); queue.push(cell)
  }
  for (let idx = 0; idx < queue.length; idx++) {
    const at = queue[idx]!
    for (const next of nearby(at)) {
      const key = cellId(next)
      if (!parents.has(key) && track(next)) { parents.set(key, cellId(at)); queue.push(next) }
    }
  }
  return parents
}

// Each edited property has one immutable live road map, shared by the placement catalogue and site quotes.
const vehicleAccess = new WeakMap<RouteGrid, Map<string, string | null>>()
export function connectedVehicleRoads(property: PropertyState, grid: RouteGrid) {
  let roads = vehicleAccess.get(grid)
  if (!roads) {
    roads = gateRoutes(property, grid, true)
    vehicleAccess.set(grid, roads)
  }
  return roads
}

/** A completed segment must join the gate and may not cut surviving roads or paths off from it. */
export function circulationRefusal(property: PropertyState, before: RouteGrid, after: RouteGrid, changed: LotCell[], surface: RouteSurface) {
  const nextRoads = gateRoutes(property, after, true)
  const nextWalks = gateRoutes(property, after, false)
  if (!nextRoads.size) return 'Keep a vehicle entrance through the studio gate.'
  if (surface === 'road' && changed.some(cell => !nextRoads.has(cellId(cell)))) return 'Join the road to the vehicle network from the studio gate.'
  if (surface === 'path' && changed.some(cell => !nextWalks.has(cellId(cell)))) return 'Join the footpath to a road or path connected to the studio gate.'
  for (const key of gateRoutes(property, before, false).keys()) {
    if (after.has(key) && !nextWalks.has(key)) return 'This would isolate part of the pedestrian network. Build a detour first.'
  }
  for (const key of gateRoutes(property, before, true).keys()) {
    if (after.get(key) === 'road' && !nextRoads.has(key)) return 'This would isolate a vehicle road. Build a detour first.'
  }
  return null
}

export function hasVehicleFrontage(parcel: LotParcel, roads: ReadonlyMap<string, unknown>): boolean {
  for (const key of roads.keys()) {
    const road = cellFromId(key)
    if (inside(parcel.rect, road) || nearby(road).some(cell => inside(parcel.rect, cell))) return true
  }
  return false
}

function trace(parents: ReadonlyMap<string, string | null>, key: string): LotCell[] {
  const path: LotCell[] = []
  let at: string | null = key
  while (at !== null) { path.push(cellFromId(at)); at = parents.get(at) ?? null }
  return path
}

/** Follow pedestrian circulation and the destination parcel’s unobstructed last few cells to its perimeter. */
function routeToWorksite(property: PropertyState, grid: RouteGrid, site: Worksite,
  occupied: ReadonlySet<string>, network: ReadonlyMap<string, string | null>): LotCell[] | null {
  const local = new Map<string, string | null>()
  const queue: LotCell[] = []
  const parcels = new Set<LotParcel>()
  if (site.parcel) parcels.add(site.parcel)
  for (const cell of site.cells) for (const edge of nearby(cell)) {
    const key = cellId(edge)
    if (occupied.has(key) || local.has(key)) continue
    const parcel = parcelAt(property, edge)
    if (parcel?.terrain === 'buildable' && !site.parcel) parcels.add(parcel)
    if (edge.gx < 0 || edge.gy < 0 || edge.gx >= property.bounds.width || edge.gy >= property.bounds.depth) continue
    local.set(key, null); queue.push(edge)
  }
  let route: LotCell[] | null = null
  for (let idx = 0; idx < queue.length; idx++) {
    const cell = queue[idx]!, key = cellId(cell)
    if (network.has(key)) {
      const path = [...trace(network, key).reverse(), ...trace(local, key).slice(1)]
      if (!route || path.length < route.length) route = path
      continue
    }
    const parcel = parcelAt(property, cell)
    if (!parcel || !parcels.has(parcel) || grid.has(key)) continue
    for (const next of nearby(cell)) {
      const target = cellId(next)
      if (!local.has(target) && !occupied.has(target) && (network.has(target) || inside(parcel.rect, next))) {
        local.set(target, key); queue.push(next)
      }
    }
  }
  return route
}

/** Off-network workers may return to circulation across their own buildable parcel. Once on a road or a path,
 * all further travel uses the gate-connected network up to the destination's own approach. */
function pedestrianRoutesFrom(property: PropertyState, grid: RouteGrid, from: LotCell,
  occupied: ReadonlySet<string>, gateNetwork: ReadonlyMap<string, string | null>) {
  const parents = new Map<string, string | null>()
  const start = cellId(from)
  if (occupied.has(start)) return parents
  const parcel = parcelAt(property, from)
  if (!gateNetwork.has(start) && (grid.has(start) || parcel?.terrain !== 'buildable')) return parents
  const queue = [from]
  let connected = false
  parents.set(start, null)
  for (let index = 0; index < queue.length; index++) {
    const at = queue[index]!
    const onNetwork = gateNetwork.has(cellId(at))
    connected ||= onNetwork
    for (const next of nearby(at)) {
      const key = cellId(next)
      if (parents.has(key) || occupied.has(key)) continue
      if (!gateNetwork.has(key) && (onNetwork || grid.has(key) || !parcel || !inside(parcel.rect, next))) continue
      parents.set(key, cellId(at))
      queue.push(next)
    }
  }
  if (!connected) parents.clear()
  return parents
}

export function worksiteWalkingMap(state: GameState, grid: RouteGrid, sites = lotWorksites(state)) {
  const occupied = new Set(sites.flatMap(site => site.cells.map(cellId)))
  const gateNetwork = gateRoutes(state.property, grid, false)
  const entrance = gateNetwork.keys().next().value as string | undefined
  const gate = entrance === undefined ? null : cellFromId(entrance)
  const originTrees = new Map<string, Map<string, string | null>>()
  const gateRoutesBySite = new Map<string, LotCell[] | null>()
  function fromGate(site: Worksite) {
    if (!gateRoutesBySite.has(site.id)) gateRoutesBySite.set(site.id, routeToWorksite(state.property, grid, site, occupied, gateNetwork))
    return gateRoutesBySite.get(site.id) ?? null
  }
  return {
    gate, fromGate,
    fromCell(site: Worksite, from: LotCell) {
      if (!fromGate(site)) return null
      const key = cellId(from)
      let parents = originTrees.get(key)
      if (!parents) {
        parents = pedestrianRoutesFrom(state.property, grid, from, occupied, gateNetwork)
        originTrees.set(key, parents)
      }
      return routeToWorksite(state.property, grid, site, occupied, parents)
    },
  }
}

export function worksiteRoutes(state: GameState, grid: RouteGrid, sites = lotWorksites(state)): WorksiteAccess[] {
  const map = worksiteWalkingMap(state, grid, sites)
  return sites.map(site => ({ id: site.id, label: site.label, route: map.fromGate(site) }))
}
