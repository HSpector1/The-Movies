import { applyActions } from '../../src/core/actions.js'
import { tvPilotOffers } from '../../src/core/tvPilot.js'
import { greenlightWith } from './p18-season-world.js'
import { nextStudioDecision } from '../../src/core/scriptReadModel.js'
import { tick } from '../../src/core/tick.js'
import { request, seasonRoute, tickUntil } from './p18-route.js'

export function liveOutsideSeason(holdStage = false) {
  const route = seasonRoute()
  const commission = request(route)
  let state = applyActions(route.state, [{ kind: 'pitchTvPilot', commission }])
  state = applyActions(state, [{ kind: 'acceptTvPilot', pitchId: tvPilotOffers(state).pitches[0]!.pitchId }])
  const pilot = state.television!.seasons[0]!
  const opening = state.rights.licences.find(row => row.id === pilot.distributionLicenceId)!.endWeekExclusive
  state = tickUntil(state, s => s.market.tick === opening, 20, 'first season window')
  let competingFilm: string | null = null
  if (holdStage) {
    const film = greenlightWith(state, route.crews[0]!)
    competingFilm = film.productionId
    state = film.state
    const until = state.market.tick + 20
    while (!state.operations.workflows.find(work => work.productionId === competingFilm)?.reservations.some(row => row.capability === 'soundstage')) {
      if (state.market.tick > until) throw new Error('The competing film never reached its stage.')
      const decision = nextStudioDecision(state)
      if (decision?.kind === 'productionOperation') state = applyActions(state, [decision.command])
      state = tick(state)
    }
  }
  state = applyActions(state, [{ kind: 'orderFirstTvSeason', pilotSeasonId: pilot.seasonId, roster: commission.roster }])
  return { state, competingFilm, first: state.television!.seasons[1]!, replacement: route.crews[0]!.cast.lead }
}
