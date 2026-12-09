// A founded player studio reached solely through the public actions. The managed
// route commissions and accepts a screenplay before entering shooting.
import { applyActions, beginFounding, generateWorld, tick } from '../../src/core/index.js'
import { FOUNDING_MINIMUMS } from '../../src/core/employment.js'
import { commissionFor, freePackage } from '../_m4Fixtures.js'
import { greenlightPayload } from './p16-fixtures.js'
import type { GameState } from '../../src/core/types.js'

export const backgroundProspect = 'intake-0-comedy'
export function backgroundFilm(managed = false) {
  let state = beginFounding(generateWorld('background-to-star'))
  const principals = { actor: [] as string[], writer: [] as string[], director: [] as string[], craft: [] as string[] }
  const applicants = state.founding!.applicantIds.map(id => state.talent.find(person => person.id === id)!)
  for (const role of ['actor', 'writer', 'director', 'craft'] as const) {
    const count = role === 'actor' ? Math.max(3, FOUNDING_MINIMUMS.actor) : FOUNDING_MINIMUMS[role]
    for (const person of applicants.filter(t => t.role === role).slice(0, count)) {
      state = applyActions(state, [{ kind:'signContract', talentId:person.id, termWeeks:104 }])
      principals[role].push(person.id)
    }
  }
  state = applyActions(state, [{ kind:'foundStudio' }])
  if (managed) {
    state = applyActions(state, [{kind:'activateStudioOperations'}, {kind:'activateScriptDevelopment'}, {kind:'activateCastingSessions'}])
    state = applyActions(state, [{kind:'commissionScript', project:commissionFor(state, 0, 0)}])
    state = tick(state)
    const projectId = state.scriptDevelopment.projects[0]!.id
    state = applyActions(state,[{kind:'acceptScript', projectId}])
    state = applyActions(state,[{kind:'greenlightScriptProject', production:freePackage(state, projectId)}])
  } else {
    const pkg = greenlightPayload(state, state.concepts[0]!)
    const [lead, antagonist, support] = principals.actor
    state = applyActions(state, [{kind:'greenlight', production:{
      ...pkg, writerId:principals.writer[0]!, directorId:principals.director[0]!, craftIds:principals.craft.slice(0,1),
      cast:{lead:lead!, antagonist:antagonist!, support:support!},
    }}])
  }
  state = applyActions(state,[{kind:'signContract', talentId:backgroundProspect, termWeeks:104}])
  const film = state.studio.activeProductions[0]!.id
  return { state, film }
}

export function shootingWeek(managed = false) {
  let { state, film } = backgroundFilm(managed)
  for (let i = 0; i < 10; i++) {
    if (state.studio.activeProductions[0]!.remainingTicks === 5) return { s:state, film }
    state = tick(state)
  }
  throw new Error('Fixture never reached shooting')
}
export function releaseFilm(s: GameState, film: string) {
  while (s.studio.activeProductions[0]!.remainingTicks > 1) s = tick(s, {develop:true})
  return tick(applyActions(s,[{kind:'commitPictureToRelease', productionId:film}]), {develop:true})
}
