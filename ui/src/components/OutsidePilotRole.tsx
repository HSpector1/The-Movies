import { useState } from 'react'
import type { GameState } from '../engine/adapter.ts'
import { seasonRefusalVoice, tvOutsideRolePreview, type HandleTvPilotAction } from '../engine/television.ts'
import { moneyExact, segmentLabel } from '../format.ts'

export function OutsidePilotRole({ state, pitchId, act }: {
  state: GameState
  pitchId: string
  act?: HandleTvPilotAction | undefined
}) {
  const [reviewedWeek, setReviewedWeek] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const role = tvOutsideRolePreview(state, pitchId)
  const pitch = state.television?.pilotPitches?.find(p => p.pitchId === pitchId)
  if (!role || !pitch) return null
  if (role.status === 'declined') return <p>Declined the casting change for {role.name}. {pitch.pilotSeasonId
    ? 'The signed pilot kept its original cast.' : 'The original cast remains available on the pilot offer.'}</p>
  if (role.status === 'expired') return <p>The paid role for {role.name} expired in week {role.expiresWeekExclusive}.</p>
  if (role.status === 'accepted') {
    const cancelled = state.television!.seasons.find(s => s.seasonId === pitch.pilotSeasonId)?.status === 'cancelled'
    return <section className="inset stack" aria-label={'Paid supporting role for ' + role.name}>
      <strong>{role.name} signed the supporting role for {moneyExact(role.fee)} in week {role.decisionWeek}.</strong>
      <span>{role.earnedPremium ? `The broadcaster paid the ${moneyExact(role.earnedPremium)} delivery supplement.` :
        cancelled ? 'The pilot was cancelled before it earned the delivery supplement.' :
          `The broadcaster owes the ${moneyExact(role.deliveryPremium)} supplement on delivery.`}</span>
    </section>
  }

  const original = state.talent.find(person => person.id === pitch.commission.roster.cast.support)?.name ?? 'the proposed supporting actor'
  const reviewing = reviewedWeek === state.market.tick
  const refusal = error ?? role.refusal
  const submit = (accept: boolean) => {
    const result = accept
      ? act?.({ kind: 'acceptTvOutsideRole', pitchId, talentId: role.talentId, expectedFee: role.fee })
      : act?.({ kind: 'declineTvOutsideRole', pitchId })
    if (result && !result.ok) setError(result.error)
  }
  return <section className="inset stack" aria-label={'Paid casting offer for ' + role.name}>
    <strong>Paid casting offer · {role.name}</strong>
    <span>The broadcaster wants {role.name} to replace {original} in the supporting role.</span>
    <span>{role.evidence.recognized} of {role.evidence.watched} {segmentLabel(role.segmentId)} viewers recognized {role.name} in <em>{role.sourceTitle}</em>.</span>
    <button type="button" className="ghost" aria-expanded={reviewing}
      onClick={() => { setError(null); setReviewedWeek(reviewing ? null : state.market.tick) }}>Review paid casting offer</button>
    {reviewing && <>
      <dl className="calendar-facts">
        <div><dt>Pay performer at signing</dt><dd>{moneyExact(role.fee)}</dd></div>
        <div><dt>Extra broadcaster payment on delivery</dt><dd>{moneyExact(role.deliveryPremium)}</dd></div>
        <div><dt>Cash required before signing</dt><dd>{moneyExact(role.requiredCash!)}</dd></div>
      </dl>
      <span>Service weeks {role.fromWeek}–{role.throughWeekExclusive! - 1}. Cancellation leaves the performer’s fee paid.</span>
      {refusal && <p role="alert" className="errbox">{seasonRefusalVoice(state)(refusal)}</p>}
      <div className="row">
        <button type="button" className="accent" disabled={role.refusal !== null || !act} onClick={() => submit(true)}>Sign pilot with {role.name}</button>
        <button type="button" className="ghost" disabled={!act} onClick={() => submit(false)}>Decline casting change</button>
      </div>
    </>}
  </section>
}
