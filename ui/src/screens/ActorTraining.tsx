import { useMemo, useState } from 'react'
import type { ActionOutcome, GameState } from '../engine/adapter.ts'
import { actorTrainingBoard, actorTrainingPreview, type ActorTrainingAction, type TrainingSkill } from '../engine/actorTraining.ts'
import { ActorTrainingHistory } from '../components/ActorTrainingHistory.tsx'
import { moneyExact } from '../format.ts'

export type TrainingCommand = (action: ActorTrainingAction) => ActionOutcome | undefined

export function ActorTraining({ state, talentId, onTraining }: {
  state: GameState
  talentId: string
  onTraining: TrainingCommand
}) {
  const board = useMemo(() => actorTrainingBoard(state), [state])
  const actor = board.actors.find(person => person.talentId === talentId)
  const [selectedStage, setStage] = useState('')
  const [skill, setSkill] = useState<TrainingSkill>('actingTechnique')
  const [error, setError] = useState('')
  const [cancelReview, setCancelReview] = useState(false)
  if (!actor) return null

  const stage = board.facilities.find(row => row.facilityId === selectedStage) ??
    board.facilities.find(row => row.freeSlots > 0) ?? board.facilities[0]
  const draft = { talentId, facilityId: stage?.facilityId ?? '', skill }
  const quote = actorTrainingPreview(state, draft)
  const history = board.courses.filter(course => course.talentId === talentId)
  const active = history.find(course => course.status === 'active')

  function submit(action: ActorTrainingAction) {
    const result = onTraining(action)
    if (result?.ok) {
      setError('')
      setCancelReview(false)
    } else {
      setError(result?.error ?? 'The studio changed. Review the current booking.')
    }
  }

  return <section className="stack" aria-label={actor.name + ' acting training'}>
    <h3>Acting training · {actor.name}</h3>
    {active ? <div className="inset stack">
      <strong>{active.skillLabel} · {active.facilityName}</strong>
      <span>{active.workedWeeks} of {active.throughWeekExclusive - active.startWeek} weeks complete · booked through week {active.throughWeekExclusive - 1} · {moneyExact(active.pricePaid)} paid</span>
      {cancelReview ? <div className="stack">
        <p>Ending this course now releases the actor and stage. Unused tuition of {moneyExact(active.activeRefund)} returns to the studio. The course ends without a skill award.</p>
        <div className="btn-row">
          <button onClick={() => submit({ kind: 'cancelActorTraining', courseId: active.courseId })}>End course and refund {moneyExact(active.activeRefund)}</button>
          <button className="ghost" onClick={() => setCancelReview(false)}>Keep training</button>
        </div>
      </div> : <button className="ghost" onClick={() => setCancelReview(true)}>Review cancellation</button>}
    </div> : <div className="stack">
      <div className="btn-row">
        <label>Skill to practise <select value={skill} onChange={event => { setSkill(event.target.value as TrainingSkill); setError('') }}>
          {actor.skills.map(row => <option key={row.key} value={row.key}>{row.label} · {row.rating}</option>)}
        </select></label>
        <label>Soundstage <select value={stage?.facilityId ?? ''} onChange={event => { setStage(event.target.value); setError('') }}>
          {!stage && <option value="">No working soundstage</option>}
          {board.facilities.map(row => <option key={row.facilityId} value={row.facilityId}>{row.name} · {row.freeSlots} of {row.capacity} slots free</option>)}
        </select></label>
      </div>
      <p>{quote.durationWeeks} weeks · {moneyExact(quote.weeklyCost)} per week · {moneyExact(quote.price)} due now. {actor.name} and one stage slot are reserved for weeks {quote.startWeek}–{quote.throughWeekExclusive - 1}.</p>
      <span>{quote.focusLabel} · scouted {quote.currentRating} · possible gain at completion {quote.minimumGain}–{quote.maximumGain} points</span>
      {quote.refusal && <span role="status">{quote.refusal}</span>}
      <div className="btn-row"><button className="primary" disabled={Boolean(quote.refusal)}
        onClick={() => submit({ kind: 'startActorTraining', ...draft, expectedPrice: quote.price })}>Book course for {moneyExact(quote.price)}</button></div>
    </div>}
    {error && <p role="alert">{error}</p>}
    <ActorTrainingHistory courses={history} />
  </section>
}
