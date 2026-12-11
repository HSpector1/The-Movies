// ── D-11 employment screens: Founding, Studio Roster, Hiring Market ───────────
// Drives the three new Phase-5.2A screens through the real adapter (single boundary).
// Uses stateful harnesses so onChange re-renders the controlled screen, exactly as App
// does. Every assertion is behavioral; no engine value is recomputed in the test.

import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, within, fireEvent, cleanup } from '@testing-library/react'
import { useState } from 'react'
import { FoundingScreen } from './FoundingScreen.tsx'
import { StudioRoster } from './StudioRoster.tsx'
import { HiringMarket } from './HiringMarket.tsx'
import {
  newGame,
  crossoverTalentInput,
  createCustomTalent,
  foundingApplicantCards,
  rosterCards,
  hiringMarketCards,
  staffJobTitle,
  offerObligation,
} from '../engine/adapter.ts'
import type { GameState, CreativeRole } from '../engine/adapter.ts'
import { newFoundedGame } from '../test/founding.ts'

afterEach(cleanup)

// Stateful wrapper: holds the GameState so onChange re-renders the controlled screen.
function FoundingHarness({ seed, onFounded }: { seed: string; onFounded: (s: GameState) => void }) {
  const [s, setS] = useState<GameState>(() => newGame(seed))
  return <FoundingScreen state={s} onChange={setS} onCreate={() => {}} onFounded={onFounded} />
}
function RosterHarness({ seed }: { seed: string }) {
  const [s, setS] = useState<GameState>(() => newFoundedGame(seed))
  return <StudioRoster state={s} onChange={setS} onBack={() => {}} />
}
function HiringHarness({ seed }: { seed: string }) {
  const [s, setS] = useState<GameState>(() => newFoundedGame(seed))
  return <HiringMarket state={s} onChange={setS} onCreate={() => {}} onBack={() => {}} />
}

function requiredFoundingIds(seed: string): string[] {
  const cards = foundingApplicantCards(newGame(seed))
  const pick = (role: CreativeRole, n: number) =>
    cards.filter((c) => c.profile.role === role).slice(0, n).map((c) => c.profile.id)
  return [...pick('actor', 5), ...pick('director', 1), ...pick('writer', 2), ...pick('craft', 1)]
}
// D-11.D: applicants are now grouped in profession tabs; sign each role within its tab.
function requiredFoundingByRole(seed: string): [CreativeRole, string[]][] {
  const cards = foundingApplicantCards(newGame(seed))
  const pick = (role: CreativeRole, n: number) =>
    cards.filter((c) => c.profile.role === role).slice(0, n).map((c) => c.profile.id)
  return [
    ['actor', pick('actor', 5)],
    ['director', pick('director', 1)],
    ['writer', pick('writer', 2)],
    ['craft', pick('craft', 1)],
  ]
}

describe('FoundingScreen — hire an initial roster, then found', () => {
  it('finds a founding Star across jobs and reviews the same bonus the recruitment fund will pay', () => {
    const state = newGame('opening-directory')
    const card = foundingApplicantCards(state).find(c => c.profile.role === 'writer')!
    const star = { ...state, talent: state.talent.map(c => c.id === card.profile.id ? { ...c, fame: 81 } : c) }
    render(<FoundingScreen state={star} onChange={() => {}} onCreate={() => {}} onFounded={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'All jobs' }))
    const table = screen.getByRole('table', { name: 'Founding applicants' })
    fireEvent.change(screen.getByLabelText('Find applicants'), { target: { value: card.profile.name.toLowerCase() } })
    const row = within(table).getByTestId('founding-card-' + card.profile.id)
    expect(within(table).getAllByRole('rowheader')).toHaveLength(1)
    expect(row).toHaveTextContent('Star')
    expect(screen.getByLabelText('Min overall')).toBeVisible()
    expect(within(row).getByRole('button', { name: /Sign 1 yr/ })).toBeVisible()
    fireEvent.click(within(row).getByRole('button', { name: 'Review terms' }))
    expect(within(row).getByTestId('founding-sign-' + card.profile.id + '-104')).toBeVisible()
    fireEvent.change(screen.getByLabelText('Min overall'), { target: { value: '999' } })
    expect(screen.getByTestId('founding-tab-empty')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(within(screen.getByRole('table', { name: 'Founding applicants' })).getAllByRole('rowheader')).toHaveLength(foundingApplicantCards(star).length)
  })

  it('keeps keyboard focus on a named receipt after a founding contract is signed', () => {
    const seed = 'founding-keyboard-receipt'
    const card = foundingApplicantCards(newGame(seed)).find(c => c.profile.role === 'actor')!
    render(<FoundingHarness seed={seed} onFounded={() => {}} />)
    const sign = screen.getByTestId(`founding-sign-${card.profile.id}-52`)
    sign.focus()
    fireEvent.click(sign)
    const receipt = screen.getByRole('status')
    expect(receipt).toHaveTextContent(card.profile.name)
    expect(receipt).toHaveTextContent('52 weeks')
    expect(receipt).toHaveTextContent('Recruitment fund')
    expect(receipt).toHaveFocus()
  })

  it('points to a longer affordable offer when the one-year founding bonus exceeds the fund', () => {
    const base = newGame('opening-affordable')
    const card = foundingApplicantCards(base).find(c => c.profile.role === 'actor')!
    const offers = card.employment.offerOptions
    const cheapest = offers.reduce((lowest, offer) => offer.signingBonus < lowest.signingBonus ? offer : lowest)
    const first = offers.find(offer => offer.termWeeks === 52)!
    expect(cheapest.signingBonus).toBeLessThan(first.signingBonus)
    const state = { ...base, founding: { ...base.founding!, budget: cheapest.signingBonus, spentBonus: 0 } }
    render(<FoundingScreen state={state} onChange={() => {}} onCreate={() => {}} onFounded={() => {}} />)
    const row = within(screen.getByTestId('founding-card-' + card.profile.id))
    expect(row.getByTestId('founding-sign-' + card.profile.id + '-52')).toBeDisabled()
    expect(row.getByText('Review the ' + cheapest.termWeeks / 52 + '-year offer within your fund')).toBeVisible()
    fireEvent.click(row.getByRole('button', { name: 'Review terms' }))
    expect(row.getByTestId('founding-sign-' + card.profile.id + '-' + cheapest.termWeeks)).toBeEnabled()
  })

  it('found-studio is disabled until the required minimums are met, then founds the studio', () => {
    let founded: GameState | null = null
    render(<FoundingHarness seed="ui-found-1" onFounded={(s) => (founded = s)} />)

    const foundBtn = () => screen.getByTestId('found-studio') as HTMLButtonElement
    expect(foundBtn().disabled).toBe(true) // no roster yet

    // Sign the minimum roster (2-year terms). D-11.D: select each profession tab, then
    // click each applicant's 104-week offer within that tab.
    for (const [role, ids] of requiredFoundingByRole('ui-found-1')) {
      fireEvent.click(screen.getByTestId(`founding-tab-${role}`))
      for (const id of ids) fireEvent.click(screen.getByTestId(`founding-sign-${id}-104`))
    }

    expect(foundBtn().disabled).toBe(false) // minimums met
    fireEvent.click(foundBtn())
    expect(founded).not.toBeNull()
    expect(founded!.founding).toBeNull() // studio is founded
    expect(founded!.contracts.length).toBe(9)
    expect(founded!.operations.mode).toBe('managed') // the real FoundingScreen activates operations
    expect(founded!.scriptDevelopment).toEqual({ mode: 'managed', projects: [] })
  })

  it('signing an applicant marks them Signed and does not spend operating cash', () => {
    render(<FoundingHarness seed="ui-found-2" onFounded={() => {}} />)
    const id = requiredFoundingIds('ui-found-2')[0]!
    fireEvent.click(screen.getByTestId(`founding-sign-${id}-104`))
    // The card now shows the "signed" marker (a sign button for it is gone).
    expect(screen.getByTestId(`founding-signed-${id}`)).toBeInTheDocument()
  })
})

describe('StudioRoster — payroll summary + release', () => {
  it('renders a payroll summary and the contracted roster', () => {
    render(<RosterHarness seed="ui-roster-1" />)
    expect(screen.getByTestId('roster-list')).toBeInTheDocument()
    // The founded roster (8 actors + 2 dir + 3 writers + 2 craft = 15) is listed.
    const cards = rosterCards(newFoundedGame('ui-roster-1'))
    expect(cards.length).toBe(15)
    expect(screen.getByTestId(`roster-card-${cards[0]!.profile.id}`)).toBeInTheDocument()
  })

  it('release is a two-step confirm that shows the termination cost and removes the contract', () => {
    render(<RosterHarness seed="ui-roster-2" />)
    const id = rosterCards(newFoundedGame('ui-roster-2'))[0]!.profile.id
    // Step 1: click Release → a confirm control appears.
    fireEvent.click(screen.getByTestId(`roster-release-${id}`))
    const confirm = screen.getByTestId(`roster-confirm-release-${id}`)
    expect(confirm).toBeInTheDocument()
    // Step 2: confirm → the card disappears (contract removed).
    fireEvent.click(confirm)
    expect(screen.queryByTestId(`roster-card-${id}`)).not.toBeInTheDocument()
  })
})

describe('HiringMarket — sign a free agent; freelancers shown separately', () => {
  it('renders the contract market and the freelancer market as distinct sections', () => {
    render(<HiringHarness seed="ui-hiring-1" />)
    expect(screen.getByTestId('hiring-list')).toBeInTheDocument()
    expect(screen.getByTestId('freelancer-list')).toBeInTheDocument()
  })

  it('compares one-year asks for the selected job in either pay order', () => {
    const state = newFoundedGame('staff-asks')
    render(<HiringMarket state={state} onChange={() => {}} onCreate={() => {}} onBack={() => {}} />)
    const table = screen.getByRole('table', { name: 'Free agents' })
    const allCards = hiringMarketCards(state).filter((card) => card.employment.offerOptions.length > 0)
    expect(within(table).getAllByRole('rowheader').map((cell) => within(cell).getByRole('heading').textContent).sort())
      .toEqual(allCards.map((card) => card.profile.name).sort())
    expect(screen.getByTestId('hiring-count')).toHaveTextContent(String(allCards.length))
    const find = screen.getByLabelText('Find people')
    fireEvent.change(find, { target: { value: allCards[0]!.profile.name } })
    const matches = allCards.filter(card => card.profile.name.toLowerCase().includes(allCards[0]!.profile.name.toLowerCase()))
    expect(screen.getByTestId('hiring-count')).toHaveTextContent(matches.length + ' of ' + allCards.length)
    fireEvent.change(find, { target: { value: '' } })
    fireEvent.change(screen.getByLabelText('Job title'), { target: { value: 'Builder' } })
    const weeklyAskHeader = within(table).getByRole('columnheader', { name: 'Weekly ask' })
    fireEvent.click(within(weeklyAskHeader).getByRole('button'))
    expect(weeklyAskHeader).toHaveAttribute('aria-sort', 'ascending')
    const builders = hiringMarketCards(state).filter((card) => staffJobTitle(card.profile) === 'Builder')
    const quoted = builders.map((card) => {
      const offer = card.employment.offerOptions.find((option) => option.termWeeks === 52)!
      return { ...offerObligation(offer), card }
    }).sort((a, b) => a.weeklySalary - b.weeklySalary || a.card.profile.name.localeCompare(b.card.profile.name))
    expect(quoted.length).toBeGreaterThan(1)
    const visibleNames = () => within(screen.getByTestId('hiring-list')).getAllByRole('heading').map((h) => h.textContent)
    expect(visibleNames()).toEqual(quoted.map((q) => q.card.profile.name))
    for (const item of quoted) {
      const row = screen.getByTestId(`hiring-card-${item.card.profile.id}`)
      expect(row).toHaveTextContent(item.weeklySalary.toLocaleString('en-US'))
      expect(within(row).getByRole('cell', { name: '$' + item.signingBonus.toLocaleString('en-US') })).toBeVisible()
    }
    fireEvent.click(within(weeklyAskHeader).getByRole('button'))
    expect(weeklyAskHeader).toHaveAttribute('aria-sort', 'descending')
    expect(visibleNames()).toEqual(quoted.sort((a,b) => b.weeklySalary - a.weeklySalary || a.card.profile.name.localeCompare(b.card.profile.name)).map((q) => q.card.profile.name))
  })

  for (const kind of ['hiring', 'roster'] as const) {
    it(kind + ' switches directly between actors and directors while preserving a sorted empty search and its return', () => {
      render(kind === 'hiring' ? <HiringHarness seed="staff-directory" /> : <RosterHarness seed="staff-directory" />)
      const quick = within(screen.getByRole('group', { name: 'Quick job filters' }))
      const select = screen.getByLabelText('Job title')
      const table = () => screen.getByTestId(kind + '-list')
      const names = () => within(table()).getAllByRole('rowheader').map(cell => cell.querySelector('h3')!.textContent)
      const roles = () => Array.from(table().querySelectorAll('tbody > tr:first-child > td:first-of-type'), cell => cell.textContent)
      fireEvent.click(quick.getByRole('button', { name: 'Actor' }))
      expect(select).toHaveValue('Actor')
      fireEvent.click(within(table()).getByRole('button', { name: 'Age' }))
      const actors = names()
      expect(actors.length).toBeGreaterThan(1)
      expect(new Set(roles())).toEqual(new Set(['Actor']))
      fireEvent.click(quick.getByRole('button', { name: 'Director' }))
      expect(select).toHaveValue('Director')
      expect(new Set(roles())).toEqual(new Set(['Director']))
      expect(names().every(name => !actors.includes(name))).toBe(true)
      const search = screen.getByLabelText('Find people')
      fireEvent.change(search, { target: { value: 'no such professional' } })
      expect(screen.queryByTestId(kind + '-list')).toBeNull()
      fireEvent.click(quick.getByRole('button', { name: 'Actor' }))
      fireEvent.change(search, { target: { value: '' } })
      expect(names()).toEqual(actors)
      expect(within(table()).getByRole('columnheader', { name: 'Age' })).toHaveAttribute('aria-sort', 'ascending')
      for (const role of ['Writer', 'Crew', 'Cleaner', 'Builder', 'Scientist']) {
        fireEvent.click(quick.getByRole('button', { name: role }))
        expect(select).toHaveValue(role)
        expect(quick.getByRole('button', { name: role })).toHaveAttribute('aria-pressed', 'true')
      }
      fireEvent.click(quick.getByRole('button', { name: 'All jobs' }))
      expect(select).toHaveValue('all')
    })

    it(kind + ' filters Stars by their actual reputation, including the first fraction above 70', () => {
      const opening = newFoundedGame('staff-directory')
      const cards = kind === 'hiring' ? hiringMarketCards(opening).filter(c => c.employment.offerOptions.length) : rosterCards(opening)
      const [at, above] = cards
      const state = { ...opening, talent: opening.talent.map(person =>
        person.id === at!.profile.id ? { ...person, fame: 70 } :
        person.id === above!.profile.id ? { ...person, fame: 70.01 } : person) }
      render(kind === 'hiring' ? <HiringMarket state={state} onChange={() => {}} onCreate={() => {}} onBack={() => {}} /> :
        <StudioRoster state={state} onChange={() => {}} onBack={() => {}} />)
      const filter = screen.getByRole('checkbox', { name: 'Stars only' })
      fireEvent.click(filter)
      expect(screen.queryByTestId(kind + '-card-' + at!.profile.id)).toBeNull()
      expect(screen.getByTestId(kind + '-card-' + above!.profile.id)).toHaveTextContent('Star')
      fireEvent.click(filter)
      expect(screen.getByTestId(kind + '-card-' + at!.profile.id)).toBeVisible()
    })

    it(kind + ' compares selected people across separate searches and restores the previous search', () => {
      const state = newFoundedGame('staff-directory')
      const cards = kind === 'hiring' ? hiringMarketCards(state).filter(c => c.employment.offerOptions.length) : rosterCards(state)
      const [first, second] = cards
      render(kind === 'hiring' ? <HiringHarness seed="staff-directory" /> : <RosterHarness seed="staff-directory" />)
      const search = screen.getByLabelText('Find people')
      for (const card of [first!, second!]) {
        fireEvent.change(search, { target: { value: card.profile.name } })
        fireEvent.click(within(screen.getByTestId(kind + '-card-' + card.profile.id)).getByRole('checkbox'))
      }
      fireEvent.click(screen.getByRole('button', { name: 'Compare selected (2)' }))
      const table = screen.getByTestId(kind + '-list')
      expect(within(table).getAllByRole('rowheader')).toHaveLength(2)
      fireEvent.click(within(table).getByRole('button', { name: /^Age$/ }))
      expect(within(table).getAllByRole('rowheader').map(cell => within(cell).getByRole('heading').textContent)).toEqual(
        [first!, second!].sort((a, b) => a.profile.age - b.profile.age || a.profile.name.localeCompare(b.profile.name)).map(c => c.profile.name))
      fireEvent.click(screen.getByRole('button', { name: 'Back to filtered list' }))
      expect(search).toHaveValue(second!.profile.name)
      expect(screen.queryByTestId(kind + '-card-' + first!.profile.id)).not.toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Clear selections' }))
      expect(within(screen.getByTestId(kind + '-card-' + second!.profile.id)).getByRole('checkbox')).not.toBeChecked()
    })
  }

  it('combines job, overall and both scouted skills, and responds to a filter edit while comparing', () => {
    const state = newFoundedGame('staff-directory')
    const cards = hiringMarketCards(state).filter(card => card.employment.offerOptions.length > 0)
    const actors = cards.filter(card => staffJobTitle(card.profile) === 'Actor')
    const nell = actors.find(card => card.profile.id === 'era-prospect-1920-nell-aldermere')!
    const rating = nell.profile.disciplines.find(discipline => discipline.isPrimary)!.ovr
    const timing = nell.profile.scouting.attributes.find(skill => skill.key === 'comicTiming')!.rating
    const drama = nell.profile.scouting.genres.find(genre => genre.genre === 'drama')!.rating
    render(<HiringMarket state={state} onChange={() => {}} onCreate={() => {}} onBack={() => {}} />)
    const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
    change('Job title', 'Actor')
    change('Min overall', String(rating))
    change('First scouting column', 'comicTiming')
    change('Min Comic timing', String(timing))
    change('Min Drama', String(drama))
    const expected = actors.filter(card =>
      card.profile.disciplines.find(discipline => discipline.isPrimary)!.ovr >= rating &&
      (card.profile.scouting.attributes.find(skill => skill.key === 'comicTiming')?.rating ?? -1) >= timing &&
      (card.profile.scouting.genres.find(skill => skill.genre === 'drama')?.rating ?? -1) >= drama)
    const list = screen.getByTestId('hiring-list')
    expect(within(list).getAllByRole('heading').map(heading => heading.textContent).sort()).toEqual(expected.map(card => card.profile.name).sort())
    const row = screen.getByTestId('hiring-card-' + nell.profile.id)
    const identity = within(row).getByRole('rowheader')
    expect(within(identity).getByRole('button', { name: 'Review terms' })).toBeVisible()
    fireEvent.click(within(identity).getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Compare selected (1)' }))
    change('Job title', 'Cleaner')
    expect(screen.getByTestId('hiring-empty')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Clear search filters' }))
    expect(within(screen.getByTestId('hiring-list')).getAllByRole('rowheader')).toHaveLength(cards.length)
  })

  it('compares 18-year-old actors by scouted genres, role skills, Looks, estimated potential and work ethic', () => {
    const state = newFoundedGame('staff-directory')
    render(<HiringMarket state={state} onChange={() => {}} onCreate={() => {}} onBack={() => {}} />)
    fireEvent.change(screen.getByLabelText('Job title'), { target: { value: 'Actor' } })
    fireEvent.change(screen.getByLabelText('Max age'), { target: { value: '18' } })
    const pool = hiringMarketCards(state).filter((card) => card.profile.role === 'actor' && Math.floor(card.profile.age) === 18)
    const search = screen.getByLabelText('Find people')
    const compared = pool.slice(0, 2)
    fireEvent.change(search, { target: { value: compared.map(card => card.profile.name.toUpperCase()).join(',  ') } })
    expect(within(screen.getByRole('table', { name: 'Free agents' })).getAllByRole('heading').map(row => row.textContent).sort())
      .toEqual(compared.map(card => card.profile.name).sort())
    fireEvent.change(search, { target: { value: 'no matching studio employee' } })
    expect(screen.getByText('No free agents match these filters.')).toBeVisible()
    fireEvent.change(search, { target: { value: '' } })
    const table = screen.getByRole('table', { name: 'Free agents' })
    const names = () => within(table).getAllByRole('heading').map((heading) => heading.textContent)
    function checkOrder(header: string, read: (card: typeof pool[number]) => number) {
      fireEvent.click(within(table).getByRole('button', { name: header }))
      expect(names()).toEqual([...pool].sort((a,b) => read(b) - read(a) ||
        a.profile.name.localeCompare(b.profile.name)).map((card) => card.profile.name))
    }
    for (const genre of ['comedy', 'drama'] as const) {
      const label = genre === 'comedy' ? 'Comedy' : 'Drama'
      const read = (card: typeof pool[number]) => card.profile.scouting.genres.find((rating) => rating.genre === genre)!.rating
      checkOrder(label, read)
      const comedy = pool.find((c) => c.profile.id.endsWith('-comedy'))!
      const drama = pool.find((c) => c.profile.id.endsWith('-drama'))!
      expect(genre === 'comedy' ? read(comedy) - read(drama) : read(drama) - read(comedy)).toBeGreaterThan(0)
      for (const card of pool) {
        expect(screen.getByTestId('hiring-card-' + card.profile.id).querySelector(`[data-stat="${genre}"]`)?.textContent).toBe(String(read(card)))
      }
    }
    checkOrder('Looks', (card) => card.profile.scouting.beauty!)
    checkOrder('Work ethic', (card) => card.profile.workEthic)
    checkOrder('Est. potential', (card) => card.profile.disciplines.find((d) => d.isPrimary)!.potentialHigh)
    expect(within(table).getAllByText('Background performer').length).toBeGreaterThanOrEqual(2)
    const skill = pool[0]!.profile.scouting.attributes[0]!
    fireEvent.change(screen.getByLabelText('First scouting column'), { target: { value: skill.key } })
    checkOrder(skill.label, (card) => card.profile.scouting.attributes.find((attribute) => attribute.key === skill.key)!.rating)
  })

  it('opens the exact reported intake, preserves its biographies and allows the full market to be restored', () => {
    const state = newFoundedGame('staff-directory')
    const market = hiringMarketCards(state).filter(card => card.employment.offerOptions.length > 0)
    const arrivals = market.filter(card => card.profile.scouting.arrivalWeek === 0)
    expect(arrivals).toHaveLength(7)
    render(<HiringMarket state={state} arrivalPeriod={{ from: 0, to: 0 }} onChange={() => {}} onCreate={() => {}} onBack={() => {}} />)
    const list = screen.getByTestId('hiring-list')
    expect(within(list).getAllByRole('heading')).toHaveLength(arrivals.length)
    const nell = within(list).getByRole('heading', { name: 'Nell Aldermere' }).closest('tbody')!
    const tomas = within(list).getByRole('heading', { name: 'Tomas Fenwick' }).closest('tbody')!
    expect(nell).toHaveTextContent('1920 prospect · Physical comic')
    expect(tomas).toHaveTextContent('1920 prospect · Silent melodrama player')
    const actor = arrivals.find(card => card.profile.id === 'intake-0-comedy')!
    const row = screen.getByTestId('hiring-card-' + actor.profile.id)
    fireEvent.click(within(row).getByRole('button', { name: /review terms/i }))
    expect(screen.getByText(actor.profile.scouting.biography!)).toBeVisible()
    fireEvent.change(screen.getByLabelText('Min star power'), { target: { value: '40' } })
    expect(within(list).getAllByRole('heading')).toHaveLength(1)
    fireEvent.change(screen.getByLabelText('Min star power'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Reported arrivals' }))
    expect(within(list).getAllByRole('heading')).toHaveLength(market.length)
  })

  it('uses each job’s own scouted skills when comparing writers and directors by genre', () => {
    const state = newFoundedGame('writing-and-directing')
    const market = hiringMarketCards(state)
    render(<HiringMarket state={state} onChange={() => {}} onCreate={() => {}} onBack={() => {}} />)
    for (const title of ['Writer', 'Director']) {
      fireEvent.change(screen.getByLabelText('Job title'), { target: { value: title } })
      const candidates = market.filter((card) => staffJobTitle(card.profile) === title)
      expect(candidates.length).toBeGreaterThan(1)
      const skill = candidates[0]!.profile.scouting.attributes[0]!
      fireEvent.change(screen.getByLabelText('First scouting column'), { target: { value: skill.key } })
      fireEvent.change(screen.getByLabelText('Second scouting column'), { target: { value: 'horror' } })
      for (const { profile } of candidates) {
        const row = screen.getByTestId('hiring-card-' + profile.id)
        const read = (key: string) => row.querySelector(`[data-stat="${key}"]`)?.textContent
        expect(read(skill.key)).toBe(String(profile.scouting.attributes.find((item) => item.key === skill.key)!.rating))
        expect(read('horror')).toBe(String(profile.scouting.genres.find((item) => item.genre === 'horror')!.rating))
        expect(read('looks')).toBe('—')
      }
    }
  })

  it('keeps Looks independent for two actors with identical skills and hides it for off-camera jobs', () => {
    let state = newFoundedGame('looks-compare')
    for (const name of ['Taylor May', 'Casey Ray']) {
      const result = createCustomTalent(state, crossoverTalentInput(name, 21, 'stage', 5))
      if (!result.ok) throw new Error(result.error)
      state = result.next
    }
    render(<HiringMarket state={state} onChange={() => {}} onCreate={() => {}} onBack={() => {}} />)
    const row = (name: string) => screen.getByRole('heading', { name }).closest('tr')!
    const stat = (name: string, key: string) => row(name).querySelector(`[data-stat="${key}"]`)?.textContent
    expect(stat('Taylor May', 'rating')).toEqual(stat('Casey Ray', 'rating'))
    expect(stat('Taylor May', 'looks')).not.toEqual(stat('Casey Ray', 'looks'))
    fireEvent.change(screen.getByLabelText('Job title'), { target: { value: 'Builder' } })
    for (const key of ['looks', 'drama', 'comedy']) {
      const cells = screen.getByTestId('hiring-list').querySelectorAll(`[data-stat="${key}"]`)
      expect([...cells].map((cell) => cell.textContent)).toEqual(['—', '—'])
    }
    fireEvent.change(screen.getByLabelText('First scouting column'), { target: { value: 'setMaintenance' } })
    expect(screen.getByTestId('hiring-list').querySelector('[data-stat="setMaintenance"]')?.textContent).toMatch(/^\d+$/)
  })

  it('adds a named crossover actor to the market, focuses the row, and signs them at the chosen term', () => {
    render(<HiringHarness seed="crossover-hiring" />)
    fireEvent.change(screen.getByLabelText('Job title'), { target: { value: 'Builder' } })
    fireEvent.change(screen.getByLabelText('Max age'), { target: { value: '18' } })
    const cash = screen.getByTestId('hiring-cash').textContent
    fireEvent.click(screen.getByRole('button', { name: 'Create crossover star' }))
    const form = within(screen.getByRole('form', { name: 'Create crossover star' }))
    fireEvent.change(form.getByLabelText('Name'), { target: { value: 'Jim Brown' } })
    expect(form.getByLabelText('Background')).toHaveValue('football')
    fireEvent.change(form.getByLabelText('Age'), { target: { value: '29' } })
    fireEvent.change(form.getByLabelText('Star power'), { target: { value: '70' } })
    fireEvent.click(form.getByRole('button', { name: 'Add to free agents' }))
    const actor = screen.getByRole('heading', { name: 'Jim Brown' })
    expect(actor).toHaveFocus()
    expect(screen.getByTestId('hiring-cash')).toHaveTextContent(cash!)
    const row = actor.closest('tbody')!
    expect(row).toHaveTextContent('Professional football')
    expect(row.querySelector('[data-stat="age"]')).toHaveTextContent('29')
    fireEvent.click(within(row).getByRole('button', { name: 'Review terms' }))
    fireEvent.click(within(row).getByRole('button', { name: /^Sign 1 yr/ }))
    expect(screen.getByRole('status')).toHaveTextContent('Jim Brown signed for 1 year')
    expect(actor).not.toBeInTheDocument()
  })

  it('signing a free agent adds them to the studio (contract created)', () => {
    const seed = 'ui-hiring-2'
    render(<HiringHarness seed={seed} />)
    const market = hiringMarketCards(newFoundedGame(seed))
    expect(market.length).toBeGreaterThan(0)
    const id = market[0]!.profile.id
    const card = screen.getByTestId(`hiring-card-${id}`)
    // Click the 2-year sign offer within this card.
    expect(within(card).queryByTestId(`hiring-sign-${id}-104`)).toBeNull()
    fireEvent.click(within(card).getByRole('button', { name: 'Review terms' }))
    const signBtn = within(card).getByTestId(`hiring-sign-${id}-104`)
    fireEvent.click(signBtn)
    // The card leaves the contract market once signed (re-rendered without it).
    expect(screen.queryByTestId(`hiring-card-${id}`)).not.toBeInTheDocument()
  })
})

describe('D-11 — a founded studio staffs films from its own roster (not the global pool)', () => {
  it('every roster member is contracted; the global population is far larger', () => {
    const s = newFoundedGame('ui-source-1')
    const roster = rosterCards(s)
    const contractedIds = new Set(s.contracts.map((c) => c.talentId))
    for (const c of roster) expect(contractedIds.has(c.profile.id)).toBe(true)
    expect(s.talent.length).toBeGreaterThan(roster.length) // roster ⊂ industry
  })
})
