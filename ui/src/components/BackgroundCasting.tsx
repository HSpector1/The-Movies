import { useState } from 'react'
import { backgroundCastingBoard, campaignDate, BACKGROUND_DAY_FEE, type BackgroundCall } from '../engine/adapter.ts'
import { type GameState, type CommitBackgroundCall, type BackgroundCallAction } from '../engine/adapter.ts'
import { money, starPower } from '../format.ts'

const cancelled: Record<NonNullable<BackgroundCall['cancelReason']>, string> = {
  withdrawn: 'Withdrawn', productionCancelled: 'Production cancelled', employmentEnded: 'Contract ended', shootMissed: 'Shooting did not advance',
}
export function BackgroundCasting({ state, productionId, commit }: { state: GameState; productionId: string; commit: CommitBackgroundCall }) {
  const [person, setPerson] = useState('')
  const [review, setReview] = useState<{ state: GameState; action: BackgroundCallAction } | null>(null)
  const [error, setError] = useState('')
  const board = backgroundCastingBoard(state, productionId)
  const call = board.calls.at(-1)
  const task = state.operations.workflows.find(w => w.productionId === productionId)?.shootingTask
  const candidate = board.offers.find(o => o.talentId === person)
  const name = state.talent.find(t => t.id === call?.talentId)?.name
  const current = review?.state === state ? review.action : null
  if (!state.hollywood || state.founding !== null || !state.economyEngagedEver) return null
  function request(action: BackgroundCallAction) { setReview({ state, action }); setError('') }
  function commitCall() {
    if (!current) return
    const outcome = commit(state, current)
    setReview(null)
    if (!outcome.ok) setError(outcome.error)
  }
  return <section className="panel stack" aria-label={'Background casting for ' + board.title}>
    <h3>Background performer</h3>
    {call && <p role="status">{name} · {campaignDate(call.week).label} · {call.status === 'reserved' ? 'Call booked' :
      call.status === 'performed' ? 'Filmed. Acting credit at release.' : (cancelled[call.cancelReason!] + ' · day fee refunded.')}</p>}
    {board.reason && !call && <p className="hint">{board.reason}</p>}
    {(board.offers.length > 0 || call?.status === 'reserved') && task && task.status !== 'scheduled' &&
      <p className="hint">Schedule the take on this Production Board. If the shoot holds this week, the performer’s day fee is refunded.</p>}
    {board.offers.length > 0 && <>
      <p>One shooting week, {money(BACKGROUND_DAY_FEE)} plus regular payroll. A released film earns the performer acting and genre experience.</p>
      <label>Choose a background performer
        <select value={person} onChange={e => { setPerson(e.target.value); setReview(null); setError('') }}>
          <option value="">Select an actor</option>
          {board.offers.map(o => <option key={o.talentId} value={o.talentId} disabled={!!o.refusal}>
            {o.name} · Acting {o.acting} · Star Power {starPower(o.fame)}{o.refusal ? ' · ' + o.refusal : ''}
          </option>)}
        </select>
      </label>
      {candidate && !candidate.refusal && !current && <button type="button" onClick={() => request({kind:'bookBackgroundActor', productionId, talentId:candidate.talentId})}>Review day call</button>}
    </>}
    {call?.status === 'reserved' && !current && <button type="button" onClick={() => request({kind:'cancelBackgroundCall', callId:call.id})}>Review withdrawal</button>}
    {current && <div className="panel stack" aria-label="Background call review">
      <p>{current.kind === 'bookBackgroundActor' ? 'Book ' + candidate?.name + ' on ' + board.title + ' for ' + campaignDate(board.week).label + '? The studio pays ' + money(BACKGROUND_DAY_FEE) + ' now. An unworked call is refunded.' :
        'Withdraw ' + name + ' from ' + board.title + ' and refund ' + money(BACKGROUND_DAY_FEE) + '?'}</p>
      <div className="row"><button className="primary" type="button" onClick={commitCall}>{current.kind === 'bookBackgroundActor' ? 'Book day call' : 'Withdraw and refund'}</button>
      <button type="button" onClick={() => setReview(null)}>Back</button></div>
    </div>}
    {error && <p role="alert">{error}</p>}
  </section>
}
