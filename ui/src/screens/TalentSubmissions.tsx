import { useState } from 'react'
import { genreLabel } from '../content.ts'
import { CAST_SLOTS, type CastSlot, type TalentSubmissionAction, type talentSubmissionsBoard } from '../engine/adapter.ts'

type Board = ReturnType<typeof talentSubmissionsBoard>
type Submission = Board['submissions'][number]
const parts: Record<CastSlot, string> = { lead: 'Lead', antagonist: 'Antagonist', support: 'Supporting' }
const requestStatus: Record<Board['requests'][number]['status'], string> = {
  searching: 'Searching', recommended: 'Recommendation received', unavailable: 'Search ended before a recommendation', noMatch: 'No additional available performer to recommend',
}

export function TalentSubmissions({ board, onAction, onReview, compareOnly, onCompare }: {
  board: Board
  onAction: (action: TalentSubmissionAction) => void
  onReview: (id: string) => void
  compareOnly: boolean
  onCompare: (checked: boolean) => void
}) {
  const [projectId, setProject] = useState('')
  const [slot, setSlot] = useState<CastSlot>('lead')
  const [dismissing, setDismissing] = useState<string | null>(null)
  const briefs = board.briefs.filter(row => row.slot === slot)
  const selected = briefs.find(row => row.projectId === projectId)
  const open = board.submissions.filter(row => row.status === 'available')
  const history = board.submissions.filter(row => row.status !== 'available')

  function rows(items: Submission[], label: string) {
    return <div className="staff-table-scroll" tabIndex={0} role="region" aria-label={label}>
      <table className="staff-table audition-contacts" aria-label={label}>
        <thead><tr><th>Performer</th><th>Source and date</th><th>Screenplay and part</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>{items.map(row => <tr key={row.id}>
          <th scope="row">{row.name}</th>
          <td>{row.sourceLabel}<small className="staff-origin">Received week {row.receivedWeek}</small></td>
          <td>{row.slot ? <>{row.title ?? 'Screenplay unavailable'} · {parts[row.slot]}
            {row.fit !== null && <small className="staff-origin">Part fit {row.fit}/100</small>}
            {row.genre && row.genreRating !== null && <small className="staff-origin">{genreLabel(row.genre)} {row.genreRating} at recommendation</small>}
          </> : 'Open to roles'}</td>
          <td>{row.statusLabel}
            {row.signedWeek !== null && <small className="staff-origin">Signed week {row.signedWeek}</small>}
            {row.dismissedWeek !== null && <small className="staff-origin">Dismissed week {row.dismissedWeek}</small>}
          </td>
          <td>{row.status === 'available' && <button type="button" aria-label={'Compare and review ' + row.name}
            onClick={() => onReview(row.talentId)}>Compare and review</button>}
            {row.canDismiss && (dismissing !== row.id ? <button type="button" className="linkish" aria-label={'Dismiss ' + row.name}
              onClick={() => setDismissing(row.id)}>Dismiss</button> : <>
              <small className="staff-origin">Move {row.name}’s submission to history?</small>
              <button type="button" onClick={() => {
                setDismissing(null)
                onAction({ kind: 'dismissTalentSubmission', submissionId: row.id })
              }}>Confirm dismissal</button>
              <button type="button" onClick={() => setDismissing(null)}>Keep submission</button>
            </>)}
          </td>
        </tr>)}</tbody>
      </table>
    </div>
  }

  return <section className="panel stack" aria-label="Talent submissions">
    <h3>Talent submissions</h3>
    {open.length > 0 ? rows(open, 'Available submissions') : <p className="hint">No available submissions. New performers can introduce themselves after the annual intake.</p>}
    {history.length > 0 && <details><summary>Submission history ({history.length})</summary>{rows(history, 'Submission history')}</details>}
    <h4>Ask a representative</h4>
    {briefs.length > 0 ? <>
      <div className="staff-controls">
        <label>Screenplay for recommendation<select value={selected?.projectId ?? ''} onChange={event => setProject(event.currentTarget.value)}>
          <option value="">Choose a ready screenplay</option>
          {briefs.map(row => <option key={row.projectId} value={row.projectId}>{row.title} · {genreLabel(row.genre)}</option>)}
        </select></label>
        <label>Part for recommendation<select value={slot} onChange={event => setSlot(event.currentTarget.value as CastSlot)}>
          {CAST_SLOTS.map(part => <option key={part} value={part}>{parts[part]}</option>)}
        </select></label>
        <button type="button" disabled={!selected || selected.refusal !== null}
          onClick={() => { if (selected) onAction({ kind: 'requestTalentRecommendation', projectId: selected.projectId, slot }) }}>Request recommendation</button>
      </div>
      <p className="hint">{selected?.refusal ?? 'Give the casting office one week to find an available actor for this part.'}</p>
    </> : <p className="hint">Accept a screenplay in the Writers’ Room to request an actor for a part.</p>}
    {board.requests.length > 0 && <ul aria-label="Representative requests">{board.requests.map(request =>
      <li key={request.projectId + '-' + request.slot}>{request.title} · {parts[request.slot]} · <strong>{requestStatus[request.status]}</strong>
        <small className="staff-origin">Requested week {request.requestedWeek}{request.completedWeek !== null && ' · Replied week ' + request.completedWeek}</small>
      </li>)}</ul>}
    <label><input type="checkbox" checked={compareOnly} onChange={event => onCompare(event.currentTarget.checked)} /> Compare available submissions only</label>
  </section>
}
