import { tvCreditPractice } from '../src/core/tvCareerPractice.js'
import { expect, it } from 'vitest'
import { applyActions } from '../src/core/actions.js'
import { exportCurrentState, importSave, migrateToLive } from '../src/core/save.js'
import { deliveredTvCreditsByPerson } from '../src/core/tvReaders.js'
import { tvPilotOffers, tvPilotPreview, tvPilotPickupLabel, firstTvSeasonPreview } from '../src/core/tvPilot.js'
import { nextStudioDecision } from '../src/core/scriptReadModel.js'
import { tick } from '../src/core/tick.js'
import { greenlightWith } from './helpers/p18-season-world.js'
import { tvCommissionChoices } from '../src/core/tvView.js'
import type { GameState } from '../src/core/types.js'
import { commissioned, request, seasonRoute, tickUntil } from './helpers/p18-route.js'

const reload = (state: GameState) => migrateToLive(importSave(exportCurrentState(state))).state

it('keeps the pitch separate from employment, cash and rights, and refuses stale or duplicate acceptance', () => {
  const route = seasonRoute()
  const commission = request(route)
  const state = applyActions(route.state, [{ kind: 'pitchTvPilot', commission }])
  expect(state.studio.cash).toBe(route.state.studio.cash)
  expect(state.ledger).toEqual(route.state.ledger)
  expect(state.rights).toEqual(route.state.rights)
  expect(state.contracts).toEqual(route.state.contracts)
  expect(state.television!.seasons).toEqual([])
  expect(exportCurrentState(reload(state))).toBe(exportCurrentState(state))

  const pitch = tvPilotOffers(reload(state)).pitches[0]!
  expect(pitch).toMatchObject({ status: 'offered', commission, refusal: null, preview: { refusal: null, quote: { weeks: 12, floor: 75_000 } } })
  expect(tvPilotPickupLabel(pitch.preview.terms)).toContain(String(pitch.offeredWeek + 8))
  expect(tvPilotPreview(state, commission).refusal).toContain('already')
  expect(() => applyActions(state, [{ kind: 'pitchTvPilot', commission }])).toThrow(/already/)
  const expired = tickUntil(state, next => next.market.tick === pitch.expiresWeekExclusive, 4, 'offer expiry')
  const finalOfferWeek = tickUntil(state, next => next.market.tick === pitch.expiresWeekExclusive - 1, 4, 'last signing week')
  const finalOffer = tvPilotOffers(finalOfferWeek).pitches[0]!
  expect(finalOffer.terms.dueWeek).toBe(finalOfferWeek.market.tick + 8)
  expect(tvPilotOffers(tick(expired)).pitches[0]).toMatchObject({ status: 'expired', terms: finalOffer.terms })
  const signed = applyActions(finalOfferWeek, [{ kind: 'acceptTvPilot', pitchId: pitch.pitchId }])
  expect(tvPilotOffers(tick(signed)).pitches[0]!.terms).toEqual(finalOffer.terms)
  expect(() => applyActions(expired, [{ kind: 'acceptTvPilot', pitchId: pitch.pitchId }])).toThrow(/expired/)
  expect(tvPilotPreview(expired, commission).refusal).toBeNull()
})

it('opens an existing v1 limited series unchanged and preserves it when another proposal upgrades the television root', () => {
  const route = seasonRoute()
  const live = commissioned(route)
  // This contract predates broadcaster surveys. A new v1 limited series qualifies for its own first airing.
  delete live.television!.airingFromSeasonId
  const old = tickUntil(live, state => state.television!.seasons[0]!.status === 'delivered', 20, 'limited series')
  const legacy = reload(old)
  expect(legacy.television).toEqual(old.television)
  const oldWork = legacy.television!.seasons[0]!
  const originalAgreement = legacy.television!.agreements[0]!
  expect(legacy.television!.version).toBe(1)
  const expiry = legacy.rights.licences.find(licence => licence.id === oldWork.distributionLicenceId)!.endWeekExclusive
  const open = tickUntil(legacy, state => state.market.tick === expiry, 72, 'next property window')
  const pitched = reload(applyActions(open, [{ kind: 'pitchTvPilot', commission: request(route, { seriesTitle: 'Another production' }) }]))
  expect(pitched.television!.version).toBe(2)
  expect(pitched.television!.seasons[0]).toEqual(oldWork)
  expect(pitched.television!.agreements[0]).toEqual(originalAgreement)
  expect(pitched.television!.series[0]).toEqual(legacy.television!.series[0])
})

it('pays one pilot fee, offers the same series its first season, and credits a recast without losing anyone’s pilot role', () => {
  const route = seasonRoute()
  const commission = request(route)
  let state = applyActions(route.state, [{ kind: 'pitchTvPilot', commission }])
  const pitchId = tvPilotOffers(state).pitches[0]!.pitchId
  const accept = { kind: 'acceptTvPilot', pitchId } as const
  state = reload(applyActions(state, [accept]))
  expect(() => applyActions(state, [accept])).toThrow(/already accepted/)
  const pilot = state.television!.seasons[0]!
  const recast = { ...commission.roster, cast: { ...commission.roster.cast, lead: route.crews[0]!.cast.lead } }
  const order = { kind: 'orderFirstTvSeason', pilotSeasonId: pilot.seasonId, roster: recast } as const
  expect(pilot).toMatchObject({ episodes: 1, seasonNumber: 0 })
  expect(() => applyActions(state, [order])).toThrow(/delivered pilot/)
  state = tickUntil(state, next => next.television!.seasons[0]!.status === 'delivered', 12, 'pilot delivery')
  const delivered = state.television!.seasons[0]!
  const agreement = state.television!.agreements[0]!
  expect(delivered.work.creditedUnits).toBe(5)
  expect(agreement).toMatchObject({ received: 150_000, earned: 150_000, terms: { advance: 30_000 } })
  const paid = state.ledger.filter(row => row.kind === 'tvMilestonePayment' || row.kind === 'tvAdvance')
  expect(paid.reduce((total, row) => total + row.amount, 0)).toBe(agreement.received)
  const cost = state.ledger.filter(row => row.kind === 'tvProductionSpend')
  expect(cost.map(row => row.amount)).toEqual(Array(5).fill(-15_000))
  expect(exportCurrentState(reload(state))).toBe(exportCurrentState(state))

  const offer = tvPilotOffers(state).firstSeasons[0]!
  expect(offer).toMatchObject({ decision: 'offered', pilotSeasonId: pilot.seasonId, orderedSeasonId: null, returningRoster: commission.roster })
  expect(firstTvSeasonPreview(state, pilot.seasonId, recast).refusal).toContain('distribution licence')
  state = tickUntil(state, next => next.market.tick === offer.fromWeek, 16, 'pilot licence expiry')
  expect(tvCommissionChoices(state).people.actor.some(person => person.talentId === recast.cast.lead)).toBe(true)
  expect(firstTvSeasonPreview(state, pilot.seasonId, recast).refusal).toBeNull()
  state = applyActions(state, [order])
  const first = state.television!.seasons[1]!
  expect(first).toMatchObject({ seriesId: pilot.seriesId, propertyId: pilot.propertyId, episodes: 6, seasonNumber: 1 })
  expect(first.workId).not.toBe(pilot.workId)
  expect(first.seasonId).not.toBe(pilot.seasonId)
  expect(first.agreementId).not.toBe(pilot.agreementId)
  expect(state.television!.series[0]!.seasonIds).toEqual([pilot.seasonId, first.seasonId])
  expect(tvPilotOffers(state).firstSeasons[0]).toMatchObject({ decision: 'ordered', orderedSeasonId: first.seasonId })
  expect(() => applyActions(state, [order])).toThrow(/already has/)
  state = reload(tickUntil(state, next => next.television!.seasons[1]!.status === 'delivered', 20, 'first season delivery'))
  expect(tvPilotOffers(state).firstSeasons[0]!.terms).toEqual(state.television!.agreements.find(row => row.seasonId === first.seasonId)!.terms)
  const credits = deliveredTvCreditsByPerson(state.television)
  expect(state.television!.seasons[0]!.credits).toEqual(pilot.credits)
  for (const member of pilot.credits) {
    const history = credits.get(member.talentId)!
    expect(state.talent.find(person => person.id === member.talentId)?.name).toBeTruthy()
    expect(history.map(credit => credit.workLabel)).toEqual(member.role === 'lead' ? ['Pilot'] : ['Season 1', 'Pilot'])
    expect(history.map(credit => credit.role)).toEqual(history.map(() => member.role))
  }
  expect(credits.get(recast.cast.lead)).toMatchObject([{ workLabel: 'Season 1', role: 'lead', seasonId: first.seasonId }])
  const forged = structuredClone(state)
  forged.television!.pilotPitches![0]!.pilotSeasonId = first.seasonId
  expect(() => exportCurrentState(forged)).toThrow(/accepted pilot/)
})

it('pays for a late delivered pilot while the outlet passes on a first season after the disclosed deadline', () => {
  const route = seasonRoute()
  const film = greenlightWith(route.state, route.crews[0]!)
  let state = film.state
  function filmHoldsStage() {
    const workflow = state.operations.workflows.find(row => row.productionId === film.productionId)
    return workflow?.reservations.some(row => row.capability === 'soundstage')
  }
  for (let week = 0; week < 20 && !filmHoldsStage(); week++) {
    const decision = nextStudioDecision(state)
    if (decision?.kind === 'productionOperation') state = applyActions(state, [decision.command])
    state = tick(state)
  }
  expect(filmHoldsStage()).toBe(true)
  const commission = request(route)
  state = applyActions(state, [{ kind: 'pitchTvPilot', commission }])
  const pitch = tvPilotOffers(state).pitches[0]!
  expect(pitch.terms.firstSeasonCondition).toBe('deliverByDueWeek')
  state = applyActions(state, [{ kind: 'acceptTvPilot', pitchId: pitch.pitchId }])
  const start = state.market.tick
  state = tickUntil(state, next => next.market.tick === start + 7, 7, 'film retains the stage')
  expect(state.television!.seasons[0]!.work.stall?.kind).toBe('facility-capacity')
  state = applyActions(state, [{ kind: 'cancel', productionId: film.productionId }])
  state = reload(tickUntil(state, next => next.television!.seasons[0]!.status === 'delivered', 5, 'late pilot delivery'))
  const pilot = state.television!.seasons[0]!
  expect(pilot.deliveredWeek).toBe(start + 11)
  expect(tvCreditPractice(state.television, pilot.seasonId, commission.roster.cast.lead)).toMatchObject({ workUnits: 2, returningRole: false })
  expect(state.television!.agreements[0]!.received).toBe(141_000)
  expect(deliveredTvCreditsByPerson(state.television).get(commission.roster.writerId)).toMatchObject([{ workLabel: 'Pilot' }])
  const offer = tvPilotOffers(state).firstSeasons[0]!
  expect(offer).toMatchObject({ decision: 'passed', orderedSeasonId: null })
  expect(offer.refusal).toContain(String(pilot.deliveredWeek))
  expect(offer.refusal).toContain(String(pilot.dueWeek))
  state = tickUntil(state, next => next.market.tick === offer.fromWeek, 16, 'licence expiry')
  expect(tvPilotOffers(state).firstSeasons[0]!.terms).toEqual(offer.terms)
  expect(() => applyActions(state, [{ kind: 'orderFirstTvSeason', pilotSeasonId: pilot.seasonId, roster: commission.roster }])).toThrow(/outlet passed/)
})
