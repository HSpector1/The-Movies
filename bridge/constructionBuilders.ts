import { activeConstructionBuilder, constructionBuilderOffers, constructionBuilderWithdrawalWeek, isConstructionBuilderSite } from '../src/core/constructionBuilders.js'
import { blueprintById } from '../src/core/placement.js'
import type { Action, GameState } from '../src/core/types.js'
import type { PlanActionSpec } from './plans.ts'

export type ConstructionCrewAction = Extract<Action, { kind: 'assignConstructionBuilder' | 'unassignConstructionBuilder' }>
const money = (value: number) => '$' + value.toLocaleString('en-US', { maximumFractionDigits: 0 })

/** The same stable placed-building identity used by the lot and laboratory. */
export function constructionSite(state: GameState, target: string) {
  const site = state.placement.facilities.find(p => `placed-${p.id}` === target)
  if (!site || !isConstructionBuilderSite(state, site.id)) throw new Error('This site has no active new building to staff. Return to Build to choose a current site.')
  return site
}

export function constructionCrewSpecs(state: GameState): PlanActionSpec[] {
  const specs: PlanActionSpec[] = []
  for (const site of state.placement.facilities) {
    if (!isConstructionBuilderSite(state, site.id)) continue
    const siteKey = `placed-${site.id}`
    const name = blueprintById(site.blueprintId)!.name
    const where = `${name} at lot ${site.origin.gx},${site.origin.gy}`
    const active = activeConstructionBuilder(state, site.id)
    const offers = constructionBuilderOffers(state, site.id)
    for (const offer of offers) {
      const terms = `${money(offer.weeklyWage)}/week on the existing employment contract. Capital paid ${money(offer.capexPaid)}. Operating cost ${money(offer.weeklyOperatingCost)}/week begins after opening.`
      if (active) {
        if (active.talentId !== offer.talentId) continue
        const deadline = constructionBuilderWithdrawalWeek(state, site.id)!
        specs.push({ id: `release-${siteKey}-${offer.talentId}`, planId: siteKey,
          action: { kind: 'unassignConstructionBuilder', placementId: site.id }, label: `Release ${offer.name} from this site`,
          detail: `${offer.name} is assigned to ${where} until week ${active.throughWeekExclusive}. Releasing them now returns them to set repair. Opening moves from week ${site.completesWeek} to week ${deadline}. ${terms}`,
          enabled: true, disabledReason: null, quote: null })
      } else {
        const schedule = offer.refusal === null
          ? `Assist from week ${offer.assignedWeek} until week ${offer.throughWeekExclusive}, then return to set repair. Opening moves from week ${offer.currentCompletionWeek} to week ${offer.projectedCompletionWeek}.`
          : `Scheduled opening: week ${offer.currentCompletionWeek}.`
        specs.push({ id: `assign-${siteKey}-${offer.talentId}`, planId: siteKey,
          action: { kind: 'assignConstructionBuilder', placementId: site.id, talentId: offer.talentId },
          label: `Assign ${offer.name} to ${where}`, detail: `${schedule} ${terms}`,
          enabled: offer.refusal === null, disabledReason: offer.refusal, quote: null })
      }
    }
  }
  return specs
}
