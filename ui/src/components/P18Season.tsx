// ── P18 surfaces: commission a limited-series season, follow it, cancel it, settle what it owes ──
// Presentation only. Every figure and every refusal comes from engine/television.ts, which reads the core. The quote is
// the admission the commit runs; a refusal is voiced in the player's words with the core's own sentence one click away
// (the P17 pattern), and the commit stays disabled.

import { EpisodeSchedule } from './EpisodeSchedule.tsx'
import { OutsidePilotRole } from './OutsidePilotRole.tsx'
import { useState } from 'react'
import { campaignDate, type ActionOutcome, type GameState } from '../engine/adapter.ts'
import {
  seasonChoices,
  seasonQuote,
  tvPilotPreview,
  tvPilotOffers,
  tvPilotPickupLabel,
  tvRenewalConditionLabel,
  firstTvSeasonPreview,
  deliveredTvCreditsByPerson,
  type HandleTvPilotAction,
  type TvCommissionChoices,
  type TvCommissionPreview,
  seasonRefusalVoice,
  seasonRows,
  tvFirstAiring,
  TV_BLOCK_LABEL,
  TV_CANCELLATION_LABEL,
  TV_MILESTONE_LABEL,
  type CommissionTvSeasonRequest,
  type TvSeasonView,
} from '../engine/television.ts'
import { moneyExact, segmentLabel } from '../format.ts'

/** The refusal voiced in the player's words, with the core's own sentence behind a disclosure (P17Continuation's Refusal). */
export function SeasonRefusal({ state, message, testid }: { state: GameState; message: string; testid: string }) {
  const voiced = seasonRefusalVoice(state)(message)
  return (
    <div className="errbox stack" role="alert" data-testid={testid} style={{ gap: 2 }}>
      <span data-testid={`${testid}-line`}>Not available: {voiced}</span>
      {voiced !== message && (
        <details data-testid={`${testid}-raw`}>
          <summary>Show the studio&rsquo;s note</summary>
          <span className="mono">{message}</span>
        </details>
      )}
    </div>
  )
}

/** A property with no recorded title: the disclosed dash, never its id (P17Continuation's `untitled`). */
const untitled = (t: string | null) => t ?? '— (no recorded title)'

type Roster = CommissionTvSeasonRequest['roster']
type RolePicks = { writerId: string; directorId: string; lead: string; antagonist: string; support: string; craftId: string }
type Picks = RolePicks & { propertyId: string; adoptionId: string }
const ROLE_ROWS: { key: keyof RolePicks; label: string; pool: 'writer' | 'director' | 'actor' | 'craft' }[] = [
  { key: 'writerId', label: 'Writer', pool: 'writer' },
  { key: 'directorId', label: 'Director', pool: 'director' },
  { key: 'lead', label: 'Lead', pool: 'actor' },
  { key: 'antagonist', label: 'Antagonist', pool: 'actor' },
  { key: 'support', label: 'Support', pool: 'actor' },
  { key: 'craftId', label: 'Craft lead', pool: 'craft' },
]

function initialPicks(c: TvCommissionChoices): Picks {
  const actors = c.people.actor
  return {
    propertyId: c.properties.find((p) => p.permitted)?.propertyId ?? '',
    writerId: c.people.writer[0]?.talentId ?? '', directorId: c.people.director[0]?.talentId ?? '',
    lead: actors[0]?.talentId ?? '', antagonist: actors[1]?.talentId ?? '', support: actors[2]?.talentId ?? '',
    craftId: c.people.craft[0]?.talentId ?? '',
    adoptionId: c.adoptions.find((a) => a.operational)?.adoptionId ?? '',
  }
}

const rosterOf = (p: RolePicks): Roster => ({
  writerId: p.writerId, directorId: p.directorId, craftId: p.craftId,
  cast: { lead: p.lead, antagonist: p.antagonist, support: p.support },
})
const rolesOf = ({ writerId, directorId, cast, craftId }: Roster): RolePicks => ({ writerId, directorId, ...cast, craftId })
const requestOf = (title: string, p: Picks): CommissionTvSeasonRequest => ({
  seriesTitle: title, propertyId: p.propertyId, adoptionId: p.adoptionId,
  roster: rosterOf(p),
})

function RosterFields({ state, choices, picks, onPick, returning, prefix }: {
  state: GameState; choices: TvCommissionChoices; picks: RolePicks; onPick: (key: keyof RolePicks, value: string) => void
  returning?: RolePicks; prefix: string
}) {
  return <>{ROLE_ROWS.map(({key, label, pool}) => {
    const prior = returning?.[key]
    const previousName = prior && state.talent.find(person => person.id === prior)?.name
    const people = choices.people[pool]
    return <label className="stack" style={{ gap: 2 }} key={key}>
      {label}{previousName && <small className="hint">Pilot credit · {previousName}</small>}
      <select aria-label={label} value={picks[key]} onChange={event => onPick(key, event.target.value)} data-testid={`${prefix}-${key}`}>
        <option value="">Choose a {label.toLowerCase()}</option>
        {prior && !people.some(person => person.talentId === prior) && <option value={prior} disabled>{previousName ?? 'Pilot participant'} (unavailable)</option>}
        {people.map(person => <option key={person.talentId} value={person.talentId}>{person.name}</option>)}
      </select>
    </label>
  })}</>
}

export function SeasonQuote({ preview, pilot = false }: { preview: TvCommissionPreview; pilot?: boolean }) {
  const q = preview.quote
  return (
      <div className="inset stack" data-testid="season-quote" style={{ gap: 2 }}>
        <span>Work floor ({pilot ? 'five' : 'twelve'} units): {moneyExact(q.floor)}</span>
        <span>Fixed obligations over the next {q.weeks} weeks: {moneyExact(q.payroll + q.overhead + q.facilityOpex + q.loanInstallments)}
          {' '}(payroll {moneyExact(q.payroll)}, overhead {moneyExact(q.overhead)}, facilities {moneyExact(q.facilityOpex)}, loan {moneyExact(q.loanInstallments)})</span>
        <span>Cancellation provision: {moneyExact(q.provision)}</span>
        <strong data-testid="season-quote-required">Cash required {moneyExact(q.required)}; cash held {moneyExact(q.cash)}</strong>
        <span data-testid="season-quote-advance">The advance of {moneyExact(preview.terms.advance)} arrives on acceptance and is not counted.</span>
      </div>
  )
}

/** Assembly's "Commission a season" panel: the lawful choices, the core quote, every refusal by name, one commit. */
export function SeasonCommissionPanel({
  state,
  onCommission,
  format = 'season',
}: {
  state: GameState
  format?: 'pilot' | 'season'
  /** Returns the action's outcome so a refusal at commit shows here, verbatim. */
  onCommission?: ((request: CommissionTvSeasonRequest) => ActionOutcome | undefined) | undefined
}) {
  const [title, setTitle] = useState('')
  const choices = seasonChoices(state, format)
  const pilot = format === 'pilot'
  const [picks, setPicks] = useState<Picks>(() => initialPicks(choices))
  const [commitRefusal, setCommitRefusal] = useState<string | null>(null)
  const request = requestOf(title, picks)
  const preview = pilot ? tvPilotPreview(state, request) : seasonQuote(state, request)
  const set = (key: keyof Picks, value: string) => { setPicks({ ...picks, [key]: value }); setCommitRefusal(null) }
  return (
    <div className="card stack" data-testid="season-panel">
      <h3 style={{ margin: 0 }}>{pilot ? 'Pitch a one-episode pilot' : 'Commission a season'}</h3>
      <p className="hint">
        {pilot ? 'One episode for an outside commissioner' : 'One limited-series season for the commissioner'}: a fee of {moneyExact(preview.terms.fee)}, an
        advance of {moneyExact(preview.terms.advance)} on acceptance.
        {' '}{pilot ? 'If you accept this week, delivery is' : 'Delivery is'} due by week {preview.terms.dueWeek} and final at week {preview.terms.finalWeek}.
      </p>
      {pilot && <p className="hint">Pitching reserves no cast or cash. The production deadlines start when you accept the outlet’s offer on your Dashboard.
        {' '}{tvPilotPickupLabel(preview.terms)}</p>}
      <label className="stack" style={{ gap: 2 }}>
        Series title
        <input value={title} onChange={(e) => { setTitle(e.target.value); setCommitRefusal(null) }} data-testid="season-title" />
      </label>
      <label className="stack" style={{ gap: 2 }}>
        Property
        <select value={picks.propertyId} onChange={(e) => set('propertyId', e.target.value)} data-testid="season-property">
          <option value="">Choose a property</option>
          {choices.properties.map((p) => (
            <option key={p.propertyId} value={p.propertyId} disabled={!p.permitted}>
              {untitled(p.title)}{p.refusal === null ? '' : ` (not available: ${p.refusal})`}
            </option>
          ))}
        </select>
      </label>
      <RosterFields state={state} choices={choices} picks={picks} onPick={set} prefix="season" />
      <label className="stack" style={{ gap: 2 }}>
        Sound chain
        <select value={picks.adoptionId} onChange={(e) => set('adoptionId', e.target.value)} data-testid="season-adoption">
          <option value="">Choose a synchronized-dialogue chain</option>
          {choices.adoptions.map((a) => (
            <option key={a.adoptionId} value={a.adoptionId} disabled={!a.operational}>
              {a.stageName} with {a.postName}{a.operational ? '' : ' (not operational)'}
            </option>
          ))}
        </select>
      </label>
      <SeasonQuote preview={preview} pilot={pilot} />
      {preview.refusal !== null && <SeasonRefusal state={state} message={preview.refusal} testid="season-refusal" />}
      {commitRefusal !== null && <SeasonRefusal state={state} message={commitRefusal} testid="season-commit-refusal" />}
      <button
        type="button"
        className="accent"
        disabled={preview.refusal !== null || !onCommission}
        onClick={() => {
          const outcome = onCommission?.(request)
          if (outcome !== undefined && !outcome.ok) setCommitRefusal(outcome.error)
        }}
        data-testid="season-commission"
      >
        {pilot ? 'Send pilot pitch' : 'Commission the season'}
      </button>
    </div>
  )
}

type PilotOffers = ReturnType<typeof tvPilotOffers>

function PilotOffer({ state, offer, act }: {
  state: GameState; offer: PilotOffers['pitches'][number]; act?: HandleTvPilotAction | undefined
}) {
  const [reviewing, setReviewing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const picks = rolesOf(offer.commission.roster)
  const adoption = state.technology.adoptions.find(row => row.id === offer.commission.adoptionId)
  const facility = (id: string | null | undefined) => state.operations.facilities.find(row => row.id === id)?.name
  return <div className="inset stack" data-testid="pilot-offer">
    <strong>{offer.title} · Pilot offer</strong>
    <span>One episode · fee {moneyExact(offer.terms.fee)} · advance {moneyExact(offer.terms.advance)} on acceptance</span>
    <span>Offered week {offer.offeredWeek}. Accept through week {offer.expiresWeekExclusive - 1}.</span>
    <span>If signed this week: {tvPilotPickupLabel(offer.terms)}</span>
    <OutsidePilotRole state={state} pitchId={offer.pitchId} act={act} />
    <button type="button" className="ghost" aria-expanded={reviewing} onClick={() => setReviewing(!reviewing)}>Review pilot offer</button>
    {reviewing && <>
      <p>Production dates start at signing. With acceptance this week, delivery is due week {offer.terms.dueWeek}, final week {offer.terms.finalWeek}.
        {' '}The commissioner’s exclusive licence runs through week {offer.preview.distributionLicenceEndWeekExclusive - 1}.</p>
      <ul>{ROLE_ROWS.map(({key, label}) => <li key={key}>{label} · {state.talent.find(person => person.id === picks[key])?.name ?? 'Name unavailable'}</li>)}</ul>
      <span>Sound chain · {facility(adoption?.stageFacilityId) ?? 'Stage unavailable'} / {facility(adoption?.postFacilityId) ?? 'Post unavailable'}</span>
      <SeasonQuote preview={offer.preview} pilot />
      {offer.refusal && <SeasonRefusal state={state} message={offer.refusal} testid="pilot-accept-refusal" />}
      {error && <SeasonRefusal state={state} message={error} testid="pilot-accept-error" />}
      <button type="button" className="accent" disabled={offer.refusal !== null || !act} onClick={() => {
        const result = act?.({ kind: 'acceptTvPilot', pitchId: offer.pitchId })
        if (result && !result.ok) setError(result.error)
      }}>{state.television?.pilotPitches?.find(p => p.pitchId === offer.pitchId)?.outsideRole?.status === 'offered'
        ? 'Accept original cast and pass on paid offer' : 'Accept pilot order'}</button>
    </>}
  </div>
}

function FirstSeasonOffer({ state, offer, act }: {
  state: GameState; offer: PilotOffers['firstSeasons'][number]; act?: HandleTvPilotAction | undefined
}) {
  const [editing, setEditing] = useState(false)
  const prior = rolesOf(offer.returningRoster)
  const [picks, setPicks] = useState<RolePicks>(prior)
  const [error, setError] = useState<string | null>(null)
  if (offer.decision === 'passed') return <div className="inset stack" data-testid="first-season-pass">
    <strong>{offer.title} · The outlet passed on Season 1</strong>
    <span>{offer.refusal}</span>
  </div>
  const waiting = state.market.tick < offer.fromWeek
  const roster = rosterOf(picks)
  const preview = editing && !waiting ? firstTvSeasonPreview(state, offer.pilotSeasonId, roster) : null
  return <div className="inset stack" data-testid="first-season-offer">
    <strong>{offer.title} · First-season order</strong>
    <span>Six episodes · fee {moneyExact(offer.terms.fee)} · advance {moneyExact(offer.terms.advance)} on acceptance</span>
    {waiting ? <span>The delivered pilot has an exclusive licence through week {offer.fromWeek - 1}. Review the first-season order from week {offer.fromWeek}.</span>
      : <button type="button" className="ghost" aria-expanded={editing} onClick={() => setEditing(!editing)}>Review first-season order</button>}
    {preview && <>
      <p>Keep eligible pilot participants or replace individual roles for Season 1. The pilot keeps its original credits.</p>
      <RosterFields state={state} choices={seasonChoices(state)} picks={picks} returning={prior} prefix="first-season"
        onPick={(key, value) => { setPicks({ ...picks, [key]: value }); setError(null) }} />
      <span>Delivery due week {preview.terms.dueWeek}, final week {preview.terms.finalWeek}.
        {' '}The commissioner’s exclusive licence runs through week {preview.distributionLicenceEndWeekExclusive - 1}.</span>
      <span>{tvRenewalConditionLabel(preview.terms.dueWeek)}</span>
      <SeasonQuote preview={preview} />
      {preview.refusal && <SeasonRefusal state={state} message={preview.refusal} testid="first-season-refusal" />}
      {error && <SeasonRefusal state={state} message={error} testid="first-season-error" />}
      <button type="button" className="accent" disabled={preview.refusal !== null || !act} onClick={() => {
        const result = act?.({kind: 'orderFirstTvSeason', pilotSeasonId: offer.pilotSeasonId, roster})
        if (result && !result.ok) setError(result.error)
      }}>Confirm first-season order</button>
    </>}
  </div>
}

export function PilotOrders({ state, act, openPitch }: { state: GameState; act?: HandleTvPilotAction | undefined; openPitch?: (() => void) | undefined }) {
  const { pitches, firstSeasons } = tvPilotOffers(state)
  if (!pitches.length && !firstSeasons.length && !openPitch) return null
  const closed = pitches.filter(pitch => pitch.status !== 'offered')
  return <section className="card stack" aria-label="Pilot and first-season offers">
    <h2 style={{ margin: 0 }}>Outside television orders</h2>
    {openPitch && <button type="button" className="ghost" onClick={openPitch}>Pitch a pilot</button>}
    {pitches.filter(pitch => pitch.status === 'offered').map(offer =>
      <PilotOffer key={offer.pitchId} state={state} offer={offer} act={act} />)}
    {firstSeasons.filter(offer => offer.orderedSeasonId === null).map(offer =>
      <FirstSeasonOffer key={offer.pilotSeasonId} state={state} offer={offer} act={act} />)}
    {closed.length > 0 && <details><summary>Past pilot offers ({closed.length})</summary>
      <ul>{closed.map(offer => <li key={offer.pitchId}>{offer.title} · {offer.status === 'expired' ? `Expired week ${offer.expiresWeekExclusive}` : 'Accepted'}<OutsidePilotRole state={state} pitchId={offer.pitchId} /></li>)}</ul>
    </details>}
  </section>
}

/**
 * ASTRA Sprint 18, decision C (option a): a deadline cancellation keeps its classification and names the inability the
 * record supports: incomplete work (the credited units), or a complete master that could not be accepted at the final
 * boundary (the record keeps no reason for that, and none is invented).
 */
function deadlineExplanation(row: TvSeasonView): string {
  return row.creditedUnits < row.totalUnits
    ? `the season could not be delivered, ${row.creditedUnits} of ${row.totalUnits} units credited by the final week ${row.finalWeek}`
    : `all ${row.totalUnits} units were credited but the master could not be accepted at the final week ${row.finalWeek} (the record keeps no further reason)`
}

/** Decision C: a cancelled season's distribution licence is not revoked by the cancellation; nothing is deliverable under it. */
function cancelledLicenceText(state: GameState, row: TvSeasonView): string {
  const licence = state.rights.licences.find((l) => l.id === row.distribution.licenceId)
  if (licence === undefined) throw new Error(`season ${row.seasonId} names distribution licence ${row.distribution.licenceId}, which is not on record`)
  return state.market.tick < licence.endWeekExclusive
    ? `its distribution licence stays in force through week ${licence.endWeekExclusive - 1}, with nothing deliverable under it`
    : `its distribution licence ended at week ${licence.endWeekExclusive}`
}

/** FIX-S13B-1 items 4, 6: one closed branch per status; a delivered season reads its P16-checked availability. */
function seasonStatusText(state: GameState, row: TvSeasonView): string {
  switch (row.status) {
    case 'live': return 'In production'
    case 'cancelled': {
      if (row.cancellation === null) throw new Error(`season ${row.seasonId} is cancelled without its cancellation record`)
      const why = row.cancellation.cause === 'deadline' ? `: ${deadlineExplanation(row)}` : ''
      return `Cancelled at week ${row.cancellation.week} (${TV_CANCELLATION_LABEL[row.cancellation.cause]})${why}; ${cancelledLicenceText(state, row)}`
    }
    case 'delivered': {
      const until = row.distribution.availableUntilWeekExclusive
      if (row.deliveredWeek === null || until === null) throw new Error(`season ${row.seasonId} is delivered without its delivered week`)
      const service = row.distribution.available ? `on the commissioner\u2019s service through week ${until - 1}`
        : row.distribution.expired ? `the commissioner\u2019s window ended at week ${until}`
          : 'not on the commissioner\u2019s service: P16 no longer permits its distribution'
      return `Delivered at week ${row.deliveredWeek}; ${service}`
    }
  }
}

function SeasonStatus({ state, row }: { state: GameState; row: TvSeasonView }) {
  return <span data-testid={`season-state-${row.seasonId}`}>{seasonStatusText(state, row)}</span>
}

function FirstBroadcastAudience({ state, seasonId }: { state: GameState; seasonId: string }) {
  const airing = tvFirstAiring(state.television, seasonId)
  if (!airing) return null
  return <details>
    <summary>First broadcast audience · {campaignDate(airing.week).label}</summary>
    <table className="data"><caption>Broadcaster’s audience survey</caption>
      <thead><tr><th scope="col">Audience</th><th scope="col">Panel members</th><th scope="col">Watched</th><th scope="col">Liked the show</th></tr></thead>
      <tbody>{airing.segments.map(segment => <tr key={segment.segmentId}>
        <th scope="row">{segmentLabel(segment.segmentId)}</th><td>{segment.panel}</td><td>{segment.watched}</td><td>{segment.liked}</td>
      </tr>)}</tbody>
      <tfoot><tr><th scope="row">Total</th>
        <td>{airing.segments.reduce((sum, segment) => sum + segment.panel, 0).toLocaleString('en-US')}</td>
        <td>{airing.segments.reduce((sum, segment) => sum + segment.watched, 0)}</td>
        <td>{airing.segments.reduce((sum, segment) => sum + segment.liked, 0)}</td>
      </tr></tfoot>
    </table>
  </details>
}

function DeliveredSeasonCredits({ state, seasonId }: { state: GameState; seasonId: string }) {
  const [open, setOpen] = useState(false)
  const signed = open ? state.television?.seasons.find(season => season.seasonId === seasonId) : undefined
  const credits = signed && deliveredTvCreditsByPerson(state.television)
  return <details onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Cast and crew credits</summary>
    {signed && credits && <ul>{signed.credits.map(({ talentId, role }) => {
      const credit = credits.get(talentId)?.find(c => c.seasonId === seasonId && c.role === role)
      if (!credit) return null
      const person = state.talent.find(participant => participant.id === talentId)
      return <li key={role}>{credit.roleLabel} · {person?.name ?? 'Name unavailable'}</li>
    })}</ul>}
  </details>
}

/** The Dashboard's season rows: live progress, the cancel with its settlement shown first, settle when owed, terminal state. */
export function SeasonCard({
  state,
  onSchedule,
  onCancel,
  onSettle,
}: {
  state: GameState
  onSchedule?: ((seasonId: string, doubleBills: number[]) => ActionOutcome | undefined) | undefined
  onCancel?: ((seasonId: string) => ActionOutcome | undefined) | undefined
  onSettle?: ((agreementId: string, expectedRemaining: number, amount: number) => ActionOutcome | undefined) | undefined
}) {
  const rows = seasonRows(state)
  const [confirming, setConfirming] = useState<{ seasonId: string; state: GameState } | null>(null)
  const [refusal, setRefusal] = useState<string | null>(null)
  if (rows.length === 0) return null
  const handle = (outcome: ActionOutcome | undefined) => {
    if (outcome === undefined) return
    setRefusal(outcome.ok ? null : outcome.error)
    setConfirming(null)
  }
  return (
    <div className="card stack" data-testid="season-card">
      <h2 style={{ margin: 0 }}>Television</h2>
      {refusal !== null && <SeasonRefusal state={state} message={refusal} testid="season-action-refusal" />}
      {rows.map((row) => (
        <div className="inset stack" key={row.seasonId} data-testid={`season-row-${row.seasonId}`} style={{ gap: 4 }}>
          <span><strong>{row.seriesTitle}</strong> · {row.workLabel} · <SeasonStatus state={state} row={row} /></span>
          <EpisodeSchedule state={state} seasonId={row.seasonId} onFile={onSchedule} />
          {row.status === 'delivered' && <>
            <FirstBroadcastAudience state={state} seasonId={row.seasonId} />
            <DeliveredSeasonCredits state={state} seasonId={row.seasonId} />
          </>}
          {row.status === 'live' && (
            <>
              <span data-testid={`season-progress-${row.seasonId}`}>
                {TV_BLOCK_LABEL[row.block]} · {row.creditedUnits} of {row.totalUnits} units credited · due week {row.dueWeek}, final week {row.finalWeek}
              </span>
              {row.nextMilestone !== null && (
                <span className="hint" data-testid={`season-milestone-${row.seasonId}`}>
                  Next: {TV_MILESTONE_LABEL[row.nextMilestone.kind]} {moneyExact(row.nextMilestone.amount)} at unit {row.nextMilestone.afterUnit}
                </span>
              )}
              {row.stall !== null && <span className="hint" data-testid={`season-stall-${row.seasonId}`}>Waiting: {row.stall}</span>}
            </>
          )}
          <span className="hint" data-testid={`season-money-${row.seasonId}`}>
            Earned {moneyExact(row.agreement.earned)} of {moneyExact(row.agreement.fee)} · received {moneyExact(row.agreement.received)}
            {row.agreement.outstanding > 0 ? ` · owed ${moneyExact(row.agreement.outstanding)}` : ''}
          </span>
          {row.cancelPreview !== null && confirming?.seasonId === row.seasonId && confirming.state !== state && (
            <p role="status">The studio changed. Review the current cancellation settlement for {row.seriesTitle}.</p>
          )}
          {row.cancelPreview !== null && (confirming?.seasonId === row.seasonId && confirming.state === state ? (
            <div className="stack" style={{ gap: 4 }}>
              <span data-testid={`season-cancel-settlement-${row.seasonId}`}>
                Cancelling now returns the unearned advance {moneyExact(row.cancelPreview.refundDue)} and charges {moneyExact(row.cancelPreview.chargeDue)}:
                {' '}{moneyExact(row.cancelPreview.refundPaidNow)} refunded and {moneyExact(row.cancelPreview.chargePaidNow)} charged from cash now,
                {' '}{moneyExact(row.cancelPreview.owedAfter)} left owed. Completed work and earned fees stay.
              </span>
              <span className="btn-row">
                <button type="button" className="ghost" disabled={!onCancel} onClick={() => handle(onCancel?.(row.seasonId))} data-testid={`season-cancel-confirm-${row.seasonId}`}>
                  Confirm cancellation
                </button>
                <button type="button" className="ghost" onClick={() => setConfirming(null)} data-testid={`season-cancel-keep-${row.seasonId}`}>
                  Keep the season
                </button>
              </span>
            </div>
          ) : (
            <button type="button" className="ghost" onClick={() => setConfirming({ seasonId: row.seasonId, state })} data-testid={`season-cancel-${row.seasonId}`}>
              Cancel the season
            </button>
          ))}
          {/* FIX-S13B-1 item 6: with no cash to pay, no settle verb (the Bridge offers none either); the owed figure stays above. */}
          {row.settlePreview !== null && row.settlePreview.payableNow > 0 && (
            <button
              type="button"
              className="ghost"
              disabled={!onSettle}
              onClick={() => handle(onSettle?.(row.agreement.agreementId, row.settlePreview!.outstanding, row.settlePreview!.payableNow))}
              data-testid={`season-settle-${row.seasonId}`}
            >
              Settle {moneyExact(row.settlePreview.payableNow)} of {moneyExact(row.settlePreview.outstanding)} owed
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
