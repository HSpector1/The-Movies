import { StarTitle } from '../components/StarRecognition.tsx'
// ── Hiring Market (D-11.6 / .10) ─────────────────────────────────────────────
// Two markets, one screen. The CONTRACT market lists free agents the studio can sign
// to ongoing payroll (offer options per card). The FREELANCER market is informational
// only: it shows the one-film premium fee for each available freelancer, but freelancers
// are chosen during film assembly, not signed here. A sort control lets the player weigh
// an expensive star against an affordable specialist. Every value comes from the adapter —
// no salary/fee/OVR is computed here.

import { useEffect, useMemo, useRef, useState } from 'react'
import type { GameState, EmploymentCard, ContractOffer, CastSlot, OutreachAction, TalentSubmissionAction, ActionOutcome } from '../engine/adapter.ts'
import {
  castingOutreachBoard,
  talentSubmissionsBoard,
  hiringMarketCards,
  freelancerMarketCards,
  gateHiringEligibleCards,
  signContractAction,
  signOfferTruth,
  selectCash,
  offerObligation,
  staffJobTitle,
} from '../engine/adapter.ts'
import { money, moneyExact, starPower, ageYears } from '../format.ts'
import { TalentSubmissions } from './TalentSubmissions.tsx'
import { CrossoverAuditions } from './CrossoverAuditions.tsx'
import { CrossoverCreator } from './CrossoverCreator.tsx'
import { CareerUpdates } from '../components/CareerUpdates.tsx'
import { Metric } from '../components/common.tsx'
import { StaffComparison, StaffDuties, referenceOffer, scoutingValue, useStaffDirectory, useStaffPicks, type JobFilter, type ScoutingColumn, type SortKey } from './StaffDirectory.tsx'

const baseColumns: ReadonlyArray<[SortKey, string]> = [
  ['name', 'Name'], ['job', 'Job title'], ['age', 'Age'], ['ovr', 'Rating'],
  ['looks', 'Looks'], ['potential', 'Est. potential'], ['workEthic', 'Work ethic'], ['starPower', 'Star power'],
  ['salary', 'Weekly ask'], ['bonus', 'Signing bonus'],
]

export function HiringMarket({
  state,
  onChange,
  onCreate,
  onBack,
  focusTalentId,
  initialJob,
  initialOutreach,
  initialSubmissions,
  onOutreach,
  onSubmission,
  arrivalPeriod,
  onOpenRoster,
  onOpenProfile,
}: {
  arrivalPeriod?: { from: number; to: number } | undefined
  initialJob?: JobFilter | undefined
  initialOutreach?: { projectId?: string } | undefined
  initialSubmissions?: boolean | undefined
  onSubmission?: (action: TalentSubmissionAction) => ActionOutcome | undefined
  onOutreach?: (action: OutreachAction) => ActionOutcome | undefined
  onOpenProfile?: (talentId: string) => void
  onOpenRoster?: (job: JobFilter) => void
  state: GameState
  onChange: (next: GameState) => void
  onCreate: () => void // D-11.A: open the Talent Creator to add a Custom Talent (free agent)
  onBack: () => void
  /** World-first Gate handoff: focus one exact current eligible contract card, once. */
  focusTalentId?: string
}) {
  const market = useMemo(() => hiringMarketCards(state).filter((card) => card.employment.offerOptions.length > 0), [state])
  const picks = useStaffPicks(market)
  const [pinnedId, setPinnedId] = useState<string | null>(null)
  const directory = useStaffDirectory('market', initialJob, market, () => {
    picks.browse()
    setPinnedId(null)
  })
  const { columns: scoutColumns, controls: scoutingControls } = directory.scouting
  const columns: ReadonlyArray<[SortKey, string]> = [
    ...baseColumns.slice(0, 4), ['firstScout', scoutColumns[0].label], ['secondScout', scoutColumns[1].label],
    ...baseColumns.slice(4),
  ]
  const [submissionsOpen, setSubmissionsOpen] = useState(initialSubmissions === true)
  const [submittedOnly, setSubmittedOnly] = useState(false)
  const focusSubmission = useRef<string | null>(null)
  const [expandedTerms, setExpandedTerms] = useState<Set<string>>(() => new Set())
  const inbox = useMemo(() => submissionsOpen ? talentSubmissionsBoard(state) : null, [state, submissionsOpen])
  const submitted = useMemo(() => new Map(inbox?.submissions.filter(row => row.status === 'available').map(row => [row.talentId, row])), [inbox])
  const [auditionsOpen, setAuditionsOpen] = useState(initialOutreach !== undefined)
  const [projectId, setProjectId] = useState(initialOutreach?.projectId ?? '')
  const [part, setPart] = useState<CastSlot>('lead')
  const outreach = useMemo(() => auditionsOpen ? castingOutreachBoard(state, projectId, part) : null,
    [auditionsOpen, state, projectId, part])
  const candidates = useMemo(() => new Map(outreach?.candidates.map(row => [row.talentId, row])), [outreach])
  const [showCrossover, setShowCrossover] = useState(false)
  const crossoverButton = useRef<HTMLButtonElement>(null)
  const createdPerson = useRef<string | null>(null)
  const [receipt, setReceipt] = useState('')
  const [error, setError] = useState<string | null>(null)
  const contractHeadingRef = useRef<HTMLHeadingElement | null>(null)
  const cardHeadingRefs = useRef(new Map<string, HTMLHeadingElement>())
  const pendingInitialFocus = useRef(focusTalentId ?? null)
  const pendingSign = useRef<{ id: string; receipt: string } | null>(null)

  const cash = selectCash(state)
  const freelancers = useMemo(() => freelancerMarketCards(state), [state])
  const [arrivalFilter, setArrivalFilter] = useState(arrivalPeriod)
  const yearStart = Math.floor(state.market.tick / 52) * 52
  const filtered = directory.list(market).filter(({ profile }) => {
    if (outreach && !candidates.has(profile.id)) return false
    if (inbox && submittedOnly && !submitted.has(profile.id)) return false
    const week = profile.scouting.arrivalWeek
    return !arrivalFilter || (week != null && week >= arrivalFilter.from && week <= arrivalFilter.to)
  })
  const pinned = inbox && pinnedId && submitted.has(pinnedId) && !filtered.some(card => card.profile.id === pinnedId)
    ? market.find(card => card.profile.id === pinnedId) : undefined
  const contractCards = picks.active ? directory.list(picks.picked, 'market', false) : pinned ? [pinned, ...filtered] : filtered
  const freelancerCards = directory.list(freelancers, 'freelance')
  const extraColumn = directory.sort === 'contractValue' ? 'Term value' :
    directory.sort === 'specialty' ? 'Peak rating' : undefined

  // The Gate carries identity only. Resolve that identity independently from the current
  // canonical Hiring read model, then consume the initial focus request exactly once. The
  // shared adapter helper owns the complete Gate eligibility predicate; the local count keeps
  // duplicate rendered cards from turning Map last-write-wins behavior into focus authority.
  useEffect(() => {
    const talentId = pendingInitialFocus.current
    if (talentId === null) return

    const exactCards = contractCards.filter((card) => card.profile.id === talentId)
    const eligibleCards = gateHiringEligibleCards(state)
    const exactEligibleCards = eligibleCards?.filter((card) => card.profile.id === talentId) ?? []
    const exactHeading = eligibleCards !== null &&
      exactCards.length === 1 &&
      exactEligibleCards.length === 1
        ? cardHeadingRefs.current.get(talentId) ?? null
        : null

    if (exactHeading !== null) {
      exactHeading.focus({ preventScroll: true })
      exactHeading.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    } else {
      contractHeadingRef.current?.focus({ preventScroll: true })
    }
    pendingInitialFocus.current = null
  }, [contractCards, state])

  // Announce a signing once the accepted state actually contains the contract.
  useEffect(() => {
    const pending = pendingSign.current
    if (!pending || !state.contracts.some((contract) => contract.talentId === pending.id)) return
    pendingSign.current = null
    setReceipt(pending.receipt)
    contractHeadingRef.current?.focus({ preventScroll: true })
  }, [state])

  useEffect(() => {
    if (createdPerson.current === null) return
    const row = cardHeadingRefs.current.get(createdPerson.current)
    if (!row) return
    createdPerson.current = null
    row.focus()
  }, [market])

  useEffect(() => {
    const id = focusSubmission.current
    if (!id) return
    const heading = cardHeadingRefs.current.get(id)
    if (heading) {
      heading.focus()
      heading.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
      focusSubmission.current = null
    }
  }, [expandedTerms])

  function reviewSubmission(id: string) {
    picks.browse()
    focusSubmission.current = id
    setPinnedId(id)
    setExpandedTerms(current => new Set(current).add(id))
  }

  function actOnSubmission(action: TalentSubmissionAction) {
    const outcome = onSubmission?.(action)
    if (!outcome?.ok) {
      setError(outcome?.error ?? 'The studio has changed. Review the current submission.')
      setReceipt('')
      return
    }
    setError(null)
    setReceipt(action.kind === 'requestTalentRecommendation' ? 'Recommendation requested.' : 'Submission moved to history.')
  }

  function actOnAudition(action: OutreachAction) {
    const outcome = onOutreach?.(action)
    if (outcome?.ok) {
      const contact = action.kind === 'inviteCrossover'
        ? outreach?.candidates.find(candidate => candidate.talentId === action.talentId)
        : outreach?.contacts.find(row => row.id === action.contactId)
      const name = contact?.name ?? 'the performer'
      setReceipt(action.kind === 'inviteCrossover' ? `Invitation sent to ${name}.`
        : action.kind === 'requestCrossoverAudition' ? `Self-tape requested from ${name}.` : `Contact closed for ${name}.`)
    } else setReceipt('')
    setError(outcome?.ok ? null : outcome?.error ?? 'The studio has changed. Review the current audition before continuing.')
  }

  function sign(talentId: string, termWeeks: number) {
    setReceipt('')
    const out = signContractAction(state, talentId, termWeeks)
    if (out.ok) {
      setError(null)
      const name = contractCards.find((card) => card.profile.id === talentId)?.profile.name
      pendingSign.current = { id: talentId, receipt: `${name ?? 'Free agent'} signed for ${termWeeks / 52} ${termWeeks === 52 ? 'year' : 'years'}.` }

      onChange(out.next)
    } else {
      setError(out.error)
    }
  }

  return (
    <div className="app-shell staff-directory staff-market">
      <div className="topbar">
        <div className="brand">
          <span className="mark">PROJECT: STUDIO</span>
          <span className="sub">Hiring Market</span>
        </div>
        <div className="row" style={{ gap: 24 }}>
          <Metric label="Cash" testid="hiring-cash">
            <span className={cash < 0 ? 'money neg' : 'money pos'}>{money(cash)}</span>
          </Metric>
          {onOpenRoster && <button className="accent" onClick={() => onOpenRoster(directory.job)}>Studio roster</button>}
          <button type="button" className="ghost" ref={crossoverButton} aria-expanded={showCrossover}
            onClick={() => setShowCrossover(!showCrossover)}>Create crossover star</button>
          <button className="ghost" onClick={onCreate} data-testid="hiring-create-talent">
            Create Custom Talent
          </button>
          <button className="ghost" onClick={onBack} data-testid="hiring-back">
            Back
          </button>
        </div>
      </div>

      {showCrossover && <CrossoverCreator state={state} onBack={() => {
        setShowCrossover(false)
        crossoverButton.current?.focus()
      }} onCreated={(next, id, name) => {
        picks.browse()
        createdPerson.current = id
        directory.resetFilters()
        setArrivalFilter(undefined)
        setShowCrossover(false)
        setError(null)
        setReceipt(`${name} joined the free-agent pool.`)
        onChange(next)
      }} />}

      {onOpenProfile && <CareerUpdates state={state} onOpenProfile={onOpenProfile} />}

      {error !== null && (
        <div className="errbox" role="alert" data-testid="error-box">
          {error}
        </div>
      )}

      <div className="card stack">
        <div className="spread">
          <h2 ref={contractHeadingRef} tabIndex={-1} data-testid="hiring-contract-heading">
            Free agents <span className="staff-count" data-testid="hiring-count">
              {picks.active ? `${contractCards.length} selected of ${market.length}` : outreach ? `${contractCards.length} of ${candidates.size} crossover performers` : !directory.filtered && !arrivalFilter && !(inbox && submittedOnly) ? market.length : `${contractCards.length} of ${market.length}`}
            </span>
          </h2>
          {onSubmission && <button type="button" aria-expanded={submissionsOpen} onClick={() => {
            picks.browse()
            setSubmissionsOpen(!submissionsOpen)
            setAuditionsOpen(false)
            setPinnedId(null)
            setError(null)
          }}>Talent submissions{state.talentSubmissions?.submissions.length ? ' (' + state.talentSubmissions.submissions.length + ')' : ''}</button>}
          {onOutreach && <button type="button" aria-expanded={auditionsOpen} onClick={() => {
            picks.browse()
            setSubmissionsOpen(false)
            setPinnedId(null)
            setAuditionsOpen(!auditionsOpen)
            setError(null)
          }}>Crossover auditions{state.castingOutreach?.length ? ` (${state.castingOutreach.length})` : ''}</button>}
          <button type="button" aria-pressed={arrivalFilter !== undefined}
            onClick={() => { picks.browse(); setArrivalFilter(arrivalFilter ? undefined : { from: yearStart, to: state.market.tick }) }}>
            {arrivalFilter === arrivalPeriod && arrivalPeriod ? 'Reported arrivals' : 'This year’s prospects'}
          </button>
        </div>
        {directory.controls}
        {picks.controls}
        {inbox && <TalentSubmissions board={inbox} onAction={actOnSubmission} onReview={reviewSubmission}
          compareOnly={submittedOnly} onCompare={value => { picks.browse(); setPinnedId(null); setSubmittedOnly(value) }} />}
        {outreach && <CrossoverAuditions board={outreach} part={part} projectId={projectId}
          onPart={setPart} onProject={setProjectId} onAction={actOnAudition} />}
        {scoutingControls}
        <p className="hint">
          Select names to compare them together. Weekly ask and signing bonus are for one year. Choose Review terms beside a name to sign a contract.
        </p>
        <div role="status" className="staff-receipt">{receipt}</div>

        {!picks.active && pinned && <p className="hint">{pinned.profile.name} is shown for this review alongside your filtered results.{' '}
          <button type="button" onClick={() => setPinnedId(null)}>Return to filtered results</button>
        </p>}
        {contractCards.length === 0 ? (
          <div className="empty" data-testid="hiring-empty">
            No free agents match these filters.
          </div>
        ) : (
          <div className="staff-table-scroll" tabIndex={0} role="region" aria-label="Free-agent comparison">
            <table className="staff-table" aria-label="Free agents" data-testid="hiring-list">
              <thead>
                <tr>
                  {columns.map(([key, label]) => (
                    <th key={key} scope="col" aria-sort={directory.sort === key ? (directory.ascending ? 'ascending' : 'descending') : 'none'}>
                      <button type="button" onClick={() => directory.orderBy(key)}>
                        {label}{directory.sort === key && <span aria-hidden="true">{directory.ascending ? ' ↑' : ' ↓'}</span>}
                      </button>
                    </th>
                  ))}
                  {extraColumn && <th scope="col" aria-sort={directory.ascending ? 'ascending' : 'descending'}>
                    <button type="button" onClick={() => directory.orderBy(directory.sort)}>{extraColumn}</button>
                  </th>}
                  {inbox && <th scope="col">Submission</th>}
                  {outreach && <th scope="col">Audition</th>}
                </tr>
              </thead>
              {contractCards.map((card) => (
                <HiringCard
                  key={card.profile.id}
                  card={card}
                  pick={picks.checkbox(card)}
                  sort={directory.sort}
                  scoutColumns={scoutColumns}
                  state={state}
                  onSign={sign}
                  showSubmission={inbox !== null}
                  submission={submitted.get(card.profile.id)}
                  reviewOpen={expandedTerms.has(card.profile.id)}
                  toggleReview={() => {
                    const id = card.profile.id
                    setExpandedTerms(current => {
                      const next = new Set(current)
                      if (next.has(id)) next.delete(id)
                      else next.add(id)
                      return next
                    })
                    if (id === pinnedId) setPinnedId(null)
                  }}
                  showAudition={outreach !== null}
                  invitation={candidates.get(card.profile.id)}
                  onInvite={() => actOnAudition({ kind: 'inviteCrossover', projectId, slot: part, talentId: card.profile.id })}
                  headingRef={(heading) => {
                    if (heading === null) cardHeadingRefs.current.delete(card.profile.id)
                    else cardHeadingRefs.current.set(card.profile.id, heading)
                  }}
                />
              ))}
            </table>
          </div>
        )}
      </div>

      <div style={{ height: 16 }} />

      <details className="card staff-freelancers">
        <summary>One-film freelancers ({freelancerCards.length})</summary>
        <p className="hint">
          Choose a freelancer during film assembly to pay the listed one-film fee.
        </p>

        {freelancerCards.length === 0 ? (
          <div className="empty" data-testid="freelancer-empty">
            No freelancers match these filters.
          </div>
        ) : (
          <div className="staff-list" data-testid="freelancer-list">
            {freelancerCards.map((card) => (
              <FreelancerCard key={card.profile.id} card={card} sort={directory.sort} />
            ))}
          </div>
        )}
      </details>
    </div>
  )
}

// One signable contract card: identity + primary read + potential + sign offers.
function HiringCard({
  card, pick,
  sort,
  scoutColumns,
  state,
  onSign,
  invitation,
  showAudition,
  onInvite,
  showSubmission,
  submission,
  reviewOpen,
  toggleReview,
  headingRef,
}: {
  card: EmploymentCard
  pick: import('react').ReactNode
  sort: SortKey
  scoutColumns: readonly ScoutingColumn[]
  state: GameState
  onSign: (talentId: string, termWeeks: number) => void
  showAudition: boolean
  invitation: ReturnType<typeof castingOutreachBoard>['candidates'][number] | undefined
  onInvite: () => void
  showSubmission: boolean
  submission: ReturnType<typeof talentSubmissionsBoard>['submissions'][number] | undefined
  reviewOpen: boolean
  toggleReview: () => void
  headingRef: (heading: HTMLHeadingElement | null) => void
}) {
  const { profile, employment } = card
  const primary = profile.disciplines.find((d) => d.isPrimary)
  const id = profile.id

  const offer = referenceOffer(card)
  const obligation = offer && offerObligation(offer)
  const cheapestBonus = Math.min(...employment.offerOptions.map(option => option.signingBonus))
  const shortfall = cheapestBonus - selectCash(state)
  const showExtra = sort === 'contractValue' || sort === 'specialty'

  return (
    <tbody className="staff-row" data-testid={`hiring-card-${id}`}>
      <tr>
        <th scope="row">{pick}<h3 ref={headingRef} tabIndex={-1} data-testid={`hiring-card-heading-${id}`}>{profile.name}</h3>
          <small className="staff-pinned-role">{staffJobTitle(profile)}</small>
          <StarTitle fame={profile.fame} />
          {profile.scouting.originLabel && <small className="staff-origin">{profile.scouting.originLabel}</small>}
          <button type="button" className="staff-review" title={`Choose a contract to hire ${profile.name}`} aria-expanded={reviewOpen}
            data-testid={`review-terms-${id}`} onClick={event => {
              const region = event.currentTarget.closest('.staff-table-scroll')
              if (region && !reviewOpen) region.scrollLeft = 0
              toggleReview()
            }}>Review terms</button>
          {shortfall > 0 && <small className="staff-origin">Needs {moneyExact(shortfall)} more cash to sign</small>}
        </th>
        <td>{staffJobTitle(profile)}</td>
        <td data-stat="age">{ageYears(profile.age)}</td>
        <td data-stat="rating" title={primary?.label}>{primary?.ovr ?? '—'}</td>
        {scoutColumns.map((col) => <td key={col.key} data-stat={col.key}>{scoutingValue(card, col.key) ?? '—'}</td>)}
        <td data-stat="looks">{profile.scouting.beauty ?? '—'}</td>
        <td data-stat="potential">{primary ? `${primary.potentialLow}–${primary.potentialHigh}` : '—'}</td>
        <td data-stat="workEthic" title={profile.workEthicLabel}>{profile.workEthic}</td>
        <td>{starPower(profile.fame)}</td>
        <td>{obligation ? moneyExact(obligation.weeklySalary) : '—'}</td>
        <td>{offer ? moneyExact(offer.signingBonus) : '—'}</td>
        {showExtra && <td>{sort === 'specialty' ? Math.max(...profile.disciplines.map((d) => d.ovr)) :
          obligation ? moneyExact(obligation.total) : '—'}</td>}
        {showSubmission && <td>{submission ? <>{submission.sourceLabel}<small className="staff-origin">Week {submission.receivedWeek}
          {submission.fit !== null && ' · Part fit ' + submission.fit + '/100'}</small></> : '—'}</td>}
        {showAudition && <td className="audition-invite">{invitation ? <>
          <button type="button" onClick={onInvite} aria-label={`Invite ${profile.name} to audition`}
            disabled={invitation.inviteRefusal !== null}>Invite to audition</button>
          {invitation.inviteRefusal && <small className="staff-origin">{invitation.inviteRefusal}</small>}
        </> : '—'}</td>}
      </tr>
      {reviewOpen && <tr className="staff-terms-row"><td colSpan={baseColumns.length + scoutColumns.length + Number(showExtra) + Number(showAudition) + Number(showSubmission)}>
        <div className="stack">
          {profile.scouting.biography && <p>{profile.scouting.biography}</p>}
          <StaffDuties card={card} />
          <div className="spread">
            <span className="hint">Star power: {starPower(profile.fame)}</span>
            {primary && (
              <span className="hint">
                <span className="tag estimate" style={{ marginRight: 6 }}>
                  Est
                </span>
                {primary.potentialTier} · OVR {primary.potentialLow}–{primary.potentialHigh}
              </span>
            )}
          </div>

          {employment.offerOptions.length === 0 ? (
            <p className="hint">No offers available.</p>
          ) : (
            <div className="stack" data-testid={`hiring-offers-${id}`}>
              {employment.offerOptions.map((offer) => (
                <OfferRow key={offer.termWeeks} id={id} offer={offer} state={state} onSign={onSign} />
              ))}
            </div>
          )}
        </div>
      </td></tr>}
    </tbody>
  )
}

// ── D-17A/T5 — one offer, with what it actually commits the studio to ─────────
// Signing is the largest recurring commitment in the game and the screen used to price it
// with two of its three numbers (annual salary, signing bonus) and none of its consequences.
// Every figure below comes from `signOfferTruth` — the engine's own `offerObligation` and
// the ONE runway rule — evaluated against the exact offer the sign action will use.
function OfferRow({
  id,
  offer,
  state,
  onSign,
}: {
  id: string
  offer: ContractOffer
  state: GameState
  onSign: (talentId: string, termWeeks: number) => void
}) {
  const truth = signOfferTruth(state, offer)
  const o = truth.obligation
  const before = truth.runway.before
  const after = truth.runway.after
  const wk = (r: { infinite: boolean; weeks: number | null }) => (r.infinite ? '—' : `${r.weeks} wk`)
  return (
    <div className="stack" style={{ gap: 2 }}>
      <button
        className="primary"
        onClick={() => onSign(id, offer.termWeeks)}
        data-testid={`hiring-sign-${id}-${offer.termWeeks}`}
      >
        Sign {offer.termWeeks / 52} yr · {money(offer.annualSalary)}/yr ·{' '}
        {money(offer.signingBonus)} bonus
      </button>
      <span className="hint" data-testid={`offer-obligation-${id}-${offer.termWeeks}`}>
        Commits <strong>{moneyExact(o.total)}</strong> over {offer.termWeeks} weeks &mdash;{' '}
        {moneyExact(o.guaranteedComp)} guaranteed salary ({money(o.weeklySalary)}/wk) plus{' '}
        {moneyExact(o.signingBonus)} paid now.
      </span>
      <span className="hint" data-testid={`offer-runway-${id}-${offer.termWeeks}`}>
        Runway {wk(before)} &rarr; {wk(after)}
        {truth.bonusAffordable ? '' : ' · the signing bonus alone exceeds current cash'}
      </span>
    </div>
  )
}

// One informational freelancer card: identity + primary read + the one-film fee. No
// sign button — freelancers are chosen in film assembly.
function FreelancerCard({ card, sort }: { card: EmploymentCard; sort: SortKey }) {
  return (
    <div className="staff-row" data-testid={`freelancer-card-${card.profile.id}`}>
      <StaffComparison sort={sort} kind="freelance" card={card} name={<strong>{card.profile.name}</strong>} />
    </div>
  )
}
