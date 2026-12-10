import { ownedLandRects } from './landMarket.js'
import { demolishedFacilityHistory } from './placement.js'
import { cellId, inside } from './lotRouteGrid.js'
import type { StaffPosition } from './staffCommutes.js'
import type { GameState, LotCell } from './types.js'

function check(value: unknown, message: string): asserts value {
  if (!value) throw new Error('Staff commute: ' + message)
}
const fields = (value: unknown, keys: string) => value !== null && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).sort().join() === keys.split(' ').sort().join()

function workedOnFilm(state: GameState, position: StaffPosition): boolean {
  const { talentId, lastWalk: walk } = position
  const active = state.studio.activeProductions.find(film => film.id === walk.assignmentId)
  if (active) {
    return active.startTick <= walk.week && (active.directorId === talentId ||
      active.craftIds.includes(talentId) || Object.values(active.cast).includes(talentId))
  }
  const released = state.studio.releasedFilms.find(film => film.productionId === walk.assignmentId)
  if (released?.participants) {
    const people = released.participants
    return walk.week <= released.releaseTick && [people.director, ...Object.values(people.cast), ...people.craft]
      .some(person => person.talentId === talentId)
  }
  // A cancelled film loses its company sheet. Its dated production payment survives.
  return state.ledger.some(entry => entry.kind === 'production' && entry.productionId === walk.assignmentId && entry.week <= walk.week)
}

export function validateStaffPositions(state: GameState): void {
  if (!Object.hasOwn(state, 'staffPositions')) return
  check(state.hollywood && state.founding === null && Array.isArray(state.staffPositions) && state.staffPositions.length > 0, 'invalid studio walking record')
  const seen = new Set<string>()
  const land = ownedLandRects(state)
  let demolitionHistory: ReturnType<typeof demolishedFacilityHistory> | undefined
  const removedSites = () => demolitionHistory ??= demolishedFacilityHistory(state.ledger, state.placement)
  const cellOnProperty = (cell: LotCell) => fields(cell, 'gx gy') && Number.isSafeInteger(cell.gx) && Number.isSafeInteger(cell.gy) && land.some(rect => inside(rect, cell))
  for (const row of state.staffPositions) {
    check(fields(row, 'talentId contractStartWeek lastWalk') && !seen.has(row.talentId), 'invalid or duplicated employee')
    seen.add(row.talentId)
    check(state.talent.some(person => person.id === row.talentId), 'unknown employee')
    const walk = row.lastWalk
    check(fields(walk, 'assignmentId facilityId week from to path') &&
      typeof walk.assignmentId === 'string' && typeof walk.facilityId === 'string' &&
      Number.isSafeInteger(walk.week) && walk.week >= 0 && walk.week <= state.market.tick, 'invalid journey week or fields')
    const employed = state.hollywood.employment.some(job => job.studioId === state.hollywood!.playerStudioId &&
      job.terms.talentId === row.talentId && job.terms.startWeek === row.contractStartWeek &&
      row.contractStartWeek <= walk.week && walk.week <= job.terms.endWeekExclusive &&
      (job.endedWeek === null || walk.week <= job.endedWeek))
    check(employed, 'journey without studio employment')
    const currentSite = state.placement.facilities.find(site => site.facilityId === walk.facilityId)
    const foundingBody = state.property.structures.some(body => body.providesFacilityIds.includes(walk.facilityId))
    const demolishedWorksite = (site: ReturnType<typeof demolishedFacilityHistory>[number]) => {
      if (walk.week > site.demolishedWeek) return false
      const base = site.blueprint.facilityIdBase
      if (walk.facilityId === base) return true
      const suffix = walk.facilityId.slice(base.length + 1)
      return walk.facilityId.startsWith(base + '-') && /^[1-9][0-9]*$/.test(suffix) && Number(suffix) < state.placement.nextPlacementId
    }
    check(foundingBody || currentSite || removedSites().some(demolishedWorksite), 'unknown physical workplace')
    const assignment = state.placement.builderBookings?.some(b => b.talentId === row.talentId && b.projectId === walk.assignmentId &&
      b.assignedWeek <= walk.week && walk.week <= (b.endedWeek ?? b.throughWeekExclusive) &&
      (currentSite?.projectId === b.projectId || removedSites().some(site => site.projectId === b.projectId && demolishedWorksite(site)))) ||
      state.scriptDevelopment.projects.some(p => p.id === walk.assignmentId && p.commissionedWeek <= walk.week && p.writerIds.includes(row.talentId)) ||
      state.technology?.projects.some(p => p.id === walk.assignmentId && p.seats.some(s => s.talentId === row.talentId &&
        s.laboratoryFacilityId === walk.facilityId && s.assignedWeek <= walk.week && (s.releasedWeek === null || walk.week <= s.releasedWeek))) ||
      state.actorTraining?.some(course => course.id === walk.assignmentId && course.talentId === row.talentId &&
        course.facilityId === walk.facilityId && course.startWeek <= walk.week && (course.endWeek === null || walk.week <= course.endWeek)) ||
      workedOnFilm(state, row)
    check(assignment, 'journey without recorded work')
    check(Array.isArray(walk.path) && walk.path.length >= 2 && walk.path.length <= state.property.bounds.width * state.property.bounds.depth, 'invalid journey length')
    check(cellOnProperty(walk.from) && cellOnProperty(walk.to) && walk.path.every(cellOnProperty) &&
      cellId(walk.from) === cellId(walk.path[0]!) && cellId(walk.to) === cellId(walk.path.at(-1)!), 'invalid or unowned journey endpoints')
    const visited = new Set<string>()
    for (const [index, cell] of walk.path.entries()) {
      check(!visited.has(cellId(cell)), 'journey contains a loop')
      visited.add(cellId(cell))
      const prior = walk.path[index - 1]
      if (prior) check(Math.abs(cell.gx - prior.gx) + Math.abs(cell.gy - prior.gy) === 1, 'journey crosses nonadjacent cells')
    }
  }
}
