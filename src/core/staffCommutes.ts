import { activeContract } from './employment.js'
import { isBuilderWorking } from './constructionBuilders.js'
import { lotWorksites, worksiteWalkingMap } from './lotAccess.js'
import { cellId, effectiveRoutes, routeGrid } from './lotRouteGrid.js'
import { isOperatingStudio } from './operatingState.js'
import { staffJobTitle } from './staffJobs.js'
import type { GameState, LotCell } from './types.js'

export type StaffAssignmentKind = 'construction' | 'research' | 'writing' | 'production' | 'training'
export type StaffWalkDraft = { talentId: string; from: LotCell; to: LotCell }
export type StaffWalk = { week: number; assignmentId: string; facilityId: string; from: LotCell; to: LotCell; path: LotCell[] }
export type StaffPosition = { talentId: string; contractStartWeek: number; lastWalk: StaffWalk }
type Assignment = { talentId: string; assignmentKind: StaffAssignmentKind; assignmentId: string; facilityId: string }
export type StaffCommute = Assignment & {
  name: string; job: string; facilityLabel: string; current: LotCell | null; destination: LotCell | null
  route: LotCell[]; status: 'walking' | 'arrived' | 'blocked'; reason: string | null; lastWalk: StaffWalk | null
}

function assignedWorkers(state: GameState): Assignment[] {
  if (!state.hollywood || state.founding || state.operations.mode !== 'managed' || !isOperatingStudio(state, state.hollywood.playerStudioId)) return []
  const assignments: Assignment[] = []
  const add = (talentId: string, assignmentKind: StaffAssignmentKind, assignmentId: string, facilityId: string) => {
    if (activeContract(state, talentId)) assignments.push({ talentId, assignmentKind, assignmentId, facilityId })
  }
  for (const booking of state.placement.builderBookings ?? []) {
    if (!isBuilderWorking(booking, state.market.tick)) continue
    const facility = state.placement.facilities.find(row => row.id === booking.placementId && row.status === 'underConstruction')
    if (facility) add(booking.talentId, 'construction', facility.projectId, facility.facilityId)
  }
  for (const project of state.technology?.projects ?? []) {
    if (project.studioId !== state.hollywood.playerStudioId || project.status !== 'active') continue
    for (const seat of project.seats) if (seat.releasedWeek === null) add(seat.talentId, 'research', project.id, seat.laboratoryFacilityId)
  }
  for (const project of state.scriptDevelopment.projects) {
    if (!project.reservation || (project.status !== 'drafting' && project.status !== 'rewriting')) continue
    for (const writer of project.writerIds) add(writer, 'writing', project.id, project.reservation.facilityId)
  }
  for (const workflow of state.operations.workflows) {
    const task = workflow.shootingTask
    if (workflow.phase !== 'shooting' || !task) continue
    const production = state.studio.activeProductions.find(row => row.id === workflow.productionId)
    const stage = workflow.reservations.find(row => row.capability === 'soundstage' && row.facilityId === task.soundstageFacilityId)
    if (!production || !stage) continue
    for (const person of [...Object.values(production.cast), ...production.craftIds]) add(person, 'production', production.id, stage.facilityId)
    if (task.status !== 'unassigned') add(task.directorId, 'production', production.id, stage.facilityId)
  }
  for (const course of state.actorTraining ?? []) {
    if (course.status === 'active') add(course.talentId, 'training', course.id, course.facilityId)
  }
  return assignments
}

const boardCache = new WeakMap<GameState, StaffCommute[]>()

/** Existing employment and physical assignments own the destination. An employee without a recorded movement
 * first enters through the real gate. Opening their board never invents a completed journey. */
export function staffCommutes(state: GameState): StaffCommute[] {
  const cached = boardCache.get(state)
  if (cached) return cached
  const assignments = assignedWorkers(state)
  const result: StaffCommute[] = []
  if (assignments.length) {
    const grid = effectiveRoutes(state, state.property).grid ?? routeGrid(state.property)
    const sites = lotWorksites(state)
    const byId = new Map(sites.map(site => [site.id, site]))
    for (const building of state.property.structures) {
      const site = byId.get(building.id)
      if (site) for (const id of building.providesFacilityIds) byId.set(id, site)
    }
    const map = worksiteWalkingMap(state, grid, sites)
    const people = new Map(state.talent.map(person => [person.id, person]))
    const previous = new Map(state.staffPositions?.map(row => [row.talentId, row]))
    const routes = new Map<string, LotCell[] | null>()
    for (const job of assignments) {
      const person = people.get(job.talentId)
      if (!person) continue
      const site = byId.get(job.facilityId)
      const position = previous.get(job.talentId)
      const contract = activeContract(state, job.talentId)!
      const lastWalk = position?.contractStartWeek === contract.startWeek ? position.lastWalk : null
      const current = lastWalk?.to ?? map.gate
      let route: LotCell[] = []
      let reason: string | null = null
      if (!site) reason = 'The assigned facility has no mapped entrance on this survey.'
      else if (!map.gate || !current) reason = 'The surveyed studio gate has no connected pedestrian entrance.'
      else {
        const key = site.id + ':' + cellId(current)
        if (!routes.has(key)) routes.set(key, map.fromCell(site, current))
        route = routes.get(key) ?? []
        if (!route.length) reason = 'No walkable route connects this employee’s current cell to the workplace.'
      }
      const facilityLabel = state.operations.facilities.find(f => f.id === job.facilityId)?.name ?? site?.label ?? job.facilityId
      result.push({ ...job, name: person.name, job: staffJobTitle(person), facilityLabel, current,
        destination: route.at(-1) ?? null, route, lastWalk, reason, status: reason ? 'blocked' : route.length === 1 ? 'arrived' : 'walking' })
    }
  }
  result.sort((a, b) => a.name.localeCompare(b.name) || a.talentId.localeCompare(b.talentId))
  boardCache.set(state, result)
  return result
}

function sameCell(a?: LotCell | null, b?: LotCell | null): boolean {
  return !!a && !!b && Number.isSafeInteger(a.gx) && Number.isSafeInteger(a.gy) && a.gx === b.gx && a.gy === b.gy
}

export function staffWalkRefusal(state: GameState, draft: StaffWalkDraft): string | null {
  const row = staffCommutes(state).find(worker => worker.talentId === draft.talentId)
  if (!row) return 'This employee has no current physical assignment.'
  if (!sameCell(row.current, draft.from)) return 'The employee’s current cell has changed. Review the route again.'
  if (row.reason) return row.reason
  if (row.status === 'arrived') return 'The employee is already at the workplace.'
  if (!sameCell(row.route[1], draft.to) && !sameCell(row.destination, draft.to)) return 'Choose the next cell or the current workplace entrance.'
  return null
}

function walked(state: GameState, row: StaffCommute, path: LotCell[], week: number): StaffPosition {
  return { talentId: row.talentId, contractStartWeek: activeContract(state, row.talentId)!.startWeek,
    lastWalk: { assignmentId: row.assignmentId, facilityId: row.facilityId, week,
      from: { ...path[0]! }, to: { ...path.at(-1)! }, path: path.map(cell => ({ ...cell })) } }
}

export function walkToWork(state: GameState, draft: StaffWalkDraft): GameState {
  const refusal = staffWalkRefusal(state, draft)
  if (refusal) throw new Error(refusal)
  const row = staffCommutes(state).find(worker => worker.talentId === draft.talentId)!
  const path = sameCell(row.destination, draft.to) ? row.route : row.route.slice(0, 2)
  const positions = (state.staffPositions ?? []).filter(position => position.talentId !== row.talentId)
  return { ...state, staffPositions: [...positions, walked(state, row, path, state.market.tick)] }
}

/** The week settles only the journey actually traceable from its opening state. Jobs and payroll advance separately. */
export function settleStaffWalks(before: GameState, after: GameState): GameState {
  const prior = before.staffPositions ?? []
  const positions = new Map(prior.filter(row => activeContract(after, row.talentId)?.startWeek === row.contractStartWeek).map(row => [row.talentId, row]))
  let changed = positions.size !== prior.length
  for (const row of staffCommutes(before)) {
    if (row.status !== 'walking') continue
    const contract = activeContract(after, row.talentId)
    if (!contract || contract.startWeek !== activeContract(before, row.talentId)?.startWeek) continue
    positions.set(row.talentId, walked(before, row, row.route, after.market.tick))
    changed = true
  }
  if (!changed) return after
  if (positions.size) return { ...after, staffPositions: [...positions.values()] }
  const { staffPositions: _departed, ...rest } = after
  return rest
}
