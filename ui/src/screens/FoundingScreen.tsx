import { scoutingValue, useScoutingColumns, type ScoutingColumn } from './StaffDirectory.tsx'
import { TutorialLesson, TutorialToggle } from '../components/FirstFilmTutorial.tsx'
import { StarTitle } from '../components/StarRecognition.tsx'
// ── Founding screen (D-11.2 / D-11.D) ────────────────────────────────────────
// The player hires an initial roster from the bounded applicant pool (drawing the
// recruitment fund for signing bonuses, NOT operating cash) and founds the studio once
// the role minimums are met. D-11.D: applicants are organized into profession TABS with
// restrained sorting + filtering, richer cards, and per-profession progress; the minimum
// is 3 actors / 1 director / 1 writer / 1 craft. Every value shown comes from the adapter
// — no salary/fee/OVR/percentile is computed in this component.

import { useEffect, useMemo, useRef, useState } from 'react'
import type {
  GameState,
  CreativeRole,
  FoundingApplicantRow,
  FoundingSortKey,
  FoundingFilters,
} from '../engine/adapter.ts'
import {
  foundingBudgetRemaining,
  foundingProgress,
  nextIncompleteProfession,
  foundingApplicantRows,
  sortFoundingRows,
  filterFoundingRows,
  FOUNDING_FILTERS_NONE,
  canFoundStudio,
  foundManagedStudioAction,
  signContractAction,
  payrollSummary,
  foundingRunwayPreview,
  offerObligation,
  projectedWeeklyOverhead,
  selectCash,
  authoredTierTable,
} from '../engine/adapter.ts'
import { money, moneyExact, starPower, ageYears } from '../format.ts'
import { Metric } from '../components/common.tsx'

// Profession tab order + labels.
const ROLE_ORDER: readonly CreativeRole[] = ['actor', 'director', 'writer', 'craft']
const ROLE_GROUP_LABEL: Record<CreativeRole, string> = {
  actor: 'Actors',
  director: 'Directors',
  writer: 'Writers',
  craft: 'Production / Craft',
  scientist: 'Scientist',
}
const ROLE_LABEL: Record<CreativeRole, string> = {
  actor: 'Actor',
  director: 'Director',
  writer: 'Writer',
  craft: 'Craft',
  scientist: 'Scientist',
}

type ApplicantSort = FoundingSortKey | 'name' | 'job' | 'firstScout' | 'secondScout' | 'looks'

// Sort options (label + the authoritative FoundingSortKey the adapter sorts by). Default
// is relevant OVR — never fame alone.
const SORT_OPTIONS: { key: FoundingSortKey; label: string }[] = [
  { key: 'ovr', label: 'Overall' },
  { key: 'fame', label: 'Star Power' },
  { key: 'potential', label: 'Career Potential' },
  { key: 'workEthic', label: 'Work Ethic' },
  { key: 'salary', label: 'Annual salary (lowest)' },
  { key: 'signingBonus', label: 'Signing bonus (lowest)' },
  { key: 'value', label: 'Value (OVR per $M/yr)' },
  { key: 'age', label: 'Age (youngest)' },
]

// Single-source potential-tier labels (from the adapter's authoritative tier table).
const TIER_LABEL: Record<string, string> = Object.fromEntries(
  authoredTierTable().map((t) => [t.tier, t.label]),
)

function sortApplicants(rows: FoundingApplicantRow[], key: ApplicantSort, columns: readonly ScoutingColumn[], reversed: boolean) {
  if (key === 'firstScout' || key === 'secondScout' || key === 'looks') {
    const score = (row: FoundingApplicantRow) => key === 'looks' ? row.card.profile.scouting.beauty :
      scoutingValue(row.card, columns[key === 'firstScout' ? 0 : 1]!.key)
    return rows.sort((a, b) => {
      const av = score(a)
      const bv = score(b)
      if (av == null && bv != null) return 1
      if (bv == null && av != null) return -1
      return (av != null && bv != null ? (reversed ? av - bv : bv - av) : 0) || a.name.localeCompare(b.name)
    })
  }
  const ordered = key === 'name' || key === 'job' ? rows.sort((a, b) =>
    (key === 'name' ? a.name.localeCompare(b.name) : ROLE_LABEL[a.role].localeCompare(ROLE_LABEL[b.role])) || a.name.localeCompare(b.name)) :
    sortFoundingRows(rows, key)
  return reversed ? ordered.reverse() : ordered
}

export function FoundingScreen({
  state,
  onChange,
  onCreate,
  onFounded,
}: {
  state: GameState
  onChange: (next: GameState) => void
  onCreate: () => void // D-11.A: open the Talent Creator to add a Custom Applicant
  onFounded: (next: GameState) => void
}) {
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<CreativeRole | 'all'>('actor')
  const [search, setSearch] = useState('')
  const [reversed, setReversed] = useState(false)
  const [sortKey, setSortKey] = useState<ApplicantSort>('ovr')
  const [filters, setFilters] = useState<FoundingFilters>(FOUNDING_FILTERS_NONE)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [lastHire, setLastHire] = useState<{ id: string; name: string } | null>(null)
  const receiptRef = useRef<HTMLParagraphElement>(null)
  const signedContract = lastHire && state.contracts.find(contract => contract.talentId === lastHire.id)
  useEffect(() => {
    if (signedContract) receiptRef.current?.focus()
  }, [signedContract?.talentId])

  const fund = foundingBudgetRemaining(state)
  const cash = selectCash(state)
  const payroll = payrollSummary(state)
  const foundingRunway = foundingRunwayPreview(state) // shared runway model, incl. post-founding overhead
  const progress = foundingProgress(state)
  const canFound = canFoundStudio(state)
  const nextIncomplete = nextIncompleteProfession(state)
  const tabProgress = progress.find(p => p.role === tab)
  const tabLabel = tab === 'all' ? 'Applicants' : ROLE_GROUP_LABEL[tab]
  const applicants = useMemo(() => foundingApplicantRows(state), [state])
  const applicantCards = useMemo(() => applicants.map(row => row.card), [applicants])
  const scouting = useScoutingColumns(applicantCards)
  const allInTab = tab === 'all' ? applicants : applicants.filter(row => row.role === tab)
  const names = search.toLowerCase().split(',').map(name => name.trim()).filter(Boolean)
  const filtered = filterFoundingRows(allInTab, filters).filter(row =>
    scouting.matches(row.card) && (!names.length || names.some(name => row.name.toLowerCase().includes(name))))
  const rows = sortApplicants(filtered, sortKey, scouting.columns, reversed)
  const columns: Array<[ApplicantSort, string]> = [
    ['name', 'Applicant'], ['job', 'Job'], ['age', 'Age'], ['ovr', 'Overall'], ['firstScout', scouting.columns[0].label],
    ['secondScout', scouting.columns[1].label], ['looks', 'Looks'], ['potential', 'Est. potential'],
    ['workEthic', 'Work ethic'], ['fame', 'Star power'], ['salary', 'Annual ask'], ['signingBonus', 'Lowest bonus'],
  ]
  const ascending = ['name', 'job', 'age', 'salary', 'signingBonus'].includes(sortKey) !== reversed
  function orderBy(key: ApplicantSort) {
    setReversed(key === sortKey ? !reversed : false)
    setSortKey(key)
  }
  function clearFilters() {
    setSearch('')
    setFilters(FOUNDING_FILTERS_NONE)
    scouting.reset()
  }

  function sign(row: FoundingApplicantRow, termWeeks: number) {
    const out = signContractAction(state, row.id, termWeeks)
    if (out.ok) {
      setError(null)
      setLastHire({ id: row.id, name: row.name })
      onChange(out.next)
    } else {
      setLastHire(null)
      setError(out.error)
    }
  }
  function found() {
    // The real player path closes founding and activates authoritative production
    // operations atomically. The legacy foundStudioAction remains available only to
    // compatibility harnesses and migrated-countdown setup.
    const out = foundManagedStudioAction(state)
    if (out.ok) {
      setError(null)
      onFounded(out.next)
    } else {
      setError(out.error)
    }
  }
  const patchFilter = (p: Partial<FoundingFilters>) => setFilters((f) => ({ ...f, ...p }))

  return (
    <div className="app-shell staff-directory staff-market founding-market">
      <div className="topbar">
        <div className="brand">
          <span className="mark">PROJECT: STUDIO</span>
          <span className="sub">Founding your studio</span>
        </div>
        <div className="row" style={{ gap: 24 }}>
          <Metric label="Recruitment fund" testid="founding-fund">
            <span className="money pos">{money(fund)}</span>
          </Metric>
          <Metric label="Operating cash" testid="founding-cash">
            <span className={cash < 0 ? 'money neg' : 'money pos'}>{money(cash)}</span>
          </Metric>
        </div>
      </div>

      {/* A10: set the player's expectation about studio size and capacity up front — the
          original game did not offer Small/Medium/Large starting sizes either, and the
          capacity + separate-team requirement is easy to miss otherwise.
          C2a-M4 (§11.8): the "up to two productions" sentence went with the cap
          (owner law 1). Its successor teaches CAPACITY-DERIVED throughput — how
          many pictures the studio can run is a fact about its rooms and its
          roster, and what it cannot start yet, it queues. */}
      <div className="card stack" data-testid="founding-intro">
        <h2 style={{ marginTop: 0 }}>You are founding a small independent studio</h2>
        <TutorialLesson title={canFound ? 'Your founding team is ready' : 'Hire your first film crew'}>
          <p>{canFound ? 'Choose Found the studio below. On the lot, Picture Journey will take you to Development for your first screenplay.' :
            'Hire three actors for the lead, antagonist and supporting parts, plus a director, writer and craft lead. Compare applicants in each role tab. Review terms to see the bonus paid from your recruitment fund and the salary your studio will owe.'}</p>
          <p>{progress.map(row => `${ROLE_GROUP_LABEL[row.role]} ${row.count}/${row.min}`).join(' · ')}</p>
          {!canFound && nextIncomplete && nextIncomplete !== tab && <button type="button" onClick={() => { clearFilters(); setTab(nextIncomplete) }}>
            Browse {ROLE_GROUP_LABEL[nextIncomplete].toLowerCase()}
          </button>}
        </TutorialLesson>
        <TutorialToggle />
        <details><summary>Studio capacity and production teams</summary>
          <p className="hint" style={{ marginBottom: 0 }}>
            There is no Small / Medium / Large choice — every studio starts the same way, small and
            independent, and grows through the films it makes. How many pictures you can run at once
            is <strong>not a fixed number</strong> — it is <strong>the rooms you have built</strong>,
            and your founding lot has two Development &amp; Casting slots. Each production also needs
            its own <strong>complete, available team</strong> (a writer, a director, three cast, and a
            Production/Craft Lead). To staff a second film at the same time you need roster depth —
            extra people beyond one team — or an available freelancer for each open role. Ask for more
            than the lot can carry and nothing is refused: it <strong>waits in the queue</strong> and
            starts the week a room frees.
          </p>
        </details>
      </div>

      <details className="founding-outlook">
        <summary>Roster requirements and payroll outlook</summary>
        <div className="grid grid-2">
          <div className="card stack">
            <h2>Roster requirements</h2>
            <div className="stack" data-testid="founding-coverage">
              {progress.map((row) => (
                <div className="spread" key={row.role} data-testid={`founding-coverage-${row.role}`}>
                  <span>
                    {ROLE_GROUP_LABEL[row.role]}
                    {row.extra > 0 ? ` (+${row.extra} extra)` : ''}
                  </span>
                  <span className="mono">
                    {row.met ? '✓ ' : ''}
                    {row.count}/{row.min}
                  </span>
                </div>
              ))}
            </div>
            <p className="hint">
              Signing bonuses draw the recruitment fund, not your operating cash. <strong>One Writer</strong>{' '}
              is required — a second is optional (there is no assignable role for a second writer until
              persistent scripts).
            </p>
          </div>

          <div className="card stack">
            <h2>Payroll outlook</h2>
            <p className="hint">
              Updates as you sign. Weekly salary and studio overhead both begin once the studio is
              founded; Runway below already includes the overhead this roster will incur.
            </p>
            <div className="row" style={{ gap: 24 }}>
              <Metric label="Weekly payroll" small testid="founding-weekly">
                {money(payroll.weeklyPayroll)}
              </Metric>
              <Metric label="Weekly overhead (once founded)" small testid="founding-overhead">
                {money(projectedWeeklyOverhead(state))}
              </Metric>
              <Metric label="Runway" small testid="founding-runway">
                {/* D-17A/T1: one runway UNIT string across the product ("wk"). */}
                {foundingRunway.infinite ? '—' : `${foundingRunway.weeks} wk`}
              </Metric>
            </div>
          </div>
        </div>
      </details>

      <div className="card stack">
        {/* Profession tabs — one active at a time, each showing its own progress. */}
        <div className="btn-row" data-testid="founding-tabs">
          <button type="button" className={tab === 'all' ? 'primary' : 'ghost'}
            aria-pressed={tab === 'all'} onClick={() => setTab('all')}>All jobs</button>
          {ROLE_ORDER.map((role) => {
            const pr = progress.find((p) => p.role === role)!
            return (
              <button
                key={role}
                type="button"
                className={tab === role ? 'primary' : 'ghost'}
                aria-pressed={tab === role}
                onClick={() => setTab(role)}
                data-testid={`founding-tab-${role}`}
              >
                {ROLE_GROUP_LABEL[role]} · {pr.count}/{pr.min}
                {pr.met ? ' ✓' : ''}
              </button>
            )
          })}
        </div>

        <div className="spread">
          <h3 style={{ margin: 0 }} data-testid="founding-tab-progress">
            {tabLabel}{tabProgress && ` — ${tabProgress.count} of ${tabProgress.min} required${tabProgress.met ? ' ✓' : ''}`}
          </h3>
          <div className="staff-controls">
            <label>Find applicants
              <input type="search" placeholder="Names, separated by commas" value={search} onChange={event => setSearch(event.target.value)} />
            </label>
            <label>Min overall
              <input type="number" min={0} max={99} value={filters.minOVR || ''} placeholder="Any"
                data-testid="founding-filter-minovr" onChange={event => patchFilter({ minOVR: Number(event.target.value) || 0 })} />
            </label>
            <label className="hint" htmlFor="founding-sort">
              Sort by
            </label>
            <select
              id="founding-sort"
              value={sortKey}
              onChange={e => orderBy(e.target.value as ApplicantSort)}
              data-testid="founding-sort"
            >
              {columns.filter(([key]) => !SORT_OPTIONS.some(option => option.key === key)).map(([key, label]) =>
                <option key={key} value={key}>{label}</option>)}
              {SORT_OPTIONS.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="ghost"
              onClick={() => setFiltersOpen((o) => !o)}
              aria-expanded={filtersOpen}
              data-testid="founding-filters-toggle"
            >
              Filters {filtersOpen ? '−' : '+'}
            </button>
          </div>
        </div>

        {filtersOpen && (
          <div className="panel stack" data-testid="founding-filters">
            <div className="grid grid-3">
              <div className="stack">
                <label className="hint" htmlFor="founding-filter-minfame">
                  Min Star Power
                </label>
                <input
                  id="founding-filter-minfame"
                  type="number"
                  min={0}
                  max={100}
                  value={filters.minFame}
                  onChange={(e) => patchFilter({ minFame: Number(e.target.value) || 0 })}
                  data-testid="founding-filter-minfame"
                />
              </div>
              <div className="stack">
                <label className="hint" htmlFor="founding-filter-maxsalary">
                  Max annual salary
                </label>
                <input
                  id="founding-filter-maxsalary"
                  type="number"
                  min={0}
                  step={100000}
                  value={filters.maxSalary ?? ''}
                  onChange={(e) =>
                    patchFilter({ maxSalary: e.target.value === '' ? null : Number(e.target.value) })
                  }
                  data-testid="founding-filter-maxsalary"
                />
              </div>
              <div className="stack">
                <label className="hint" htmlFor="founding-filter-potential">
                  Career Potential ≥
                </label>
                <select
                  id="founding-filter-potential"
                  value={filters.potential}
                  onChange={(e) => patchFilter({ potential: e.target.value as FoundingFilters['potential'] })}
                  data-testid="founding-filter-potential"
                >
                  <option value="any">Any</option>
                  {authoredTierTable().map((t) => (
                    <option key={t.tier} value={t.tier}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="stack">
                <label className="hint" htmlFor="founding-filter-profile">
                  Profile
                </label>
                <select
                  id="founding-filter-profile"
                  value={filters.profile}
                  onChange={(e) => patchFilter({ profile: e.target.value as FoundingFilters['profile'] })}
                  data-testid="founding-filter-profile"
                >
                  <option value="any">Any</option>
                  <option value="specialist">Specialists</option>
                  <option value="multiHyphenate">Multi-hyphenate</option>
                </select>
              </div>
              <div className="stack" style={{ justifyContent: 'flex-end', gap: 4 }}>
                <label className="row" style={{ gap: 6 }}>
                  <input
                    type="checkbox"
                    checked={filters.affordableOnly}
                    onChange={(e) => patchFilter({ affordableOnly: e.target.checked })}
                    data-testid="founding-filter-affordable"
                  />
                  Affordable under fund
                </label>
                <label className="row" style={{ gap: 6 }}>
                  <input
                    type="checkbox"
                    checked={filters.createdOnly}
                    onChange={(e) => patchFilter({ createdOnly: e.target.checked })}
                    data-testid="founding-filter-created"
                  />
                  Created talent only
                </label>
              </div>
            </div>
          </div>
        )}

        {scouting.controls}
        <div className="spread">
          <span className="hint">Bonuses come from your recruitment fund. Annual asks are quoted for the term with the lowest bonus.</span>
          <span className="hint" data-testid="founding-filter-count">{rows.length} of {allInTab.length} {tabLabel.toLowerCase()} shown</span>
          {(filtersOpen || search || scouting.filtered || filters !== FOUNDING_FILTERS_NONE) &&
            <button type="button" className="ghost" onClick={clearFilters} data-testid="founding-filters-clear">Clear filters</button>}
        </div>

        {error !== null && (
          <div className="errbox" role="alert" data-testid="error-box">
            {error}
          </div>
        )}

        <p role="status" ref={receiptRef} tabIndex={-1} className="staff-receipt">{lastHire && signedContract &&
          `${lastHire.name} signed for ${signedContract.termWeeks} weeks. Bonus paid ${moneyExact(signedContract.signingBonus)}. Recruitment fund remaining ${moneyExact(fund)}.`}
        </p>
        <div className="stack" data-testid={`founding-group-${tab}`}>
          {rows.length === 0 ? (
            <div className="empty" data-testid="founding-tab-empty">
              No {tabLabel.toLowerCase()} match your filters.
            </div>
          ) : (
            <div className="staff-table-scroll" tabIndex={0} role="region" aria-label="Founding applicant comparison">
              <table className="staff-table" aria-label="Founding applicants">
                <thead><tr>{columns.map(([key, label]) =>
                  <th scope="col" key={key} aria-sort={key === sortKey ? (ascending ? 'ascending' : 'descending') : 'none'}>
                    <button type="button" onClick={() => orderBy(key)}>{label}{key === sortKey && <span aria-hidden="true">{ascending ? ' ↑' : ' ↓'}</span>}</button>
                  </th>)}</tr></thead>
                {rows.map(row => <ApplicantCard key={row.id} row={row} fund={fund} columns={scouting.columns} onSign={sign} />)}
              </table>
            </div>
          )}
        </div>

        <div className="spread">
          <div className="btn-row">
            <button className="ghost" onClick={onCreate} data-testid="founding-create-applicant">
              Create Custom Applicant
            </button>
            {nextIncomplete !== null && nextIncomplete !== tab && (
              <button
                className="primary"
                onClick={() => setTab(nextIncomplete)}
                data-testid="founding-next-profession"
              >
                Next: {ROLE_GROUP_LABEL[nextIncomplete]} →
              </button>
            )}
          </div>
          <button className="accent" onClick={found} disabled={!canFound} data-testid="found-studio">
            Found the studio
          </button>
        </div>
        {!canFound && (
          <p className="hint">
            Found the studio once every role minimum above is met (✓). Freelancers can later cover
            occasional gaps on a per-film basis.
          </p>
        )}
      </div>

      <p className="hint" style={{ marginTop: 16 }}>
        This bounded pool is who is available to found with. There is no guaranteed superstar — build a
        balanced roster and hire freelancers for one-off gaps later.
      </p>
    </div>
  )
}

function ApplicantCard({ row, fund, columns, onSign }: {
  row: FoundingApplicantRow
  fund: number
  columns: readonly ScoutingColumn[]
  onSign: (applicant: FoundingApplicantRow, termWeeks: number) => void
}) {
  const [review, setReview] = useState(false)
  const offers = row.card.employment.offerOptions
  const first = offers.find(offer => offer.termWeeks === 52) ?? offers[0]
  const lowestBonusTerm = offers.find(offer => offer.signingBonus === row.signingBonus)
  function signButton(offer: typeof offers[number]) {
    return <button type="button" className="staff-review" disabled={offer.signingBonus > fund}
      aria-describedby={`founding-name-${row.id}`} onClick={() => onSign(row, offer.termWeeks)} data-testid={`founding-sign-${row.id}-${offer.termWeeks}`}>
      Sign {offer.termWeeks / 52} yr · {moneyExact(offer.signingBonus)} bonus
    </button>
  }
  return <tbody className="staff-row" data-testid={`founding-card-${row.id}`}>
    <tr>
      <th scope="row"><h3 id={`founding-name-${row.id}`}>{row.name}</h3><small className="staff-pinned-role">{ROLE_LABEL[row.role]}</small><StarTitle fame={row.fame} />
        {row.signed ? <span className="tag fact" data-testid={`founding-signed-${row.id}`}>Signed</span> :
          first ? <>{signButton(first)}<small className="staff-origin">{moneyExact(offerObligation(first).total)} total</small></> :
          <small className="staff-origin">No offers available.</small>}
        {first && first.signingBonus > fund && <small className="staff-origin">{row.affordable && lowestBonusTerm
          ? `Review the ${lowestBonusTerm.termWeeks / 52}-year offer within your fund`
          : `Needs ${moneyExact(row.signingBonus - fund)} more in recruitment fund`}</small>}
        <button type="button" className="linkish" aria-describedby={`founding-name-${row.id}`} aria-expanded={review} onClick={event => {
          const region = event.currentTarget.closest('.staff-table-scroll')
          if (region && !review) region.scrollLeft = 0
          setReview(!review)
        }}>Review terms</button>
      </th>
      <td>{ROLE_LABEL[row.role]}</td><td>{ageYears(row.age)}</td><td title={row.ovrTier}>{row.ovr}</td>
      {columns.map(column => <td key={column.key}>{scoutingValue(row.card, column.key) ?? '—'}</td>)}
      <td>{row.card.profile.scouting.beauty ?? '—'}</td>
      <td title={TIER_LABEL[row.potentialTier]}>{row.card.profile.disciplines.find(d => d.isPrimary)?.potentialLow ?? '—'}–{row.potentialHigh}</td>
      <td title={row.workEthicLabel}>{row.workEthic}</td><td>{starPower(row.fame)}</td>
      <td>{lowestBonusTerm ? <>{moneyExact(row.annualSalary)}<small className="staff-origin">{lowestBonusTerm.termWeeks / 52}-yr term</small></> : '—'}</td><td>{first ? moneyExact(row.signingBonus) : '—'}</td>
    </tr>
    <tr className="staff-terms-row" hidden={!review}><td colSpan={10 + columns.length}>
      <div className="stack">
        <span data-testid={`founding-standing-${row.id}`}>~{row.standingPct}th %ile — {row.standing} · {row.value} OVR/$M</span>
        <span>Est. career potential · {TIER_LABEL[row.potentialTier] ?? row.potentialTier} · OVR ≤ {row.potentialHigh}</span>
        {(row.topStrengths.length > 0 || row.primaryConcern) && <div className="spread hint" data-testid={`founding-notes-${row.id}`}>
          {row.topStrengths.length > 0 && <span>Strengths: {row.topStrengths.join(' · ')}</span>}
          {row.primaryConcern && <span>Concern: {row.primaryConcern}</span>}
        </div>}
        {row.card.profile.scouting.biography && <p>{row.card.profile.scouting.biography}</p>}
        {row.signed && <span>On the founding roster.</span>}
        {offers.map(offer => {
          const obligation = offerObligation(offer)
          return <div key={offer.termWeeks}>
            {offer !== first && signButton(offer)}
            <span className="hint" data-testid={`founding-obligation-${row.id}-${offer.termWeeks}`}>
              Commits <strong>{moneyExact(obligation.total)}</strong> over {offer.termWeeks} weeks &mdash;{' '}
              {moneyExact(obligation.guaranteedComp)} guaranteed salary plus {moneyExact(offer.signingBonus)} from the recruitment fund.
              Adds {money(obligation.weeklySalary)}/wk to projected payroll.
              {offer.signingBonus > fund && ` Needs ${moneyExact(offer.signingBonus - fund)} more in recruitment fund.`}
            </span>
          </div>
        })}
      </div>
    </td></tr>
  </tbody>
}
