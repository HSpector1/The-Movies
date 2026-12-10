import { useMemo } from 'react'
import { campaignDate, type GameState } from '../engine/adapter.ts'
import { technologyHistory } from '../engine/laboratory.ts'

export function TechnologyHistory({ state }: { state: GameState }) {
  const history = useMemo(() => technologyHistory(state), [state])
  if (history.length === 0) return null
  return <details className="card stack">
    <summary>Technology history</summary>
    <table className="data" aria-label="Technology history">
      <thead><tr><th scope="col">Campaign date</th><th scope="col">Event</th></tr></thead>
      <tbody>{history.map(row => <tr key={row.id}>
        <th scope="row">{campaignDate(row.week).label}</th><td>{row.label}</td>
      </tr>)}</tbody>
    </table>
  </details>
}
