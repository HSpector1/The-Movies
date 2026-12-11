import { EmployeeNegotiation, EmployeePromises, SignedStarTrailer } from './EmployeeNegotiation.tsx'
import { employeeDecision } from '../engine/employeeNegotiation.ts'
import { StarTitle } from '../components/StarRecognition.tsx'
// ── Studio Roster (D-11.3 / .7 / .9 / .19) ───────────────────────────────────
// Manage the contracted roster: review payroll & runway, renew contracts inside
// their renewal window, and release talent (with the exact termination cost shown
// before a confirm). Filters let the player narrow by profession or to contracts in
// their renewal window. Every value shown comes from the adapter — nothing is
// recomputed here. Renew/release call the adapter action wrappers; on ok the parent
// receives the next state via onChange.

import { useEffect, useMemo, useRef, useState } from 'react'
import type { GameState, EmploymentCard } from '../engine/adapter.ts'
import {
  rosterCards,
  payrollSummary,
  renewContractAction,
  renewOfferTruths,
  releaseTalentAction,
  staffJobTitle,
} from '../engine/adapter.ts'
import { ageYears, money, moneyExact, starPower } from '../format.ts'
import { ActorTraining, type TrainingCommand } from './ActorTraining.tsx'
import { Metric } from '../components/common.tsx'
import { StaffDuties, scoutingValue, useStaffDirectory, useStaffPicks, type JobFilter, type ScoutingColumn, type SortKey } from './StaffDirectory.tsx'

import { employeeDevelopment, employeeReleaseReview, noGainOnCreditedWork, type EmployeeDevelopment } from '../engine/adapter.ts'

const STATUS_LABEL: Record<string, string> = {
  contracted: 'Contracted',
  engagedFreelancer: 'Engaged freelancer',
  availableFreelancer: 'Available freelancer',
  freeAgent: 'Free agent',
  unavailable: 'Unavailable',
}


export function StudioRoster({
  state,
  onChange,
  onBack,
  onOpenProfile,
  focusTalentId,
  focusHeadingOnMount,
  initialJob,
  onOpenMarket,
  onTraining,
}: {
  onTraining?: TrainingCommand | undefined
  initialJob?: JobFilter | undefined
  onOpenMarket?: (job: JobFilter) => void
  state: GameState
  onChange: (next: GameState) => void
  onBack: () => void
  onOpenProfile?: ((id: string) => void) | undefined
  /** Navigation-only handoff from the Studio Calendar. */
  focusTalentId?: string
  /** Generic roster destination without claiming an exact person identity. */
  focusHeadingOnMount?: boolean
}) {
  const all = useMemo(() => rosterCards(state), [state])
  const development = useMemo(() => employeeDevelopment(state, all.map(card => card.profile)), [state, all])
  const assignments = useMemo(() => new Map(all.map(card => [card.profile.id, employeeReleaseReview(state, card)])), [state, all])
  const [assignmentFilter, setAssignmentFilter] = useState('all')
  const picks = useStaffPicks(all)
  const directory = useStaffDirectory('roster', initialJob, all, picks.browse, development, assignments)
  const { scouting } = directory
  const [noGainOnly, setNoGainOnly] = useState(false)
  const columns: Array<[SortKey, string]> = [
    ['name', 'Name'], ['job', 'Job title'], ['age', 'Age'], ['ovr', 'Rating'],
    ['growth', 'OVR change'], ['credits', 'Credits'], ['salary', 'Weekly pay'],
    ['remaining', 'Weeks left'], ['assignment', 'Assignment'], ['firstScout', scouting.columns[0].label],
    ['secondScout', scouting.columns[1].label], ['looks', 'Looks'], ['potential', 'Est. potential'],
    ['workEthic', 'Work ethic'], ['starPower', 'Star power'],
  ]
  if (directory.sort === 'specialty') columns.push(['specialty', 'Peak rating'])
  const [renewalsOnly, setRenewalsOnly] = useState(false)
  const [pendingRelease, setPendingRelease] = useState<{ id: string; state: GameState } | null>(null)
  const [receipt, setReceipt] = useState('')
  const [error, setError] = useState<string | null>(null)
  const cardRefs = useRef(new Map<string, HTMLTableSectionElement>())
  const headingRef = useRef<HTMLHeadingElement | null>(null)
  const pendingInitialFocus = useRef(focusTalentId ?? null)
  const pendingHeadingFocus = useRef(
    focusTalentId === undefined && focusHeadingOnMount === true,
  )

  const payroll = payrollSummary(state)
  const cards = picks.active ? directory.list(picks.picked, 'roster', false) : directory.list(all).filter((card) => (!renewalsOnly || card.employment.contract?.renewalOpen) &&
    (!noGainOnly || noGainOnCreditedWork(development.get(card.profile.id))) &&
    (assignmentFilter === 'all' || assignmentFilter === assignments.get(card.profile.id)?.assignmentKind))

  useEffect(() => {
    const talentId = pendingInitialFocus.current
    if (talentId !== null) {
      const target = cardRefs.current.get(talentId)
      if (target) target.focus()
      else headingRef.current?.focus()
      pendingInitialFocus.current = null
      return
    }
    if (pendingHeadingFocus.current) {
      headingRef.current?.focus()
      pendingHeadingFocus.current = false
    }
  }, [all])

  function renew(talentId: string, termWeeks: number) {
    const out = renewContractAction(state, talentId, termWeeks)
    if (out.ok) {
      setError(null)
      onChange(out.next)
    } else {
      setError(out.error)
    }
  }

  function release(talentId: string) {
    const out = releaseTalentAction(state, talentId)
    if (out.ok) {
      setError(null)
      setPendingRelease(null)
      const card = all.find(employee => employee.profile.id === talentId)
      if (card?.employment.contract) setReceipt(`${card.profile.name} released · termination paid ${moneyExact(card.employment.contract.terminationCost)}.`)
      onChange(out.next)
    } else {
      setError(out.error)
    }
  }

  return (
    <div className="app-shell staff-directory employee-directory">
      <div className="topbar">
        <div className="brand">
          <span className="mark">PROJECT: STUDIO</span>
          <span className="sub">Studio Roster</span>
        </div>
        <div className="row" style={{ gap: 24 }}>
          {onOpenMarket && <button className="accent" onClick={() => onOpenMarket(directory.job)}>Browse free agents</button>}
          <button className="ghost" onClick={onBack} data-testid="roster-back">
            Back
          </button>
        </div>
      </div>

      <section className="employee-payroll" aria-label="Payroll and runway">
          <Metric label="Cash" small testid="roster-cash">
            <span className={payroll.cash < 0 ? 'money neg' : 'money pos'}>{money(payroll.cash)}</span>
          </Metric>
          <Metric label="Weekly payroll" small testid="roster-weekly">
            {money(payroll.weeklyPayroll)}
          </Metric>
          <Metric label="Annual payroll" small testid="roster-annual">
            {money(payroll.annualPayroll)}
          </Metric>
          <Metric label="Projected obligations" small testid="roster-obligations">
            {money(payroll.projectedObligations)}
          </Metric>
          <Metric label="Upcoming renewals" small testid="roster-renewals">
            {payroll.upcomingRenewals}
          </Metric>
          {/* D-17A/T1: THE studio runway — the identical figure the Dashboard shows. Payroll
              alone is a cost line above, never a second, longer-looking "runway". */}
          <Metric label="Runway" small testid="roster-runway">
            {payroll.runway.infinite ? '—' : `${payroll.runway.weeks} wk`}
          </Metric>
      </section>

      <div className="card stack">
        <div className="spread">
          <h2 ref={headingRef} tabIndex={-1} data-testid="roster-heading">My Studio <span className="staff-count">{cards.length === all.length ? all.length : `${cards.length} of ${all.length}`}</span></h2>
          <div className="row" style={{ gap: 16 }}>
            {directory.controls}
            {picks.controls}
            <label className="row" style={{ gap: 6 }}>
              <input
                type="checkbox"
                checked={renewalsOnly}
                onChange={e => { picks.browse(); setRenewalsOnly(e.target.checked) }}
                data-testid="roster-filter-renewals"
              />
              <span className="hint">Renewals only</span>
            </label>
            <label>Assignment
              <select value={assignmentFilter} onChange={event => { picks.browse(); setAssignmentFilter(event.target.value) }}>
                <option value="all">All assignments</option><option value="training">Actor training</option><option value="available">Available</option>
                <option value="production">Film production</option><option value="script">Screenplay</option>
                <option value="research">Research</option><option value="television">Television</option>
                <option value="construction">Construction</option><option value="upkeep">Set upkeep</option><option value="unavailable">Unavailable</option>
              </select>
            </label>
            <label className="row"><input type="checkbox" checked={noGainOnly} onChange={event => { picks.browse(); setNoGainOnly(event.target.checked) }} /> No rating gain on credited work</label>
          </div>
        </div>
        {scouting.controls}
        <p className="hint employee-period">Select names to compare employees. Development · weeks {Math.max(0, state.market.tick - 51)}–{state.market.tick} · Primary-role film credits across studios</p>
        {receipt && <p role="status">{receipt}</p>}

        {error !== null && (
          <div className="errbox" role="alert" data-testid="error-box">
            {error}
          </div>
        )}

        {cards.length === 0 ? (
          <div className="empty" data-testid="roster-empty">
            No employees match the current filter.
          </div>
        ) : (
          <div className="staff-table-scroll" tabIndex={0} role="region" aria-label="Employee comparison">
            <table className="staff-table" aria-label="My Studio employees" data-testid="roster-list">
              <thead><tr>{columns.map(([key, label]) =>
                <th scope="col" key={key} aria-sort={directory.sort === key ? (directory.ascending ? 'ascending' : 'descending') : 'none'}>
                  <button type="button" onClick={() => directory.orderBy(key)}>{label}
                    {directory.sort === key && <span aria-hidden="true">{directory.ascending ? ' ↑' : ' ↓'}</span>}
                  </button>
                </th>)}<th scope="col">Actions</th></tr></thead>
            {cards.map((card) => (
              <RosterCard
                key={card.profile.id}
                card={card}
                pick={picks.checkbox(card)}
                onTraining={onTraining}
                assignmentReview={assignments.get(card.profile.id)!}
                columns={scouting.columns}
                showPeak={directory.sort === 'specialty'}
                development={development.get(card.profile.id)!}
                state={state}
                pendingRelease={pendingRelease?.id === card.profile.id && pendingRelease.state === state}
                onAskRelease={() => { setError(null); setPendingRelease({ id: card.profile.id, state }) }}
                onCancelRelease={() => setPendingRelease(null)}
                onConfirmRelease={() => release(card.profile.id)}
                onRenew={renew}
                onProposal={onChange}
                onOpenProfile={onOpenProfile}
                cardRef={(node) => {
                  if (node) cardRefs.current.set(card.profile.id, node)
                  else cardRefs.current.delete(card.profile.id)
                }}
              />
            ))}
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

// One employee card: identity, all four discipline OVRs, potential, contract terms,
// termination cost, and renew/release actions.
function RosterCard({
  card, pick,
  columns,
  showPeak,
  assignmentReview,
  development,
  state,
  pendingRelease,
  onAskRelease,
  onCancelRelease,
  onConfirmRelease,
  onRenew,
  onProposal,
  onOpenProfile,
  onTraining,
  cardRef,
}: {
  onTraining?: TrainingCommand | undefined
  card: EmploymentCard
  pick: import('react').ReactNode
  columns: readonly ScoutingColumn[]
  showPeak: boolean
  assignmentReview: ReturnType<typeof employeeReleaseReview>
  development: EmployeeDevelopment
  state: GameState
  pendingRelease: boolean
  onAskRelease: () => void
  onCancelRelease: () => void
  onConfirmRelease: () => void
  onProposal: (next: GameState) => void
  onRenew: (talentId: string, termWeeks: number) => void
  onOpenProfile?: ((id: string) => void) | undefined
  cardRef?: (node: HTMLTableSectionElement | null) => void
}) {
  const { profile, employment } = card
  const contract = employment.contract
  const primary = profile.disciplines.find((d) => d.isPrimary)
  const id = profile.id

  // D-17A/T5: renewal terms come from `renewOfferTruths`, which prices each term with the
  // SAME `contractOffer` the renew action itself calls — so the salary, the bonus, the whole
  // guaranteed obligation and its runway consequence are the real ones, not a placeholder set
  // of term lengths with an unknown price (which is what this screen used to offer).
  const [trainingOpen, setTrainingOpen] = useState(false)
  const [termsOpen, setTermsOpen] = useState(false)
  const decision = employeeDecision(state, id)
  const renewOffers = termsOpen && !decision && contract?.renewalOpen ? renewOfferTruths(state, id) : []

  const { hold, assignment } = assignmentReview
  const growth = development.operational ? '—' : development.recorded === 0
    ? (development.incomplete ? 'Not recorded' : 'No recorded credits')
    : (development.change > 0 ? '+' : '') + development.change + (development.incomplete ? ' (partial)' : '')
  return (
    <tbody className="staff-row" data-testid={`roster-card-${id}`} ref={cardRef} tabIndex={-1}>
      <tr>
        <th scope="row">
          {pick}<h3>{onOpenProfile
            ? <button type="button" className="linkish" data-testid={`roster-open-profile-${id}`}
                aria-label={`View ${profile.name}’s profile`} onClick={() => onOpenProfile(id)}>{profile.name}</button>
            : profile.name}</h3>

          <StarTitle fame={profile.fame} />
          {decision && <span className="hint">Contract decision {decision.date} · {decision.competitors} competing {decision.competitors === 1 ? 'offer' : 'offers'}</span>}
        </th>
        <td>{staffJobTitle(profile)}</td><td>{ageYears(profile.age)}</td><td>{primary?.ovr ?? '—'}</td>
        <td data-stat="growth" className="employee-growth">{growth}</td>
        <td data-stat="credits">{development.operational ? '—' : development.incomplete ? `${development.credits} known` : development.credits}</td>
        <td>{contract ? moneyExact(contract.weeklySalary) : '—'}</td><td>{contract?.remainingWeeks ?? '—'}</td>
        <td className="employee-assignment" title={hold || assignment} data-testid={`roster-assignment-${id}`}>{hold || assignment}</td>
        {columns.map(col => <td key={col.key} data-stat={col.key}>{scoutingValue(card, col.key) ?? '—'}</td>)}
        <td>{profile.scouting.beauty ?? '—'}</td><td>{primary ? `${primary.potentialLow}–${primary.potentialHigh}` : '—'}</td>
        <td>{profile.workEthic}</td><td>{starPower(profile.fame)}</td>
        {showPeak && <td>{Math.max(...profile.disciplines.map(d => d.ovr))}</td>}

        <td><div className="employee-actions"><button type="button" className="linkish" data-testid={`roster-manage-${id}`} aria-expanded={termsOpen || pendingRelease}
          onClick={() => { setTrainingOpen(false); setTermsOpen(!termsOpen); onCancelRelease() }} aria-label={`Review contract for ${profile.name}`}>Review</button>
          {onTraining && contract && profile.role === 'actor' && profile.age >= 18 && (
            <button type="button" className="linkish" aria-label={'Training for ' + profile.name} aria-expanded={trainingOpen}
              onClick={() => { onCancelRelease(); setTermsOpen(false); setTrainingOpen(!trainingOpen) }}>Training</button>
          )}
          <button type="button" className="ghost" data-testid={`roster-release-${id}`} disabled={hold !== null || !contract}
            title={hold ?? undefined} onClick={() => { setTrainingOpen(false); setTermsOpen(true); onAskRelease() }}>Release</button>
          </div></td>
      </tr>
      {trainingOpen && onTraining && !pendingRelease && (
        <tr className="staff-terms-row"><td colSpan={16 + Number(showPeak)}><ActorTraining state={state} talentId={id} onTraining={onTraining} /></td></tr>
      )}
      {(termsOpen || pendingRelease) && <tr className="staff-terms-row"><td colSpan={16 + Number(showPeak)}>
        <div className="stack">
          <StaffDuties card={card} />
          <div className="row" style={{ gap: 16 }}>
            {profile.disciplines.map((d) => (
              <Metric
                key={d.discipline}
                label={d.isPrimary ? `${d.label} ★` : d.label}
                small
                testid={`roster-ovr-${id}-${d.discipline}`}
              >
                {d.ovr}
              </Metric>
            ))}
          </div>

          <div className="spread">
            <span className="hint">Star power: {starPower(profile.fame)}</span>
            <span className="hint">Work ethic: {profile.workEthicLabel}</span>
          </div>
          {primary && (
            <span className="hint">
              <span className="tag estimate" style={{ marginRight: 6 }}>
                Est
              </span>
              {primary.label} potential {primary.potentialTier} · OVR {primary.potentialLow}–
              {primary.potentialHigh}
            </span>
          )}

          <div className="sep" />

          <div className="spread">
            <span className="hint">Status</span>
            <span className="mono">{STATUS_LABEL[employment.status] ?? employment.status}</span>
          </div>
          {contract === null ? (
            <p className="hint">No active contract.</p>
          ) : (
            <>
              <div className="row" style={{ gap: 24 }}>
                <Metric label="Annual salary" small testid={`roster-salary-${id}`}>
                  {moneyExact(contract.annualSalary)}
                </Metric>
                <Metric label="Signed term" small>
                  {contract.termWeeks} weeks · signed week {contract.startWeek}
                </Metric>
                <Metric label="Signing bonus paid" small>
                  {moneyExact(contract.signingBonus)}
                </Metric>
                <Metric label="Contract ends" small testid={`roster-ends-${id}`}>
                  week {contract.endWeekExclusive} · {(contract.remainingWeeks / 52).toFixed(1)} yr left
                </Metric>
                <Metric label="Termination cost" small testid={`roster-termcost-${id}`}>
                  {moneyExact(contract.terminationCost)}
                </Metric>
              </div>
              {development.incomplete && !development.operational && <p className="hint">
                Some releases in this period lack complete credit or rating records. The change shown includes only recorded primary-role work.
              </p>}

              <SignedStarTrailer state={state} id={id} />
              <EmployeePromises state={state} id={id} />
              {decision && <EmployeeNegotiation state={state} id={id} onChange={onProposal} />}
              {!decision && contract.renewalOpen && (
                <div className="stack" data-testid={`roster-renew-${id}`}>
                  <span className="hint">Renewal window open</span>
                  {renewOffers.map((t) => {
                    const wk = (r: { infinite: boolean; weeks: number | null }) =>
                      r.infinite ? '—' : `${r.weeks} wk`
                    return (
                      <div className="stack" key={t.termWeeks} style={{ gap: 2 }}>
                        <button
                          className="accent"
                          onClick={() => onRenew(id, t.termWeeks)}
                          data-testid={`roster-renew-${id}-${t.termWeeks}`}
                        >
                          Renew {t.termWeeks / 52} yr · {money(t.annualSalary)}/yr ·{' '}
                          {money(t.obligation.signingBonus)} bonus
                        </button>
                        <span className="hint" data-testid={`offer-obligation-${id}-${t.termWeeks}`}>
                          Commits <strong>{moneyExact(t.obligation.total)}</strong> over {t.termWeeks}{' '}
                          weeks &mdash; {moneyExact(t.obligation.guaranteedComp)} guaranteed salary (
                          {money(t.obligation.weeklySalary)}/wk) plus{' '}
                          {moneyExact(t.obligation.signingBonus)} paid now.
                        </span>
                        <span className="hint" data-testid={`offer-runway-${id}-${t.termWeeks}`}>
                          Runway {wk(t.runway.before)} &rarr; {wk(t.runway.after)}
                          {t.bonusAffordable ? '' : ' · the renewal bonus alone exceeds current cash'}
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          )}

          {pendingRelease && contract && <div className="btn-row" aria-label={`Release ${profile.name}`}>
            <span>End {profile.name}’s employment now for {moneyExact(contract.terminationCost)}?</span>
            <button type="button" className="primary" onClick={onConfirmRelease} data-testid={`roster-confirm-release-${id}`}>
              Confirm release · {moneyExact(contract.terminationCost)}
            </button>
            <button type="button" className="ghost" onClick={onCancelRelease} data-testid={`roster-cancel-release-${id}`}>Cancel</button>
          </div>}
        </div>
      </td></tr>}
    </tbody>
  )
}
