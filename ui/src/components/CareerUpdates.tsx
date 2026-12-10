import { useState } from 'react'
import type { GameState } from '../engine/adapter.ts'
import { careerNews } from '../engine/careerDates.ts'

export function CareerUpdates({ state, onOpenProfile }: { state: GameState; onOpenProfile: (id: string) => void }) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const news = careerNews(state)
  const alumni = new Set(state.careerLifecycle.records.filter(row => row.retiredWeek !== null).map(row => row.personId))
  if (!news.length && !alumni.size) return null
  const names = open ? new Map(state.talent.map(person => [person.id, person.name])) : new Map<string,string>()
  const matches = open ? [...alumni].filter(id => names.get(id)?.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a,b) => names.get(a)!.localeCompare(names.get(b)!) || a.localeCompare(b)) : []
  return <details className="card" data-testid="hiring-career-news" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Career updates ({news.length}) · Alumni ({alumni.size})</summary>
    {open && <>
      {news.length > 0 && <ul aria-label="Recent career updates">{news.map(row => <li key={row.cause + row.talentId + row.reason}>
        <button type="button" className="ghost" onClick={() => onOpenProfile(row.talentId)}>{names.get(row.talentId) ?? row.talentId}</button> · {row.reason}
      </li>)}</ul>}
      {alumni.size > 0 && <>
        <p className="hint">Alumni have retired from at least one profession. Some continue in another role.</p>
        <label>Find alumni <input type="search" value={search} onChange={event => setSearch(event.target.value)} /></label>
        <ul aria-label="Alumni">{matches.slice(0, 8).map(id => <li key={id}>
          <button type="button" className="ghost" onClick={() => onOpenProfile(id)}>{names.get(id)}</button>
        </li>)}</ul>
        {matches.length === 0 && <p>No alumni match this name.</p>}
        {matches.length > 8 && <p>Showing 8 of {matches.length} alumni. Refine the name to see more.</p>}
      </>}
    </>}
  </details>
}
