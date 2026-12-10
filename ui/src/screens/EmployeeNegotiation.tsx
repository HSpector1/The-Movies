import { useState } from 'react'
import type { GameState } from '../engine/adapter.ts'
import { compensationTiers, employeePromiseRecord, employeeProposal, keepOfferedPromise, negotiationTerms, readEmployeeCase, signedStarTrailer } from '../engine/employeeNegotiation.ts'
import { moneyExact } from '../format.ts'

export function EmployeeNegotiation({ state, id, onChange }: { state: GameState; id: string; onChange: (next: GameState) => void }) {
  const market = readEmployeeCase(state, id)
  const own = market.proposals.find(row => row.disclosure === 'own')
  const existing = own?.promise
  const extension = market.retirementExtension
  const terms = market.termWeeksOptions ?? (extension ? [extension.requiredTermWeeks] : negotiationTerms)
  const [termChoice, setTerm] = useState(own?.termWeeks ?? market.preferences.preferredTermWeeks)
  const term = terms.includes(termChoice) ? termChoice : terms[0] ?? market.preferences.preferredTermWeeks
  const [tier, setTier] = useState(own?.premiumTier ?? 1)
  const [work, setWork] = useState(existing ? 'existing' : 'none')
  const [receipt, setReceipt] = useState('')
  const [trailerChoice, setTrailerChoice] = useState<number | null | undefined>(undefined)
  const selectedTrailer = trailerChoice === undefined ? own?.trailerPlacementId ?? null : trailerChoice
  const trailers = market.trailerOffers?.filter(row => row.termWeeks === term) ?? []
  const trailer = trailers.find(row => row.placementId === selectedTrailer)
  const person = state.talent.find(t => t.id === id)!
  if (!terms.length || extension?.viewerCanOffer === false) {
    const studioName = state.hollywood?.identities.find(studio => studio.studioId === market.soleIssuerStudioId)?.name
    return <fieldset aria-label="Contract decision" className="stack">
      <legend>{market.variant === 'retirementExtension' ? 'Final contract extension' : 'Contract decision'}</legend>
      <p>{person.name} decides on {market.decisionWeekLabel} (week {market.decisionWeek}).</p>
      <p>{market.variant === 'retirementExtension'
        ? 'Only the current employer' + (studioName ? ', ' + studioName + ',' : '') + ' can offer this extension.'
        : 'Your studio cannot submit a proposal in this case.'}</p>
      {market.variant === 'retirementExtension' && <p>{market.proposals.some(proposal => proposal.issuerStudioId === market.soleIssuerStudioId)
        ? 'An extension offer is on file.' : 'No extension offer is on file.'}</p>}
    </fieldset>
  }
  const keepingWorkWithTrailer = trailerChoice !== undefined && work === 'existing' && !!existing
  const promiseTerm = { count: 1, windowStartWeek: market.decisionWeek, dueWeekExclusive: market.decisionWeek + term }
  const promise = extension ? null : work === 'existing' && existing ? keepOfferedPromise(existing)
    : work === 'appearance' ? { family: 'APPEARANCE_COUNT' as const, ...promiseTerm }
    : work === 'direct' ? { family: 'DIRECTING_COUNT' as const, ...promiseTerm } : null
  const verb = own ? 'revise' : 'propose'
  const preview = employeeProposal(state, { verb, talentId: id, termWeeks: term, premiumTier: tier,
    ...(keepingWorkWithTrailer ? {} : {promise: promise ?? null}),
    ...(trailerChoice === undefined ? {} : {trailerPlacementId: trailerChoice}) })
  const reason = promise === undefined && !keepingWorkWithTrailer ? 'These historical work terms can be kept on the standing offer. Select a replacement commitment to revise it.'
    : !preview.ok ? preview.error : preview.refusal ? preview.refusal.reason + ' ' + preview.refusal.remedy
    : preview.promise?.ok === false ? preview.promise.message : null

  function commit(withdraw = false) {
    const review = withdraw ? employeeProposal(state, { verb: 'withdraw', talentId: id }) : preview
    if (!review.ok || review.refusal || (!withdraw && reason)) return
    const result = review.apply(state)
    if (!result.ok) { setReceipt(result.error); return }
    setWork(!withdraw && (promise || keepingWorkWithTrailer) ? 'existing' : 'none')
    setTrailerChoice(undefined)
    setReceipt(withdraw ? 'Proposal withdrawn.' : 'Your proposal is on file for ' + market.decisionWeekLabel + '.')
    onChange(result.next)
  }

  return <fieldset aria-label="Contract proposals" className="stack">
    <legend>{extension ? 'Final contract extension' : 'Contract proposals'}</legend>
    <p>Decision on <strong>{market.decisionWeekLabel}</strong> (week {market.decisionWeek}). {market.preferences.line}. Preferred term {market.preferences.preferredTermWeeks} weeks.</p>
    {market.proposals.length > 0 && <ul>{market.proposals.map(row => <li key={row.issuerStudioId}>
      {row.disclosure === 'own'
        ? 'Your studio · at the current ask · ' + row.termWeeks + ' weeks · ' + moneyExact(row.annualSalary) + '/year · ' + moneyExact(row.signingBonus) + ' bonus'
        : (row.issuerStudioName ?? row.issuerStudioId) + ' · ' + row.termWeeks + ' weeks · pay and promises private'}
      {row.disclosure === 'own' && row.trailerPlacementId && ' · Star dressing trailer #' + row.trailerPlacementId}
      {' · offered week ' + row.submittedWeek}
    </li>)}</ul>}
    {existing && <p>Current commitment · {existing.count} qualifying {existing.qualifyingRole === 'director' ? 'directing' : 'cast'} {existing.count === 1 ? 'assignment' : 'assignments'}
      {existing.seatClass && ' · ' + existing.seatClass}{existing.genre && ' · ' + existing.genre}{existing.scriptProjectTitle && ' · ' + existing.scriptProjectTitle}
      {' · weeks ' + existing.windowStartWeek + '–' + (existing.dueWeekExclusive - 1)}.</p>}
    <div className="btn-row">
      <label>Contract length <select value={term} onChange={e => setTerm(Number(e.target.value))}>
        {terms.map(n => <option value={n} key={n}>{n} weeks</option>)}</select></label>
      <label>Compensation <select value={tier} onChange={e => setTier(Number(e.target.value))}>
        {(market.premiumTierOptions ?? compensationTiers).map(n => <option value={n} key={n}>{Math.round(n * 100)}% of ask</option>)}</select></label>
      {!extension && <label>Work commitment <select value={work === 'existing' && !existing ? 'none' : work} onChange={e => setWork(e.target.value)}>
        {existing && <option value="existing">Keep the current commitment</option>}
        <option value="none">{existing ? 'Replace with pay only' : 'Pay only'}</option>
        {person.role === 'actor' && <option value="appearance">One film appearance</option>}
        {person.role === 'director' && <option value="direct">Direct one film</option>}
      </select></label>}
    </div>
    {market.trailerPreference && <div className="stack">
      {trailers.length > 0 ? <label>Private dressing trailer <select value={selectedTrailer ?? ''} onChange={e => setTrailerChoice(e.target.value ? Number(e.target.value) : null)}>
        <option value="">No trailer benefit</option>
        {trailers.map(row => <option key={row.placementId} value={row.placementId}>{row.name}{row.available ? '' : ' · unavailable'}</option>)}
      </select></label> : <p>Build a Star Dressing Trailer on the lot to offer this benefit. One Star can occupy each trailer.</p>}
      {trailer && <p>{moneyExact(trailer.capex)} construction paid · {moneyExact(trailer.weeklyOperatingCost)} per week to operate, occupied or empty.
        {' If accepted, ' + person.name + ' has exclusive use for weeks ' + market.decisionWeek + '–' + (market.decisionWeek + term - 1) + '.'}</p>}
      <p className="hint">{market.trailerPreference}</p>
    </div>}
    {preview.ok && preview.annualSalary !== null && preview.signingBonus !== null && <p>
      At today’s ask · {moneyExact(preview.annualSalary)}/year and a {moneyExact(preview.signingBonus)} signing bonus.
      The studio pays the bonus if {person.name} accepts. The pay is priced again in week {market.decisionWeek}.
    </p>}
    {promise && preview.ok && preview.promise?.ok && <p>The studio can schedule the proposed work between weeks {promise.windowStartWeek} and {promise.dueWeekExclusive - 1}.</p>}
    {reason && <p role="status">{reason}</p>}
    <div className="btn-row"><button type="button" className="accent" disabled={!!reason} onClick={() => commit()}>{own ? 'Revise proposal' : 'Submit proposal'}</button>
      {own && <button type="button" onClick={() => commit(true)}>Withdraw proposal</button>}</div>
    {receipt && <p role="status">{receipt}</p>}
  </fieldset>
}

export function EmployeePromises({ state, id }: { state: GameState; id: string }) {
  const record = employeePromiseRecord(state, id)
  if (!record) return null
  return <section aria-label="Work commitments" className="stack">
    <h4>Work commitments</h4><p>Trust in your studio · {record.trust}</p>
    <ul>{record.history.map(p => <li key={p.promiseId}>
      {p.qualifyingRole === 'director' ? 'Directing' : 'Cast appearances'} · {p.progress} of {p.count}
      {p.seatClass && ' · ' + ({ lead: 'lead', allCast: 'any cast role', leadOrAntagonist: 'lead or antagonist' }[p.seatClass])}
      {p.genre && ' · ' + p.genre}{p.scriptProjectTitle && ' · ' + p.scriptProjectTitle}
      {' · weeks ' + p.windowStartWeek + '–' + (p.dueWeekExclusive - 1)}
      {' · ' + (p.outcome ? { SATISFIED: 'Fulfilled', BROKEN: 'Broken', WAIVED: 'Waived', VOIDED: 'Voided' }[p.outcome] : 'In progress')}
      {p.outcomeWeek !== null && ' in week ' + p.outcomeWeek}{p.outcomeCause && ' · ' + p.outcomeCause}
    </li>)}</ul>
  </section>
}

export function SignedStarTrailer({state, id}: {state: GameState; id: string}) {
  const trailer = signedStarTrailer(state, id)
  if (!trailer) return null
  const settlement = [...state.talentMarket.receipts].reverse().find(row => row.kind === 'settled' && row.talentId === id
    && row.week === trailer.startWeek && row.trailerPlacementId === trailer.placementId)
  return <section aria-label="Signed Star trailer">
    <p><strong>{trailer.name}</strong> · Exclusive use under this contract through week {trailer.throughWeekExclusive - 1}.
      {' Studio operating cost ' + moneyExact(trailer.weeklyOperatingCost) + '/week.'}</p>
    {!!settlement?.reasons.length && <p>Offer decision · {settlement.reasons.join(' · ')}.</p>}
  </section>
}
