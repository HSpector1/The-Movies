import { useState } from 'react'
import { activeConstructionBuilder, constructionBuilderOffers, constructionBuilderWithdrawalWeek, isConstructionBuilderSite } from '../../../src/core/constructionBuilders.ts'
import type { CommitConstructionStaff, ConstructionStaffAction, GameState } from '../engine/adapter.ts'
import { moneyExact } from '../format.ts'

export function ConstructionStaff({ state, placementId, disabled, onCommit, onHire }: {
  state: GameState; placementId: number; disabled: boolean; onCommit: CommitConstructionStaff; onHire: () => void
}) {
  const [review, setReview] = useState<{ before: GameState; talentId: string | null } | null>(null)
  const [receipt, setReceipt] = useState('')
  if (!isConstructionBuilderSite(state, placementId)) return null
  const site = state.placement.facilities.find(p => p.id === placementId)!
  const offers = constructionBuilderOffers(state, placementId)
  const active = activeConstructionBuilder(state, placementId)
  const person = active && state.talent.find(p => p.id === active.talentId)
  const quote = offers.find(o => o.talentId === review?.talentId)
  const current = review && review.before === state
  function commitStaffChange() {
    if (!review || !current || disabled) return
    const action: ConstructionStaffAction = review.talentId
      ? { kind: 'assignConstructionBuilder', placementId, talentId: review.talentId }
      : { kind: 'unassignConstructionBuilder', placementId }
    const result = onCommit(review.before, action)
    if (result.ok) setReceipt(action.kind === 'assignConstructionBuilder' ? 'Builder assigned.' : 'Builder returned to set repairs.')
    else setReceipt(result.error)
    setReview(null)
  }
  return <section className="lot-build-flow" aria-label="Construction staff">
    <h4>Construction staff</h4>
    {active && person ? <>
      <p>{person.name} works here through week {active.throughWeekExclusive - 1}. Opening is due in week {site.completesWeek}.</p>
      <button disabled={disabled} onClick={() => setReview({ before: state, talentId: null })}>Review return to set repairs</button>
    </> : offers.length ? <>
      <p>Ordinary crew opens in week {site.completesWeek}. A Builder contributes one extra week of work each week assigned.</p>
      {offers.map(o => <div key={o.talentId}><button disabled={disabled || !!o.refusal} onClick={() => setReview({ before: state, talentId: o.talentId })}>
        {o.name} · {moneyExact(o.weeklyWage)}/week · {o.refusal ? 'Unavailable' : 'opens week ' + o.projectedCompletionWeek}
      </button>{o.refusal && <p>{o.refusal}</p>}</div>)}
    </> : site.completesWeek - state.market.tick < 2 ? <p>The ordinary crew opens in week {site.completesWeek}. The final week is already underway.</p>
      : <><p>The ordinary crew opens in week {site.completesWeek}. Hire a Builder to shorten construction.</p>
      <button disabled={disabled} onClick={onHire}>Find a Builder in Free Agents</button></>}
    {current && <div className="card stack">
      {quote ? <p>Assign {quote.name} through week {quote.throughWeekExclusive - 1}. Opening moves from week {quote.currentCompletionWeek} to week {quote.projectedCompletionWeek}.
        {' '}{moneyExact(quote.capexPaid)} capital already paid. Your existing {moneyExact(quote.weeklyWage)}/week payroll covers the work.
        {' '}Extra charge today {moneyExact(0)}. The building costs {moneyExact(quote.weeklyOperatingCost)}/week from opening. Idle set repairs resume in week {quote.throughWeekExclusive}.</p>
        : <p>Return {person?.name} to idle set repairs this week. Work already completed stays with the site. Opening moves to week {constructionBuilderWithdrawalWeek(state, placementId)}.</p>}
      <button disabled={disabled} onClick={commitStaffChange}>{quote ? 'Confirm Builder assignment' : 'Confirm return to set repairs'}</button>
      <button disabled={disabled} onClick={() => setReview(null)}>Cancel</button>
    </div>}
    {review && !current && <p role="status">The studio has changed. Review the current schedule before confirming.</p>}
    {receipt && <p role="status">{receipt}</p>}
  </section>
}
