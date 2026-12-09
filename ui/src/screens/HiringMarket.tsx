// ── Hiring Market (D-11.6 / .10) ─────────────────────────────────────────────
// Two markets, one screen. The CONTRACT market lists free agents the studio can sign
// to ongoing payroll (offer options per card). The FREELANCER market is informational
// only: it shows the one-film premium fee for each available freelancer, but freelancers
// are chosen during film assembly, not signed here. A sort control lets the player weigh
// an expensive star against an affordable specialist. Every value comes from the adapter —
// no salary/fee/OVR is computed here.

import { useEffect, useMemo, useRef, useState } from 'react'
import type { GameState, EmploymentCard, ContractOffer } from '../engine/adapter.ts'
import {
  hiringMarketCards,
  freelancerMarketCards,
  gateHiringEligibleCards,
  signContractAction,
  signOfferTruth,
  selectCash,
  offerObligation,
  staffJobTitle,
  GENRE_ORDER,
} from '../engine/adapter.ts'
import { money, moneyExact, starPower, ageYears } from '../format.ts'
import { genreLabel } from '../content.ts'
import { CrossoverCreator } from './CrossoverCreator.tsx'
import { Metric } from '../components/common.tsx'
import { StaffComparison, StaffDuties, referenceOffer, scoutingValue, useStaffDirectory, type JobFilter, type ScoutingColumn, type SortKey } from './StaffDirectory.tsx'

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
  arrivalPeriod,
  onOpenRoster,
}: {
  arrivalPeriod?: { from: number; to: number } | undefined
  initialJob?: JobFilter | undefined
  onOpenRoster?: (job: JobFilter) => void
  state: GameState
  onChange: (next: GameState) => void
  onCreate: () => void // D-11.A: open the Talent Creator to add a Custom Talent (free agent)
  onBack: () => void
  /** World-first Gate handoff: focus one exact current eligible contract card, once. */
  focusTalentId?: string
}) {
  const market = useMemo(() => hiringMarketCards(state).filter((card) => card.employment.offerOptions.length > 0), [state])
  const skills = useMemo(() => {
    const available = new Map<string, string>()
    for (const card of market) for (const skill of card.profile.scouting.attributes) available.set(skill.key, skill.label)
    return [...available].map(([key, label]) => ({ key, label })).sort((a, b) => a.label.localeCompare(b.label))
  }, [market])
  const genres = GENRE_ORDER.map((genre) => ({ key: genre, label: genreLabel(genre) }))
  const scoutGroups: ReadonlyArray<[string, readonly ScoutingColumn[]]> = [['Genre aptitude', genres], ['Role skills', skills]]
  const [scoutColumns, setScoutColumns] = useState<readonly [ScoutingColumn, ScoutingColumn]>([
    { key: 'comedy', label: 'Comedy' }, { key: 'drama', label: 'Drama' },
  ])
  const columns: ReadonlyArray<[SortKey, string]> = [
    ...baseColumns.slice(0, 4), ['firstScout', scoutColumns[0].label], ['secondScout', scoutColumns[1].label],
    ...baseColumns.slice(4),
  ]
  const directory = useStaffDirectory('market', initialJob, scoutColumns)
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
  const contractCards = directory.list(market).filter(({ profile }) => {
    const week = profile.scouting.arrivalWeek
    return !arrivalFilter || (week != null && week >= arrivalFilter.from && week <= arrivalFilter.to)
  })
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
        createdPerson.current = id
        directory.resetFilters()
        setArrivalFilter(undefined)
        setShowCrossover(false)
        setError(null)
        setReceipt(`${name} joined the free-agent pool.`)
        onChange(next)
      }} />}

      {error !== null && (
        <div className="errbox" role="alert" data-testid="error-box">
          {error}
        </div>
      )}

      <div className="card stack">
        <div className="spread">
          <h2 ref={contractHeadingRef} tabIndex={-1} data-testid="hiring-contract-heading">
            Free agents <span className="staff-count" data-testid="hiring-count">
              {directory.job === 'all' && !directory.maxAge && !directory.minStar && !arrivalFilter ? market.length : `${contractCards.length} of ${market.length}`}
            </span>
          </h2>
          <button type="button" aria-pressed={arrivalFilter !== undefined}
            onClick={() => setArrivalFilter(arrivalFilter ? undefined : { from: yearStart, to: state.market.tick })}>
            {arrivalFilter === arrivalPeriod && arrivalPeriod ? 'Reported arrivals' : 'This year’s prospects'}
          </button>
          {directory.controls}
        </div>
        <div className="staff-controls scouting-controls">
          {scoutColumns.map((column, index) => (
            <label key={index}>{index === 0 ? 'Compare' : 'With'}
              <select aria-label={index === 0 ? 'First scouting column' : 'Second scouting column'} value={column.key}
                onChange={(event) => {
                  const selected = [...genres, ...skills].find((option) => option.key === event.target.value)!
                  setScoutColumns(index === 0 ? [selected, scoutColumns[1]] : [scoutColumns[0], selected])
                }}>
                {scoutGroups.map(([group, entries]) => (
                  <optgroup key={group} label={group}>
                    {entries.map((option) => <option key={option.key} value={option.key}
                      disabled={scoutColumns[1 - index]?.key === option.key}>{option.label}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
          ))}
          <span className="hint">Genre and skill ratings 1–99 · — outside this job</span>
        </div>
        <p className="hint">
          Weekly ask and signing bonus are for a one-year contract. Review terms to choose a different length.
        </p>
        <div role="status" className="staff-receipt">{receipt}</div>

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
                  <th scope="col">Contract</th>
                </tr>
              </thead>
              {contractCards.map((card) => (
                <HiringCard
                  key={card.profile.id}
                  card={card}
                  sort={directory.sort}
                  scoutColumns={scoutColumns}
                  state={state}
                  onSign={sign}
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
  card,
  sort,
  scoutColumns,
  state,
  onSign,
  headingRef,
}: {
  card: EmploymentCard
  sort: SortKey
  scoutColumns: readonly ScoutingColumn[]
  state: GameState
  onSign: (talentId: string, termWeeks: number) => void
  headingRef: (heading: HTMLHeadingElement | null) => void
}) {
  const { profile, employment } = card
  const primary = profile.disciplines.find((d) => d.isPrimary)
  const id = profile.id
  const [reviewOpen, setReviewOpen] = useState(false)

  const offer = referenceOffer(card)
  const obligation = offer && offerObligation(offer)
  const showExtra = sort === 'contractValue' || sort === 'specialty'

  return (
    <tbody className="staff-row" data-testid={`hiring-card-${id}`}>
      <tr>
        <th scope="row"><h3 ref={headingRef} tabIndex={-1} data-testid={`hiring-card-heading-${id}`}>{profile.name}</h3>
          <small className="staff-pinned-role">{staffJobTitle(profile)}</small>
          {profile.scouting.originLabel && <small className="staff-origin">{profile.scouting.originLabel}</small>}</th>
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
        <td><button type="button" className="linkish" aria-expanded={reviewOpen}
          data-testid={`review-terms-${id}`} onClick={() => setReviewOpen(!reviewOpen)}>
          Review terms
        </button></td>
      </tr>
      {reviewOpen && <tr className="staff-terms-row"><td colSpan={baseColumns.length + scoutColumns.length + 1 + Number(showExtra)}>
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
