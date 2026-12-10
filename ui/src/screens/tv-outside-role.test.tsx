import { afterEach, expect, it } from 'vitest'
import { useState } from 'react'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { independentPitch } from '../../../tests/helpers/tv-outside-role.js'
import type { GameState } from '../engine/adapter.ts'
import { applyTvPilotAction, type HandleTvPilotAction } from '../engine/television.ts'
import { PilotOrders } from '../components/P18Season.tsx'

afterEach(cleanup)

function Desk({ opening }: { opening: GameState }) {
  const [state, setState] = useState(opening)
  const act: HandleTvPilotAction = action => {
    const result = applyTvPilotAction(state, action)
    if (result.ok) setState(result.next)
    return result
  }
  return <PilotOrders state={state} act={act} />
}

it('compares the proposed supporting actor with the broadcaster’s paid alternative, then signs only after review', () => {
  const state = independentPitch()
  render(<Desk opening={state} />)
  const card = within(screen.getByRole('region', {name: 'Paid casting offer for Vera Fenwick'}))
  expect(card.getByText(/109 of 184 Adult viewers/)).toBeVisible()
  fireEvent.click(card.getByRole('button', {name: 'Review paid casting offer'}))
  expect(card.getByText(/\$4,640/)).toBeVisible()
  expect(card.getByText(/\$6,960/)).toBeVisible()
  expect(card.getByText(/\$1,376,636/)).toBeVisible()
  fireEvent.click(card.getByRole('button', {name: 'Sign pilot with Vera Fenwick'}))
  fireEvent.click(screen.getByText(/Past pilot offers/))
  expect(screen.getByText(/Vera Fenwick.*signed.*\$4,640/)).toBeVisible()
})

it('shows the actual affordability refusal and keeps the original pilot available after declining the cast change', () => {
  const state = independentPitch()
  render(<Desk opening={{...state, studio: {...state.studio, cash: 1376635}}} />)
  const card = within(screen.getByRole('region', {name: 'Paid casting offer for Vera Fenwick'}))
  fireEvent.click(card.getByRole('button', {name: 'Review paid casting offer'}))
  expect(card.getByRole('button', {name: 'Sign pilot with Vera Fenwick'})).toBeDisabled()
  expect(card.getByRole('alert')).toHaveTextContent(/cash must cover/i)
  fireEvent.click(card.getByRole('button', {name: 'Decline casting change'}))
  fireEvent.click(screen.getByRole('button', {name: 'Review pilot offer'}))
  expect(screen.getByRole('button', {name: 'Accept pilot order'})).toBeEnabled()
})
