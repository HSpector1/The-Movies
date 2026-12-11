// Shared comparison columns and controls for the studio roster and hiring market.
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { GENRE_ORDER, offerObligation, starTitle, staffJobTitle, STAFF_JOB_TITLES, type EmploymentCard } from '../engine/adapter.ts'
import { genreLabel } from '../content.ts'
import type { EmployeeDevelopment } from '../engine/adapter.ts'
import { ageYears, moneyExact, starPower } from '../format.ts'

type ListKind = 'roster' | 'market' | 'freelance'
export type JobFilter = 'all' | typeof STAFF_JOB_TITLES[number]
export type SortKey = 'name' | 'job' | 'age' | 'ovr' | 'salary' | 'bonus' | 'starPower' | 'potential' | 'workEthic' | 'contractValue' | 'specialty' | 'firstScout' | 'secondScout' | 'looks' | 'growth' | 'credits' | 'remaining' | 'assignment'

const SORT_LABELS: Record<SortKey, string> = {
  name: 'Name', job: 'Job title', age: 'Age', ovr: 'Overall (role rating)', salary: 'Pay', bonus: 'Signing bonus',
  starPower: 'Star power', potential: 'Potential', workEthic: 'Work ethic',
  contractValue: 'Contract value', specialty: 'Highest discipline rating',
  growth: 'Recorded OVR change', credits: 'Primary-role credits', remaining: 'Weeks left', assignment: 'Assignment',
  looks: 'Looks', firstScout: 'First scouting rating', secondScout: 'Second scouting rating',
}

export function referenceOffer(card: EmploymentCard) {
  return card.employment.offerOptions.find((offer) => offer.termWeeks === 52)
}

function payForList(card: EmploymentCard, kind: ListKind) {
  if (kind === 'roster') return card.employment.contract?.weeklySalary
  if (kind === 'freelance') return card.employment.freelancerFee ?? undefined
  const offer = referenceOffer(card)
  return offer && offerObligation(offer).weeklySalary
}

export type ScoutingColumn = { key: string; label: string }
export function scoutingValue(card: EmploymentCard, key: string) {
  const { scouting } = card.profile
  return scouting.genres.find((item) => item.genre === key)?.rating ??
    scouting.attributes.find((item) => item.key === key)?.rating
}

export function useScoutingColumns(cards: readonly EmploymentCard[], onFilterChange?: () => void) {
  const skills = useMemo(() => {
    const available = new Map<string, string>()
    for (const card of cards) for (const skill of card.profile.scouting.attributes) available.set(skill.key, skill.label)
    return [...available].map(([key, label]) => ({ key, label })).sort((a, b) => a.label.localeCompare(b.label))
  }, [cards])
  const genres = GENRE_ORDER.map(genre => ({ key: genre, label: genreLabel(genre) }))
  const [columns, setColumns] = useState<readonly [ScoutingColumn, ScoutingColumn]>([
    { key: 'comedy', label: 'Comedy' }, { key: 'drama', label: 'Drama' },
  ])
  const [minimums, setMinimums] = useState(['', ''])
  const controls = <div className="staff-controls scouting-controls">
    {columns.map((column, index) => <div key={index} className="scouting-pair">
      <label>{index === 0 ? 'Compare' : 'With'}
        <select aria-label={index === 0 ? 'First scouting column' : 'Second scouting column'} value={column.key} onChange={event => {
          const selected = [...genres, ...skills].find(option => option.key === event.target.value)
          if (!selected) return
          setColumns(index === 0 ? [selected, columns[1]] : [columns[0], selected])
          if (minimums[index]) onFilterChange?.()
        }}>
          {([['Genre aptitude', genres], ['Role skills', skills]] as const).map(([group, options]) =>
            <optgroup key={group} label={group}>{options.map(option => <option key={option.key} value={option.key}
              disabled={option.key === columns[1-index]?.key}>{option.label}</option>)}</optgroup>)}
        </select>
      </label>
      <label>Min
        <input type="number" min={1} max={99} aria-label={'Min ' + column.label}
          placeholder="Any" value={minimums[index]} onChange={event => {
            const value = event.target.value
            setMinimums(current => current.map((old, i) => i === index ? value : old))
            onFilterChange?.()
          }} />
      </label>
    </div>)}
    <span className="hint">Genre and skill ratings 1–99 · — outside this job</span>
  </div>
  function matches(card: EmploymentCard) {
    return columns.every((column, index) => {
      if (!minimums[index]) return true
      const rating = scoutingValue(card, column.key)
      return rating !== undefined && rating >= Number(minimums[index])
    })
  }
  return { columns, controls, matches, filtered: minimums.some(Boolean), reset: () => setMinimums(['', '']) }
}

function sortValue(card: EmploymentCard, key: SortKey, kind: ListKind, scoutColumns?: readonly ScoutingColumn[], development?: ReadonlyMap<string, EmployeeDevelopment>, assignment?: ReadonlyMap<string, { assignment: string }>) {
  const { profile } = card
  const primary = profile.disciplines.find((d) => d.isPrimary)
  switch (key) {
    case 'growth': {
      const report = development?.get(profile.id)
      return report?.recorded && !report.operational ? report.change : undefined
    }
    case 'credits': {
      const report = development?.get(profile.id)
      return report && !report.operational && (report.credits > 0 || !report.incomplete) ? report.credits : undefined
    }
    case 'remaining': return card.employment.contract?.remainingWeeks
    case 'assignment': return assignment?.get(profile.id)?.assignment
    case 'name': return profile.name
    case 'job': return staffJobTitle(profile)
    case 'age': return Math.floor(profile.age)
    case 'firstScout': return scoutingValue(card, scoutColumns?.[0]?.key ?? '')
    case 'secondScout': return scoutingValue(card, scoutColumns?.[1]?.key ?? '')
    case 'looks': return profile.scouting.beauty ?? undefined
    case 'ovr': return primary?.ovr
    case 'salary': return payForList(card, kind)
    case 'bonus': return referenceOffer(card)?.signingBonus
    case 'starPower': return profile.fame
    case 'potential': return primary?.potentialHigh
    case 'workEthic': return profile.workEthic
    case 'specialty': return Math.max(...profile.disciplines.map((d) => d.ovr))
    case 'contractValue': {
      if (kind === 'freelance') return card.employment.freelancerFee ?? undefined
      const offer = referenceOffer(card)
      return offer === undefined ? undefined : offerObligation(offer).total
    }
  }
}

export function useStaffDirectory(kind: 'roster' | 'market', initialJob: JobFilter | undefined, cards: readonly EmploymentCard[], onFilterChange: () => void, development?: ReadonlyMap<string, EmployeeDevelopment>, assignment?: ReadonlyMap<string, { assignment: string }>) {
  const scouting = useScoutingColumns(cards, onFilterChange)
  const scoutColumns = scouting.columns
  const [job, setJob] = useState<JobFilter>(initialJob ?? 'all')
  const [minOverall, setMinOverall] = useState('')
  const [search, setSearch] = useState('')
  const [maxAge, setMaxAge] = useState('')
  const [minStar, setMinStar] = useState('')
  const [starsOnly, setStarsOnly] = useState(false)
  const [sort, setSort] = useState<SortKey>(kind === 'roster' ? 'name' : 'ovr')
  const [ascending, setAscending] = useState(kind === 'roster')
  const listId = kind === 'roster' ? 'roster' : 'hiring'

  const names = search.toLowerCase().split(',').map(name => name.trim()).filter(Boolean)
  function list(cards: EmploymentCard[], listKind: ListKind = kind, applyFilters = true) {
    const filtered = !applyFilters ? [...cards] : cards.filter(card => {
      const { profile } = card
      return scouting.matches(card) &&
        (!minOverall || (profile.disciplines.find(d => d.isPrimary)?.ovr ?? -1) >= Number(minOverall)) &&
        (!names.length || names.some(name => profile.name.toLowerCase().includes(name))) &&
        (job === 'all' || staffJobTitle(profile) === job) && (!maxAge || Math.floor(profile.age) <= Number(maxAge)) &&
        (!minStar || Math.round(profile.fame) >= Number(minStar)) && (!starsOnly || starTitle(profile.fame) === 'Star')
    })
    return filtered.sort((a, b) => {
      const av = sortValue(a, sort, listKind, scoutColumns, development, assignment)
      const bv = sortValue(b, sort, listKind, scoutColumns, development, assignment)
      if (av === undefined && bv !== undefined) return 1
      if (bv === undefined && av !== undefined) return -1
      const result = typeof av === 'number' && typeof bv === 'number'
        ? av - bv : String(av).localeCompare(String(bv))
      return (ascending ? result : -result) || a.profile.name.localeCompare(b.profile.name)
    })
  }

  function orderBy(key: SortKey) {
    if (sort === key) {
      setAscending(!ascending)
    } else {
      setSort(key)
      setAscending(['name', 'job', 'age', 'salary', 'bonus'].includes(key))
    }
  }

  const filtered = Boolean(names.length || job !== 'all' || maxAge || minStar || minOverall || starsOnly || scouting.filtered)
  const controls = (
    <div className="staff-controls">
      <div role="group" aria-label="Quick job filters" className="btn-row staff-job-shortcuts">
        {(['all', ...STAFF_JOB_TITLES] as const).map(role => <button type="button" key={role}
          className={job === role ? 'primary' : 'ghost'} aria-pressed={job === role}
          onClick={() => { setJob(role); onFilterChange() }}>{role === 'all' ? 'All jobs' : role}</button>)}
      </div>
      <div className="staff-controls" onChange={onFilterChange}>
        <label>Find people
          <input type="search" placeholder="Names, separated by commas" value={search} onChange={event => setSearch(event.target.value)} />
        </label>
        <label>Job title
          <select data-testid={listId + '-filter-profession'} value={job} onChange={(e) => setJob(e.target.value as JobFilter)}>
            <option value="all">All jobs</option>
            {STAFF_JOB_TITLES.map((title) => <option key={title}>{title}</option>)}
          </select>
        </label>
        <label>Min overall
          <input type="number" min={0} max={99} placeholder="Any" value={minOverall} onChange={event => setMinOverall(event.target.value)} />
        </label>
        <label>Max age
          <input type="number" min={18} max={120} placeholder="Any" value={maxAge} onChange={(event) => setMaxAge(event.target.value)} />
        </label>
        <label>Min star power
          <input type="number" min={0} max={100} placeholder="Any" value={minStar} onChange={(event) => setMinStar(event.target.value)} />
        </label>
        <label className="row"><input type="checkbox" checked={starsOnly} onChange={event => setStarsOnly(event.target.checked)} /> Stars only</label>
      </div>
      <label>Sort by
        <select data-testid={listId + '-sort'} value={sort} onChange={(e) => {
          const key = e.target.value as SortKey
          orderBy(key)
        }}>
          {(Object.keys(SORT_LABELS) as SortKey[]).filter((k) => kind === 'market' ? !['growth', 'credits', 'remaining', 'assignment'].includes(k) : !['contractValue', 'bonus'].includes(k)).map((k) => (
            <option key={k} value={k}>{k === 'firstScout' ? scoutColumns[0].label : k === 'secondScout' ? scoutColumns[1].label : SORT_LABELS[k]}</option>
          ))}
        </select>
      </label>
      <button type="button" onClick={() => setAscending(!ascending)} aria-label={ascending ? 'Sort descending' : 'Sort ascending'}>
        {ascending ? '↑ Ascending' : '↓ Descending'}
      </button>
      {filtered && <button type="button" onClick={() => { resetFilters(); onFilterChange() }}>Clear search filters</button>}
    </div>
  )
  function resetFilters() {
    setMinOverall('')
    scouting.reset()
    setJob('all')
    setSearch('')
    setMaxAge('')
    setMinStar('')
    setStarsOnly(false)
  }
  return { job, filtered, scouting, controls, list, sort, ascending, orderBy, resetFilters }
}

/** Picks use current person IDs, so sorting, identical names, and a hire or release are safe. */
export function useStaffPicks(available: readonly EmploymentCard[]) {
  const [ids, setIds] = useState<ReadonlySet<string>>(new Set())
  const [comparing, setComparing] = useState(false)
  const picked = available.filter(card => ids.has(card.profile.id))
  const active = comparing && picked.length > 0
  function checkbox(card: EmploymentCard) {
    const id = card.profile.id
    return <input type="checkbox" className="staff-pick" checked={ids.has(id)}
      aria-label={'Select ' + card.profile.name + ' for comparison'} onChange={event => {
        const selected = event.target.checked
        if (!selected && picked.length === 1) setComparing(false)
        setIds(previous => {
          const next = new Set(previous)
          if (selected) next.add(id)
          else next.delete(id)
          return next
        })
      }} />
  }
  const controls = picked.length > 0 && <div className="row staff-pick-actions">
    <button type="button" aria-pressed={active} onClick={() => setComparing(!active)}>
      {active ? 'Back to filtered list' : 'Compare selected (' + picked.length + ')'}</button>
    <button type="button" className="linkish" onClick={() => { setIds(new Set()); setComparing(false) }}>Clear selections</button>
  </div>
  return { active, picked, checkbox, controls, browse: () => setComparing(false) }
}

export function StaffDuties({ card }: { card: EmploymentCard }) {
  const title = staffJobTitle(card.profile)
  if (title === 'Cleaner') return <p className="hint">Each week, this cleaner maintains an idle set that is still fit for shooting.</p>
  if (title === 'Builder') return <p className="hint">This Builder restores idle sets that are too damaged for shooting. Assign them to a construction site to open a new facility earlier.</p>
  return null
}

export function StaffComparison({ card, kind, name, action, sort }: {
  card: EmploymentCard
  kind: 'freelance' | 'roster'
  name: ReactNode
  sort: SortKey
  action?: ReactNode
}) {
  const { profile, employment } = card
  const primary = profile.disciplines.find((d) => d.isPrimary)
  const pay = payForList(card, kind)
  const title = staffJobTitle(profile)
  const assignment = profile.engagedIn ?? (
    title === 'Cleaner' || title === 'Builder' ? 'Set upkeep' : profile.available ? 'Available' : 'Unavailable'
  )
  const showSortedStat = ['starPower', 'potential', 'workEthic', 'contractValue', 'specialty', 'looks'].includes(sort)
  const sortedValue = sortValue(card, sort, kind)
  const payLabel = kind === 'freelance' ? 'One-film fee' : 'Weekly pay'
  return (
    <div className="staff-comparison">
      <div className="staff-identity">{name}<span>{title}</span></div>
      <div><small>Age</small><strong>{ageYears(profile.age)}</strong></div>
      <div><small>{primary?.label ?? 'Role'} OVR</small><strong>{primary?.ovr ?? '—'}</strong><small>{primary?.tier}</small></div>
      <div><small>{payLabel}</small><strong data-testid={kind === 'freelance' ? 'freelancer-fee-' + profile.id : undefined}>{pay === undefined ? '—' : moneyExact(pay)}</strong>
      </div>
      <div className="staff-status"><small>{kind === 'roster' ? 'Assignment' : 'Work ethic'}</small>
        <span>{kind === 'roster' ? assignment : profile.workEthicLabel}</span>
        {kind === 'freelance' && <small>Star power {starPower(profile.fame)}</small>}
        {showSortedStat && typeof sortedValue === 'number' && (
          <small>{SORT_LABELS[sort]} {sort === 'contractValue' ? moneyExact(sortedValue) : Math.round(sortedValue)}</small>
        )}
        {kind === 'roster' && employment.contract?.renewalOpen && <small>Renewal open</small>}
      </div>
      {action}
    </div>
  )
}
