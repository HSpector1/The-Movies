import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { applyActions, tick } from '../../../src/core/index.ts'
import { crossoverOutreachOpening as opening } from '../../../tests/helpers/crossover-outreach.ts'
import { castingOutreachBoard, runCastingOutreach, type GameState } from '../engine/adapter.ts'
import { HiringMarket } from './HiringMarket.tsx'
import { CastingRoom } from './CastingRoom.tsx'

afterEach(cleanup)

function Harness({ initial }: { initial: GameState }) {
  const [state, setState] = useState(initial)
  return <>
    <button onClick={() => setState(tick(state))}>Advance studio week</button>
    <HiringMarket state={state} onChange={setState} onBack={() => {}} onCreate={() => {}}
      onOutreach={action => {
        const result = runCastingOutreach(state, action)
        if (result.ok) setState(result.next)
        return result
      }} />
  </>
}

describe('crossover auditions on the free-agent comparison', () => {
  it('reveals the ready screenplay from Casting and keeps unscoped navigation available', () => {
    const { state, projectId } = opening()
    const open = vi.fn()
    render(<CastingRoom state={applyActions(state, [{ kind: 'activateCastingSessions' }])} onChange={() => {}} onBack={() => {}} onOpenRoster={() => {}}
      onOpenPackage={() => {}} onOpenOutreach={open} />)
    fireEvent.click(within(screen.getByTestId(`casting-project-${projectId}`))
      .getByRole('button', { name: 'Find crossover performers' }))
    expect(open).toHaveBeenCalledWith(projectId)
    fireEvent.click(screen.getByRole('button', { name: 'Crossover auditions' }))
    expect(open).toHaveBeenLastCalledWith(undefined)
  })

  it('keeps every selected person under the Audition header even when one is ineligible for an invitation', () => {
    const { state } = opening()
    render(<Harness initial={state} />)
    const table = screen.getByRole('table', { name: 'Free agents' }) as HTMLTableElement
    const director = Array.from(table.tBodies).find(body => body.rows[0]?.cells[1]?.textContent === 'Director')!
    const id = director.getAttribute('data-testid')!
    fireEvent.click(within(director).getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Crossover auditions' }))
    fireEvent.click(screen.getByRole('button', { name: 'Compare selected (1)' }))
    const selected = screen.getByTestId(id) as HTMLTableSectionElement
    const headers = table.tHead!.rows[0]!.cells
    expect(headers[headers.length - 1]).toHaveTextContent('Audition')
    expect(selected.rows[0]!.cells).toHaveLength(headers.length)
    expect(selected.rows[0]!.cells[headers.length - 1]).toHaveTextContent('—')
    expect(within(selected).queryByRole('button', { name: /invite/i })).toBeNull()
  })

  it('keeps the named approach visible when the performer has signed and leaves the market', () => {
    const { state, projectId, artist } = opening()
    const signed = tick(applyActions(state, [
      { kind: 'inviteCrossover', projectId, slot: 'support', talentId: artist.id },
      { kind: 'signContract', talentId: artist.id, termWeeks: 52 },
    ]))
    render(<Harness initial={signed} />)
    fireEvent.click(screen.getByRole('button', { name: 'Crossover auditions (1)' }))
    const contacts = within(screen.getByRole('table', { name: 'Audition contacts' }))
    expect(contacts.getByText(artist.name)).toBeInTheDocument()
    expect(contacts.getByText(/became unavailable/i)).toBeInTheDocument()
    expect(contacts.queryByRole('button', { name: 'Request self-tape' })).not.toBeInTheDocument()
    expect(screen.queryByTestId(`hiring-card-${artist.id}`)).not.toBeInTheDocument()
  })

  it('compares grades and contract terms, invites a specific part and respects the performer’s outside dates', () => {
    const { state, projectId } = opening()
    const artist = state.talent.find(person => person.name === 'Riley King')!
    // The same musician can reply differently to each part. Select their genuinely willing part.
    const slot = (['lead', 'antagonist', 'support'] as const).find(slot => {
      const next = runCastingOutreach(state, { kind: 'inviteCrossover', projectId, slot, talentId: artist.id })
      return next.ok && castingOutreachBoard(tick(next.next)).contacts[0]?.status === 'interested'
    })!
    render(<Harness initial={state} />)
    fireEvent.click(screen.getByRole('button', { name: 'Crossover auditions' }))
    const row = within(screen.getByTestId(`hiring-card-${artist.id}`))
    expect(row.getByRole('button', { name: 'Invite Riley King to audition' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Ready screenplay'), { target: { value: projectId } })
    fireEvent.change(screen.getByRole('combobox', { name: /^Part$/ }), { target: { value: slot } })
    expect(screen.getByLabelText('First scouting column')).toBeEnabled()
    expect(row.getByRole('button', { name: 'Review terms' })).toBeEnabled()
    fireEvent.click(row.getByRole('button', { name: 'Invite Riley King to audition' }))
    const contacts = within(screen.getByRole('table', { name: 'Audition contacts' }))
    expect(contacts.getByText(/checking interest/i)).toBeInTheDocument()
    expect(row.getByRole('button', { name: 'Invite Riley King to audition' })).toBeDisabled()
    fireEvent.click(contacts.getByRole('button', { name: 'Close contact' }))
    fireEvent.click(contacts.getByRole('button', { name: 'Keep open' }))
    fireEvent.click(screen.getByRole('button', { name: 'Advance studio week' }))
    expect(contacts.getByText(/outside concert tour/i)).toBeInTheDocument()
    for (let i = 0; i < 4 && contacts.getByRole('button', { name: 'Request self-tape' }).hasAttribute('disabled'); i++) {
      fireEvent.click(screen.getByRole('button', { name: 'Advance studio week' }))
    }
    fireEvent.click(contacts.getByRole('button', { name: 'Request self-tape' }))
    expect(contacts.getByText(/self-tape expected/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Advance studio week' }))
    expect(contacts.getByText(/Range \d+–\d+/)).toBeInTheDocument()
    expect(row.getByRole('button', { name: 'Review terms' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Crossover auditions (1)' }))
    expect(screen.queryByRole('table', { name: 'Audition contacts' })).not.toBeInTheDocument()
  })
})
