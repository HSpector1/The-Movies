import { isStudioSupportStaff } from './staffJobs.js'
import { roleDiscipline } from './starPower.js'
import { ROLE_TO_DISCIPLINE } from './tuning.js'
import type { Discipline, GameState, Talent } from './types.js'

export const EMPLOYEE_DEVELOPMENT_WEEKS = 52

export type EmployeeDevelopment = {
  credits: number
  recorded: number
  change: number
  incomplete: boolean
  operational: boolean
}

/** Only released, credited work with a frozen perceived OVR can establish development.
 * Covers film work at any studio, including before this employee joined this one. */
export function employeeDevelopment(
  state: GameState, people: readonly Pick<Talent, 'id' | 'authored' | 'role'>[],
): ReadonlyMap<string, EmployeeDevelopment> {
  const end = state.market.tick
  const start = Math.max(0, end - EMPLOYEE_DEVELOPMENT_WEEKS + 1)
  const inWindow = (week: number) => week >= start && week <= end
  const incompleteCast = state.studio.releasedFilms.some(f => inWindow(f.releaseTick) && !f.participants)
  const entries = new Map(people.map(person => {
    const operational = person.role === 'scientist' || isStudioSupportStaff(person)
    return [person.id, {
      discipline: ROLE_TO_DISCIPLINE[person.role], films: new Set<string>(), measured: new Set<string>(),
      report: { credits: 0, recorded: 0, change: 0, incomplete: incompleteCast, operational } satisfies EmployeeDevelopment,
    }] as const
  }))

  function credit(person: string, discipline: Discipline, film: string, change?: number) {
    const entry = entries.get(person)
    if (!entry || entry.report.operational || entry.discipline !== discipline) return
    entry.films.add(film)
    if (change !== undefined && !entry.measured.has(film)) {
      entry.measured.add(film)
      entry.report.change += change
    }
  }
  for (const events of [state.careerEvents, state.hollywood?.careerEvents ?? []]) {
    for (const e of events) if (inWindow(e.releaseWeek)) credit(e.talentId, e.discipline, e.filmId, e.ovrAfter - e.ovrBefore)
  }
  for (const call of state.backgroundCalls ?? []) {
    const earned = call.credit
    if (earned && inWindow(earned.releaseWeek)) credit(call.talentId, 'acting', call.productionId, earned.actingAfter - earned.actingBefore)
  }
  for (const booking of state.cameos?.bookings ?? []) {
    const e = booking.careerEvent
    if (e && inWindow(e.releaseWeek)) credit(e.talentId, e.discipline, e.filmId, e.ovrAfter - e.ovrBefore)
  }
  for (const f of state.studio.releasedFilms) {
    const p = f.participants
    if (!inWindow(f.releaseTick)) continue
    if (!p) {
      credit(f.directorId, 'directing', f.productionId)
      continue
    }
    for (const member of [p.writer, p.director, ...Object.values(p.cast), ...p.craft]) {
      credit(member.talentId, member.discipline, f.productionId)
    }
  }
  for (const f of state.hollywood?.films ?? []) {
    if (f.provenance !== 'simulation/v1' || !inWindow(f.result.releaseTick)) continue
    for (const member of f.credits) credit(member.talentId, roleDiscipline(member.role), f.filmId)
  }
  return new Map([...entries].map(([id, entry]) => [id, { ...entry.report,
    credits: entry.films.size, recorded: entry.measured.size,
    incomplete: entry.report.incomplete || entry.films.size > entry.measured.size,
  }]))
}

export function noGainOnCreditedWork(report: EmployeeDevelopment | undefined) {
  return !!report && !report.operational && !report.incomplete && report.recorded > 0 && report.change <= 0
}
