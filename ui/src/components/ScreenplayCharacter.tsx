import { useState } from 'react'
import { moneyExact } from '../format.ts'
import type { GameState } from '../engine/adapter.ts'
import { chooseScreenplayCharacter, namedPartBoard, type NamedPartAction, type NamedPartBoard } from '../engine/namedParts.ts'

export function ScreenplayCharacter({ state, board, onChange }: {
  state: GameState
  board: NamedPartBoard
  onChange?: ((state: GameState) => void) | undefined
}) {
  const [characterName, setCharacterName] = useState('')
  const [candidateId, setCandidateId] = useState('')
  const [error, setError] = useState('')
  const { part, projectId, candidates } = board
  const selected = candidates.find(person => person.talentId === candidateId)
  function submit(action: NamedPartAction) {
    if (!onChange) return
    const result = chooseScreenplayCharacter(state, action)
    if (!result.ok) { setError(result.error); return }
    setError('')
    onChange(result.next)
  }
  return <section className="card stack" aria-label="Named screenplay character">
    <h3>{part ? part.characterName : 'Add a named character'}</h3>
    {!part && board.canAuthor && onChange && <>
      <label>Character name <input type="text" maxLength={64} value={characterName} onChange={e => setCharacterName(e.target.value)} /></label>
      <button type="button" disabled={!characterName.trim()} onClick={() => submit({ kind: 'authorNamedPart', projectId, characterName: characterName.trim() })}>Add to screenplay</button>
    </>}
    {part && <>
      {part.status === 'open' && <p>Choose a performer or leave this character out before greenlight.</p>}
      {part.status === 'omitted' && <p>Left out of this picture · no fee.</p>}
      {part.talentName && <p>{part.talentName} as {part.characterName} · {part.status} · {moneyExact(part.fee)} · shoot week {part.workWeek}</p>}
      {part.refusal && <p role="status">{part.refusal}</p>}
      {board.canChoose && onChange && <>
        <label>Actor for {part.characterName} <select value={candidateId} onChange={e => { setCandidateId(e.target.value); setError('') }}>
          <option value="">Choose an employee</option>
          {candidates.map(row => <option key={row.talentId} value={row.talentId}>{row.name} · Acting {row.acting} · {moneyExact(row.fee)}{row.refusal ? ' · Unavailable' : ''}</option>)}
        </select></label>
        {selected && <p>{selected.refusal ?? ('One shooting week in week ' + selected.workWeek + '. The studio pays ' + moneyExact(selected.fee) + ' at greenlight. If the call is cancelled before filming, ' + moneyExact(selected.refundable) + ' comes back and the performer keeps ' + moneyExact(selected.retained) + '.')}</p>}
        <div className="btn-row">
          <button type="button" disabled={!selected || !!selected.refusal} onClick={() => selected && submit({ kind: 'chooseNamedPart', projectId, characterId: part.characterId, talentId: selected.talentId, expectedFee: selected.fee })}>Choose actor</button>
          <button type="button" className="ghost" disabled={part.status === 'omitted'} onClick={() => submit({ kind: 'chooseNamedPart', projectId, characterId: part.characterId, talentId: null, expectedFee: 0 })}>Leave character out</button>
        </div>
      </>}
    </>}
    {board.reason && <p className="hint">{board.reason}</p>}
    {error && <p role="alert">{error}</p>}
  </section>
}

export function WritersRoomCharacter({ state, projectId, onChange, exists }: {
  state: GameState; projectId: string; onChange: (next: GameState) => void; exists: boolean
}) {
  const [open, setOpen] = useState(false)
  return <div className="stack">
    <div><button type="button" className="ghost" aria-expanded={open} onClick={() => setOpen(!open)}>
      {exists ? 'Review named character' : 'Add a named character'}
    </button></div>
    {open && <ScreenplayCharacter state={state} board={namedPartBoard(state, projectId)} onChange={onChange} />}
  </div>
}
