import { applyActions, tick } from '../../src/core/index.js'
import { nextStudioDecision } from '../../src/core/scriptReadModel.js'
import type { GameState } from '../../src/core/types.js'
import { crossoverOutreachOpening } from './crossover-outreach.js'
import { freePackage } from '../_m4Fixtures.js'

export function namedPartOpening() {
  const opening = crossoverOutreachOpening()
  let state = opening.state
  for (const talentId of ['intake-0-comedy', 'intake-0-drama', opening.artist.id]) {
    state = applyActions(state, [{ kind: 'signContract', talentId, termWeeks: 104 }])
  }
  const projectId = opening.projectId
  const production = freePackage(state, projectId)
  const company = [production.directorId, ...production.craftIds, ...Object.values(production.cast)]
  const talentId = state.contracts.map(row => row.talentId).find(id => !company.includes(id) && state.talent.find(person => person.id === id)?.role === 'actor')!
  return { state, production, projectId, talentId }
}

export function advanceNamedPartProduction(state: GameState, productionId: string) {
  for (let i = 0; i < 3; i++) {
    const decision = nextStudioDecision(state)
    if (decision?.kind !== 'productionOperation' || decision.productionId !== productionId) break
    state = applyActions(state, [decision.command])
  }
  if (state.studio.activeProductions.find(row => row.id === productionId)?.remainingTicks === 1) state = applyActions(state, [{ kind: 'commitPictureToRelease', productionId }])
  return tick(state, { develop: true })
}
