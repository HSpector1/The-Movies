import { useState } from 'react'
import { afterEach, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { applyActions, tick } from '../../../src/core/index.ts'
import { crossoverOutreachOpening } from '../../../tests/helpers/crossover-outreach.ts'
import { runCastingOutreach, talentSubmissionUpdates, talentSubmissionsBoard, type GameState } from '../engine/adapter.ts'
import { HiringMarket } from './HiringMarket.tsx'

afterEach(cleanup)

function Desk({ opening }: { opening: GameState }) {
  const [state, setState] = useState(opening)
  return <>
    <button onClick={() => setState(tick(state))}>Advance studio week</button>
    <HiringMarket state={state} onChange={setState} onBack={() => {}} onCreate={() => {}}
      onSubmission={action => {
        const result = runCastingOutreach(state, action)
        if (result.ok) setState(result.next)
        return result
      }} />
  </>
}

it('compares submissions alongside existing scouting columns and opens the correct terms through active filters', () => {
  const { state, projectId } = crossoverOutreachOpening()
  const arrived = tick(applyActions(state, [{ kind: 'requestTalentRecommendation', projectId, slot: 'support' }]))
  const response = talentSubmissionsBoard(arrived).submissions.find(row => row.source === 'representative')!
  render(<Desk opening={arrived} />)
  fireEvent.change(screen.getByLabelText('First scouting column'), { target: { value: 'adventure' } })
  fireEvent.click(screen.getByRole('button', { name: /Talent submissions/ }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Compare available submissions only' }))
  const inbound = within(screen.getByRole('region', { name: 'Talent submissions' }))
  expect(inbound.getByText('Part fit ' + response.fit + '/100')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Job title'), { target: { value: 'Builder' } })
  expect(screen.queryByTestId('hiring-card-' + response.talentId)).not.toBeInTheDocument()
  fireEvent.click(inbound.getByRole('button', { name: 'Compare and review ' + response.name }))
  const row = within(screen.getByTestId('hiring-card-' + response.talentId))
  expect(row.getByTestId('hiring-offers-' + response.talentId)).toBeInTheDocument()
  expect(screen.getByLabelText('Job title')).toHaveValue('Builder')
  expect(screen.getByLabelText('First scouting column')).toHaveValue('adventure')
  fireEvent.change(screen.getByLabelText('Job title'), { target: { value: 'Director' } })
  expect(screen.queryByTestId('hiring-card-' + response.talentId)).not.toBeInTheDocument()
  fireEvent.click(inbound.getByRole('button', { name: 'Compare and review ' + response.name }))
  fireEvent.click(screen.getByTestId('hiring-sign-' + response.talentId + '-52'))
  expect(inbound.getByText('Signed by your studio')).toBeInTheDocument()
  expect(inbound.queryByRole('button', { name: 'Compare and review ' + response.name })).not.toBeInTheDocument()
})

it('requests the selected script and part, displays the reply date, and retains a dismissed submission', () => {
  const { state, projectId } = crossoverOutreachOpening()
  render(<Desk opening={state} />)
  fireEvent.click(screen.getByRole('button', { name: /Talent submissions/ }))
  const inbox = within(screen.getByRole('region', { name: 'Talent submissions' }))
  fireEvent.change(inbox.getByLabelText('Screenplay for recommendation'), { target: { value: projectId } })
  fireEvent.change(inbox.getByLabelText('Part for recommendation'), { target: { value: 'support' } })
  fireEvent.click(inbox.getByRole('button', { name: 'Request recommendation' }))
  expect(inbox.getByText('Searching')).toBeInTheDocument()
  expect(inbox.getByRole('button', { name: 'Request recommendation' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Advance studio week' }))
  expect(inbox.getByText(/Requested week 1 · Replied week 2/)).toBeInTheDocument()
  const name = talentSubmissionsBoard(state).submissions[0]!.name
  fireEvent.click(inbox.getByRole('button', { name: 'Dismiss ' + name }))
  fireEvent.click(inbox.getByRole('button', { name: 'Confirm dismissal' }))
  expect(inbox.getByText('Dismissed by your studio')).toBeInTheDocument()
  expect(inbox.getByText('Dismissed week 2')).toBeInTheDocument()
})

it('counts a named referral once and keeps older inbox updates out of the next studio report', () => {
  const { state, projectId } = crossoverOutreachOpening()
  const requested = applyActions(state, [{ kind: 'requestTalentRecommendation', projectId, slot: 'lead' }])
  const replied = tick(requested)
  expect(talentSubmissionUpdates(state, 0, 1)).toBe(1)
  expect(talentSubmissionUpdates(requested, 1, 2)).toBe(0)
  expect(talentSubmissionUpdates(replied, 1, 2)).toBe(1)
  expect(talentSubmissionUpdates(replied, 0, 2)).toBe(2)
  expect(talentSubmissionUpdates(replied, 2, 3)).toBe(0)
})
