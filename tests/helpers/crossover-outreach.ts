import { applyActions } from '../../src/core/actions.js'
import { crossoverTalentInput } from '../../src/core/crossoverTalent.js'
import { beginFounding, FOUNDING_MINIMUMS } from '../../src/core/employment.js'
import { tick } from '../../src/core/tick.js'
import { generateWorld } from '../../src/core/worldgen.js'
import { commissionFor } from '../_m4Fixtures.js'

export function crossoverOutreachOpening() {
  let state = beginFounding(generateWorld('crossover-role-outreach'))
  const applicants = state.founding!.applicantIds.map(id => state.talent.find(person => person.id === id)!)
  for (const role of ['writer', 'director', 'actor', 'craft'] as const) {
    for (const person of applicants.filter(p => p.role === role).slice(0, FOUNDING_MINIMUMS[role])) {
      state = applyActions(state, [{ kind: 'signContract', talentId: person.id, termWeeks: 104 }])
    }
  }
  state = applyActions(state, [{ kind: 'foundStudio' }, { kind: 'activateStudioOperations' }, { kind: 'activateScriptDevelopment' }])

  state = applyActions(state, [{ kind: 'commissionScript', project: commissionFor(state, 0, 0) }])
  state = tick(state)
  const projectId = state.scriptDevelopment.projects[0]!.id
  state = applyActions(state, [
    { kind: 'acceptScript', projectId },
    { kind: 'createCustomTalent', talent: crossoverTalentInput('Riley King', 27, 'music', 60) },
  ])
  const artist = state.talent.find(person => person.name === 'Riley King')!
  return { state, projectId, artist }
}
