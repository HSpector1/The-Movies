import type { GameState } from './types.js'

/** The title is an industry reputation. A person's profession, craft and credits have separate rules. */
export const STAR_POWER_THRESHOLD = 70
export function starTitle(fame: number): 'Star' | null {
  return fame > STAR_POWER_THRESHOLD ? 'Star' : null
}

export type StarBreakthrough = { filmId: string; filmTitle: string; week: number; starPower: number }
export type StarRecognition = { title: 'Star' | null; firstBreakthrough: StarBreakthrough | null }

const cache = new WeakMap<GameState, Map<string, StarRecognition>>()

/** Reconstruct the earliest recorded crossing from released performances, including earlier saves.
 * A crossover with an established following can hold the title without a studio film to attribute it to. */
function recognitionByPerson(state: GameState) {
  const previous = cache.get(state)
  if (previous) return previous
  const byId = new Map<string, StarRecognition>(state.talent.map(person =>
    [person.id, { title: starTitle(person.fame), firstBreakthrough: null }]))
  function observe(id: string, filmId: string, filmTitle: string, week: number, before: number, after: number) {
    if (before > STAR_POWER_THRESHOLD || !starTitle(after)) return
    const entry = byId.get(id)
    if (!entry) return
    const first = entry.firstBreakthrough
    if (!first || week < first.week) entry.firstBreakthrough = { filmId, filmTitle, week, starPower: after }
  }
  for (const events of [state.careerEvents, state.hollywood?.careerEvents ?? []]) {
    for (const e of events) observe(e.talentId, e.filmId, e.filmTitle, e.releaseWeek, e.starPowerBefore, e.starPowerAfter)
  }
  for (const booking of state.cameos?.bookings ?? []) {
    const e = booking.careerEvent
    if (e) observe(e.talentId, e.filmId, e.filmTitle, e.releaseWeek, e.starPowerBefore, e.starPowerAfter)
  }
  for (const call of state.backgroundCalls ?? []) {
    const credit = call.credit
    if (credit) observe(call.talentId, call.productionId, credit.filmTitle, credit.releaseWeek, credit.starPowerBefore, credit.starPowerAfter)
  }
  cache.set(state, byId)
  return byId
}

export function starRecognition(state: GameState, talentId: string): StarRecognition {
  return recognitionByPerson(state).get(talentId) ?? { title: null, firstBreakthrough: null }
}

export function recentStudioStarBreakthroughs(state: GameState) {
  if (!state.hollywood) return []
  const owner = state.hollywood.playerStudioId
  const rows: { talentId: string; name: string; breakthrough: StarBreakthrough }[] = []
  for (const person of state.talent) {
    const first = starRecognition(state, person.id).firstBreakthrough
    if (!first || first.week > state.market.tick || state.market.tick - first.week >= 4) continue
    const signedAtRelease = state.hollywood.employment.some(job => job.studioId === owner && job.terms.talentId === person.id &&
      job.terms.startWeek <= first.week && first.week < job.terms.endWeekExclusive && (job.endedWeek === null || first.week <= job.endedWeek))
    if (signedAtRelease) rows.push({ talentId: person.id, name: person.name, breakthrough: first })
  }
  return rows.sort((a, b) => b.breakthrough.week - a.breakthrough.week || a.name.localeCompare(b.name) || a.talentId.localeCompare(b.talentId))
}
