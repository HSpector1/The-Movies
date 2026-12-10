import { useState } from 'react'
import { campaignDate, type ActionOutcome, type GameState } from '../engine/adapter.ts'
import { tvEpisodeBoard, tvEpisodeCalendar } from '../engine/television.ts'

export function EpisodeSchedule({ state, seasonId, onFile }: {
  state: GameState
  seasonId: string
  onFile?: ((seasonId: string, doubleBills: number[]) => ActionOutcome | undefined) | undefined
}) {
  const board = tvEpisodeBoard(state, seasonId)
  const [draft, setDraft] = useState<number[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (!board) return null
  const editing = board.canFile && draft !== null
  const doubleBills = editing ? draft : board.schedule?.doubleBills ?? []
  const calendar = tvEpisodeCalendar(doubleBills)
  const weeks = calendar[calendar.length - 1]!.offset + 1
  const date = (offset: number) => board.deliveredWeek === null
    ? offset === 0 ? 'Delivery week' : `${offset} ${offset === 1 ? 'week' : 'weeks'} after delivery`
    : `Week ${board.deliveredWeek + offset} · ${campaignDate(board.deliveredWeek + offset).label}`
  function change(episode: number, pair: boolean) {
    setDraft(pair ? [...doubleBills, episode].sort((a,b) => a-b) : doubleBills.filter(e => e !== episode))
    setError(null)
  }
  return <section className="stack" aria-label="Episode running order">
    {board.schedule && !editing && <strong>Episode running order · filed week {board.schedule.filedWeek}</strong>}
    {board.canFile && !editing && <button type="button" className="ghost" disabled={!onFile}
      onClick={() => { setDraft([...doubleBills]); setError(null) }}>{board.schedule ? 'Revise episode schedule' : 'Schedule six episodes'}</button>}
    {(board.schedule || editing) && <>
      {board.cancelled ? <span>Season cancelled before delivery. No episodes aired.</span> : <>
        <span>{weeks} broadcast weeks · Finale: {date(weeks - 1)}</span>
        {editing && <span>Pair two episodes to finish earlier, or keep separate dates for more weeks on air. Delivery earns the contracted fee, and the broadcaster’s exclusive licence covers the run.</span>}
        <table className="data"><caption>{editing ? 'Proposed episode dates' : 'Filed episode dates'}</caption>
          <thead><tr><th scope="col">Episode</th><th scope="col">Broadcast week</th><th scope="col">{editing ? 'Slot' : 'Status'}</th></tr></thead>
          <tbody>{calendar.map(({episode,offset}) => {
            const aired = board.schedule?.aired.some(row => row.episode === episode)
            const missed = board.deliveredWeek !== null && board.deliveredWeek + offset < state.market.tick
            return <tr key={episode}><th scope="row">{episode}</th><td>{date(offset)}</td><td>{editing
              ? episode === 1 ? 'Premiere' : <select aria-label={`Episode ${episode} slot`} value={doubleBills.includes(episode) ? 'paired' : 'weekly'}
                onChange={e => change(episode, e.target.value === 'paired')}>
                <option value="weekly">Next week</option>
                <option value="paired" disabled={doubleBills.includes(episode - 1) || doubleBills.includes(episode + 1)}>Double bill with episode {episode - 1}</option>
              </select>
              : aired ? 'Aired' : missed ? 'Unaired' : board.deliveredWeek === null ? 'Awaiting delivery' : 'Scheduled'}</td></tr>
          })}</tbody>
        </table>
      </>}
      {editing && <div className="row">
        <button type="button" className="accent" disabled={!onFile} onClick={() => {
          const result = onFile?.(seasonId, doubleBills)
          if (result?.ok) setDraft(null)
          else if (result) setError(result.error)
        }}>File episode schedule</button>
        <button type="button" className="ghost" onClick={() => { setDraft(null); setError(null) }}>Cancel edits</button>
      </div>}
      {error && <p role="alert">{error}</p>}
    </>}
  </section>
}
