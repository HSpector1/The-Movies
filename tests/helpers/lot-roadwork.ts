import { applyActions, beginFounding, contractOffer, FOUNDING_MINIMUMS, generateWorld } from '../../src/core/index.js'

export function foundedBareLot() {
  let game = beginFounding(generateWorld('expanded-bare-land', { regime: 'bare-lot' }))
  for (const role of ['actor', 'director', 'writer', 'craft'] as const) {
    const people = game.talent.filter(person => game.founding!.applicantIds.includes(person.id) && person.role === role)
      .sort((a, b) => contractOffer(game, a.id, 104).annualSalary - contractOffer(game, b.id, 104).annualSalary)
    for (const person of people.slice(0, FOUNDING_MINIMUMS[role])) {
      game = applyActions(game, [{ kind: 'signContract', talentId: person.id, termWeeks: 104 }])
    }
  }
  return applyActions(game, [{ kind: 'foundStudio' }, { kind: 'activateStudioOperations' },
  { kind: 'activateScriptDevelopment' }, { kind: 'activateCastingSessions' }])
}
