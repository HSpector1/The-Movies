import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { liveFromGenuine } from '../../../tests/helpers/p16-fixtures.ts'
import { employeeDevelopment, noGainOnCreditedWork } from '../engine/adapter.ts'
import { rosterCards, type GameState } from '../engine/adapter.ts'
import { moneyExact } from '../format.ts'
import { newFoundedGame } from '../test/founding.ts'
import { StudioRoster } from './StudioRoster.tsx'

afterEach(cleanup)

function ratedStudio() {
  const state = newFoundedGame('employee-comparison')
  const actors = rosterCards(state).filter(({ profile }) => profile.role === 'actor').slice(0, 4)
  const reference = liveFromGenuine('week53').hollywood!.careerEvents[0]!
  const [improving, unchanged, declining] = actors.map(card => card.profile.id)
  const event = (id: string, week: number, number: number, delta: number) => ({ ...reference,
    eventId: `e-${number}`, filmId: `film-${number}`, releaseWeek: week, talentId: id,
    role: 'lead' as const, discipline: 'acting' as const, ovrBefore: 50, ovrAfter: 50 + delta,
  })
  const staged: GameState = { ...state, market: { ...state.market, tick: 60 },
    careerEvents: [event(improving!, 9, 1, 2), event(improving!, 8, 2, -5),
      event(unchanged!, 55, 3, 0), event(declining!, 60, 4, -1),
      { ...event(declining!, 50, 5, 4), role: 'writer', discipline: 'writing' }],
    hollywood: { ...state.hollywood!, careerEvents: [event(improving!, 20, 6, 1)] },
  }
  return { staged, actors }
}

describe('My Studio employee comparison', () => {
  it('sorts and filters earned primary-role development without treating idle or cross-role work as zero growth', () => {
    const { staged, actors } = ratedStudio()
    const { rerender } = render(<StudioRoster state={staged} onBack={() => {}} onChange={() => {}} />)
    const table = screen.getByRole('table', { name: 'My Studio employees' })
    const row = (i: number) => screen.getByTestId('roster-card-' + actors[i]!.profile.id)
    expect(row(0).querySelector('[data-stat="growth"]')).toHaveTextContent('+3')
    expect(row(0).querySelector('[data-stat="credits"]')).toHaveTextContent('2')
    expect(row(1).querySelector('[data-stat="growth"]')).toHaveTextContent('0')
    expect(row(2).querySelector('[data-stat="growth"]')).toHaveTextContent('-1')
    expect(row(3).querySelector('[data-stat="growth"]')).toHaveTextContent('No recorded credits')
    expect(screen.getByText(/weeks 9–60/)).toBeInTheDocument()
    fireEvent.click(within(table).getByRole('button', { name: 'OVR change' }))
    expect(within(table).getAllByRole('heading')[0]).toHaveTextContent(actors[0]!.profile.name)
    fireEvent.click(screen.getByLabelText('No rating gain on credited work'))
    expect(within(table).getAllByRole('heading')).toHaveLength(2)
    fireEvent.click(screen.getByLabelText('No rating gain on credited work'))
    fireEvent.change(screen.getByLabelText('First scouting column'), { target: { value: 'horror' } })
    expect(within(table).getByRole('button', { name: 'Horror' })).toBeInTheDocument()
    const original = actors[2]!
    const id = original.profile.id
    fireEvent.click(screen.getByTestId('roster-manage-' + id))
    fireEvent.click(screen.getByTestId('roster-release-' + id))
    expect(screen.getByTestId('roster-confirm-release-' + id)).toHaveTextContent(moneyExact(rosterCards(staged).find(c => c.profile.id === id)!.employment.contract!.terminationCost))
    fireEvent.click(screen.getByTestId('roster-cancel-release-' + id))
    expect(screen.queryByTestId('roster-confirm-release-' + id)).toBeNull()
    fireEvent.click(screen.getByTestId('roster-release-' + id))
    rerender(<StudioRoster state={{ ...staged, market: { ...staged.market, tick: 61 } }} onBack={() => {}} onChange={() => {}} />)
    expect(screen.queryByTestId('roster-confirm-release-' + id)).toBeNull()
  })

  it('labels unavailable legacy records separately and excludes operational work from a film-growth filter', () => {
    const { staged, actors } = ratedStudio()
    const film = liveFromGenuine('week53').hollywood!.films.find(f => f.provenance === 'simulation/v1')!
    if (film.provenance !== 'simulation/v1') throw new Error('Expected a recorded rival film')
    const legacy = { ...staged, studio: { ...staged.studio, releasedFilms: [{ ...film.result, releaseTick: 45 }] } }
    const release = legacy.studio.releasedFilms[0]!
    delete release.participants
    const person = actors[1]!
    const cleaner = { ...person, profile: { ...person.profile, id: 'lot-cleaner-01', role: 'craft' as const, authored: false } }
    const reports = employeeDevelopment(legacy, [...actors, cleaner].map(card => card.profile))
    expect(reports.get(person.profile.id)).toMatchObject({ change: 0, credits: 1, incomplete: true })
    expect(noGainOnCreditedWork(reports.get(person.profile.id))).toBe(false)
    expect(reports.get(cleaner.profile.id)?.operational).toBe(true)
    expect(noGainOnCreditedWork(reports.get(cleaner.profile.id))).toBe(false)
  })
})
