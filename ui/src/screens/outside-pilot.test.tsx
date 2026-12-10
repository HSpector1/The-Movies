import { afterEach, expect, it } from 'vitest'
import { useState } from 'react'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { applyActions, nextStudioDecision, tick } from '../../../src/core/index.ts'
import { greenlightWith } from '../../../tests/helpers/p18-season-world.ts'
import { request, seasonRoute, tickUntil } from '../../../tests/helpers/p18-route.ts'
import { PilotOrders, SeasonCard } from '../components/P18Season.tsx'
import { TalentProfileDrawer } from '../components/TalentProfileDrawer.tsx'
import { applyTvPilotAction, tvCareerCreditsByPerson, firstTvSeasonPreview, seasonChoices, tvPilotOffers, tvRenewalConditionLabel, type HandleTvPilotAction } from '../engine/television.ts'
import { talentProfile, type GameState } from '../engine/adapter.ts'
import { Assembly } from './Assembly.tsx'

afterEach(cleanup)
const route = seasonRoute()
const commission = request(route)

function Studio({ initial, onChange }: { initial: GameState; onChange?: (state: GameState) => void }) {
  const [state, setState] = useState(initial)
  const act: HandleTvPilotAction = action => {
    const result = applyTvPilotAction(state, action)
    if (result.ok) { setState(result.next); onChange?.(result.next) }
    return result
  }
  return <>
    <Assembly state={state} onGreenlit={() => {}} onCancel={() => {}} onCommissionTvSeason={() => undefined} onPilotAction={act} />
    <PilotOrders state={state} act={act} />
    <SeasonCard state={state} />
  </>
}

it('pitches without taking the advance, reviews the dates, names and cash, and accepts the one-episode pilot', () => {
  let current = route.state
  render(<Studio initial={current} onChange={next => { current = next }} />)
  fireEvent.click(screen.getByRole('button', { name: 'Pitch a pilot' }))
  expect(screen.getByRole('button', { name: 'Send pilot pitch' })).toBeDisabled()
  fireEvent.change(screen.getByTestId('season-title'), {target: {value: 'Fourth Street'}})
  fireEvent.click(screen.getByRole('button', { name: 'Send pilot pitch' }))
  const offer = screen.getByTestId('pilot-offer')
  expect(offer).toHaveTextContent(`Accept through week ${current.market.tick + 3}`)
  expect(current.studio.cash).toBe(route.state.studio.cash)
  expect(current.television!.seasons).toHaveLength(0)
  const roster = current.television!.pilotPitches![0]!.commission.roster
  fireEvent.click(within(offer).getByRole('button', {name: 'Review pilot offer'}))
  expect(offer).toHaveTextContent(current.talent.find(person => person.id === roster.cast.lead)!.name)
  expect(offer).toHaveTextContent(`only if the pilot arrives by week ${current.market.tick + 8}`)
  expect(offer).toHaveTextContent('five units')
  expect(offer).toHaveTextContent('$150,000')
  fireEvent.click(within(offer).getByRole('button', { name: 'Accept pilot order' }))
  expect(current.studio.cash).toBe(route.state.studio.cash + 30_000)
  expect(current.television!.seasons[0]?.episodes).toBe(1)
  expect(screen.getByTestId('season-card')).toHaveTextContent('Fourth Street · Pilot')
})

it('keeps the offer expiry fixed while the delivery clock starts in the week the player signs', () => {
  let state = applyActions(route.state, [{kind: 'pitchTvPilot', commission}])
  const pitched = tvPilotOffers(state).pitches[0]!
  state = tick(state)
  render(<Studio initial={state} onChange={next => { state = next }} />)
  const offer = screen.getByTestId('pilot-offer')
  expect(offer).toHaveTextContent(`Accept through week ${pitched.expiresWeekExclusive - 1}`)
  fireEvent.click(within(offer).getByRole('button', {name: 'Review pilot offer'}))
  expect(offer).toHaveTextContent(`With acceptance this week, delivery is due week ${pitched.terms.dueWeek + 1}`)
  fireEvent.click(within(offer).getByRole('button', {name: 'Accept pilot order'}))
  const signed = state.television!.agreements.at(-1)!
  expect(signed.terms).toMatchObject({
    fee: pitched.terms.fee, advance: pitched.terms.advance,
    dueWeek: pitched.terms.dueWeek + 1, finalWeek: pitched.terms.finalWeek + 1,
  })
})

it('shows the expiry week after a pitch lapses and removes the acceptance control', () => {
  let state = applyActions(route.state, [{kind: 'pitchTvPilot', commission}])
  const expiry = tvPilotOffers(state).pitches[0]!.expiresWeekExclusive
  while (state.market.tick < expiry) state = tick(state)
  render(<PilotOrders state={state} />)
  expect(screen.getByText(new RegExp(`Expired week ${expiry}`))).toBeInTheDocument()
  expect(screen.queryByRole('button', {name: 'Accept pilot order'})).toBeNull()
})

it('waits for the pilot licence, replaces just the lead and preserves both performers’ named credits after delivery', () => {
  let state = applyActions(route.state, [{kind: 'pitchTvPilot', commission}])
  state = applyActions(state, [{kind: 'acceptTvPilot', pitchId: tvPilotOffers(state).pitches[0]!.pitchId}])
  state = tickUntil(state, current => current.television!.seasons[0]!.status === 'delivered', 12, 'pilot delivery')
  const offer = tvPilotOffers(state).firstSeasons[0]!
  render(<PilotOrders state={state} />)
  expect(screen.getByTestId('first-season-offer')).toHaveTextContent(`from week ${offer.fromWeek}`)
  expect(screen.queryByRole('button', {name: 'Confirm first-season order'})).toBeNull()
  cleanup()
  while (state.market.tick < offer.fromWeek) state = tick(state)
  render(<Studio initial={state} onChange={next => { state = next }} />)
  fireEvent.click(screen.getByRole('button', {name: 'Review first-season order'}))
  const seasonOneDue = firstTvSeasonPreview(state, offer.pilotSeasonId, offer.returningRoster).terms.dueWeek
  expect(screen.getByTestId('first-season-offer')).toHaveTextContent(tvRenewalConditionLabel(seasonOneDue))
  const replacement = seasonChoices(state).people.actor.find(person => !Object.values(offer.returningRoster.cast).includes(person.talentId))!
  const pilotLead = offer.returningRoster.cast.lead
  expect(screen.getByTestId('first-season-lead')).toHaveValue(pilotLead)
  fireEvent.change(screen.getByTestId('first-season-lead'), {target:{value: replacement.talentId}})
  fireEvent.click(screen.getByRole('button', {name:'Confirm first-season order'}))
  const firstSeason = state.television!.seasons[1]!
  expect(firstSeason.roster).toEqual({...offer.returningRoster,cast:{...offer.returningRoster.cast,lead:replacement.talentId}})
  expect(screen.getByTestId('season-card')).toHaveTextContent('Season 1')
  state = tickUntil(state, current => current.television!.seasons[1]!.status === 'delivered', 20, 'first season delivery')
  cleanup()
  const careers = tvCareerCreditsByPerson(state.television)
  for (const [id,label] of [[pilotLead, 'pilot'], [replacement.talentId, 'season 1']]) {
    const credits = careers.get(id!)!
    expect(credits).toHaveLength(1)
    render(<TalentProfileDrawer profile={talentProfile(state,id!)!} history={[]} preV5Credits={0} televisionCredits={credits} onClose={() => {}} />)
    const history = screen.getByTestId('talent-profile-history')
    expect(history).toHaveTextContent(`${commission.seriesTitle} · Television, ${label}`)
    expect(history).toHaveTextContent(label === 'pilot' ? '2 work units' : '5 work units')
    expect(history).toHaveTextContent('Acting technique')
    expect(history).not.toHaveTextContent('Returned in the same role.')
    cleanup()
  }
  const returning = careers.get(firstSeason.roster.cast.support)!
  expect(returning.map(credit => credit.practice?.returningRole)).toEqual([true, false])
  render(<TalentProfileDrawer profile={talentProfile(state,firstSeason.roster.cast.support)!} history={[]} preV5Credits={0} televisionCredits={returning} onClose={() => {}} />)
  expect(screen.getByTestId('talent-profile-history')).toHaveTextContent('Returned in the same role.')
})

it('keeps the payment and pilot credits visible when late delivery costs the first-season order', () => {
  const film = greenlightWith(route.state, route.crews[0]!)
  let state = film.state
  // The film actually holds the pilot's sound stage until the studio cancels it.
  for (let week = 0; week < 20; week++) {
    const filmWork = state.operations.workflows.find(work => work.productionId === film.productionId)
    if (filmWork?.reservations.some(reservation => reservation.capability === 'soundstage')) break
    const decision = nextStudioDecision(state)
    if (decision?.kind === 'productionOperation') state = applyActions(state, [decision.command])
    state = tick(state)
  }
  state = applyActions(state, [{kind: 'pitchTvPilot', commission}])
  state = applyActions(state, [{kind: 'acceptTvPilot', pitchId: tvPilotOffers(state).pitches[0]!.pitchId}])
  for (let week = 0; week < 7; week++) state = tick(state)
  state = applyActions(state, [{kind: 'cancel', productionId: film.productionId}])
  state = tickUntil(state, current => current.television!.seasons[0]!.status === 'delivered', 5, 'late pilot reaches the outlet')
  const passed = tvPilotOffers(state).firstSeasons[0]!
  expect(passed.decision).toBe('passed')
  render(<><PilotOrders state={state}/><SeasonCard state={state}/></>)
  expect(screen.getByTestId('first-season-pass')).toHaveTextContent(passed.refusal!)
  expect(screen.queryByRole('button', {name: 'Review first-season order'})).toBeNull()
  expect(screen.getByTestId('season-card')).toHaveTextContent('received $141,000')
  expect(screen.getByText('Cast and crew credits')).toBeInTheDocument()
})
