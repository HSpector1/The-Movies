import { settleStaffWalks } from './staffCommutes.js'
import { workNamedParts, releaseNamedParts } from './namedParts.js'
import { advanceActorTraining } from './actorTraining.js'
import { advanceTalentSubmissions } from './talentSubmissions.js'
import { advanceCastingOutreach } from './castingOutreach.js'
import { openTalentIntake } from './talentIntake.js'
import { maintainStudioSets } from './lotStaff.js'
import { advanceBuyerScriptWork, buyerScriptDevelopment, carriedScriptForProduction, carriedConceptForProduction, carriedProductionAuthority, markCarriedScriptProduced, prepareQueuedCarriedValidation } from './continuedScripts.js'
import { prepareContinuedReleases } from './hollywoodTick.js'
import { buyerOperationsForAllWork, buyerOperatedProductions, buyerContinuedProductions, publishOperatedAdvance, recordContinuedWorkSteps, continuedCommittedReleaseIds } from './continuedWork.js'
import { prepareLiveWritingContext } from './liveRetirementWriting.js'
import { advanceHollywoodWeek, finishHollywoodWeek } from './hollywoodTick.js'
import { appendMarketBatch, frozenFactor, runMarketBatch } from './marketIntegration.js'
import { TICK_OPEN_DRAFT_REFUSAL } from './foundingFunding.js'
import { birthdaysDueAt, materializeAges, withTalentProvenance } from './aging.js'
import { advanceLifecycleIntent, advanceLifecycleSettlement } from './careerLifecycle.js'
import { freezeCampaignLegacyWeek } from './campaignLegacy.js'
import { recordPowerRankingQuarter } from './powerRankingArchive.js'
import { advanceCorporateConditionWeek, loanInstallmentDueFor } from './corporateConditionLive.js'
import { advanceStudioClosureWeek, assertOperatingPlayer } from './studioClosure.js'
import { advanceRightsWeek } from './rightsTick.js'
import { prepareEstateSalesForTick } from './estate.js'
import { advancePromisesWeek, appendFirstTakes, breakPromisesOnGreenlight } from './promises.js'
import { advanceRelationshipsWeek } from './relationships.js'
import { advanceTalentMarketWeek } from './talentMarket.js'
import { advanceResearchWeek, finishTechnologyWeek, weeklyResearchPayroll } from './technology.js'
import { createProductionTechnologyPolicy } from './technologyProduction.js'
import { technologyMilestoneDrafts } from './technologyMilestones.js'
import { resourceClaims } from './occupancy.js'
import { enterRival } from './hollywood.js'
import { settleBackgroundShoot, awardBackgroundCredits } from './backgroundCalls.js'
import { applyReleaseCareers } from './releaseCareers.js'
// ── §3 tick pipeline ─────────────────────────────────────────────────────────
// `tick(state): GameState` — the fixed-order simulation step of §3's
// `state = tick(applyActions(state, actions))` pair. Pure: no React/DOM/async/IO,
// no time, no unseeded entropy. Returns a NEW GameState by spreads; never mutates
// the input or any of its sub-objects in place.
//
// Pipeline, in this EXACT order (§3):
//   1. PRODUCTION  advance active productions
//   1.5 CONSTRUCTION COMPLETION — the retained V11 Annex pass (a no-op under V12,
//                  whose construction root carries no projects)
//   1.6 PLACEMENT COMPLETION — V12 placed facilities become operational (inserted,
//                  not reordered; same position as 1.5, i.e. BEFORE any capacity
//                  aggregation, so a site contributes nothing until it flips)
//   2. RELEASE     finished productions enter release
//   3. RECEPTION   resolve released films (§5)
//   4. STANDING    update the three channels (§6)
//   5. BROADCAST   phase-4 surface
//   5.5 AWARENESS DRIFT — D-17B §1 counter-flow, ENGAGED-ONLY, no RNG (inserted, not reordered;
//                  D-12 §9 permits insertions — docs/D-12-economy-contract.md:129)
//   6. DEVELOPMENT D-9.8 talent growth — GATED OFF by default (owner ruling)
//   7. PAYROLL / 7.5 OVERHEAD / 7.6 PLACED-FACILITY OPERATING COST (V12; inserted,
//                  not reordered) / 8. CONTRACT EXPIRATION
//
// The ONLY randomness consumed FROM THE SIM STREAM (state.rngState) is in
// RECEPTION (the single §5.3 critic gaussian per release). `applyActions` and the
// §7 forecast pipeline are NOT called here.
//
// DEVELOPMENT (step 6, D-9.8) is a RUN/HARNESS GATE, not a persisted GameState
// field and not a §11 "SimulationFlags" object. It is threaded as an optional
// `options.develop` flag, default FALSE — so `tick(state)` (the M0A corpus call)
// leaves talent untouched and the validated D-6 baseline is unchanged. When ON,
// it draws ONLY from the DERIVED stream(seed,'develop',prodId+':'+talentId), which
// never advances state.rngState, so §15.7 replay stays exact either way.
//
// Rev. 4 references folded in:
//   M1   — currentTick = state.market.tick; PRODUCTION advances only productions
//          with startTick < currentTick (a film does NOT advance during its
//          greenlight tick), decrementing remainingTicks by 1; market.tick is
//          incremented as the FINAL step. A film greenlit at t releases during
//          tick t + PRODUCTION_TICKS exactly.
//   N5   — same-tick multi-release order: resolve reception and accumulate standing
//          in ascending productionId order, using plain string `<` (NOT
//          localeCompare — locale sorting is forbidden).
//   B12  — each release is threaded to STANDING via a context carrying the three
//          cast fames, actualNegative, and requiredNegative; benchmarks derive
//          from the production's forecastSnapshot. releasedFilms keeps FilmResult
//          only; the release context is dropped at tick end.
//   N10  — §6's "§9 gate" pointer is stale; there is no gate in this pipeline.

import {
  assertReleaseAuthorityInvariants,
  pruneReleasedCommitments,
} from './releaseAuthority.js'
import { evaluateReleaseBroadcast, type ReleaseBroadcastInputs } from './broadcast.js'
import {
  castingOccupiedFacilitySlots,
  completeDueCastingSessions,
} from './castingSessions.js'
import { completeDueConstruction } from './construction.js'
import {
  assertLiveStudioPlacementInvariants,
  blueprintById,
  completeDuePlacements,
  weeklyPlacementOperatingCost,
} from './placement.js'
import { type DevelopmentContext } from './development.js'
import { economyEngaged, weeklyPayroll } from './employment.js'
// ── P18 bounded first season ──
import { recordTvEpisodeAirings } from './tvEpisodeSchedule.js'
import { recordTvFirstAirings } from './tvAiring.js'
import { recordTvDeliveryPractice } from './tvCareerPractice.js'
import { advanceTelevisionWeek, applyTvSweep, tvSweepRequest, type TvSweepOutcome } from './tvSeason.js'
import { openTheatricalRun } from './economy.js'
import { clamp } from './math.js'
import { assertNoDoubleBookedResourceSlots, setOccupiedFacilitySlots } from './occupancy.js'
import { advanceManagedProductions, arriveDueScenery } from './operations.js'
import { createProductionSetupRouteResolver } from './productionSetup.js'
import { admitQueuedIntents } from './queueAdmission.js'
import { admitPhysicalPlans } from './physicalPlans.js'
import { sceneryLoadInDecision } from './sceneryLoadIn.js'
import {
  assertSetsInvariants,
  completeDueSets,
  depleteSetNoveltyForRelease,
} from './sets.js'
import {
  commitStudioEvents,
  disabledStudioEventSink,
  StudioEventSink,
} from './studioEvents.js'
import { developmentOfficeEstUplift } from './facilityEffects.js'
import {
  markScriptProjectProduced,
  scriptOccupiedFacilitySlots,
  scriptProjectForProduction,
} from './scriptDevelopment.js'
import { FACILITY_OPEX_LEDGER_NOTE, LOAN_INSTALLMENT_LEDGER_NOTE, TUNING } from './tuning.js'
import { buildFilmResult, resolveReception, type ReceptionInputs } from './reception.js'
import { applyContinuationRelease, withFranchises } from './continuation.js'
import { continuationReleaseInput, p17RightsHolds } from './continuationGreenlight.js'
import { attachCameoCareerEvents, releaseCameoBookings } from './cameo.js'
import { cameoReleaseInputs, resolveCameoWeek } from './cameoBooking.js'
import { RngStream, stream } from './rng.js'
import { resolveShape } from './shape.js'
import {
  releaseStandingDrivers,
  STANDING_FORMULA_VERSION,
  updateStanding,
  type ReleaseBenchmarks,
  type StandingContext,
} from './standing.js'
import {
  assertStudioHistoryInvariants,
  commitStudioHistory,
  disabledStudioHistorySink,
  filmSubject,
  historyDraft,
  facilitySubject,
  type StudioHistoryDraft,
  cloneStanding,
  standingChanged,
  standingDeltas,
  studioSubject,
  StudioHistorySink,
} from './studioHistory.js'
import type {
  BroadcastItem,
  CastSlot,
  Contract,
  Discipline,
  FilmResult,
  GameState,
  LedgerEntry,
  PlacedFacility,
  Production,
  Standing,
  Talent,
  TheatricalRun,
} from './types.js'

// Fixed cast-slot iteration order (determinism: cast resolution and fame capture
// both walk this order).
const CAST_SLOTS: readonly CastSlot[] = ['lead', 'antagonist', 'support'] as const

// Resolve a talent id to its Talent, or throw a loud abort (a harness bug, not a
// game event) — mirrors applyActions' M16 loud-rejection posture.
function requireTalent(talent: readonly Talent[], id: string, label: string): Talent {
  const found = talent.find((t) => t.id === id)
  if (found === undefined) {
    throw new Error(`tick: ${label} references unknown talent id "${id}"`)
  }
  return found
}

// The per-release pieces STANDING (§6) and BROADCAST (§8) need, captured during
// RECEPTION so the Production (removed from activeProductions at RELEASE) need not
// be revisited. `broadcast` carries the §8 inputs (B23/B24) that the ReceptionResult
// exposes — plus the forecast snapshot, lead fame, concept title, and market
// segments — with `standing` and `tick` filled in at step 5 (standing must be the
// AFTER-step-4 value, so it is not captured here).
type ReleaseBroadcastCapture = Omit<ReleaseBroadcastInputs, 'standing'>

// D-9.8 DEVELOPMENT capture: who worked on this release and in what discipline,
// plus the film facts development reads (concept/shapeEffects/promise/requiredNegative
// /criticScore). Performers in fixed order: writer→writing, director→directing,
// each cast actor→acting, each craft hire→craft (D-9.8).
type Performer = { talentId: string; discipline: Discipline }
type DevelopCapture = {
  productionId: string
  performers: Performer[]
  ctx: DevelopmentContext
}

type ReleaseRecord = {
  filmResult: FilmResult
  benchmarks: ReleaseBenchmarks
  ctx: StandingContext
  broadcast: ReleaseBroadcastCapture
  develop: DevelopCapture
  /** P17 Shape A: the picture's COMPLETED guests (one release credit and one fame pass each in the careers step). */
  cameoGuests?: readonly { talentId: string }[]
}

// Run/harness options for a tick. `develop` GATES the D-9.8 DEVELOPMENT step and
// defaults to FALSE (owner ruling: development is OFF in the official M0A corpus).
// This is a parameter — like agent choice — NOT a persisted GameState field.
export type TickOptions = {
  develop?: boolean
  /** P15B closure/v1 (r3; Wave-4 contract §2, 1367-G): a surface without the Wave 5 notices, loan verb and
   * read-only closure screen (the browser Studio Lot) passes true. The player's closure due is recorded and stays
   * due; its actual closure runs at the first closure phase of a surface that presents it. Rivals close as ever. */
  deferPlayerClosure?: boolean
}

export function tick(state: GameState, options?: TickOptions): GameState {
  // ── 1364 invariant B (1364-A §2.B; 1362-O third response) ─────────────────
  // A campaign cannot advance while its founding draft is open: before the writing context,
  // RNG deserialization, phase allocation or any producer, at week zero and later alike. The
  // browser and the bridge already withhold every advance during founding (1364-R); this is the
  // engine boundary's own refusal, not a new UI path, and it erases no genuine rival activity.
  if (state.founding !== null) throw new Error(TICK_OPEN_DRAFT_REFUSAL)
  // P15B Wave 4 (closure/v1; 1362-O §5.2): an actually closed player studio is read-only history. The
  // week never advances again; nothing is simulated past its closure.
  assertOperatingPlayer(state, 'tick')
  const writingContext = prepareLiveWritingContext(state)
  const develop = options?.develop ?? false
  const currentTick = state.market.tick

  // ── P06A RELEASE AUTHORITY (charter W1) — validate, then derive the ONE
  // committed-id set this advance may release. Fail closed at the boundary:
  // an orphan/duplicate/non-ready commitment row, or any active production
  // already at remainingTicks 0, is a forged state a tick must never repair.
  assertReleaseAuthorityInvariants(state, 'tick')
  // P08A: the history root is validated at the same boundary; a tick never repairs it.
  assertStudioHistoryInvariants(state.studioHistory, 'tick')
  const committedReleaseIds = new Set(
    state.releaseAuthority.commitments.map((row) => row.productionId),
  )

  // Validate the whole placement/construction/accounting boundary before advancing
  // so a tick cannot repair malformed empty state, a missing debit, a forged clock,
  // or a mismatched completed facility. Placement Core V12 is the single authority:
  // it owns the placed-facility lifecycle, the capital and operating ledger rows,
  // and the exact operational facility set, and it delegates the retired V11
  // construction root, cash reconciliation, and shared script/casting law to the
  // construction checker under its placement policy.
  // The committed facilities observatory's placement-free counterfactual arms
  // retain their explicit configured-capacity policy (the V11 rule, one version
  // on: it keyed off `construction.projects.length === 0`); any real placement
  // history immediately selects the exact V12 facility truth.
  assertLiveStudioPlacementInvariants(state, {
    facilityPolicy: state.placement.facilities.length === 0 ? 'configured' : 'placement-v12',
  }, writingContext)
  // C2a-M2: the Set cross-reference laws, at the same boundary and for the same
  // reason — a tick may not repair a state in which two sets stand on one stage,
  // a set is being built by nobody, or a picture is filming on a set that is not
  // standing.
  assertSetsInvariants(state)

  // Deserialize the sim stream ONCE. Its state is re-serialized as the final step.
  const rng = RngStream.deserialize(state.rngState)

  // ── C2a-M1 — the studio's own history (charter §5) ────────────────────────
  // THE GATE, in one place: a studio with no managed operations has no studio
  // history, so the legacy/headless path collects a sink that keeps nothing and
  // every producer downstream stays exactly the code it was. That is what holds
  // the M0A acceptance corpus byte-identical across this bump.
  //
  // Rows are stamped with `currentTick` — the week being advanced — which is the
  // same clock the cash ledger has stamped its rows with since D-11. The rule, as
  // L-18 and the Owner's 2026-10-23 ruling (decision 5A) leave it: a row for what
  // happens DURING the advance carries t; a row for what the advance PRODUCES at the
  // arrived week carries t + 1. The t + 1 rows are the three setup kinds
  // (`setupAdmitted`, `setupUnitCredited`, `setupCompleted`), the two completion
  // kinds (`constructionCompleted`, `setBuilt`, at their completion weeks), every row
  // of a queue admission (step 1.05: the ledger rows, `startTick` and, through
  // `events.at`, its studio-event rows), plan-admission `constructionCapex` (step
  // 1.06), and the tail settlements `signingBonus` and `claimPayment`.
  // tests/stabilization-l18-tick-row-weeks.test.ts pins the rule.
  const events =
    state.operations.mode === 'managed'
      ? new StudioEventSink(currentTick, true)
      : disabledStudioEventSink()
  // P08A — the studio's sparse durable history (studioHistory.ts pin 5): recorded
  // only on the engaged economy, so the headless corpus appends nothing and stays
  // byte-identical. Rows are collected in pipeline order and stamped at finalize.
  const history = economyEngaged(state) ? new StudioHistorySink(true) : disabledStudioHistorySink()

  // ── 0.5 SCRIPT DEVELOPMENT ────────────────────────────────────────────────
  // A commission/rewrite made in week t is due at t+1 and completes during the
  // single visible advance from t to t+1. Completed work releases its shared
  // Development & Casting slot before productions allocate their next phase.
  const writingAdvance=advanceBuyerScriptWork(state,currentTick+1,developmentOfficeEstUplift(state))
  state=writingAdvance.state // private aggregate: actual continued work, not a published intermediate save
  let scriptDevelopment=writingAdvance.development

  // ── 0.6 CASTING SESSIONS ─────────────────────────────────────────────────
  // Due camera tests resolve after screenplay work and before production
  // allocation. Their observations use isolated derived streams and release the
  // shared slot during this same visible week.
  let castingSessions = completeDueCastingSessions(
    state.castingSessions,
    currentTick + 1,
    {
      seed: state.seed,
      concepts: state.concepts,
      talent: state.talent,
      scriptDevelopment,
    },
  )

  // ── 0.7 THE SCENERY REACHES THE STAGE (C2a-M5, charter §4.2) ──────────────
  //
  // Load-in has a DISTANCE now — `SCENERY_LOAD_IN_WEEKS_BASE +
  // floor(distance × _PER_DISTANCE)` weeks between the supplying set-scenery body
  // and the bound stage's body — so it also has an END the player does not have
  // to click. This step is that end. It runs BEFORE the production advance so a
  // week in which the trucks arrive is the same week the world shows them
  // arriving.
  //
  // It advances nothing: a `ready` take still needs the player's take command, so
  // this cannot move a picture through Shooting on its own. What it removes is a
  // click that was never a decision — the scenery arriving is not a choice
  // anybody makes.
  //
  // GRANDFATHERED PICTURES ARE UNTOUCHED (`sceneryLoadIn.ts` header): a migrated
  // in-flight production never bound a set, so it is never told how far its shop
  // is, and its load-in stays exactly the click it has always been.
  //
  // P05A W1 — THE NEXT-BOUNDARY LAW. This tick PRODUCES week `currentTick + 1`,
  // so arrival is evaluated at that week: a trip with one week remaining settles
  // during the very advance that reaches its due week, and the produced state
  // can never show a derived trip as "arrived" while its blocker still stands.
  // (Evaluating at `currentTick` — the pre-advance week — left exactly that
  // contradiction standing for a full player-visible week.) The one classifier
  // in `sceneryLoadIn.ts` owns the answer; `arrived-pending` is its name for
  // "due, blocker standing, settle now".
  const operationsAfterLoadIn = arriveDueScenery(
    state.operations,
    (workflow) =>
      sceneryLoadInDecision(state, workflow, currentTick + 1).kind === 'arrived-pending',
    events,
  )
  const stateAfterLoadIn: GameState =
    operationsAfterLoadIn === state.operations
      ? state
      : { ...state, operations: operationsAfterLoadIn }

  // ── 1. PRODUCTION ──────────────────────────────────────────────────────────
  // Advance every active production with startTick < currentTick (M1 skip-first-
  // tick: a film greenlit at t does NOT advance during tick t). Immutable: build a
  // fresh Production for advanced ones, share the untouched ones by reference.
  // C2a-M2: the scenery crews the SETS root is already holding join the two
  // shared-slot views production allocation has always been handed. A set going
  // up or being repaired occupies a `set-scenery` slot exactly as a shooting
  // picture does, and the allocator has to see it or the two race for one crew.
  //
  // Derived from the state as it stands at the START of this advance, which is
  // what breaks the circularity: the sets read the reservations productions are
  // already holding, and productions are then told what the sets took.
  //
  // C2a-M2 also hands the advance the SETS themselves plus a way to ask what a
  // picture IS, because the stage+set composite is acquired here (§3.2) and the
  // fit half of the uplift is computed from the picture's genre. The concept
  // lookup is a closure over `state.concepts` rather than a copy, so there is one
  // authority for what a production is about.
  const technologyProduction = createProductionTechnologyPolicy(stateAfterLoadIn)
  const workInput = stateAfterLoadIn
  // P17 (charter r2 "rights loss stops unauthorized new work"): ONE live P16 read per in-flight continuation per week,
  // for the producing studio. A picture whose grant is absent this week is HELD: it does no work and does not release;
  // its commitment, seats and stage stay. The tick never throws on rights; the returning grant resumes the picture and
  // disposition stays with the cancellation owner (`cancel`). No continuation, no read: the predecessor path.
  const rightsHolds = p17RightsHolds(workInput, state.studio.activeProductions.map((p) => p.id))
  // P18 (contract §4): the live television season requests THIS week's capacity inside the one sweep below, at its own
  // place in the admitted-work order, retaining what it already holds. No season, no participant: the predecessor path.
  const tvRequest = tvSweepRequest(workInput, currentTick)
  const operatedProductions = buyerOperatedProductions(workInput)
  const managedAdvance = advanceManagedProductions(
    buyerOperationsForAllWork(workInput),
    rightsHolds.size === 0 ? operatedProductions : operatedProductions.filter((p) => !rightsHolds.has(p.id)),
    currentTick,
    new Set([...committedReleaseIds,...continuedCommittedReleaseIds(workInput)]),
    new Set([
      ...resourceClaims(state).filter(c => (c.owner === 'installation' || c.owner === 'actorTraining') && c.facilitySlotKey !== null).map(c => c.facilitySlotKey!),
      ...scriptOccupiedFacilitySlots({...scriptDevelopment,projects:[...scriptDevelopment.projects,...buyerScriptDevelopment(state).projects.filter(p=>!state.scriptDevelopment.projects.some(own=>own.id===p.id))]}),
      ...castingOccupiedFacilitySlots(castingSessions),
      ...setOccupiedFacilitySlots(
        state.sets,
        // C2a-M5: the POST-load-in operations, for consistency with the advance
        // below. It is provably the same value today — `arriveDueScenery` changes
        // a take's status and clears a blocker and touches no reservation — but
        // reading two different operations roots inside one step is how a later
        // change becomes a silent divergence.
        stateAfterLoadIn.operations,
        scriptDevelopment,
        castingSessions,
        // P18: the season's start-of-week slots, so no set crew is derived onto one.
        state.television,
      ),
    ]),
    events,
    {
      sets: state.sets,
      genreOf: (productionId) => {
        const production = buyerOperatedProductions(workInput).find(
          (candidate) => candidate.id === productionId,
        )
        if (production === undefined) return null
        return state.concepts.find((concept) => concept.id === production.conceptId)?.genre ?? workInput.hollywood?.concepts.find(concept=>concept.id===production.conceptId)?.genre ?? null
      },
    },
    technologyProduction.policy,
    // P13B-S5-R07: the setup route is derived from the technology root as this
    // advance found it — one authority, read once, at the admission visit.
    createProductionSetupRouteResolver(stateAfterLoadIn),
    tvRequest === null ? [] : [tvRequest.participant],
  )
  // P18: what the sweep granted the season, or why it waits, written onto the root this advance finalizes.
  const televisionAfterSweep = tvRequest === null || state.television === undefined
    ? state.television
    : applyTvSweep(state.television, tvRequest, managedAdvance.participantResults.get(tvRequest.seasonId) as TvSweepOutcome | undefined, currentTick)
  // P17: a held picture rejoins the slate in its own place, untouched (no work this week, no release).
  const productionAdvance = rightsHolds.size === 0 ? managedAdvance : (() => {
    const moved = new Map(managedAdvance.productions.map((p) => [p.id, p]))
    return { ...managedAdvance, productions: operatedProductions.map((p) => moved.get(p.id) ?? p) }
  })()
  // ── 1.05 QUEUE ADMISSION (C2a-M4, charter §3.3) ─────────────────────────
  // INSERTION, NOT A REORDERING (D-12 §9, the rule steps 1.5/1.6/1.7 already
  // stand on). The front doors no longer refuse a picture because a room was
  // busy — they admit the intent and it waits here, in `state.productionQueue`,
  // holding nothing at all. This step is where the waiting ends: the slots
  // released by step 1 (a picture moving on, or the resource-release law letting
  // a wrapped picture drop the stage it no longer needs) are granted to the
  // longest-waiting intent, in the SAME visible week they came free.
  //
  // It sits before construction completion for the reason every completion pass
  // sits there: a building that opens during this advance was still a site for
  // the week being advanced, and the queue does not get to move into it early.
  //
  // The verbs it commits are the player's own verbs, called with the tick's own
  // event sink, so a queued picture and a played picture are the same picture.
  const operatedAdvance = recordContinuedWorkSteps(workInput,publishOperatedAdvance(workInput,productionAdvance.productions,productionAdvance.operations),currentTick)
  // The sink is viewed at the arrived week (L-18, 2026-10-23): an admission is an
  // act of week t + 1 in every row it writes, its ledger rows and `startTick`
  // included, so its studio-event rows carry t + 1 too.
  const admission = admitQueuedIntents(
    {
      ...operatedAdvance,
      operations: operatedAdvance.operations,
      sets: productionAdvance.sets,
      // P18: the post-sweep television root, so admission sees the season's slots as they now stand.
      ...(televisionAfterSweep === undefined ? {} : { television: televisionAfterSweep }),
      scriptDevelopment,
      castingSessions,
      studio: operatedAdvance.studio,
      // THE WEEK THAT HAS ARRIVED, and the reason the clock reads it here.
      //
      // Steps 0.5, 0.6, 1.5, 1.6 and 1.7 all resolve THIS advance's completions
      // against `currentTick + 1`, because a thing that finishes during an
      // advance belongs to the week the advance produces. An admission is the
      // same kind of fact: the slot came free as this week ended, and the work it
      // grants begins as the next one starts. Stamped with `currentTick` instead,
      // a draft admitted here would carry a due week that had already been
      // checked — a due date that passes without a delivery, which is exactly the
      // kind of lie this milestone exists to remove.
      //
      // `market` is restored immediately below: the clock is the TICK's to
      // advance, as its last step (M1), and this reading is scoped to the
      // admission that needs it.
      market: { ...state.market, tick: currentTick + 1 },
    },
    currentTick + 1,
    events.at(currentTick + 1),
    writingContext,
    workInput.productionQueue.length===0?undefined:prepareQueuedCarriedValidation(workInput,productionAdvance.admittedReleaseIds),
  )
  const queueAdmitted: GameState = { ...admission.state, technology: technologyProduction.technology(), market: state.market }

  // ── 1.06 PHYSICAL PLAN ADMISSION (P13B-S3) ──────────────────────────────
  // INSERTION, NOT A REORDERING, in exactly the position step 1.05 holds and for
  // exactly its reason. The studio's persistent physical plans are admitted here,
  // in ordinal order, against the cash step 1.05 left — so the second plan of a
  // week sees what the first one spent, and the research accrual below (which
  // reads THIS state's cash) sees what both of them spent.
  //
  // It sits BEFORE this advance's P09 completions on purpose: a building that
  // opens during this advance was a site for the week being advanced, so a plan
  // waiting on it starts at the NEXT boundary, never inside the week its
  // predecessor finished. Commits are stamped against `currentTick + 1` — the
  // week that has arrived — so an admitted commit is byte-for-byte the placement
  // and ledger row a hand commit in that week would have written.
  const planAdmission = admitPhysicalPlans({ ...queueAdmitted, market: { ...state.market, tick: currentTick + 1 } })
  for (const draft of planAdmission.history) history.append(draft)
  const admitted: GameState = { ...planAdmission.state, market: state.market }
  // The two roots an admitted intent writes into are the two this advance is
  // still holding in locals. Rebind them, or a granted commission or audition
  // would be assembled away at the end of the tick.
  scriptDevelopment = admitted.scriptDevelopment
  castingSessions = admitted.castingSessions
  const advanced: Production[] = [...admitted.studio.activeProductions]

  // ── 1.5 CONSTRUCTION COMPLETION ─────────────────────────────────────────
  // A project due on arrival at S+13 becomes physical only AFTER this advance's
  // script, casting, and production allocation. Do not retry or move any work.
  const constructionCompletion = completeDueConstruction(
    admitted.construction,
    admitted.operations,
    currentTick + 1,
  )
  const construction = constructionCompletion.construction

  // ── 1.6 PLACEMENT COMPLETION (V12) ──────────────────────────────────────
  // INSERTION, NOT A REORDERING (D-12 §9 permits insertions —
  // docs/D-12-economy-contract.md:129): steps 1–6 keep their order and meaning.
  // This sits in EXACTLY the position the V11 Annex completion holds — after this
  // advance's script, casting, and production allocation, before RELEASE and
  // therefore before any capacity aggregation. That is the whole point: a placed
  // facility occupies land and contributes ZERO capacity until it flips here, and
  // no existing work is reallocated during the completing advance.
  const placementCompletion = completeDuePlacements(
    // P13B-S3: the post-admission placement root — a plan admitted at step 1.06
    // committed a real site this week and must not be assembled away here.
    admitted.placement,
    constructionCompletion.operations,
    currentTick + 1,
  )
  const operations = placementCompletion.operations
  const placement = placementCompletion.placement
  // A building OPENED. Tier D and permanent: the studio's estate is a matter of
  // record for the rest of the campaign. Stamped with the placement's own
  // committed completion week rather than the week being advanced, because that
  // week is already on the record the row describes and two dates for one fact is
  // one date too many. Ascending placement id — `completeDuePlacements` already
  // sorted them, so the sequence is a function of state, not of iteration order.
  for (const completed of placementCompletion.completed) {
    events.append(
      { kind: 'constructionCompleted', placementId: String(completed.id) },
      completed.completesWeek,
    )
  }

  // ── 1.7 SET COMPLETION (C2a-M2) ─────────────────────────────────────────
  // INSERTION, NOT A REORDERING, in exactly the position construction and
  // placement completion already hold and for exactly their reason: a set that
  // finishes during this advance was still scaffolding for the week that just
  // ran, so it contributes nothing to the allocation that has already happened
  // and cannot be shot on until the next one.
  //
  // A first build records a permanent `setBuilt` row; a repair records nothing,
  // because the set was built once and the studio's history is not editable.
  const setCompletion = completeDueSets(maintainStudioSets(admitted, state), currentTick + 1, events)
  let sets = setCompletion.sets

  // ── 2. RELEASE ─────────────────────────────────────────────────────────────
  // Collect productions at remainingTicks === 0 after step 1; the rest stay
  // active. Order releasing productions ascending by id via plain string `<`
  // (N5 — NOT localeCompare).
  const releasing = advanced.filter((p) => p.remainingTicks === 0)
  const stillActive = advanced.filter((p) => p.remainingTicks !== 0)
  releasing.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

  // ── P06A ADMISSION-WITNESS EQUALITY (charter W1) — BEFORE reception or any
  // RNG/economy/result work. The zero-tick collection and the pre-advance
  // commitment-derived witness must be the SAME exact id set; any mismatch is
  // an uncommitted release or a lost admission, and the week fails closed.
  const continuedReleasing = buyerContinuedProductions(admitted).filter(p=>p.remainingTicks===0).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)
  {
    const witness = new Set(productionAdvance.admittedReleaseIds)
    const collected = new Set([...releasing,...continuedReleasing].map((p) => p.id))
    if (witness.size !== collected.size || [...collected].some((id) => !witness.has(id))) {
      throw new Error(
        `tick: release batch disagrees with the commitment admission witness — ` +
          `collected [${[...collected].sort().join(', ')}], ` +
          `admitted [${[...witness].sort().join(', ')}]`,
      )
    }
  }

  // ── 2.5 MARKET BATCH (P15A.1 Wave 2; 1355-A §3.1; 1361-F ruling 9; activated 1365) ───
  // One batch per week, frozen after the witness and before the week's first verdict: the
  // player's releasing pictures and every rival picture at remainingTicks 1, assessed once
  // against the root's active exposures. It writes nothing; the root appends at finalize.
  // No industry, no batch: the M0A corpus keeps today's path.
  // `admitted` temporarily contains the witnessed 1→0 release rows. Prove
  // carried ownership against the same tick's immutable pre-advance state;
  // zero is a pipeline result, never an admissible live production to validate.
  const carriedReleaseAuthority=releasing.some(p=>!workInput.concepts.some(c=>c.id===p.conceptId))
    ?carriedProductionAuthority(workInput):undefined
  const marketBatch = runMarketBatch(admitted, releasing, currentTick, continuedReleasing, carriedReleaseAuthority)

  // ── 3. RECEPTION ───────────────────────────────────────────────────────────
  // For each releasing production IN ascending-id order: resolve reception (the
  // ONLY sim-stream consumer — one critic gaussian per release, in this order),
  // build the FilmResult, credit cash += boxOffice.total, append to releasedFilms,
  // and capture the STANDING pieces. Standing read here is START-OF-TICK standing
  // (the accumulation in step 4 has not begun).
  const startOfTickStanding: Standing = state.studio.standing
  const records: ReleaseRecord[] = []
  // C2a-M4: from the POST-ADMISSION state — a greenlight granted at step 1.05 has
  // already debited its negative, its marketing and its freelancer fees, exactly
  // as the same greenlight played by hand would have.
  let cash = admitted.studio.cash
  const releasedFilms: FilmResult[] = [...admitted.studio.releasedFilms]
  // D-11.18 financial ledger — every cash movement is recorded (reconciles with cash).
  const ledger: LedgerEntry[] = [...admitted.ledger]
  const researchAdvance = advanceResearchWeek(admitted)
  // Book each row as it is pushed: cash must fold EXACTLY as the ledger validator folds
  // it (row by row, in order). One subtraction of a two-row total differs from the
  // row-by-row fold by an ULP once cash is fractional, and the next tick then refused the
  // world as "studio cash must equal initial cash plus the ordered ledger"
  // (stabilization 2026-10-22, L-03). Byte-identical for every history that validated.
  for (const entry of researchAdvance.entries) {
    cash += entry.amount
    ledger.push(entry)
  }
  // ── 1.8 CAMEO WORK (P17 Shape A; cameo contract §4) ─────────────────────────
  // INSERTION, NOT A REORDERING. A booked week resolves against THIS advance's real production work: a shooting-phase
  // advance in exactly the booked week completes the appearance and freezes the guest's actual execution; anything
  // else (no shooting work, a stalled or held picture, a picture no longer on the slate) cancels with the retained
  // charge and one linked refund, booked row by row. No booking, no root, no step.
  const backgroundShoot = settleBackgroundShoot(state, advanced, rightsHolds)
  const namedShoot = workNamedParts(state, advanced, rightsHolds)
  for (const row of [...backgroundShoot.refunds, ...namedShoot.refunds]) {
    cash += row.amount
    ledger.push(row)
  }
  let cameos = admitted.cameos
  if (cameos !== undefined) {
    const work = resolveCameoWeek(cameos, {
      week: currentTick,
      before: state.studio.activeProductions,
      after: advanced,
      held: rightsHolds,
      talent: state.talent,
      conceptOf: (production) => {
        const concept = state.concepts.find((c) => c.id === production.conceptId) ?? carriedConceptForProduction(state, production.id)
        if (concept === undefined) throw new Error(`tick: cameo work references unknown conceptId "${production.conceptId}"`)
        return concept
      },
    })
    cameos = work.root
    for (const row of work.rows) {
      cash += row.amount
      ledger.push(row)
    }
  }
  // ── D-12 economy (gated) — a shallow copy of the run history so weekly progress can be
  // recorded without mutating the input. Empty (and untouched) for the M0A corpus.
  const engaged = economyEngaged(state)
  const theatricalRuns: TheatricalRun[] = state.theatricalRuns.map((r) => ({ ...r }))
  // P17: the franchise root, threaded through this week's player, continued and rival releases (one update each).
  let franchises = state.franchises

  for (const prod of releasing) {
    const concept = state.concepts.find((c) => c.id === prod.conceptId) ?? carriedConceptForProduction(state,prod.id)
    if (concept === undefined) {
      throw new Error(`tick: release references unknown conceptId "${prod.conceptId}"`)
    }

    const writer = requireTalent(state.talent, prod.writerId, 'release writerId')
    const director = requireTalent(state.talent, prod.directorId, 'release directorId')

    const cast = {} as Record<CastSlot, Talent>
    for (const slot of CAST_SLOTS) {
      cast[slot] = requireTalent(state.talent, prod.cast[slot], `release cast.${slot}`)
    }

    const craftHires: Talent[] = prod.craftIds.map((id, i) =>
      requireTalent(state.talent, id, `release craftIds[${i}]`),
    )

    // ── C2a-M2 — what the bound set gave this picture ─────────────────────
    //
    // Read from the workflow's bindings AS THEY STOOD AT THE START of this
    // advance: step 1 has already retired the workflow of a releasing picture, so
    // the pre-advance operations root is the only place the record still exists.
    // Both numbers were locked when the set was bound, which is exactly why they
    // survive the workflow that carried them.
    const releasedBindings = state.operations.workflows.find(
      (workflow) => workflow.productionId === prod.id,
    )?.bindings
    const boundSetId = releasedBindings?.setId ?? null
    // P17 (rev02 §5.3): the live continuation read, from then-current state BEFORE this film's own result.
    // Review B1: `releasedFilms` carries this tick's earlier releases, which `franchises` already marks released.
    const inheritedAwareness01 = continuationReleaseInput(withFranchises(state, franchises), prod.id, { writerId: prod.writerId, directorId: prod.directorId, cast: { ...prod.cast } }, releasedFilms)
    // P17 Shape A: the COMPLETED guests' publicity at contemporaneous fame and their frozen actual execution (null ⇒ none).
    const guestRelease = cameoReleaseInputs(cameos, prod.id, cast, state.talent, state.market.segments)

    const inp: ReceptionInputs = {
      concept,
      // RULING C: the greenlight-LOCKED shape stored on the Production (never a
      // mutable UI draft). resolveShape(prod.shape) still drives the film-level
      // ShapeEffects; the raw prod.shape drives the D-9 talent-skill reweighting.
      shape: prod.shape,
      shapeEffects: resolveShape(prod.shape),
      promise: prod.promise,
      budget: prod.budget,
      writer,
      director,
      cast,
      craftHires,
      market: state.market,
      standing: startOfTickStanding,
      era: state.era,
      ...(() => {
        const project = scriptProjectForProduction(
          scriptDevelopment,
          prod.id,
        )
        return project?.assessment
          ? {
              scriptStrengthOverride: {
                actual: project.assessment.actualStrength,
                perceived: project.assessment.perceivedStrength,
              },
            }
          : {}
      })(),
      // Absent — not zero and not null — when nothing was bound, so an unbound
      // release takes the same code path it always did.
      ...(releasedBindings?.lockedUplift == null
        ? {}
        : { setUplift: releasedBindings.lockedUplift }),
      ...(releasedBindings?.lockedNovelty == null
        ? {}
        : { setNovelty: releasedBindings.lockedNovelty }),
      // P15A.1 Wave 2 (1355-A §3.2): the player release site of the seam, the batch's frozen factor.
      ...(marketBatch === null ? {} : { competitionFactor: frozenFactor(marketBatch, prod.id) }),
      // P17: absent on every non-continuation release.
      ...(inheritedAwareness01 === undefined ? {} : { inheritedAwareness01 }),
      ...(guestRelease === null ? {} : guestRelease.inputs),
    }

    // The single §5.3 critic draw for this release — the ONLY sim-stream advance. `engaged` drives
    // BOTH the §7 fame→opening-reach saturation and the D-12 P2 economy calibration (gross scale +
    // awareness marketing) — in production they are the same signal (economyEngaged).
    // D-13 conditional discoverability: one governed N(0,1) draw from the ISOLATED engaged-only
    // stream(seed,'discovery-v1',prodId) — like 'develop', it never advances state.rngState, so §15.7
    // replay stays exact and M0A (never engaged → z=0, no draw) is byte-identical. It only widens the
    // opening-reach uncertainty for low-reach-support packages; legs/critic/audience score are untouched.
    const discoverabilityZ = engaged
      ? stream(state.seed, 'discovery-v1', prod.id).gaussian(0, 1)
      : 0
    const result = resolveReception(inp, rng, engaged, engaged, discoverabilityZ)

    const baseFilmResult = buildFilmResult(result, {
      productionId: prod.id,
      releaseTick: currentTick,
      conceptId: prod.conceptId,
      directorId: prod.directorId,
    })
    // D-11.A/.C — freeze the film's own immutable participant record + the LOCKED
    // greenlight forecast onto the result (when captured at an engaged greenlight, i.e.
    // prod.participants present). Absent on M0A/legacy films → byte-identical.
    const filmResult = prod.participants
      ? {
          ...baseFilmResult,
          participants: prod.participants,
          forecast: {
            expectedCriticScore: prod.forecastSnapshot.expectedCriticScore,
            expectedTotal: prod.forecastSnapshot.expectedTotal,
            expectedOpening: prod.forecastSnapshot.expectedOpening,
          },
        }
      : baseFilmResult
    // P17: exactly ONE R/M/F update per release, after the live read above. A film with no edge leaves the root as it is.
    if (franchises !== undefined) franchises = applyContinuationRelease(franchises, { productionId: prod.id, week: currentTick, result: filmResult, audience01: result.weightedAudienceScore / 100 })
    // P17 Shape A: the release marks each completed appearance once; unperformed work earns nothing.
    if (cameos !== undefined) cameos = releaseCameoBookings(cameos, prod.id, currentTick)

    releasedFilms.push(filmResult)
    // P08A: the release fact, frozen with its display title AT RELEASE (identity is
    // the production id; the title may collide). The first film the studio ever
    // released is a landmark; every later release is a major moment.
    history.append(
      historyDraft({
        week: currentTick,
        kind: 'filmReleased',
        subjects: filmSubject(prod.id),
        productionId: prod.id,
        conceptId: prod.conceptId,
        title: concept.title,
        firstRelease: state.studio.releasedFilms.length === 0 && releasedFilms.length === 1,
      }),
    )
    // D-12: when the economy is engaged, OPEN a multi-week theatrical run instead of the
    // single-lump credit. Its first week is paid by the WEEKLY THEATRICAL REVENUE step
    // (3.5) in this same tick — release resolution itself credits NO Studio Revenue. When
    // NOT engaged (M0A/legacy), keep the D-1 single-lump full-gross credit → byte-identical.
    if (engaged) {
      const opening = filmResult.boxOffice.opening
      const legs = opening > 0 ? filmResult.boxOffice.total / opening : 1
      theatricalRuns.push(openTheatricalRun(filmResult, opening, legs, currentTick))
    } else {
      cash += filmResult.boxOffice.total
      ledger.push({
        week: currentTick,
        kind: 'boxOffice',
        amount: filmResult.boxOffice.total,
        productionId: prod.id,
        note: 'box-office total',
      })
    }

    // Benchmarks from the production's forecastSnapshot (§6 / B12).
    const benchmarks: ReleaseBenchmarks = {
      expectedOpening: prod.forecastSnapshot.expectedOpening,
      expectedTotal: prod.forecastSnapshot.expectedTotal,
      expectedCriticScore: prod.forecastSnapshot.expectedCriticScore,
    }

    // B12 context (D-6): the three cast fames + actual/required negative (already
    // captured), PLUS baseMarketValue, marketing, and salaries — all ALREADY-EXISTING
    // values read at RELEASE. salaries = Σ(writer + director + cast) resolved talent
    // salaries (craft salaries are 0 in M0A — no craft hires — but excluded here since
    // D-1's committed cost is negative + marketing + writer/director/cast salaries).
    // This context is dropped at tick end (B12); nothing is persisted to GameState.
    const castSalaries = cast.lead.salary + cast.antagonist.salary + cast.support.salary
    const ctx: StandingContext = {
      castFames: {
        lead: cast.lead.fame,
        antagonist: cast.antagonist.fame,
        support: cast.support.fame,
      },
      actualNegative: prod.budget.negative,
      requiredNegative: result.requiredNegative,
      baseMarketValue: state.market.baseMarketValue,
      marketing: prod.budget.marketing,
      salaries: writer.salary + director.salary + castSalaries,
      // D-17B §1 (E1): the economy regime for THIS release — the same `engaged` the reception
      // and theatrical branches above already consume (`economyEngaged(state)`, the persisted
      // R2 fact). Ephemeral like the rest of this context (B12): nothing is persisted.
      engaged,
      // P17 Shape A: the completed guests' share-weighted publicity delta, into the existing star attention once.
      ...(guestRelease === null ? {} : { cameoAttentionDelta: guestRelease.attentionDelta }),
    }

    // §8 broadcast inputs (B23/B24), captured now from the ReceptionResult + the
    // production's forecastSnapshot + the lead's fame + the concept title. `standing`
    // is deferred: broadcast reads standing AS IT STANDS after step-4 STANDING.
    const broadcast: ReleaseBroadcastCapture = {
      productionId: prod.id,
      forecastSnapshot: prod.forecastSnapshot,
      segments: state.market.segments,
      weightedAudienceScore: result.weightedAudienceScore,
      mismatchPenalty: result.mismatchPenalty,
      cohesion: result.cohesion,
      timelinessContribution: result.timelinessContribution,
      awarenessFactor: result.awarenessFactor,
      leadFame: cast.lead.fame,
      conceptTitle: concept.title,
      tick: currentTick,
    }

    // D-9.8 DEVELOPMENT capture — performers in fixed order (writer, director,
    // cast lead/antagonist/support, then craft hires in craftIds order), each in
    // the discipline they performed. The dev context is the film facts §5 produced.
    const performers: Performer[] = []
    performers.push({ talentId: prod.writerId, discipline: 'writing' })
    performers.push({ talentId: prod.directorId, discipline: 'directing' })
    for (const slot of CAST_SLOTS) performers.push({ talentId: prod.cast[slot], discipline: 'acting' })
    for (const cid of prod.craftIds) performers.push({ talentId: cid, discipline: 'craft' })

    const develop: DevelopCapture = {
      productionId: prod.id,
      performers,
      ctx: {
        concept,
        // RULING C: development weights skills through the SAME shape path as §5/§7,
        // using the LOCKED production.shape. Confined to the performed discipline.
        shape: prod.shape,
        shapeEffects: inp.shapeEffects,
        promise: prod.promise,
        requiredNegative: result.requiredNegative,
        criticScore: result.criticScore,
      },
    }

    // THE PREMIERE. Tier D and permanent — a released film is an identity this
    // studio owns forever, and `persistedProductionIds` walks this row to prove
    // it. Recorded in the same ascending-id release order everything else in this
    // loop uses.
    events.append({ kind: 'premiere', filmId: prod.id })

    // THE SET IS THAT MUCH LESS OF A NOVELTY. At RELEASE, never at greenlight and
    // never at wrap: §3.1 rules that a cancelled production burns no novelty, and
    // a picture nobody has seen has shown nobody this street corner. Applied in
    // the same ascending-id release order everything else in this loop uses, so a
    // double release on one set depletes it twice, deterministically.
    sets = depleteSetNoveltyForRelease(sets, boundSetId)

    records.push({ filmResult, benchmarks, ctx, broadcast, develop, ...(guestRelease === null ? {} : { cameoGuests: guestRelease.guests }) })
  }

  // The film result now exists and the production has left the active slate; keep
  // the screenplay's exact production link as append-only Produced history.
  if (scriptDevelopment.mode === 'managed') {
    for (const production of releasing) {
      if(carriedScriptForProduction(admitted,production.id))continue
      scriptDevelopment = markScriptProjectProduced(
        scriptDevelopment,
        production.id,
      )
    }
  }

  // ── 3.5 WEEKLY THEATRICAL REVENUE (D-12; gated) ────────────────────────────
  // Credit each ACTIVE run's current week — INCLUDING any run just opened in step 3 this
  // tick, so a release is paid exactly ONCE (here, never at resolution). One studioRevenue
  // ledger entry per active run per week; the gross lives on the run (not the ledger).
  // No sim stream. Empty (and no ledger entries) when not engaged → byte-identical.
  if (engaged) {
    for (const run of theatricalRuns) {
      if (run.status !== 'active') continue
      const wg = run.weeklyGross[run.weekIndex] ?? 0
      const rev = wg * run.studioShare
      cash += rev
      run.cumulativeGrossPaid += wg
      run.cumulativeStudioRevenuePaid += rev
      run.weekIndex += 1
      if (run.weekIndex >= run.totalWeeks) {
        run.status = 'completed'
        // P08A: the settled result — the run has paid its last week; the final
        // gross/revenue language becomes truthful from here (P07 §5C).
        history.append(
          historyDraft({
            week: currentTick,
            kind: 'theatricalRunCompleted',
            subjects: filmSubject(run.productionId),
            productionId: run.productionId,
            totalWeeks: run.totalWeeks,
          }),
        )
      }
      ledger.push({
        week: currentTick,
        kind: 'studioRevenue',
        amount: rev,
        productionId: run.productionId,
        note: `theatrical week ${run.weekIndex} studio revenue`,
      })
    }
  }

  // ── 4. STANDING ────────────────────────────────────────────────────────────
  // Accumulate the three channels sequentially, IN ascending-id order (records is
  // already in release order). Start from start-of-tick standing.
  const continuedReception=prepareContinuedReleases(withFranchises({...admitted,technology:researchAdvance.technology},franchises),continuedReleasing,startOfTickStanding,marketBatch?.factorById,releasedFilms)
  franchises=continuedReception.franchises
  let continuedRights=continuedReception.rights
  const continuedStandingRecords: Pick<ReleaseRecord,'filmResult'|'benchmarks'|'ctx'>[] = continuedReception.records
  const standingRecords: Pick<ReleaseRecord,'filmResult'|'benchmarks'|'ctx'>[] = [...records,...continuedStandingRecords].sort((a,b)=>a.filmResult.productionId<b.filmResult.productionId?-1:a.filmResult.productionId>b.filmResult.productionId?1:0)
  let standing: Standing = startOfTickStanding
  for (const rec of standingRecords) {
    const before = standing
    standing = updateStanding(standing, rec.filmResult, rec.benchmarks, rec.ctx)
    if(continuedStandingRecords.includes(rec))continuedRights={...continuedRights,absorptions:continuedRights.absorptions.map(a=>({...a,workReleases:a.workReleases.map(r=>r.productionId===rec.filmResult.productionId && r.week===currentTick?{...r,standingBefore:cloneStanding(before),standingAfter:cloneStanding(standing)}:r)}))}
    // P08A receipt (mutation site 1 of 3): the exact before/after/deltas of THIS
    // film's update, the source id, the formula identity, and the public driver
    // facts — frozen here, never recomputed by a consumer. A no-op update (every
    // delta clamped to 0) is not a change and records nothing.
    if (standingChanged(before, standing)) {
      const drivers = releaseStandingDrivers(rec.filmResult, rec.ctx)
      history.append(
        historyDraft({
          week: currentTick,
          kind: 'standingChanged',
          subjects: filmSubject(rec.filmResult.productionId),
          source: { kind: 'releaseResult', productionId: rec.filmResult.productionId },
          before: cloneStanding(before),
          after: cloneStanding(standing),
          deltas: standingDeltas(before, standing),
          formulaVersion: STANDING_FORMULA_VERSION,
          facts: { kind: 'releaseResult', ...drivers },
        }),
      )
    }
  }

  // ── 5. BROADCAST ───────────────────────────────────────────────────────────
  // §8 minimal deterministic core (B22/B23/B24/M10). Process releases in the SAME
  // ascending-id order used above (`records` is already release-ordered). For each
  // release, evaluate the release broadcast against the ACCUMULATING aired-item list
  // (state.broadcastItems plus any items aired earlier THIS tick) so a later same-tick
  // release sees earlier same-tick aired items in its window. Broadcast reads the
  // AFTER-step-4 `standing`. asExpected items and sub-threshold items do not air.
  //
  // broadcastItems is the ONLY thing broadcast changes — cash/standing/reception/
  // rngState/market are untouched by this step. It draws from no RNG stream.
  const broadcastItems: BroadcastItem[] = [...state.broadcastItems]
  for (const rec of records) {
    const item = evaluateReleaseBroadcast(
      { ...rec.broadcast, standing },
      broadcastItems,
    )
    if (item !== null) broadcastItems.push(item)
  }

  // ── 5.5 AWARENESS DRIFT (D-17B §1; engaged only) ───────────────────────────
  // The selected counter-flow: Family C, ONE-SIDED.
  //     awareness' = awareness − AWARENESS_DRIFT_RATE · max(0, awareness − AWARENESS_DRIFT_ANCHOR)
  // Pure, weekly, deterministic, NO RNG (this milestone adds none), and PULL-DOWN ONLY — it acts
  // solely on studios ABOVE the anchor, so it is structurally the opposite of rubber-banding and
  // is exactly inert at or below the anchor (it can never manufacture a death spiral). The final
  // clamp is the engine's own 0..100 standing law (standing.ts:139); with a non-negative excess
  // the subtraction cannot leave [anchor, 100], so the clamp is a guard, not a behaviour.
  //
  // PLACEMENT (measured, BINDING — contract §1): a new step 5.5, IMMEDIATELY AFTER BROADCAST and
  // BEFORE DEVELOPMENT. This is the placement the lab measured: the D-16 driver applied its
  // counter-flow shim POST-tick (`driver.ts:807-841`), i.e. after the whole pipeline and therefore
  // after BROADCAST. A step 4.5 would change what BROADCAST observes and is an UNMEASURED variant,
  // so it is not shipped. Consequently BROADCAST above still reads the post-step-4, PRE-drift
  // standing, and everything after this point reads the POST-drift stock.
  //
  // INSERTION LEGALITY: D-12 §9 permits pipeline INSERTIONS with no reordering
  // (docs/D-12-economy-contract.md:129) — steps 1-6 keep their order and their meaning.
  //
  // Engaged-gated (the same `economyEngaged` fact the rest of this tick uses), so the M0A/headless
  // corpus never runs it and stays byte-identical.
  if (engaged) {
    const excess = Math.max(0, standing.audienceAwareness - TUNING.AWARENESS_DRIFT_ANCHOR)
    if (excess > 0) {
      const beforeDrift = standing
      standing = {
        ...standing,
        audienceAwareness: clamp(
          standing.audienceAwareness - TUNING.AWARENESS_DRIFT_RATE * excess,
          0,
          100,
        ),
      }
      // P08A receipt (mutation site 2 of 3): weekly settling. ROUTINE detail —
      // kept in full for the bounded window, then folded (studioHistory.ts pin 6).
      if (standingChanged(beforeDrift, standing)) {
        history.append(
          historyDraft({
            week: currentTick,
            kind: 'standingChanged',
            subjects: studioSubject(),
            source: { kind: 'awarenessDrift' },
            before: cloneStanding(beforeDrift),
            after: cloneStanding(standing),
            deltas: standingDeltas(beforeDrift, standing),
            formulaVersion: STANDING_FORMULA_VERSION,
            facts: {
              kind: 'awarenessDrift',
              anchor: TUNING.AWARENESS_DRIFT_ANCHOR,
              rate: TUNING.AWARENESS_DRIFT_RATE,
              excessBefore: excess,
            },
          }),
        )
      }
    }
  }

  // ── 6. DEVELOPMENT (D-9.8) — GATED OFF by default ──────────────────────────
  // Only runs when options.develop === true. Over the SAME `records` (this tick's
  // releases) in the SAME ascending-id order, each performer develops in the
  // discipline they performed, drawing ONLY from the DERIVED per-(prod,talent)
  // stream(seed,'develop',prodId+':'+talentId) — NEVER the sim stream, so rngState
  // is untouched and §15.7 replay is exact. Builds a NEW immutable talent[] (each
  // developed talent is a fresh object; talent not in any release is shared by
  // reference). When develop === false, `talent` is state.talent unchanged — the
  // validated M0A/D-6 baseline. A single talent working on two same-tick releases
  // develops once per release, in release order, over the evolving talent list.
  // P15A.1 Wave 2 (1355-A §3.1 item 5, §3.2): the rival release site, witnessed against the batch.
  // P17 (review P17-05): the rival releases read and update the same root; the market factor argument is unchanged.
  const industry = advanceHollywoodWeek(withFranchises({...admitted,hollywood:continuedReception.hollywood,rights:continuedRights,technology:researchAdvance.technology},franchises), marketBatch?.rivalFactorById, releasedFilms)
  franchises = industry.franchises
  for(const receipt of industry.absorbedRunRevenue) {cash+=receipt.amount;ledger.push(receipt)}
  // The develop switch belongs to the frozen player corpus. A living industry's
  // real releases always write their shared career consequences.
  const allGrowthRecords = [...(develop?records:[]),...continuedReception.growth,...industry.growth].sort((a,b)=>
    a.filmResult.productionId<b.filmResult.productionId?-1:a.filmResult.productionId>b.filmResult.productionId?1:0)
  const growth = allGrowthRecords.length > 0
    ? applyReleaseCareers(state.seed,industry.talent,allGrowthRecords)
    : {talent:industry.talent,careerEvents:[],cameoCareerEvents:[]}
  // P17 Shape A: the careers step's one cameo record per completed, released guest lands on its booking.
  if (cameos !== undefined) cameos = attachCameoCareerEvents(cameos, growth.cameoCareerEvents)
  const { talent: afterBackground, calls: backgroundCalls } = awardBackgroundCredits(state.seed, growth.talent, backgroundShoot.calls, records)
  const { talent: filmTalent, parts: namedParts } = releaseNamedParts(state.seed, namedShoot.parts, afterBackground, records)
  const industryFilmIds = new Set([...continuedReception.growth,...industry.growth].map(r=>r.filmResult.productionId))
  const newCareerEvents = growth.careerEvents.filter(e=>!industryFilmIds.has(e.filmId))
  const industryCareerEvents = growth.careerEvents.filter(e=>industryFilmIds.has(e.filmId))
  const hollywood = industry.hollywood && industryCareerEvents.length>0
    ? {...industry.hollywood,careerEvents:[...industry.hollywood.careerEvents,...industryCareerEvents]}
    : industry.hollywood
  const careerEvents = newCareerEvents.length > 0 ? [...state.careerEvents,...newCareerEvents] : state.careerEvents

  // ── 7. PAYROLL (D-11.5) ────────────────────────────────────────────────────
  // Weekly Σ contracted salaries, booked row by row exactly as the ledger validator
  // folds them (base payroll, then research payroll; stabilization 2026-10-22, L-03).
  // Applied for the week being advanced (currentTick).
  // Naturally 0 — and no ledger entry — when no contracts exist (the headless M0A
  // corpus), so M0A/D-6 stay byte-identical. Skipped during a founding draft
  // (no operations before the studio is founded).
  if (state.founding === null) {
    const payroll = weeklyPayroll(state, currentTick)
    const researchPayroll = weeklyResearchPayroll(state, currentTick)
    if (payroll > 0) {
      // Two rows, two subtractions in row order (L-03): the validator folds row by row.
      if (payroll > researchPayroll) {
        cash -= payroll - researchPayroll
        ledger.push({ week: currentTick, kind: 'payroll', amount: -(payroll-researchPayroll), note: 'weekly payroll' })
      }
      if (researchPayroll > 0) {
        cash -= researchPayroll
        ledger.push({week: currentTick, kind:'researchPayroll', amount:-researchPayroll, note:'weekly research payroll'})
      }
    }
  }

  // ── 7.5 STUDIO OVERHEAD (D-12; gated) ──────────────────────────────────────
  // Fixed weekly base + per contracted employee, debited once per tick when the economy is
  // engaged and the studio is founded. Absent for the headless corpus → byte-identical.
  if (engaged && state.founding === null) {
    const overhead = TUNING.OVERHEAD_BASE + TUNING.OVERHEAD_PER_EMPLOYEE * state.contracts.length
    if (overhead > 0) {
      cash -= overhead
      ledger.push({ week: currentTick, kind: 'overhead', amount: -overhead, note: 'weekly studio overhead' })
    }
  }

  // ── 7.6 PLACED-FACILITY OPERATING COST (V12; gated) ────────────────────────
  // INSERTION, NOT A REORDERING. One aggregated row per week — the convention
  // payroll and overhead already use — charged for every facility that was
  // OPERATIONAL at the start of this advance (`state.placement`, deliberately not
  // the post-completion set): a site that becomes operational during this advance
  // was still a construction site for the week being charged, so its first
  // operating charge lands on the NEXT advance. Absent for every state with no
  // operational placement, so M0A and all pre-V12 histories stay byte-identical.
  if (engaged && state.founding === null) {
    const facilityOpex = weeklyPlacementOperatingCost(state.placement)
    if (facilityOpex > 0) {
      cash -= facilityOpex
      ledger.push({
        week: currentTick,
        kind: 'facilityOpex',
        amount: -facilityOpex,
        note: FACILITY_OPEX_LEDGER_NOTE,
      })
    }
  }

  // ── 7.7 STUDIO LOAN INSTALLMENT (P15B Wave 2; 1357-A §5-§6.3) ─────────────
  // INSERTION, NOT A REORDERING. The installment due at the week being advanced is charged with the
  // fixed costs, whatever the cash (§6.4); no row when nothing is due. Only an actual closure stops the
  // schedule (Wave 4), and a closed player never reaches this step.
  if (state.hollywood !== null && state.founding === null) {
    const installment = loanInstallmentDueFor(state, state.hollywood.playerStudioId, currentTick)
    if (installment > 0) {
      cash -= installment
      ledger.push({ week: currentTick, kind: 'loanInstallment', amount: -installment, note: LOAN_INSTALLMENT_LEDGER_NOTE })
    }
  }

  // ── 7.8 TELEVISION WORK (P18, contract §4-§5) ──────────────────────────────
  // INSERTION, NOT A REORDERING, after every mandatory charge of the week (payroll, overhead, facility opex and the
  // loan installment, review P18-05), so "available cash" is literal. The season's capacity was granted inside step 1's
  // one sweep; this pays one unit on it, completes its block and earns its milestone. Byte-identical with no season.
  const televisionAdvance = advanceTelevisionWeek(admitted, { cash, sets }, currentTick)
  cash = televisionAdvance.cash
  ledger.push(...televisionAdvance.ledger)
  sets = televisionAdvance.sets
  const { television: practicedTelevision, talent } = recordTvDeliveryPractice(televisionAdvance.television, televisionAdvance.deliveredSeasonId, filmTalent)
  const television = recordTvEpisodeAirings(admitted, recordTvFirstAirings(admitted, practicedTelevision))

  // ── 8. CONTRACT EXPIRATION (D-11.8) ────────────────────────────────────────
  // Contracts whose term ends at or before the NEW week expire; their talent
  // become free agents (deterministic order: existing free agents, then expiring
  // contracts in state order). No cash effect. Payroll above already paid the
  // final active week (a contract active while week < endWeekExclusive).
  const newTick = currentTick + 1
  let contracts: Contract[] = state.contracts
  let freeAgents: string[] = state.freeAgents
  const expired = state.contracts.filter((c) => c.endWeekExclusive <= newTick)
  if (expired.length > 0) {
    contracts = state.contracts.filter((c) => c.endWeekExclusive > newTick)
    const fa = [...state.freeAgents]
    for (const c of expired) if (!fa.includes(c.talentId)) fa.push(c.talentId)
    freeAgents = fa
  }

  // ── Finalize ───────────────────────────────────────────────────────────────
  // market.tick increments as the LAST step (M1). The sim stream (advanced only by
  // the RECEPTION draws) is re-serialized once into the new rngState. broadcastItems
  // is the accumulated aired list (unchanged when no release aired). coverageContexts
  // stays untouched (declare-only until phase 6). `talent` is unchanged unless the
  // DEVELOPMENT gate (step 6) is on. D-11 employment fields (contracts/ledger/
  // freeAgents) thread through; founding is unchanged (ticks only run post-founding).
  // FAIL-CLOSED at the tick boundary (charter §3.2). Every allocator run above is
  // already cross-owner aware; this asks the union producer the one question none
  // of them can answer alone — did this advance leave any slot with two owners? It
  // must never fire on a legal state, and it is where the Sets exclusivity check
  // lands at M2 without a second walk being invented for it.
  assertNoDoubleBookedResourceSlots({
    placement,
    technology: industry.technology,
    operations,
    scriptDevelopment,
    castingSessions,
    construction,
    sets,
    // P18: the season's slots after this advance's sweep and work step.
    television,
  })

  // P13 dated facts are captured on the reached boundary before either history
  // collector commits. No milestone is reconstructed when loading a later save.
  for (const draft of technologyMilestoneDrafts(state, currentTick + 1)) history.append(draft)

  // P14C.1 (record 762 §10): the ONE materialization, at the TICK TAIL beside the
  // clock advance below, against `currentTick + 1` — the week this advance PRODUCES.
  // Nowhere else works: `tick.ts:408-410` states the rule in its own comment ("the
  // clock is the TICK's to advance, as its last step"), so for the whole body of the
  // tick `state.market.tick` is still `currentTick` and there is no point inside it
  // that is both after the advance and before every reader of `talent.age`.
  //
  // The invariant this produces is stronger than the original §5 wording and is
  // exactly validator condition 2: on every state the engine emits,
  // `talent[i].age === ageAt(row_i, state.market.tick)`. A person whose birthday
  // falls in week `w` is the new age for the WHOLE of week `w`, because the tick that
  // produced week `w` set it here. It consumes no RNG, so `rngState` above is final.
  // The rival supply of `hollywoodTick.ts:142` appended into the same `talent` array,
  // so its rows are written here, with that commit, BEFORE the materialization reads
  // them. `withTalentProvenance` anchors each on `state.market.tick` — still
  // `currentTick`, the week `staff()` itself used.
  let provenanced: GameState = { ...state, talent, talentProvenance: state.talentProvenance }
  for (const person of industry.suppliedTalent) provenanced = withTalentProvenance(provenanced, person)
  // P14C.2a (777 §4): the people whose age materializes this advance, captured BEFORE
  // `materializeAges` consumes their due buckets (773 trap 3). The lifecycle step below
  // reads intent for exactly these people and never scans the population.
  const birthdays = birthdaysDueAt(provenanced.talentProvenance, currentTick + 1)
  const materialized = materializeAges(provenanced, currentTick + 1)
  // 1365: the (b) r2 held-batch guard (1361-D2 F3) is removed with (c)'s activation (1361-F5
  // Amendment 1): the finalize append below keeps `recordedFromWeek` and appends rows, so a root
  // that already holds rows is the ordinary case, not a foreign build's.

  let finalized: GameState = {
    // C2a-M4: the ADMITTED state is the base — it carries this advance's queue
    // (rows granted or expired are gone from it), the concepts an admitted
    // original commission minted, and the blueprint root that recorded them.
    ...admitted,
    // P17: the root after this week's player, continued and rival releases (absent while no franchise exists).
    ...(franchises === undefined ? {} : { franchises }),
    // P17 Shape A: the bookings after this week's work and releases (absent while no booking exists).
    ...(cameos === undefined ? {} : { cameos }),
    ...(backgroundCalls === undefined ? {} : { backgroundCalls }),
    ...(namedParts === undefined ? {} : { namedParts }),
    // P18: the season after this week's sweep and paid work (absent while no season was ever commissioned).
    ...(television === undefined ? {} : { television }),
    technology: industry.technology,
    rights: industry.rights,
    // P13B-S8: a rival's own admitted plans live on the shared plan root; the
    // player's admission at step 1.06 already wrote its rows into `admitted`.
    physicalPlans: industry.physicalPlans,
    hollywood,
    rngState: rng.serialize(),
    market: { ...state.market, tick: currentTick + 1 },
    talent: materialized.talent,
    talentProvenance: materialized.talentProvenance,
    careerLifecycle: materialized.careerLifecycle,
    studio: {
      ...admitted.studio,
      cash,
      standing,
      activeProductions: stillActive,
      releasedFilms,
    },
    broadcastItems,
    contracts,
    ledger,
    freeAgents,
    theatricalRuns,
    careerEvents,
    operations,
    scriptDevelopment,
    castingSessions,
    construction,
    placement,
    sets,
    // Stamped, appended, and compacted against the week this advance PRODUCES —
    // the week `market.tick` now reads — so the log a caller gets back is already
    // at its steady-state size and the save validator's window check agrees with
    // it. Compaction is a pure function of that week: same log, same week, same
    // answer, on every replay.
    studioEvents: commitStudioEvents(state.studioEvents, events, currentTick + 1),
    // P06A: prune EXACTLY the released commitment rows in the same atomic
    // state that removes their productions — the public invariant (a row only
    // for an active tick-1 picture) is restored in one step, and every
    // unreleased commitment survives untouched.
    releaseAuthority: pruneReleasedCommitments(
      state.releaseAuthority,
      new Set(releasing.map((p) => p.id)),
    ),
    // P08A: stamp this advance's history rows in pipeline order and fold routine
    // detail that aged past the window — against the week this advance PRODUCES.
    studioHistory: commitStudioHistory(state.studioHistory, history, currentTick + 1, facilityCompletionDrafts(placementCompletion.completed)),
    // P15A.1 Wave 2 (1355-A §3.3; 1355-F2 item 2): the ONE ordered append of this week's
    // assessments. The batch takes the tick's first P15 numbers, before the ranking record.
    ...(marketBatch === null ? {} : appendMarketBatch(admitted, marketBatch)),
  }
  finalized = advanceActorTraining(finalized)
  finalized = openTalentIntake(finalized)
  for(const production of releasing)finalized=markCarriedScriptProduced(finalized,production.id,currentTick)
  for(const identity of finalized.hollywood?.identities ?? []) {
    if(identity.role==='rival' && identity.enteredWeek===null && identity.eligibleWeek<=finalized.market.tick) {
      finalized=enterRival(finalized,identity.studioId,'scheduled')
    }
  }
  // P14A.1 (companion §2.1.8): the TERMINAL, fixed-order market step — appended
  // after the pipeline's last call, on the already-incremented week, never inside
  // `advanceHollywoodWeek`/`decide()`, which run pre-increment. By here the P10
  // expiry step has removed the subject's contract, scheduled rival entry has run,
  // and `finishHollywoodWeek` has closed the subject's interval and written the
  // `expiry` receipt the chooser receipt references.
  // P14B.1 (1): the ONE first-take append, on the week this advance PRODUCES,
  // for the player's advance and every rival's — one root, one ordinal sequence,
  // written before anything reads it. P14B.1 (6): promise outcomes are then
  // evaluated ONCE, before the terminal market step, so a promise kept or broken
  // this week is already a fact when the market ranks on trust.
  const takeEntries = [
    ...productionAdvance.firstTakes.map((production) => ({ studioId: finalized.hollywood?.playerStudioId ?? '', production })),
    ...industry.firstTakes,
  ]
  const withTakes = appendFirstTakes(
    finishHollywoodWeek(finishTechnologyWeek(industry.greenlights.reduce((committed, entry) =>
      breakPromisesOnGreenlight(committed, entry.studioId, entry.production, currentTick), finalized))),
    takeEntries,
    finalized.market.tick,
  )
  // P14B.5 (2): the ONE relationship seam, between the take append and the
  // promise evaluation — the takes are already a fact, the market has not yet
  // ranked on D5. Fed THIS advance's delta only: the same take entries, plus this
  // advance's release results (the player's `records` and every rival's
  // `industry.growth`), never a scan of a root.
  const withBonds = advanceRelationshipsWeek(
    withTakes,
    { takes: takeEntries, releases: [...records.map((r) => r.filmResult), ...industry.growth.map((r) => r.filmResult)] },
    finalized.market.tick,
  )
  // P14C.2c (823): lifecycle INTENT runs before promise evaluation on the produced week,
  // so both promises and the market see this week's announcement. Promise outcomes
  // still precede market ranking on trust. Lifecycle SETTLEMENT (with the P14C.4 cohort)
  // runs AFTER the market, so an accepted extension has already moved the effective week it
  // reads. By here the P10 expiry and `finishHollywoodWeek` have written every contract
  // end at this week, which settlement asserts rather than repeats (773 D10). No RNG.
  // P15A.2 slice 2a (1356-A §4): the quarterly Power Ranking record wraps the last expression, so
  // the band reads the week's final cash and contracts. At the end of the tick the ranking record
  // runs first; P15C's freeze wraps it as the last step, and P15B's condition steps later sit
  // between the two (1355-F2 item 2; 1361-F ruling 9). No RNG.
  // P15C Wave 2 (1359-A §4.2): the 2040 freeze reads the week's final state, the 6240 ranking record
  // included, and writes only `campaignLegacy` and `p15Sequence`, in the tick producing week 6240 alone.
  // P16: preserve the rights phase before lifecycle/market/ranking while retaining
  // P15B condition -> actual closure -> final Legacy publication. Estate handoff
  // sales/intake prepare before ranking; closure service distributes and archives before final publication.
  const withRights = prepareEstateSalesForTick(advanceRightsWeek(withBonds, currentTick))
  // P15B Waves 2 and 4 (1357-A §5; the Wave-4 closure contract §2; phase-order version 2): the condition
  // step follows the ranking record (the quarter's band and the condition read the same settled cash, and
  // a studio closing at W stays in that snapshot), the closure phase follows the condition step (closure
  // due declared at W is closed at W, before Legacy freeze), and the freeze stays last. No RNG.
  const settled = advanceCastingOutreach(freezeCampaignLegacyWeek(advanceStudioClosureWeek(advanceCorporateConditionWeek(recordPowerRankingQuarter(
    advanceLifecycleSettlement(advanceTalentMarketWeek(advancePromisesWeek(advanceLifecycleIntent(withRights, birthdays)))))),
    { deferPlayerClosure: options?.deferPlayerClosure === true })))
  return settleStaffWalks(state, advanceTalentSubmissions(settled))
}

/**
 * P09-REQ-040 / P08-R2: a building OPENED is a matter of record. One `facilityCompleted`
 * row per completion, stamped with the placement's own committed completion week (the
 * week this advance produces — the same week the studio-events row and the lot show it
 * opening), appended AFTER every row of the week being advanced so the chronology never
 * runs backwards. Exact placement identity; P08 never derives construction truth.
 */
function facilityCompletionDrafts(completed: readonly PlacedFacility[]): readonly StudioHistoryDraft[] {
  return completed.map((facility) =>
    historyDraft({
      week: facility.completesWeek,
      kind: 'facilityCompleted',
      subjects: facilitySubject(facility.id, facility.facilityId),
      placementId: facility.id,
      facilityId: facility.facilityId,
      blueprintId: facility.blueprintId,
      name: blueprintById(facility.blueprintId)?.name ?? facility.blueprintId,
    }),
  )
}
