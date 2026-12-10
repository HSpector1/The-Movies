import { campaignDate } from './calendar.js'
import { buyerScriptConcepts } from './continuedScripts.js'
import { namedPartCredits } from './namedParts.js'
import { flattenParticipants } from './starPower.js'
import type { FilmParticipantRole, GameState } from './types.js'

const roleNames: Record<FilmParticipantRole, string> = {
  writer: 'Writer', director: 'Director', lead: 'Lead actor', antagonist: 'Antagonist',
  support: 'Supporting actor', craft: 'Crew',
}

type FilmCredit = { week: number; filmId: string; title: string; roles: string[] }
const byState = new WeakMap<GameState, Map<string, FilmCredit>>()

/** Frozen participants outlive contract release and can exist without a development event. */
export function latestStudioFilmCredit(state: GameState, personId: string): string | null {
  let credits = byState.get(state)
  if (!credits) {
    credits = new Map()
    const add = (id: string, week: number, filmId: string, title: string, role: string) => {
      const last = credits!.get(id)
      if (!last || last.week < week || (last.week === week && last.filmId < filmId)) {
        credits!.set(id, { week, filmId, title, roles: [role] })
      } else if (last.filmId === filmId && !last.roles.includes(role)) {
        last.roles.push(role)
      }
    }
    const titles = new Map(buyerScriptConcepts(state).map(row => [row.id, row.title]))
    for (const film of state.studio.releasedFilms) {
      if (!film.participants) continue
      const title = titles.get(film.conceptId) ?? film.productionId
      for (const credit of flattenParticipants(film.participants))
        add(credit.talentId, film.releaseTick, film.productionId, title, roleNames[credit.role])
    }
    for (const credit of namedPartCredits(state)) add(credit.talentId, credit.releaseWeek, credit.productionId, credit.filmTitle, credit.characterName)
    for (const call of state.backgroundCalls ?? []) if (call.credit) {
      const credit = call.credit
      add(call.talentId, credit.releaseWeek, call.productionId, credit.filmTitle, 'Background performer')
    }
    byState.set(state, credits)
  }
  const last = credits.get(personId)
  return last ? `Latest film credit at your studio · ${last.roles.join(' / ')} in ${last.title} (${campaignDate(last.week).label}).` : null
}
