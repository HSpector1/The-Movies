import { applyActions } from '../../src/core/actions.js'
import { crossoverTalentInput } from '../../src/core/crossoverTalent.js'
import { currentProposals, submitProposal } from '../../src/core/talentMarket.js'
import { tick } from '../../src/core/tick.js'
import type { GameState } from '../../src/core/types.js'
import { advanceTo, p13aGeneratedStudio } from '../../src/harness/p13a/fixtures.js'

/** Player offers are public actions. All rival recruitment and competing bids in this studio are produced by its AI. */
export function outsideStarTrailerOpening() {
  let state = p13aGeneratedStudio('trailer-award-5')
  const talent = crossoverTalentInput('Dana North', 30, 'stage', 72)
  state = applyActions(state, [{kind: 'createCustomTalent', talent}])
  const talentId = state.talent.find(person => person.name === talent.name)!.id
  state = applyActions(state, [
    {kind: 'signContract', talentId, termWeeks: 208},
    {kind: 'placeFacility', placement: {blueprintId: 'star-dressing-trailer', origin: {gx: 0, gy: 9}}},
  ])
  const player = state.hollywood!.playerStudioId
  const rival = state.hollywood!.identities.find(studio => studio.name === 'Silver Current Pictures')!.studioId
  const placementId = state.placement.facilities.find(site => site.blueprintId === 'star-dressing-trailer')!.id

  function recruitOtherActors(open: GameState, decision: number) {
    for (const contract of open.hollywood!.employment) {
      const id = contract.terms.talentId
      if (contract.studioId !== rival || contract.endedWeek !== null || id === talentId || contract.terms.endWeekExclusive !== decision) continue
      if (open.talent.find(person => person.id === id)?.role !== 'actor') continue
      open = submitProposal(open, {issuerStudioId:player, talentId:id, termWeeks:52, premiumTier:1.25})
    }
    return open
  }

  state = tick(recruitOtherActors(advanceTo(state, 207), 208))
  const winner = [...state.talentMarket.receipts].reverse().find(row => row.talentId === talentId)
  if (winner?.studioId !== rival || winner.kind !== 'settled') throw new Error('The rival did not win the first employment decision.')
  state = recruitOtherActors(advanceTo(state, 415), 416)
  const rivalOffer = currentProposals(state, talentId).find(row => row.issuerStudioId === rival)
  if (!rivalOffer) throw new Error('The incumbent did not file its own renewal offer.')
  return {state, player, rival, talentId, placementId, rivalOffer}
}

export function fundedStarTrailerStudio() {
  let state = p13aGeneratedStudio('star-dressing-trailer')
  const talentIds: string[] = []
  for (const [name, fame] of [['Dana North', 85], ['Iris May', 81], ['Nancy Gray', 70]] as const) {
    state = applyActions(state, [{ kind: 'createCustomTalent', talent: crossoverTalentInput(name, 30, 'stage', fame) }])
    const id = state.talent.find(t => t.name === name)!.id
    talentIds.push(id)
    state = applyActions(state, [{ kind: 'signContract', talentId: id, termWeeks: 52 }])
  }
  const player = state.hollywood!.playerStudioId
  const origin = { gx: 0, gy: 9 }
  state = applyActions(state, [{ kind: 'placeFacility', placement: { blueprintId: 'star-dressing-trailer', origin } }])
  const placement = state.placement.facilities.find(p => p.blueprintId === 'star-dressing-trailer')!
  return { state, player, placement, talentIds }
}
