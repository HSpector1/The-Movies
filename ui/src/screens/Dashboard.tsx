import { TutorialLesson, TutorialToggle } from '../components/FirstFilmTutorial.tsx'
// ── Studio dashboard ─────────────────────────────────────────────────────────
// What do I own / what's in production / what happened / what's my next decision.
// Current week, cash, three standing channels (labeled + one-line meanings),
// active productions (stored forecast + remaining weeks), recent releases, and the
// primary actions (Assemble a film, Advance one week) plus Talent creator / Saves.

import { useEffect, useRef, useState } from 'react'
import type {
  ActionOutcome,
  CommitBackgroundCall,
  GameState,
  FilmResult,
  RunView,
  PublicityTier,
  ProductionCommandView,
} from '../engine/adapter.ts'
import {
  selectWeek,
  selectCash,
  standingChannels,
  selectActiveProductions,
  selectReleasedFilms,
  canGreenlightMore,
  assemblyAvailability,
  findConcept,
  financeCard,
  theatricalRuns,
  runProjection,
  releaseScorecard,
  affordabilityScopes,
  publicityDecision,
  productionBoard,
  studioDecision,
  scriptProjectsBoard,
  releaseCommitReview,
  commitPictureToReleaseRefusal,
} from '../engine/adapter.ts'
import { money, score } from '../format.ts'
import { Metric, StandingBar } from '../components/common.tsx'
import { AffordabilityScopesCard } from '../components/AffordabilityScopes.tsx'
import { BackgroundCasting } from '../components/BackgroundCasting.tsx'
import { ProductionBoard } from '../components/ProductionBoard.tsx'
import { FeaturedBookingsCard } from '../components/P17Continuation.tsx'
import { TelevisionRenewals } from '../components/TelevisionRenewals.tsx'
import type { HandleTvPilotAction, HandleTvRenewalAction } from '../engine/television.ts'
import { PilotOrders, SeasonCard } from '../components/P18Season.tsx'
import { StudioCalendarPreview } from './StudioCalendar.tsx'
import { StudioDevelopmentPreview } from './StudioDevelopment.tsx'

export type DashboardFocusSection = 'finances' | 'releases'

export function Dashboard({
  state,
  onAssemble,
  onAdvance,
  onSimToEvent,
  onCreateTalent,
  onOpenHub,
  onOpenRoster,
  onOpenCasting,
  onOpenHiring,
  onOpenLot,
  onReturnToLot,
  onOpenRecap,
  onOpenRightsDesk,
  onOpenCalendar,
  onOpenDevelopment,
  onSaves,
  onOpenSettings,
  onOpenAutopsy,
  canOpenAutopsy,
  onOpenChronicle,
  onOpenClipping,
  onPublicize,
  onProductionCommand,
  onBackgroundCall,
  onCommitPictureToRelease,
  onCancelCameoBooking,
  onCancelTvSeason,
  onScheduleTvEpisodes,
  onPilotAction,
  onRenewalAction,
  onOpenPilotPitch,
  onSettleTvObligations,
  releaseReviewId,
  focusProductionId,
  focusRunId,
  focusSection,
  focusDashboard,
}: {
  state: GameState
  onAssemble: () => void
  onAdvance: () => void
  onSimToEvent: () => void
  onCreateTalent: () => void
  onOpenHub?: () => void
  onOpenRoster?: () => void
  onOpenCasting?: () => void
  onOpenHiring?: () => void
  // Open the adopted Studio Lot overview from a Dashboard-root compatibility flow.
  // Optional: overview rollback leaves this absent and keeps Dashboard self-contained.
  onOpenLot?: (() => void) | undefined
  // Studio Home V1: present only when Dashboard is supporting a Lot-rooted flow.
  // This return action replaces, rather than duplicates, the ordinary Lot entry action.
  onReturnToLot?: (() => void) | undefined
  // D-15: open the read-only Studio Run Recap.
  onOpenRecap?: () => void
  /** ASTRA Sprint 18: open the Rights desk (P16 transactions). */
  onOpenRightsDesk?: () => void
  onOpenCalendar?: () => void
  onOpenDevelopment?: () => void
  onSaves: () => void
  /**
   * Open the shell's settings dialog (PF1-M3). Optional because settings is NOT a screen:
   * the Dashboard is mounted directly by several suites with no shell above it, and a
   * missing host must leave no control promising something nothing will answer.
   */
  onOpenSettings?: (() => void) | undefined
  onOpenAutopsy: (film: FilmResult) => void
  canOpenAutopsy?: (film: FilmResult) => boolean
  // Film Chronicle V1: the durable persisted-data record is distinct from the
  // session-only mathematical Autopsy and the newspaper Clipping.
  onOpenChronicle?: (film: FilmResult) => void
  // D-11.C PART 2: reopen a film's newspaper clipping. Optional — the clipping is
  // reconstructed from persisted state, so it works even for imported saves.
  onOpenClipping?: (film: FilmResult) => void
  onPublicize?: (tier: PublicityTier) => void
  onBackgroundCall?: CommitBackgroundCall
  onProductionCommand?: (command: ProductionCommandView) => void
  onCommitPictureToRelease?: (productionId: string) => void
  /** P17: explicitly cancel one reserved featured appearance; the outcome lets the card show a refusal. */
  onCancelCameoBooking?: (bookingId: string) => ActionOutcome | undefined
  /** P18: cancel a live season (the settlement shows before the confirm) and settle what a cancelled agreement owes. */
  onOpenPilotPitch?: (() => void) | undefined
  onPilotAction?: HandleTvPilotAction | undefined
  onRenewalAction?: HandleTvRenewalAction | undefined
  onScheduleTvEpisodes?: (seasonId: string, doubleBills: number[]) => ActionOutcome | undefined
  onCancelTvSeason?: (seasonId: string) => ActionOutcome | undefined
  onSettleTvObligations?: (agreementId: string, expectedRemaining: number, amount: number) => ActionOutcome | undefined
  /** The exact picture named by the lot’s release-review button. */
  releaseReviewId?: string
  /** Navigation-only handoffs from the Studio Calendar. */
  focusProductionId?: string
  focusRunId?: string
  /** Generic next-event destination when no more exact Dashboard identity exists. */
  focusSection?: DashboardFocusSection
  /** Focus the generic Dashboard root without inventing a section identity. */
  focusDashboard?: boolean
}) {
  const week = selectWeek(state)
  const cash = selectCash(state)
  const channels = standingChannels(state)
  const active = selectActiveProductions(state)
  const released = selectReleasedFilms(state)
  const canGreenlight = canGreenlightMore(state)
  const availability = assemblyAvailability(state) // P5: block Assemble early if no legal team can form
  const fin = financeCard(state)
  const runs = theatricalRuns(state)
  // D-17A/T4: "what can I actually make right now?" — from the FIRST week of a run, not
  // gated behind the retrospective recap.
  const scopes = affordabilityScopes(state)
  const publicity = publicityDecision(state)
  const board = productionBoard(state)
  const scripts = scriptProjectsBoard(state)
  const pendingDecision = studioDecision(state)
  const pendingScriptDecision =
    pendingDecision?.kind === 'scriptReview' ? pendingDecision.decision : null
  const pendingCastingDecision =
    pendingDecision?.kind === 'castingReview' ? pendingDecision.decision : null
  const pendingProductionDecision =
    pendingDecision?.kind === 'productionDecision' ? pendingDecision.decision : null
  // P06A W5 (browser player route): the exact Release Ready picture awaiting the
  // player's explicit commitment. Its card carries the exact title; commit/hold
  // is a choice, so it renders its OWN control (never a production command).
  const queuedRelease = pendingDecision?.kind === 'releaseReview' ? pendingDecision.decision : null
  const pendingReleaseDecision = releaseReviewId === undefined ? queuedRelease :
    commitPictureToReleaseRefusal(state, releaseReviewId) === null
      ? board.cards.find(card => card.productionId === releaseReviewId) ?? null : null
  // ASTRA Sprint 22 (decision A): the commit is irreversible, so it takes two gestures. The first shows the review the
  // core already holds for this exact picture (the frozen Greenlight outlook, the money already paid, who the hold keeps
  // busy, the finality); the second commits. The arming is bound to the exact production id: if the pending picture
  // changes, the review disappears and nothing commits. Keep holding disarms and transacts nothing.
  const [armedReleaseId, setArmedReleaseId] = useState<string | null>(null)
  const releaseArmed = pendingReleaseDecision !== null && armedReleaseId === pendingReleaseDecision.productionId
  const armedRelease = releaseArmed ? releaseCommitReview(state, pendingReleaseDecision!.productionId) : null
  const managedScripts = scripts.mode === 'managed'
  const capacityHold = board.cards.find((card) => card.blocker?.kind === 'facility-capacity') ?? null
  const runRefs = useRef(new Map<string, HTMLElement>())
  const runsHeadingRef = useRef<HTMLHeadingElement | null>(null)
  const pendingRunFocus = useRef(focusRunId ?? null)
  const dashboardHeadingRef = useRef<HTMLHeadingElement | null>(null)
  const financesHeadingRef = useRef<HTMLHeadingElement | null>(null)
  const releasesHeadingRef = useRef<HTMLHeadingElement | null>(null)
  const pendingDashboardFocus = useRef<DashboardFocusSection | 'dashboard' | null>(
    focusProductionId !== undefined || focusRunId !== undefined
      ? null
      : focusSection ?? (focusDashboard ? 'dashboard' : null),
  )

  useEffect(() => {
    const productionId = pendingRunFocus.current
    if (productionId === null) return
    const target = runRefs.current.get(productionId)
    if (target) target.focus()
    else runsHeadingRef.current?.focus()
    pendingRunFocus.current = null
  }, [runs])

  useEffect(() => {
    const destination = pendingDashboardFocus.current
    if (destination === null) return
    const target =
      destination === 'finances'
        ? financesHeadingRef.current
        : destination === 'releases'
          ? releasesHeadingRef.current
          : dashboardHeadingRef.current
    target?.focus()
    pendingDashboardFocus.current = null
  }, [])

  // Recent releases: most recent first.
  const recent = [...released].reverse().slice(0, 6)

  return (
    <div className="app-shell">
      <div className="topbar">
        <div className="brand">
          <h1
            ref={dashboardHeadingRef}
            className="mark"
            style={{ margin: 0 }}
            tabIndex={-1}
            data-testid="dashboard-heading"
          >
            PROJECT: STUDIO
          </h1>
          <span className="sub" data-testid="seed-label">
            seed “{state.seed}”
          </span>
        </div>
        <div className="row" style={{ gap: 24 }}>
          <Metric label="Week" testid="dash-week">
            {week}
          </Metric>
          <Metric label="Cash" testid="dash-cash">
            <span className={cash < 0 ? 'money neg' : 'money pos'}>{money(cash)}</span>
          </Metric>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <h2>Standing</h2>
          <div className="stack" style={{ gap: 18 }}>
            {channels.map((c) => (
              <StandingBar
                key={c.key}
                label={c.label}
                meaning={c.meaning}
                value={c.value}
                testid={`standing-${c.key}`}
              />
            ))}
          </div>
        </div>

        <div className="card stack">
          <h2>Next decision</h2>
          <p className="hint">
            {/* PF1-M4 VOICE PASS (charter §3, and the §3 named-offender list). "unattended
                simulation" is what the codebase calls Sim to next event; a studio calls it
                simming ahead. Copy only — the mechanic is unchanged: a screenplay waiting
                to be read stops Sim to next event, and Advance one week stays legal. */}
            {pendingScriptDecision
              ? `${pendingScriptDecision.title} is waiting to be read in the Writers’ Room. The studio will not sim ahead until it is.`
              : pendingCastingDecision
                ? `${pendingCastingDecision.title} has audition results waiting for review in the Casting Room.`
              : pendingProductionDecision
              ? `${pendingProductionDecision.title} needs a ${pendingProductionDecision.phaseLabel} decision before its countdown can advance.`
              : capacityHold
                ? `${capacityHold.title} is held for facility capacity. No player command is required; capacity retries on the next week.`
              : managedScripts
                ? 'Commission, review, and package screenplays in the Writers’ Room, or let a week pass so studio work advances.'
                : 'Assemble and greenlight a film, or let a week pass so productions advance and finished films release.'}
          </p>
          <div className="btn-row">
            <button
              className="accent"
              onClick={pendingCastingDecision ? onOpenCasting : onAssemble}
              disabled={
                pendingCastingDecision
                  ? !onOpenCasting
                  : !managedScripts && (!canGreenlight || !availability.canAssemble)
              }
              data-testid="assemble-film"
            >
              {pendingCastingDecision
                ? 'Review casting results'
                : managedScripts
                  ? 'Open Writers’ Room'
                  : 'Assemble a film'}
            </button>
            <button className="primary" onClick={onAdvance} data-testid="advance-week">
              Advance one week
            </button>
            {pendingReleaseDecision !== null && onCommitPictureToRelease && !releaseArmed && (
              <button
                className="accent"
                onClick={() => setArmedReleaseId(pendingReleaseDecision.productionId)}
                data-testid="release-commit"
              >
                Commit {pendingReleaseDecision.title} to release
              </button>
            )}
            <button
              className="primary"
              onClick={onSimToEvent}
              disabled={
                pendingScriptDecision !== null ||
                pendingCastingDecision !== null ||
                pendingProductionDecision !== null ||
                queuedRelease !== null
              }
              data-testid="sim-to-event"
            >
              Sim to next event
            </button>
          </div>
          {pendingReleaseDecision && <div>
            <TutorialLesson title="Book your first release"><p>Review the release for {pendingReleaseDecision.title}. Confirm the commitment, then advance the week to see the actual opening.</p></TutorialLesson>
            <TutorialToggle />
          </div>}
          {pendingReleaseDecision !== null && onCommitPictureToRelease && releaseArmed && armedRelease === null && (
            <section className="panel" role="alert" data-testid="release-commit-review-missing">
              <p>
                The release review for {pendingReleaseDecision.title} could not be read from the studio state, so nothing was
                committed. Advance a week and try again; if it persists, report it with your save.
              </p>
              <button className="ghost" onClick={() => setArmedReleaseId(null)} data-testid="release-commit-keep">
                Keep holding
              </button>
            </section>
          )}
          {pendingReleaseDecision !== null && onCommitPictureToRelease && armedRelease !== null && (
            <section className="panel" aria-label="Review the release commitment" data-testid="release-commit-review">
              <p>
                <strong>Irreversible.</strong> Advances no time; {armedRelease.title} releases on the next studio week and
                cannot be held again.
              </p>
              <dl>
                <dt>Greenlight outlook (frozen at greenlight)</dt>
                <dd data-testid="release-commit-outlook">
                  opening {money(armedRelease.outlook.expectedOpening)}, total {money(armedRelease.outlook.expectedTotal)}, critics{' '}
                  {score(armedRelease.outlook.expectedCriticScore)}
                </dd>
                <dt>Budget already paid (the production and marketing budget; greenlight salaries are not counted here)</dt>
                <dd data-testid="release-commit-paid">
                  production {money(armedRelease.paid.production)}, marketing {money(armedRelease.paid.marketing)}
                </dd>
                <dt>Held by the release until it commits</dt>
                <dd data-testid="release-commit-hold">
                  {armedRelease.holdBusyNames.length === 0 ? 'nobody' : armedRelease.holdBusyNames.join(', ')}
                </dd>
              </dl>
              <div className="btn-row">
                <button
                  className="ghost"
                  onClick={() => setArmedReleaseId(null)}
                  data-testid="release-commit-keep"
                >
                  Keep holding
                </button>
                <button
                  className="accent"
                  onClick={() => {
                    setArmedReleaseId(null)
                    onCommitPictureToRelease(armedRelease.productionId)
                  }}
                  data-testid="release-commit-confirm"
                >
                  Confirm: commit {armedRelease.title} to release
                </button>
              </div>
            </section>
          )}
          <p className="hint">
            {/* PF1-M3 VOICE PASS (charter §3): the screenplay branch said "unattended
                simulation", which is what the codebase calls Sim to next event, not what a
                studio calls anything. Mechanics unchanged: Sim to next event is disabled while
                a screenplay review is pending, Advance one week stays legal, and the review
                still waits with no hidden progress.
                PF1-M4 completes the pass: the casting and production branches said it too,
                and now speak in the register the screenplay branch established. Copy only —
                Sim to next event is disabled at all three gates exactly as before, a
                deliberate single week stays legal at all three, and no fact moved. */}
            {pendingScriptDecision
              ? 'The studio will not sim ahead: a screenplay is waiting to be read in the Writers’ Room. Read it, or advance a single week deliberately — the script keeps its place, and nothing moves behind your back.'
              : pendingCastingDecision
                ? 'The studio will not sim ahead: the camera-test evidence is waiting to be reviewed. Acknowledgement is always legal and never selects a winner.'
              : pendingProductionDecision
              ? 'The studio will not sim ahead: a command on the Production Board is waiting to be resolved. You may still advance a single week deliberately — the film holds where it is, and studio costs continue.'
              : pendingReleaseDecision
              ? `${pendingReleaseDecision.title} is Release Ready. Commit it to release, or advance a single week deliberately to hold — the picture holds where it is, and studio costs continue until you commit.`
              : capacityHold
                ? 'The Production Board shows the capacity warning. Advance or Sim to retry it while payroll and studio overhead continue.'
              : 'Sim to next event runs weeks in order — applying payroll, overhead, and theatrical revenue — and stops at a screenplay review, casting review, production decision, release, run ending, contract change, or cash going negative.'}
          </p>
          {!managedScripts && !canGreenlight && (
            <p className="hint">
              {/* C2a-M4 (§3.3, G12): the sentence said "At the production cap",
                  and there is no cap — owner law 1 deleted it. What actually
                  stops another picture starting is a room: every Development &
                  Casting slot is taken. The remedy is named for what frees one,
                  which is any of the three kinds of work that hold them, not
                  only a release. */}
              Every Development &amp; Casting slot is taken ({active.length} in flight). A new
              picture needs one — advance weeks until a production, screenplay, or audition
              releases a slot.
            </p>
          )}
          {!managedScripts && canGreenlight && !availability.canAssemble && (
            <p className="hint" data-testid="assemble-blocked-reason">
              {availability.reason}
            </p>
          )}
          <div className="sep" />
          <div className="btn-row">
            <button
              className="ghost"
              onClick={onOpenCasting}
              disabled={!onOpenCasting}
              data-testid="open-casting-room"
            >
              Casting Room
            </button>
            <button
              className="ghost"
              onClick={onOpenRoster}
              disabled={!onOpenRoster}
              data-testid="open-roster"
            >
              Studio Roster
            </button>
            <button
              className="ghost"
              onClick={onOpenHiring}
              disabled={!onOpenHiring}
              data-testid="open-hiring"
            >
              Free agents
            </button>
            <button
              className="ghost"
              onClick={onOpenHub}
              disabled={!onOpenHub}
              data-testid="open-talent-hub"
            >
              Talent Hub
            </button>
            <button
              className="ghost"
              onClick={onOpenRecap}
              disabled={!onOpenRecap}
              data-testid="open-recap"
            >
              Studio Run Recap
            </button>
            <button
              className="ghost"
              onClick={onOpenRightsDesk}
              disabled={!onOpenRightsDesk}
              data-testid="open-rights-desk"
            >
              Rights Desk
            </button>
            {onReturnToLot ? (
              <button
                type="button"
                className="ghost"
                onClick={onReturnToLot}
                data-testid="back-to-studio-lot"
              >
                Back to Studio Lot
              </button>
            ) : onOpenLot ? (
              <button className="ghost" onClick={onOpenLot} data-testid="open-studio-lot">
                Studio Lot
              </button>
            ) : null}
            <button className="ghost" onClick={onCreateTalent} data-testid="open-talent-creator">
              Create talent
            </button>
            <button className="ghost" onClick={onSaves} data-testid="open-saves">
              Saves
            </button>
            {onOpenSettings && (
              <button className="ghost" onClick={onOpenSettings} data-testid="open-settings">
                Settings
              </button>
            )}
          </div>
        </div>
      </div>

      <div style={{ height: 16 }} />

      <StudioCalendarPreview
        state={state}
        {...(onOpenCalendar ? { onOpen: onOpenCalendar } : {})}
      />

      <div style={{ height: 16 }} />

      <StudioDevelopmentPreview
        state={state}
        {...(onOpenDevelopment ? { onOpen: onOpenDevelopment } : {})}
      />

      <div style={{ height: 16 }} />

      <div className="card stack" data-testid="publicity-panel">
        <div className="spread" style={{ alignItems: 'flex-start', gap: 16 }}>
          <div>
            <h2 style={{ marginTop: 0 }}>Publicity campaigns</h2>
            {/* PF1-M3 VOICE PASS (charter §3). Was balance-analysis prose in the past tense
                ("the measured Whisper maintenance rule's lifetime break-even crosses at…",
                "decision inputs, not a recommended tier or promised outcome"). Every fact is
                kept — the immediate lift, the diminishing return, the 30–32 crossover, and the
                refusal to recommend a tier or promise an outcome — said as the studio would. */}
            <p className="hint" style={{ marginBottom: 0 }}>
              Buy the audience&rsquo;s attention outright: a campaign lifts Audience Awareness the
              moment it runs. The more of it you already have, the less the next point is worth —
              past roughly 30–32 awareness a Whisper never earns its cost back over its life. The
              studio quotes the figures; which campaign to run is your call, and no outcome is
              promised.
            </p>
          </div>
          <Metric label="Awareness now" small testid="publicity-awareness">
            {channels.find((channel) => channel.key === 'audienceAwareness')?.value.toFixed(2)} / 100
          </Metric>
        </div>
        {/* PF1-M3 VOICE PASS (charter §3). The three measured facts are unchanged and still
            pinned by `d17b-truth-surfaces.test.tsx` — the 0–57 practical band, the ~90% share of
            decline owed to below-neutral releases, and the weekly pull-down above 35. What went
            is the methodology register ("In measured working studios…", past tense): the studio
            states how the scale behaves for a working studio, in the present tense. */}
        <p className="hint" data-testid="awareness-practical-band">
          In practice a working studio lives in roughly 0–57 of the nominal 0–100 — the top of the
          scale belongs to nobody. About 90% of the awareness a studio loses goes to below-neutral
          releases; the weekly pull-down above 35 takes the rest.
        </p>
        <p className="hint" data-testid="publicity-global-cooldown">
          Every purchase starts a shared {publicity[0]?.globalCooldownWeeks}-week cooldown across
          all campaigns; each tier also has its own longer reuse clock shown below.
        </p>
        <div className="grid grid-3" data-testid="publicity-tiers">
          {publicity.map((offer) => {
            const label =
              offer.tier === 'whisper'
                ? 'Whisper campaign'
                : offer.tier === 'push'
                  ? 'Push campaign'
                  : 'Blitz campaign'
            return (
              <div className="inset stack" key={offer.tier} data-testid={`publicity-${offer.tier}`}>
                <div className="spread">
                  <strong>{label}</strong>
                  <span className="mono">{money(offer.cost)}</span>
                </div>
                <span className="hint">
                  Immediate lift now: <strong>+{offer.expectedLift.toFixed(2)}</strong> points
                </span>
                <span className="hint">
                  Price per immediate point:{' '}
                  <strong>{offer.pricePerPoint === null ? '—' : money(offer.pricePerPoint)}</strong>
                </span>
                <span className="hint">
                  Tier cooldown: {offer.cooldownWeeks} weeks
                </span>
                {offer.reason && <span className="hint">{offer.reason}</span>}
                <button
                  type="button"
                  className="primary"
                  disabled={!offer.available || !onPublicize}
                  onClick={() => onPublicize?.(offer.tier)}
                  data-testid={`buy-publicity-${offer.tier}`}
                >
                  Run {label.toLowerCase()}
                </button>
              </div>
            )
          })}
        </div>
      </div>

      <div style={{ height: 16 }} />

      <div className="card">
        <h2 ref={financesHeadingRef} tabIndex={-1} data-testid="dashboard-finances-heading">
          Finances
        </h2>
        <div className="row" style={{ gap: 24, flexWrap: 'wrap' }} data-testid="finances-card">
          <Metric label="Cash" small testid="fin-cash">
            <span className={fin.cash < 0 ? 'money neg' : 'money pos'}>{money(fin.cash)}</span>
          </Metric>
          <Metric label="Runway" small testid="fin-runway">
            {fin.runway.infinite ? '—' : `${fin.runway.weeks} wk`}
          </Metric>
          <Metric label="Weekly payroll" small testid="fin-payroll">
            {money(fin.weeklyPayroll)}
          </Metric>
          <Metric label="Weekly overhead" small testid="fin-overhead">
            {money(fin.weeklyOverhead)}
          </Metric>
          <Metric label="Weekly burn" small testid="fin-burn">
            {money(fin.weeklyBurn)}
          </Metric>
          <Metric label="Active-run revenue / wk" small testid="fin-run-revenue">
            {money(fin.expectedWeeklyRunRevenue)}
          </Metric>
          <Metric label="Net weekly" small testid="fin-net-weekly">
            <span className={fin.netWeeklyCash < 0 ? 'money neg' : 'money pos'}>
              {fin.netWeeklyCash >= 0 ? '+' : ''}
              {money(fin.netWeeklyCash)}
            </span>
          </Metric>
          <Metric label="In theaters" small testid="fin-active-runs">
            {fin.activeRuns}
          </Metric>
          <Metric label="Revenue still to come" small testid="fin-pipeline">
            {money(fin.pipelineRunRevenue)}
          </Metric>
          <Metric label="Studio construction" small testid="fin-construction">
            {money(Math.abs(fin.totals.construction))}
          </Metric>
          <Metric label="Rights trades and licences" small testid="fin-rights">
            {money(fin.totals.rights)}
          </Metric>
          <Metric label="Estate asset purchases" small testid="fin-estatePurchases">
            {money(fin.totals.estatePurchases)}
          </Metric>
          <Metric label="Acquisition net cash" small testid="fin-acquisition">
            {money(fin.totals.acquisition)}
          </Metric>
          <Metric label="Due diligence fees" small testid="fin-diligence">
            {money(fin.totals.diligence)}
          </Metric>
        </div>
        <p className="hint" style={{ marginTop: 8 }}>
          Runway answers “how long can the studio last under its current commitments” — it never
          reserves cash for a film you haven’t greenlit. Studio Revenue is your rental share
          (about {Math.round((runs[0]?.studioShare ?? 0.52) * 100)}%) of box office, paid weekly
          across a film’s theatrical run — not the full gross.
        </p>
      </div>

      <div style={{ height: 16 }} />

      {/* D-17A/T4 — the three affordability scopes, the same numbers the recap reports and
          the same gate the greenlight action enforces. */}
      <div className="card">
        <h2>What you can make right now</h2>
        <AffordabilityScopesCard scopes={scopes} testid="dash-affordability" />
      </div>

      <div style={{ height: 16 }} />

      <div className="card">
        <h2 ref={runsHeadingRef} tabIndex={-1} data-testid="theatrical-runs-heading">In theaters</h2>
        {runs.length === 0 ? (
          <div className="empty" data-testid="no-runs">
            No films in theaters. A released film pays Studio Revenue weekly across its run.
          </div>
        ) : (
          <div className="grid grid-2" data-testid="theatrical-runs">
            {runs.map((r) => (
              <TheatricalRunPanel
                key={r.productionId}
                run={r}
                title={findConcept(state, r.conceptId)?.title ?? r.conceptId}
                projection={runProjection(state, r)}
                panelRef={(node) => {
                  if (node) runRefs.current.set(r.productionId, node)
                  else runRefs.current.delete(r.productionId)
                }}
              />
            ))}
          </div>
        )}
      </div>

      <div style={{ height: 16 }} />

      <ProductionBoard
        board={board}
        {...(onBackgroundCall ? { backgroundCasting: (id: string) => <BackgroundCasting state={state} productionId={id} commit={onBackgroundCall} /> } : {})}
        {...(onProductionCommand ? { onCommand: onProductionCommand } : {})}
        {...(focusProductionId ? { focusProductionId } : {})}
      />

      <div style={{ height: 16 }} />

      <FeaturedBookingsCard state={state} onCancel={onCancelCameoBooking} />

      <PilotOrders state={state} act={onPilotAction} openPitch={onOpenPilotPitch} />
      <TelevisionRenewals state={state} act={onRenewalAction} />
      <SeasonCard state={state} onSchedule={onScheduleTvEpisodes} onCancel={onCancelTvSeason} onSettle={onSettleTvObligations} />

      <div className="card">
        <h2 ref={releasesHeadingRef} tabIndex={-1} data-testid="dashboard-releases-heading">
          Recent releases
        </h2>
        {recent.length === 0 ? (
          <div className="empty" data-testid="no-releases">
            No films have released yet.
          </div>
        ) : (
          <div
            className="data-table-scroll"
            role="region"
            aria-label="Recent releases table"
            tabIndex={0}
          >
          <table className="data" data-testid="releases-table">
            <thead>
              <tr>
                <th>Film</th>
                <th className="num">Critic</th>
                <th className="num">Audience</th>
                <th className="num">Gross</th>
                <th className="num">Studio Rev</th>
                <th className="num">Contribution</th>
                <th className="num">ROI</th>
                {/* D-17A FIX-PASS (R7 "no competing headline meanings of profit"): the bare word
                    "Profit" in this column is the DIRECT-cost basis (Studio Revenue − committed
                    cost, D-12 §3/§8 — payroll and overhead are never folded in), while the
                    greenlight screen's "Profit" is studio-economic. Same word, two bases,
                    indistinguishable labels. The column now names its basis. */}
                <th data-testid="releases-result-header">Result (direct costs)</th>
                <th>Released</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {recent.map((f) => {
                const concept = findConcept(state, f.conceptId)
                // D-12 P6: compact multi-axis scorecard — profit, critics and audiences as SEPARATE truths.
                // Studio Rev, Contribution and ROI all come from the SAME scorecard basis so a completed run
                // (dropped from theatricalRuns) never shows a real Contribution beside a "—" Studio Rev.
                const card = releaseScorecard(state, f)
                const profit = card.contribution >= 0
                return (
                  <tr key={f.productionId} data-testid={`release-${f.productionId}`}>
                    <td>{concept?.title ?? f.conceptId}</td>
                    <td className="num">{score(f.criticScore)}</td>
                    <td className="num" data-testid={`release-${f.productionId}-audience`}>{score(card.audience)}</td>
                    <td className="num">{money(f.boxOffice.total)}</td>
                    <td className="num" data-testid={`release-${f.productionId}-studiorev`}>
                      {money(card.studioRevenue)}
                    </td>
                    <td className={`num ${profit ? 'money pos' : 'money neg'}`} data-testid={`release-${f.productionId}-contribution`}>
                      {money(card.contribution)}
                    </td>
                    <td className={`num ${profit ? 'money pos' : 'money neg'}`} data-testid={`release-${f.productionId}-roi`}>
                      {Math.round(card.roi * 100)}%
                    </td>
                    <td data-testid={`release-${f.productionId}-result`}>{card.resultLabel}</td>
                    <td>week {f.releaseTick}</td>
                    <td>
                      <div className="btn-row">
                        {onOpenChronicle && (
                          <button
                            className="ghost"
                            onClick={() => onOpenChronicle(f)}
                            data-testid={`chronicle-${f.productionId}`}
                          >
                            Chronicle
                          </button>
                        )}
                        {onOpenClipping && (
                          <button
                            className="ghost"
                            onClick={() => onOpenClipping(f)}
                            data-testid={`clipping-${f.productionId}`}
                          >
                            Clipping
                          </button>
                        )}
                        <button
                          className="ghost"
                          onClick={() => onOpenAutopsy(f)}
                          disabled={canOpenAutopsy ? !canOpenAutopsy(f) : false}
                          title={
                            canOpenAutopsy && !canOpenAutopsy(f)
                              ? 'Full autopsy unavailable after reload; open the Film Chronicle instead.'
                              : undefined
                          }
                          data-testid={`autopsy-${f.productionId}`}
                        >
                          Autopsy
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          </div>
        )}
        {recent.length > 0 && (
          <p className="hint" style={{ marginTop: 8 }}>
            Chronicle and Clipping survive reload. Autopsy is available for releases from this
            session because its full breakdown needs the retained pre-release studio state.
          </p>
        )}
      </div>
    </div>
  )
}

// One active theatrical run. Labels are unambiguous about state (P-secondary off-by-one fix):
// weekIndex = Studio-Revenue payments ALREADY received; nextWeekRevenue = the NEXT scheduled payment.
function TheatricalRunPanel({
  run,
  title,
  projection,
  panelRef,
}: {
  run: RunView
  title: string
  projection: import('../engine/adapter.ts').RunProjection
  panelRef?: (node: HTMLElement | null) => void
}) {
  const profit = projection.projectedContribution >= 0
  return (
    <article
      className="panel"
      data-testid={`run-${run.productionId}`}
      ref={panelRef}
      tabIndex={-1}
    >
      <div className="spread">
        <strong>{title ?? run.conceptId}</strong>
        <span className="tag fact">
          Payments received: {run.weekIndex} of {run.totalWeeks}
        </span>
      </div>
      <div className="row" style={{ marginTop: 8, gap: 24, flexWrap: 'wrap' }}>
        <Metric label="Next-week Studio Revenue" small testid={`run-${run.productionId}-thisweek`}>
          {money(run.nextWeekRevenue)}
        </Metric>
        <Metric label="Received to date" small testid={`run-${run.productionId}-received`}>
          {money(run.studioRevenuePaid)}
        </Metric>
        <Metric label="Still to come" small testid={`run-${run.productionId}-remaining`}>
          {money(run.remainingRevenue)}
        </Metric>
        <Metric label="Total gross" small>
          {money(run.totalGross)}
        </Metric>
        <Metric label="Total Studio Revenue" small testid={`run-${run.productionId}-total`}>
          {money(run.totalStudioRevenue)}
        </Metric>
      </div>
      {/* D-12 P6: is this run currently projected to repay its cost? — visible without opening an autopsy. */}
      <div className="row" style={{ marginTop: 8, gap: 24, flexWrap: 'wrap' }}>
        <Metric label="Direct commitment" small testid={`run-${run.productionId}-commitment`}>
          {money(projection.commitment)}
        </Metric>
        <Metric label={projection.label} small testid={`run-${run.productionId}-projected`}>
          <span className={profit ? 'money pos' : 'money neg'}>{money(projection.projectedContribution)}</span>
        </Metric>
        <Metric label="Projected ROI" small testid={`run-${run.productionId}-roi`}>
          <span className={profit ? 'money pos' : 'money neg'}>{Math.round(projection.projectedRoi * 100)}%</span>
        </Metric>
      </div>
    </article>
  )
}
