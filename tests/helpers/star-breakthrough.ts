import { applyActions } from '../../src/core/actions.js'
import { crossoverTalentInput } from '../../src/core/crossoverTalent.js'
import { advanceNamedPartProduction, namedPartOpening } from './named-part-film.js'

/** A paid stage crossover at exactly 70, with her completed first film awaiting release. */
export function starBreakthroughOpening() {
  const { state: opening, projectId, production } = namedPartOpening()
  const talent = crossoverTalentInput('Inez Mercer', 30, 'stage', 70)
  let state = applyActions(opening, [{ kind: 'createCustomTalent', talent }])
  const talentId = state.talent.find(person => person.name === talent.name)!.id
  state = applyActions(state, [
    { kind: 'signContract', talentId, termWeeks: 52 },
    { kind: 'greenlightScriptProject', production: { ...production, cast: { ...production.cast, lead: talentId } } },
  ])
  const film = state.studio.activeProductions.find(p => p.cast.lead === talentId)!
  const title = state.concepts.find(c => c.id === film.conceptId)!.title
  for (let count = 0; count < 15; count++) {
    if (state.studio.activeProductions.find(p => p.id === film.id)?.remainingTicks === 1) {
      return { state, talentId, productionId: film.id, projectId, title }
    }
    state = advanceNamedPartProduction(state, film.id)
  }
  throw new Error('The completed film did not reach its release review')
}
