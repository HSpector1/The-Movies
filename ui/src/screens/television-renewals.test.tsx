import { useState } from 'react'
import { afterEach, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { tickUntil, withCash } from '../../../tests/helpers/p18-route.ts'
import { liveOutsideSeason } from '../../../tests/helpers/outside-season-renewal.ts'
import { type GameState } from '../engine/adapter.ts'
import { TelevisionRenewals } from '../components/TelevisionRenewals.tsx'
import { applyTvRenewalAction, tvRenewalBoard } from '../engine/television.ts'
import { moneyExact } from '../format.ts'

afterEach(cleanup)

function Desk({initial, onChange}: {initial: GameState; onChange: (s: GameState) => void}) {
  const [state, setState] = useState(initial)
  return <TelevisionRenewals state={state} act={action => {
    const result = applyTvRenewalAction(state, action)
    if (result.ok) { setState(result.next); onChange(result.next) }
    return result
  }} />
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', {name}))
const choose = (name:string, value:string) => fireEvent.change(screen.getByLabelText(name), {target:{value}})

it('discloses the named incumbent’s option payment, future window and irreversible waiver', () => {
  const opened = liveOutsideSeason()
  let current = opened.state
  const before = current.studio.cash
  const initial = tvRenewalBoard(current)[0]!
  render(<Desk initial={current} onChange={next => {current = next}} />)
  expect(screen.getByText(new RegExp('weeks ' + initial.fromWeek + '–' + (initial.expiresWeekExclusive - 1)))).toBeInTheDocument()
  click('Manage renewal terms')
  choose('Season 2 part', 'support')
  click('Offer return option')
  const agreed = tvRenewalBoard(current)[0]!.deals[0]!
  const row = within(screen.getByRole('listitem', {name:agreed.name + ', Supporting'}))
  expect(row.getByText(new RegExp('Option payment'))).toHaveTextContent(moneyExact(agreed.optionFee))
  expect(Math.round(before - current.studio.cash)).toBe(agreed.optionFee)
  click('Waive deal')
  click('Keep deal')
  expect(tvRenewalBoard(current)[0]!.deals[0]!.status).toBe('signed')
  click('Waive deal')
  click('Confirm waiver')
  expect(tvRenewalBoard(current)[0]!.deals[0]!.status).toBe('waived')
  expect(Math.round(before - current.studio.cash)).toBe(agreed.optionFee)
})

it('keeps the outlet decision open until a deliberate decline, then shows the recorded outcome', () => {
  let current = tickUntil(liveOutsideSeason().state, s => s.television!.seasons[1]!.status === 'delivered', 20, 'on-time first season')
  render(<Desk initial={current} onChange={next => {current = next}} />)
  click('Manage renewal terms')
  expect(screen.queryByRole('button', { name:'Confirm Season 2 order' })).not.toBeInTheDocument()
  click('Decline renewal')
  click('Keep renewal open')
  expect(tvRenewalBoard(current)[0]!.status).toBe('offered')
  click('Decline renewal')
  click('Confirm decline')
  expect(screen.getByRole('heading', {name:/Studio declined the renewal/})).toBeInTheDocument()
  expect(current.television!.seasons).toHaveLength(2)
})

it('retains a declined incumbent, accepts a counter, and orders three signed performers with a replacement lead', () => {
  const opening = liveOutsideSeason()
  const fromWeek = tvRenewalBoard(opening.state)[0]!.fromWeek
  let current = withCash(tickUntil(opening.state, s => s.market.tick === fromWeek, 100, 'legal renewal opening'), 50_000_000)
  render(<Desk initial={current} onChange={next => {current = next}} />)
  click('Manage renewal terms')
  expect(screen.getByRole('button', {name:'Confirm Season 2 order'})).toBeDisabled()
  choose('Proposed role fee','0')
  click('Send fresh offer')
  expect(screen.getByText(/Performer declined/)).toBeInTheDocument()
  choose('Season 2 performer',opening.replacement)
  click('Send fresh offer')
  choose('Season 2 part','antagonist')
  const ask = Number((screen.getByLabelText('Proposed role fee') as HTMLInputElement).value)
  choose('Proposed role fee',String(Math.round(ask * .8)))
  click('Send fresh offer')
  click('Accept '+moneyExact(ask)+' counter')
  choose('Season 2 part','support')
  click('Send fresh offer')
  const prior = current.television!.seasons.slice()
  const fees = tvRenewalBoard(current)[0]!.deals.reduce((sum,deal) => sum + deal.agreedFee,0)
  expect(screen.getByText(/Total cash required/)).toHaveTextContent(moneyExact(fees))
  click('Confirm Season 2 order')
  expect(screen.getByRole('heading',{name:/Season 2 ordered/})).toBeInTheDocument()
  expect(current.television!.seasons.slice(0,2)).toEqual(prior)
  expect(current.television!.seasons[2]!.roster.cast.lead).toBe(opening.replacement)
  expect(tvRenewalBoard(current)[0]!.deals.filter(row=>row.status === 'exercised')).toHaveLength(3)
})
