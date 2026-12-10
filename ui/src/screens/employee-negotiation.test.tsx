import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { useState } from 'react'
import { applyActions } from '../../../src/core/actions.ts'
import { hiringMarketIds } from '../../../src/core/employment.ts'
import { caseDisclosure, currentProposals, submitProposal } from '../../../src/core/talentMarket.ts'
import { advanceTo, p13aGeneratedStudio } from '../../../src/harness/p13a/fixtures.ts'
import { c2bLiveFixture } from '../../../tests/helpers/p14c2b-fixtures.ts'
import { StudioRoster } from './StudioRoster.tsx'

afterEach(cleanup)

it('lets an employee consider a competing renewal with the offered terms intact through revision and withdrawal', () => {
  const founding = p13aGeneratedStudio()
  const actor = founding.talent.find(t => t.role === 'actor' && hiringMarketIds(founding, 0).includes(t.id))!
  const hired = applyActions(founding, [{ kind: 'signContract', talentId: actor.id, termWeeks: 52 }])
  const open = advanceTo(hired, 40)
  const hollywood = open.hollywood!
  const rival = hollywood.identities.find(s => s.role === 'rival' && s.enteredWeek !== null)!
  let state = submitProposal(open, { issuerStudioId: rival.studioId, talentId: actor.id, termWeeks: 104, premiumTier: 1.25 })
  const openingCash = state.studio.cash
  const contract = state.contracts.find(c => c.talentId === actor.id)
  function Harness() {
    const [current, setCurrent] = useState(state)
    return <StudioRoster state={current} onBack={() => {}} onChange={next => { state = next; setCurrent(next) }} />
  }
  const view = render(<Harness />)
  const row = within(view.getByTestId('roster-card-' + actor.id))
  expect(row.getByText(/contract decision/i)).toHaveTextContent('1 competing offer')
  fireEvent.click(row.getByRole('button', { name: 'Review contract for ' + actor.name }))
  const offer = within(row.getByRole('group', { name: 'Contract proposals' }))
  expect(offer.getByText(rival.name, { exact: false })).toHaveTextContent('104 weeks')
  expect(row.queryByTestId('roster-renew-' + actor.id + '-52')).toBeNull()
  fireEvent.change(offer.getByLabelText('Contract length'), { target: { value: '52' } })
  fireEvent.change(offer.getByLabelText('Work commitment'), { target: { value: 'appearance' } })
  fireEvent.change(offer.getByLabelText('Compensation'), { target: { value: '1.15' } })
  fireEvent.click(offer.getByRole('button', { name: 'Submit proposal' }))
  const mine = () => currentProposals(state, actor.id).find(p => p.issuerStudioId === hollywood.playerStudioId)
  expect(mine()?.premiumTier).toBe(1.15)
  const filedPromise = () => state.promises.find(p => p.promiseId === mine()?.promises[0])
  const originalPromise = filedPromise()!
  expect(originalPromise).toMatchObject({ family: 'APPEARANCE_COUNT', windowStartWeek: 52, dueWeekExclusive: 104 })
  expect(state.contracts.find(c => c.talentId === actor.id)).toEqual(contract)
  expect(state.studio.cash).toEqual(openingCash)
  fireEvent.change(offer.getByLabelText('Contract length'), { target: { value: '104' } })
  fireEvent.click(offer.getByRole('button', { name: 'Revise proposal' }))
  expect(mine()?.termWeeks).toBe(104)
  expect(filedPromise()).toMatchObject({ family: originalPromise.family, predicate: originalPromise.predicate, windowStartWeek: originalPromise.windowStartWeek, dueWeekExclusive: originalPromise.dueWeekExclusive })
  expect(caseDisclosure(state, actor.id, hollywood.playerStudioId).proposals.find(p => p.issuerStudioId === rival.studioId)?.annualSalary).toBe('UNKNOWN')
  fireEvent.click(offer.getByRole('button', { name: 'Withdraw proposal' }))
  expect(mine()).toBeUndefined()
  expect(offer.getByLabelText('Work commitment')).toHaveValue('none')
  expect(state.studio.cash).toEqual(openingCash)
})

it('offers the historical final extension with its one fixed term and pay-only options', () => {
  const state = advanceTo(c2bLiveFixture('genuine-v35-c2b-contract-gap-freeagent-expiry'), 92)
  const view = render(<StudioRoster state={state} onBack={() => {}} onChange={() => {}} />)
  const row = within(view.getByTestId('roster-card-authored-0000'))
  fireEvent.click(row.getByRole('button', { name: /Review contract for/ }))
  const desk = within(row.getByRole('group', { name: 'Contract proposals' }))
  expect(desk.getByText('Final contract extension')).toBeVisible()
  expect(within(desk.getByLabelText('Contract length')).getAllByRole('option')).toHaveLength(1)
  expect(desk.queryByLabelText('Work commitment')).toBeNull()
  fireEvent.change(desk.getByLabelText('Compensation'), { target: { value: '1.1' } })
  expect(desk.getByRole('button', { name: 'Submit proposal' })).toBeEnabled()
})
