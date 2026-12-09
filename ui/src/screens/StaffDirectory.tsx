// Shared comparison columns and controls for the studio roster and hiring market.
import { useState } from 'react'
import type { ReactNode } from 'react'
import { offerObligation, staffJobTitle, STAFF_JOB_TITLES, type EmploymentCard } from '../engine/adapter.ts'
import { ageYears, moneyExact, starPower } from '../format.ts'

type ListKind = 'roster' | 'market' | 'freelance'
export type JobFilter = 'all' | typeof STAFF_JOB_TITLES[number]
export type SortKey = 'name' | 'job' | 'age' | 'ovr' | 'salary' | 'bonus' | 'starPower' | 'potential' | 'workEthic' | 'contractValue' | 'specialty' | 'firstScout' | 'secondScout' | 'looks'

const SORT_LABELS: Record<SortKey, string> = {
  name: 'Name', job: 'Job title', age: 'Age', ovr: 'Role rating', salary: 'Pay', bonus: 'Signing bonus',
  starPower: 'Star power', potential: 'Potential', workEthic: 'Work ethic',
  contractValue: 'Contract value', specialty: 'Highest discipline rating',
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

function sortValue(card: EmploymentCard, key: SortKey, kind: ListKind, scoutColumns?: readonly ScoutingColumn[]) {
  const { profile } = card
  const primary = profile.disciplines.find((d) => d.isPrimary)
  switch (key) {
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

export function useStaffDirectory(kind: 'roster' | 'market', initialJob: JobFilter = 'all', scoutColumns?: readonly ScoutingColumn[]) {
  const [job, setJob] = useState(initialJob)
  const [maxAge, setMaxAge] = useState('')
  const [minStar, setMinStar] = useState('')
  const [sort, setSort] = useState<SortKey>(kind === 'roster' ? 'name' : 'ovr')
  const [ascending, setAscending] = useState(kind === 'roster')
  const listId = kind === 'roster' ? 'roster' : 'hiring'

  function list(cards: EmploymentCard[], listKind: ListKind = kind) {
    const filtered = cards.filter(({ profile }) =>
      (job === 'all' || staffJobTitle(profile) === job) && (!maxAge || Math.floor(profile.age) <= Number(maxAge)) &&
      (!minStar || Math.round(profile.fame) >= Number(minStar)))
    return filtered.sort((a, b) => {
      const av = sortValue(a, sort, listKind, scoutColumns)
      const bv = sortValue(b, sort, listKind, scoutColumns)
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

  const controls = (
    <div className="staff-controls">
      <label>Job title
        <select data-testid={listId + '-filter-profession'} value={job} onChange={(e) => setJob(e.target.value as JobFilter)}>
          <option value="all">All jobs</option>
          {STAFF_JOB_TITLES.map((title) => <option key={title}>{title}</option>)}
        </select>
      </label>
      {kind === 'market' && <label>Max age
        <input type="number" min={18} max={120} placeholder="Any" value={maxAge} onChange={(event) => setMaxAge(event.target.value)} />
      </label>}
      {kind === 'market' && <label>Min star power
        <input type="number" min={0} max={100} placeholder="Any" value={minStar} onChange={(event) => setMinStar(event.target.value)} />
      </label>}
      <label>Sort by
        <select data-testid={listId + '-sort'} value={sort} onChange={(e) => {
          const key = e.target.value as SortKey
          orderBy(key)
        }}>
          {(Object.keys(SORT_LABELS) as SortKey[]).filter((k) => kind === 'market' || !['contractValue', 'bonus', 'firstScout', 'secondScout'].includes(k)).map((k) => (
            <option key={k} value={k}>{k === 'firstScout' ? scoutColumns?.[0]?.label : k === 'secondScout' ? scoutColumns?.[1]?.label : SORT_LABELS[k]}</option>
          ))}
        </select>
      </label>
      <button type="button" onClick={() => setAscending(!ascending)} aria-label={ascending ? 'Sort descending' : 'Sort ascending'}>
        {ascending ? '↑ Ascending' : '↓ Descending'}
      </button>
    </div>
  )
  function resetFilters() {
    setJob('all')
    setMaxAge('')
    setMinStar('')
  }
  return { job, maxAge, minStar, controls, list, sort, ascending, orderBy, resetFilters }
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
