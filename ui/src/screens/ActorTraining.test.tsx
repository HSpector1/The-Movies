import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { seasonRoute } from '../../../tests/helpers/p18-route.ts'
import { tick } from '../../../src/core/tick.ts'
import { actorTrainingCourses, applyActorTraining, type ActorTrainingAction } from '../engine/actorTraining.ts'
import { exportSaveJson, importSaveJson } from '../engine/adapter.ts'
import { StudioRoster } from './StudioRoster.tsx'

afterEach(cleanup)

function openTraining() {
  const route = seasonRoute()
  let current = route.state
  const id = route.roster.cast.lead
  const name = current.talent.find(person => person.id === id)!.name
  const sidebar = () => screen.getByRole('region', { name: name + ' acting training' })
  const renderRoster = () => <StudioRoster state={current} onChange={next => { current = next }} onBack={() => {}}
    onTraining={(action: ActorTrainingAction) => {
      const result = applyActorTraining(current, action)
      if (result.ok) current = result.next
      return result
    }} />
  const view = render(renderRoster())
  const redraw = () => view.rerender(renderRoster())
  fireEvent.click(screen.getByRole('button', { name: 'Training for ' + name }))
  fireEvent.change(within(sidebar()).getByLabelText('Skill to practise'), { target: { value: 'comicTiming' } })
  const initialCash = current.studio.cash
  fireEvent.click(within(sidebar()).getByRole('button', { name: /Book course for \$4,000/ }))
  redraw()
  expect(current.studio.cash).toBe(initialCash - 4000)
  return { sidebar, id, state: () => current, redraw, advance: (weeks: number) => {
    for (let week = 0; week < weeks; week++) current = tick(current)
    const recovered = importSaveJson(exportSaveJson(current))
    if (!recovered.ok) throw new Error(recovered.error)
    current = recovered.state
    redraw()
  } }
}

it('books the selected actor and skill from My Studio and reopens the four-week result', () => {
  const { sidebar, state, id, advance } = openTraining()
  expect(sidebar()).toHaveTextContent('0 of 4 weeks complete')
  expect(screen.getByTestId('roster-assignment-' + id)).toHaveTextContent('Comic timing training')
  expect(screen.getByTestId('roster-assignment-' + id)).toHaveTextContent('before releasing this actor')
  advance(2)
  expect(sidebar()).toHaveTextContent('2 of 4 weeks complete')
  advance(2)
  const complete = actorTrainingCourses(state()).find(row => row.talentId === id)!
  expect(complete.status).toBe('completed')
  expect(sidebar()).toHaveTextContent('Comic timing')
  expect(sidebar()).toHaveTextContent('scouted skill ' + complete.scoutedBefore + ' → ' + complete.scoutedAfter)
})

it('reviews cancellation, keeps the booking on back, and refunds only unused weeks on confirmation', () => {
  const { sidebar, state, redraw, advance } = openTraining()
  advance(2)
  const balance = state().studio.cash
  const panel = within(sidebar())
  fireEvent.click(panel.getByRole('button', { name: 'Review cancellation' }))
  fireEvent.click(panel.getByRole('button', { name: 'Keep training' }))
  expect(state().studio.cash).toBe(balance)
  fireEvent.click(panel.getByRole('button', { name: 'Review cancellation' }))
  fireEvent.click(panel.getByRole('button', { name: /End course and refund \$2,000/ }))
  redraw()
  expect(state().studio.cash).toBe(balance + 2000)
  expect(sidebar()).toHaveTextContent('2 weeks worked')
  expect(sidebar()).toHaveTextContent('refunded')
})
