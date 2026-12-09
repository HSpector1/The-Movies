import { useState } from 'react'
import { type GameState } from '../engine/adapter.ts'
import {
  secondTvSeasonPreview, seasonChoices, tvRenewalBoard, tvReturnChoices, tvReturnPreview,
  type HandleTvRenewalAction, type TvRenewalAction, type TvReturnDraft,
} from '../engine/television.ts'
import { moneyExact } from '../format.ts'
import { SeasonQuote, SeasonRefusal } from './P18Season.tsx'

type Renewal = ReturnType<typeof tvRenewalBoard>[number]
type Part = TvReturnDraft['slot']
type Deal = Renewal['deals'][number]
type Run = (action: TvRenewalAction) => void
const parts: readonly Part[] = ['lead', 'antagonist', 'support']
const partLabel: Record<Part, string> = { lead: 'Lead', antagonist: 'Antagonist', support: 'Supporting' }
const descriptions = {
  inProduction: 'Season 1 in production', offered: 'Outlet offered Season 2', passed: 'Outlet passed on Season 2',
  declined: 'Studio declined the renewal', expired: 'Renewal offer expired', ordered: 'Season 2 ordered',
}

function PerformerTerms({ state, season, slot, personId, run, enabled }: {
  state: GameState; season: Renewal; slot: Part; personId: string; run: Run; enabled: boolean
}) {
  const form = season.status === 'inProduction' ? 'option' : 'fresh'
  const subject = { firstSeasonId: season.firstSeasonId, slot, talentId: personId, form } as const
  const ask = tvReturnPreview(state, { ...subject, fee: 0 }).ask
  const [fee, setFee] = useState(String(ask))
  const amount = fee.trim() === '' ? NaN : Number(fee)
  const preview = tvReturnPreview(state, { ...subject, fee: amount })
  const option = form === 'option'
  return <div className="stack">
    <div className="btn-row">
      <label>Proposed role fee ($) <input type="number" aria-label="Proposed role fee" min="0" step="1"
        value={fee} onChange={event => setFee(event.currentTarget.value)} /></label>
      <span>Performer asks {moneyExact(preview.ask)} for this part.</span>
    </div>
    <p>{option ? `If signed, pay ${moneyExact(preview.optionFee)} now to reserve this performer. ` : 'A signed fresh offer reserves this performer. '}
      The role fee is payable when you order Season 2.</p>
    {preview.refusal && <SeasonRefusal state={state} message={preview.refusal} testid="return-offer-refusal" />}
    <button type="button" className="accent" disabled={!enabled || preview.refusal !== null}
      onClick={() => run({ kind: 'offerTvReturn', ...subject, fee: amount })}>
      {option ? 'Offer return option' : 'Send fresh offer'}
    </button>
  </div>
}

function PerformerOffers({ state, season, run, enabled }: {
  state: GameState; season: Renewal; run: Run; enabled: boolean
}) {
  const [slot, setSlot] = useState<Part>('lead')
  const [pick, setPick] = useState('')
  const option = season.status === 'inProduction'
  const incumbent = season.returningRoster.cast[slot]
  const name = state.talent.find(person => person.id === incumbent)?.name ?? 'Prior performer'
  const choices = option ? [] : tvReturnChoices(state, season.firstSeasonId, slot)
  const id = option ? incumbent : pick || incumbent
  return <fieldset className="inset stack">
    <legend>{option ? 'Reserve a returning performer' : 'Negotiate a Season 2 role'}</legend>
    <div className="btn-row">
      <label>Part <select aria-label="Season 2 part" value={slot} onChange={event => {
        setSlot(event.currentTarget.value as Part)
        setPick('')
      }}>{parts.map(part => <option key={part} value={part}>{partLabel[part]}</option>)}</select></label>
      {!option && <label>Performer <select aria-label="Season 2 performer" value={id} onChange={event => setPick(event.currentTarget.value)}>
        {!choices.some(person => person.talentId === incumbent) && <option value={incumbent}>{name} (Season 1)</option>}
        {choices.map(person => <option key={person.talentId} value={person.talentId}>{person.name}{person.returning ? ' (Season 1)' : ''}{person.refusal ? ' · unavailable' : ''}</option>)}
      </select></label>}
    </div>
    <span>Season 1 {partLabel[slot].toLowerCase()} · {name}</span>
    <PerformerTerms key={JSON.stringify([slot,id,option])} state={state} season={season} slot={slot} personId={id} run={run} enabled={enabled} />
  </fieldset>
}

function PerformerDeal({ state, deal, run, enabled }: { state: GameState; deal: Deal; run: Run; enabled: boolean }) {
  const [confirm, setConfirm] = useState(false)
  const response = deal.response === 'countered' ? `Countered at ${moneyExact(deal.ask)}` :
    deal.response === 'declined' ? 'Performer declined' : 'Performer accepted'
  return <li className="inset stack" aria-label={`${deal.name}, ${partLabel[deal.slot]}`}>
    <strong>{deal.name} · {partLabel[deal.slot]} · {deal.form === 'option' ? 'Return option' : 'Fresh offer'}</strong>
    <span>Offered {moneyExact(deal.fee)} in week {deal.openedWeek}. {response}.</span>
    {deal.signedWeek !== null && <span>Signed week {deal.signedWeek} for {moneyExact(deal.agreedFee)}.
      {deal.optionFee > 0 && ` Option payment ${moneyExact(deal.optionFee)}.`}</span>}
    {deal.exercisedWeek !== null && <span>Exercised and paid week {deal.exercisedWeek}.</span>}
    {deal.waivedWeek !== null && <span>Waived week {deal.waivedWeek}.</span>}
    {deal.status === 'expired' && <span>The negotiation window closed.</span>}
    {deal.status === 'countered' && <>
      {deal.counterRefusal && <SeasonRefusal state={state} message={deal.counterRefusal} testid="return-counter-refusal" />}
      <button type="button" disabled={!enabled || deal.counterRefusal !== null}
        onClick={() => run({kind:'acceptTvReturnCounter', dealId:deal.id})}>Accept {moneyExact(deal.ask)} counter</button>
    </>}
    {deal.waiveRefusal === null && (confirm ? <div className="stack">
      <span>{deal.signedWeek !== null ? 'Release this performer from the agreed service dates.' : 'End this negotiation.'}
        {deal.signedWeek !== null && deal.optionFee > 0 && ' The option payment stays with the performer.'}</span>
      <div className="btn-row"><button type="button" disabled={!enabled} onClick={() => {
        setConfirm(false); run({kind:'waiveTvReturn',dealId:deal.id})
      }}>Confirm waiver</button><button type="button" onClick={() => setConfirm(false)}>Keep deal</button></div>
    </div> : <button type="button" className="ghost" disabled={!enabled} onClick={() => setConfirm(true)}>Waive deal</button>)}
  </li>
}

const productionJobs = [
  ['writerId', 'writer', 'Writer'], ['directorId', 'director', 'Director'], ['craftId', 'craft', 'Craft lead'],
] as const

function SecondSeasonOrder({ state, season, run, enabled }: {
  state: GameState; season: Renewal; run: Run; enabled: boolean
}) {
  const returning = season.returningRoster
  const [team, setTeam] = useState({ writerId:returning.writerId, directorId:returning.directorId, craftId:returning.craftId })
  const cast = {lead:'', antagonist:'', support:''}
  for (const deal of season.deals) if (deal.status === 'signed') cast[deal.slot] = deal.talentId
  const roster = {...team, cast}
  const preview = secondTvSeasonPreview(state, season.firstSeasonId, roster)
  const choices = seasonChoices(state)
  return <fieldset className="inset stack"><legend>Review Season 2 order</legend>
    <ul>{parts.map(slot => <li key={slot}>{partLabel[slot]} · {season.deals.find(deal => deal.slot === slot && deal.status === 'signed')?.name ?? 'No signed performer'}</li>)}</ul>
    <div className="grid grid-2">{productionJobs.map(([key, pool, label]) => {
      const names = choices.people[pool]
      return <label key={key}>{label} <select aria-label={`Season 2 ${label.toLowerCase()}`} value={team[key]}
        onChange={event => setTeam({...team,[key]:event.currentTarget.value})}>
        {!names.some(person => person.talentId === team[key]) &&
          <option value={team[key]} disabled>{state.talent.find(person => person.id === team[key])?.name ?? 'Prior participant'} (unavailable)</option>}
        {names.map(person => <option key={person.talentId} value={person.talentId}>{person.name}</option>)}
      </select></label>
    })}</div>
    <span>Six episodes · commission {moneyExact(preview.terms.fee)} · advance {moneyExact(preview.terms.advance)} upon order.</span>
    <span>If ordered this week, delivery is due week {preview.terms.dueWeek}. Final delivery week {preview.terms.finalWeek}.</span>
    <SeasonQuote preview={preview} />
    <strong>Role fees on order {moneyExact(preview.castFees)} · Total cash required {moneyExact(preview.totalRequired)}</strong>
    {preview.refusal && <SeasonRefusal state={state} message={preview.refusal} testid="second-season-refusal" />}
    <button type="button" className="accent" disabled={!enabled || preview.refusal !== null}
      onClick={() => run({kind:'orderSecondTvSeason',firstSeasonId:season.firstSeasonId,roster})}>Confirm Season 2 order</button>
  </fieldset>
}

function RenewalCard({state, season, act}: {state:GameState;season:Renewal;act:HandleTvRenewalAction|undefined}) {
  const [editing, setEditing] = useState(false)
  const [declining, setDeclining] = useState(false)
  const [error, setError] = useState<string|null>(null)
  const active = season.status === 'inProduction' || season.status === 'offered'
  const run: Run = action => {
    const outcome = act?.(action)
    setError(outcome?.ok ? null : outcome?.error ?? 'The studio changed. Review the current terms.')
  }
  return <article className="inset stack" data-testid={`tv-renewal-${season.firstSeasonId}`}>
    <h3>{season.title} · {descriptions[season.status]}</h3>
    {active && <p>{season.status === 'inProduction' ? season.renewalConditionLabel + ' ' : ''}
      Order window, weeks {season.fromWeek}–{season.expiresWeekExclusive-1}. Performer service dates, weeks {season.fromWeek}–{season.latestEndWeekExclusive-1}.</p>}
    {!active && season.reason && <p>{season.reason}</p>}
    {active && <button type="button" className="ghost" aria-expanded={editing} onClick={() => setEditing(!editing)}>
      {editing ? 'Hide renewal terms' : 'Manage renewal terms'}</button>}
    {editing && active && <PerformerOffers state={state} season={season} run={run} enabled={!!act} />}
    {season.deals.length > 0 && <details open={editing}><summary>Performer negotiations ({season.deals.length})</summary>
      <ul className="stack">{season.deals.map(deal => <PerformerDeal key={deal.id} state={state} deal={deal} run={run} enabled={!!act} />)}</ul>
    </details>}
    {error && <SeasonRefusal state={state} message={error} testid="renewal-action-error" />}
    {editing && season.status === 'offered' && <>
      {state.market.tick >= season.fromWeek ? <SecondSeasonOrder state={state} season={season} run={run} enabled={!!act} />
        : <p>The existing licence runs through week {season.fromWeek-1}. Performer negotiations are open.</p>}
      {declining ? <div className="btn-row">
        <span>Decline Season 2 and release its performer holds?</span>
        <button type="button" disabled={!act} onClick={() => {setDeclining(false); run({kind:'declineTvRenewal',firstSeasonId:season.firstSeasonId})}}>Confirm decline</button>
        <button type="button" onClick={() => setDeclining(false)}>Keep renewal open</button>
      </div> : <button type="button" className="ghost" disabled={!act} onClick={() => setDeclining(true)}>Decline renewal</button>}
    </>}
  </article>
}

export function TelevisionRenewals({state, act}: {state:GameState;act?:HandleTvRenewalAction|undefined}) {
  const renewals = tvRenewalBoard(state)
  if (!renewals.length) return null
  return <section className="card stack" aria-label="Series renewals"><h2>Series renewals</h2>
    {renewals.map(season => <RenewalCard key={season.firstSeasonId} state={state} season={season} act={act} />)}
  </section>
}
