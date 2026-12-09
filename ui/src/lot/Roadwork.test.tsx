import { useState } from 'react'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { crossoverOutreachOpening } from '../../../tests/helpers/crossover-outreach.ts'
import { exportCurrentState, importSave, migrateToLive, tick } from '../../../src/core/index.ts'
import { commitLotRoute, lotWorksiteAccess, type CommitLotRoute } from '../engine/lotRoadwork.ts'
import { Roadwork } from './Roadwork.tsx'

afterEach(cleanup)

function coordinates(x: number, y: number, end = false) {
  fireEvent.change(screen.getByLabelText('Cell X'), { target: { value: String(x) } })
  fireEvent.change(screen.getByLabelText('Cell Y'), { target: { value: String(y) } })
  fireEvent.click(screen.getByRole('button', { name: end ? 'Set end and review' : 'Set start' }))
}

it('reviews a real staff connection before payment, cancels, rebuilds its quote and retains the route after reopening', () => {
  const { state } = crossoverOutreachOpening()
  let saved = state
  const commits = vi.fn<CommitLotRoute>(commitLotRoute)
  function Harness() {
    const [current, setState] = useState(state)
    return <Roadwork state={current} buildings={[]} suspended={false} commit={(before, draft, cost) => {
      const result = commits(before, draft, cost)
      if (result.ok) { saved = migrateToLive(importSave(exportCurrentState(result.next))).state; setState(saved) }
      return result
    }} />
  }
  render(<Harness />)
  fireEvent.click(screen.getByRole('radio', { name: 'Road' }))
  coordinates(10,21); coordinates(14,21,true)
  const getReview = () => within(screen.getByRole('region', { name: 'Review route' }))
  expect(getReview().getByText(/Cost \$2,000/)).toBeInTheDocument()
  expect(getReview().getByText(/Administration.*No route from the gate → 27 steps/)).toBeInTheDocument()
  fireEvent.click(getReview().getByRole('button', { name: 'Cancel edit' }))
  expect(commits).not.toHaveBeenCalled()
  coordinates(10,21); coordinates(14,21,true)
  fireEvent.click(getReview().getByRole('button', { name: 'Confirm route edit' }))
  expect(commits).toHaveBeenCalledTimes(1)
  expect(saved.studio.cash).toBe(state.studio.cash-2000)
  expect(saved.lotRoadwork).toHaveLength(1)
  const office = lotWorksiteAccess(saved).find(row => row.label.includes('Administration'))!
  fireEvent.change(screen.getByLabelText('Show staff access to'),{target:{value:office.id}})
  expect(screen.getByText(/Gate to Administration.*27 steps/)).toBeInTheDocument()
})

it('supports keyboard endpoints, explains blocked edits, and requires a refreshed quote after the studio advances', () => {
  const { state } = crossoverOutreachOpening()
  const commit = vi.fn<CommitLotRoute>(commitLotRoute)
  const panel = (s: typeof state) => <Roadwork state={s} buildings={[]} suspended={false} commit={commit} />
  const { rerender } = render(panel(state))
  fireEvent.click(screen.getByRole('radio', { name:'Road' }))
  coordinates(10,21)
  const map = screen.getByTestId('roadwork-map')
  fireEvent.keyDown(map,{key:'ArrowRight'});fireEvent.keyDown(map,{key:'ArrowUp'})
  fireEvent.click(map, { detail:0 })
  expect(screen.getByRole('alert')).toHaveTextContent(/straight|horizontal|vertical|row|column/i)
  expect(screen.getByRole('button',{name:'Confirm route edit'})).toBeDisabled()
  coordinates(10,21);coordinates(14,21,true)
  rerender(panel(tick(state)))
  expect(screen.queryByRole('button',{name:'Confirm route edit'})).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button',{name:'Refresh quote'}))
  expect(screen.getByRole('button',{name:'Confirm route edit'})).toBeEnabled()
  expect(commit).not.toHaveBeenCalled()
})

it('requires a road detour before clearing the old approach and displays a paid staff footpath', async () => {
  const { foundedBareLot } = await import('../../../tests/helpers/lot-roadwork.ts')
  const opening = foundedBareLot()
  let saved = opening
  function Harness() {
    const [current, setState] = useState(opening)
    return <Roadwork state={current} buildings={[]} suspended={false} commit={(before, draft, cost) => {
      const result = commitLotRoute(before, draft, cost)
      if (result.ok) { saved = migrateToLive(importSave(exportCurrentState(result.next))).state; setState(saved) }
      return result
    }} />
  }
  render(<Harness />)
  const choose = (label:string, a:[number,number], b:[number,number]) => {
    fireEvent.click(screen.getByRole('radio',{name:label}))
    coordinates(...a);coordinates(...b,true)
  }
  const confirm = () => screen.getByRole('button',{name:'Confirm route edit'})
  choose('Clear surface',[21,22],[23,22])
  expect(screen.getByRole('alert')).toHaveTextContent(/approach|access|vehicle|detour/i)
  expect(confirm()).toBeDisabled()
  choose('Road',[20,21],[20,23]);fireEvent.click(confirm())
  choose('Clear surface',[21,22],[23,22])
  expect(screen.getByRole('region',{name:'Review route'})).toHaveTextContent('Administration')
  fireEvent.click(confirm())
  choose('Footpath',[19,23],[15,23]);fireEvent.click(confirm())
  expect(saved.studio.cash).toBe(opening.studio.cash-4550)
  expect(saved.lotRoadwork).toHaveLength(3)
})
