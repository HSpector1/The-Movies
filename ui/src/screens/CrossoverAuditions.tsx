import { useState } from 'react'
import { CAST_SLOTS, type castingOutreachBoard, type CastSlot, type OutreachAction } from '../engine/adapter.ts'
import { genreLabel } from '../content.ts'

const partName: Record<CastSlot, string> = { lead: 'Lead', antagonist: 'Antagonist', support: 'Supporting' }

export function CrossoverAuditions({ board, part, projectId, onPart, onProject, onAction }: {
  board: ReturnType<typeof castingOutreachBoard>
  part: CastSlot
  projectId: string
  onPart: (slot: CastSlot) => void
  onProject: (id: string) => void
  onAction: (action: OutreachAction) => void
}) {
  const [closing, setClosing] = useState<string | null>(null)
  return (
    <section className="panel stack" aria-label="Crossover auditions">
      <h3>Invite a performer to read for a part</h3>
      <div className="staff-controls">
        <label>Ready screenplay
          <select aria-label="Ready screenplay" value={board.projects.some(row => row.projectId === projectId) ? projectId : ''}
            onChange={event => onProject(event.currentTarget.value)}>
            <option value="">Choose a screenplay</option>
            {board.projects.map(row => <option key={row.projectId} value={row.projectId}>{row.title} · {genreLabel(row.genre)}</option>)}
          </select>
        </label>
        <label>Part
          <select aria-label="Part" value={part} onChange={event => onPart(event.currentTarget.value as CastSlot)}>
            {CAST_SLOTS.map(slot => <option key={slot} value={slot}>{partName[slot]}</option>)}
          </select>
        </label>
      </div>
      <p className="hint">{board.projects.length ? 'Compare crossover free agents below. An invitation checks interest in this part. Signing and casting are separate decisions.' : 'Accept a screenplay in the Writers’ Room to invite a performer.'}</p>
      {board.contacts.length > 0 && <div className="stack" role="region" aria-label="Audition contacts">
        <h4>Audition contacts</h4>
        <div className="staff-table-scroll" tabIndex={0}>
          <table className="staff-table audition-contacts" aria-label="Audition contacts">
            <thead><tr><th>Performer</th><th>Screenplay and part</th><th>Reply and availability</th><th>Self-tape estimate</th><th>Action</th></tr></thead>
            <tbody>{board.contacts.map(contact => <tr key={contact.id}>
              <th scope="row">{contact.name}<small className="staff-origin">{contact.originLabel}</small></th>
              <td>{contact.title}<small className="staff-origin">{partName[contact.slot]}</small></td>
              <td>
                <div>{contact.statusLabel}</div>
                <small className="staff-origin">Invited week {contact.openedWeek}{contact.responseWeek !== null && ` · Replied week ${contact.responseWeek}`}</small>
                {contact.commitmentLabel && <small className="staff-origin">{contact.commitmentLabel}</small>}
              </td>
              <td>{contact.result ? <><strong>{contact.result.estimate}/100</strong><small className="staff-origin">Range {contact.result.low}–{contact.result.high}</small></> : 'No tape received'}</td>
              <td>
                {contact.status === 'interested' && <>
                  <button type="button" disabled={contact.auditionRefusal !== null}
                    onClick={() => onAction({ kind: 'requestCrossoverAudition', contactId: contact.id })}>Request self-tape</button>
                  {contact.auditionRefusal && <small className="staff-origin">{contact.auditionRefusal}</small>}
                </>}
                {contact.canClose && (closing === contact.id ? <>
                  <small className="staff-origin">End this approach to {contact.name} for this part?</small>
                  <button type="button" onClick={() => {
                    setClosing(null)
                    onAction({ kind: 'closeCrossoverContact', contactId: contact.id })
                  }}>Confirm close</button>
                  <button type="button" onClick={() => setClosing(null)}>Keep open</button>
                </> : <button className="linkish" type="button" onClick={() => setClosing(contact.id)}>Close contact</button>)}
              </td>
            </tr>)}</tbody>
          </table>
        </div>
      </div>}
    </section>
  )
}
