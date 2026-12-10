import { rivalEmployment } from './hollywood.js'
import { laboratoryCandidates, RESEARCH_HIRING_TERM } from './scientistSupply.js'
import { walkToWork } from './staffCommutes.js'
import { applyNamedPart, cancelNamedParts, prepareNamedPart } from './namedParts.js'
import { startActorTraining, cancelActorTraining, trainingHeldSlots } from './actorTraining.js'
import { assignConstructionBuilder, unassignConstructionBuilder } from './constructionBuilders.js'
import { CROSSOVER_BACKGROUNDS } from './crossoverTalent.js'
import { openTalentIntake } from './talentIntake.js'
import { continuedScriptOwner, buyerScriptDevelopment, buyerScriptConcepts, acceptContinuedScript, rewriteContinuedScript, linkCarriedScriptToProduction, returnCarriedScriptToReady, carriedScriptForProduction, carriedProductionAuthority, type QueuedCarriedValidation } from './continuedScripts.js'
import { continuedReleaseOwner, cancelContinuedProduction, buyerOperatedProductions, buyerOperationsForAllWork, withBuyerOperations, publishBuyerOperationsAction } from './continuedWork.js'
import { buildFilmParticipants } from './filmParticipants.js'
import { liveRetirementWritingAuthority, prepareLiveWritingContext, type LiveWritingContext } from './liveRetirementWriting.js'
import { applyTechnologyAction, researchAfterEmploymentRelease, RESEARCH_SCIENTISTS_PER_STUDIO, spelled } from './technology.js'
import { discardUnfilmedProductionTechnology } from './technologyProduction.js'
import { withResearchFoundation } from './researchPeople.js'
import { ageAt, withTalentProvenance } from './aging.js'
import { assignmentRefusal, contractEndRefusal, retirementRecordFor, retirementWindow } from './careerLifecycle.js'
import { professionAtWeekIfKnown } from './professionTransitions.js'
// ── §3 applyActions ──────────────────────────────────────────────────────────
// `applyActions(state, actions): GameState` — pure; validates, then applies the
// three action kinds (greenlight / cancel / createTalent). This is the
// pre-simulation half of §3's `state = tick(applyActions(state, actions))` pair;
// `tick` is a separate step and is NOT implemented here.
//
// Rev. 4 references folded in:
//   M16 — validation (role matching, distinct cast, talent exclusivity,
//         concurrency) + loud rejection of any invalid action (a harness abort,
//         NOT a silent no-op and NOT a game event).
//   B3  — at most one greenlight per call. C2a-M4: the "under the cap" half of
//         this law is DELETED with the cap (owner law 1); a greenlight the
//         studio's rooms cannot carry is ADMITTED TO THE QUEUE (§3.3), never
//         refused for being the Nth.
//   D-1 — greenlight debits budget.negative + budget.marketing + Σ salaries
//         (writer + director + all cast + all craft). Cash may go negative with
//         no mechanical consequence. No credit here (release credits are in tick).
//   M1  — currentTick = state.market.tick; startTick = currentTick;
//         remainingTicks = PRODUCTION_TICKS; forecastSnapshot computed at
//         greenlight from the DERIVED forecast stream (never the sim stream).
//   M4  — promise.genre must equal concept.genre.
//   M15 — cancel: valid only for an active production; remove it; no refund, no
//         standing effect.
//   §10 — createTalent: perceived = actual; skill/fame are AUTHORED_START_*;
//         salary = salaryCurve(...); authored = true; player never sets skill/fame.
//
// Purity contract (per the role definition + §1):
//   - Returns a NEW GameState via spreads; never mutates `state`, `state.studio`,
//     `state.talent`, or `activeProductions` in place. Unchanged sub-objects are
//     shared by reference (immutability by construction).
//   - Never reads time / entropy; the ONLY randomness is the single gaussian the
//     forecast draws from stream(seed,'forecast',productionId) INSIDE
//     computeForecast — the derived forecast stream, NOT the sim stream. So the
//     returned state's `rngState` is byte-identical to the input's.
//   - Actions are processed in array order over an evolving state, so a
//     createTalent earlier in the list is visible to a later greenlight.

import {
  activeContract,
  assignmentBlockedTalentIds,
  busyTalentIds,
  canAfford,
  economyEngaged,
  foundingGaps,
  foundingMinimumsMet,
  freelancerFee,
  freelancerMarketIds,
  hiringMarketIds,
  isContracted,
  renewalWindowOpen,
  researchProgrammeFull,
  terminationCost,
} from './employment.js'
import { computeForecast, type ForecastContext } from './forecast.js'
import { forecastHistoryForOwner } from './industryCareer.js'
import { allocateFoundingSignature, closeFoundingFund } from './foundingFunding.js'
import { applyTalentSubmission } from './talentSubmissions.js'
import { applyCastingOutreach } from './castingOutreach.js'
import { outsideWorkConflict } from './crossoverTalent.js'
import { bookBackgroundActor, cancelBackgroundCall, cancelMatchingBackgroundCalls } from './backgroundCalls.js'
import { recordPlayerEmployment } from './industryEmployment.js'
import { greenlightRightsRefusal, linkContinuationAtGreenlight, mintStoryPropertyAtGreenlight } from './rights.js'
import { continuationReleaseAuthority } from './continuation.js'
import { applyMintSubProperty, commitContinuation, prepareContinuation } from './continuationGreenlight.js'
import { reservedCameoTalentIds, reservedGuestWeeks } from './cameo.js'
import { applyCancelCameoBooking, cameoFeeRows, cancelExitedEmployeeBookings, commitCameoBookings, prepareCameoBookings, settleCameoCancellation } from './cameoBooking.js'
import { acceptOffer, makeOffer, rejectOffer, withdrawOffer } from './assetSale.js'
import { requestDiligence } from './dueDiligence.js'
import { closeAbsorption } from './acquisition.js'
import { submitEstateBid } from './estate.js'
// ── P18 bounded first season: the commission verb and the season's slot holds ──
import { acceptTvReturnCounter, declineTvRenewal, offerTvReturn, orderSecondTvSeason, waiveTvReturn } from './tvRenewal.js'
import { acceptTvOutsideRole, acceptTvPilot, declineTvOutsideRole, orderFirstTvSeason, pitchTvPilot } from './tvPilot.js'
import { commissionTvSeason } from './tvCommission.js'
import { fileTvEpisodeSchedule } from './tvEpisodeSchedule.js'
import { cancelTvSeason, settleTvObligations } from './tvSettlement.js'
import { televisionOccupiedFacilitySlots, reservedTvReturnActors } from './tvReaders.js'
import { breakPromisesOnCancel, breakPromisesOnGreenlight, breakPromisesOnTermination, waivePromise } from './promises.js'
import { applyTakeLoan, releaseRefusal } from './corporateConditionLive.js'
import { editLotRoute } from './lotRoadwork.js'
import { purchaseLandParcel } from './landMarket.js'
import { assertOperatingPlayer } from './studioClosure.js'
import { recordCancelledAfterFirstTake, recordCastingCompetition } from './relationships.js'
import { caseOpenForTalent, playerOffer } from './talentMarket.js'
import { cancelAdoption, cancelInstallation, cancellationQuote } from './installationCancellation.js'
import { clamp } from './math.js'
import { assertNoDoubleBookedResourceSlots, setOccupiedFacilitySlots } from './occupancy.js'
import {
  acknowledgeCastingSession,
  assertCastingSessionsInvariants,
  castingOccupiedFacilitySlots,
  initialManagedCastingSessions,
  startCastingSession,
} from './castingSessions.js'
import {
  annexCanonicalProductionIdCollision,
  initialManagedStudioConstruction,
} from './construction.js'
import {
  assertLiveStudioPlacementInvariants,
  blueprintById,
  commitPlacement,
  demolishFacility,
  facilityDemolitionRefusal,
  facilityMoveRefusal,
  moveFacility,
  initialManagedStudioPlacement,
  legacyAnnexPlacementRequest,
  placementRegimeReady,
  queryPlacement,
} from './placement.js'
import { applyPhysicalPlanAction } from './physicalPlans.js'
import { applySetProductionSetupRecipe } from './productionSetup.js'
import { propertyOf } from './lot.js'
import {
  addManagedProductionWorkflow,
  arriveDueScenery,
  assignShootingDirector,
  clearSceneryLoadIn,
  initialManagedStudioOperations,
  foundingFacilitiesOf,
  removeManagedProductionWorkflow,
  scheduleShootingTake,
} from './operations.js'
import { publicityLiftAt } from './publicity.js'
import { STANDING_FORMULA_VERSION } from './standing.js'
import {
  appendStudioHistory,
  cloneStanding,
  facilitySubject,
  historyDraft,
  standingDeltas,
  studioSubject,
  studioHistoryRecording,
} from './studioHistory.js'
import { sceneryLoadInDecision } from './sceneryLoadIn.js'
import {
  ENDOWED_NEXT_SET_ID,
  assertSetsInvariants,
  commissionSet,
  commissionSetRefusal,
  endowedHouseSets,
  repairSet,
  repairSetRefusal,
  setById,
  setCommissionRefusalCopy,
  setRepairRefusalCopy,
  setStrikeRefusalCopy,
  strikeSet,
  strikeSetRefusal,
  type SetRefusalCopy,
} from './sets.js'
import {
  commitPictureToReleaseRefusal,
  releaseCommitmentFor,
  withReleaseCommitment,
} from './releaseAuthority.js'
import {
  commitStudioEvents,
  disabledStudioEventSink,
  StudioEventSink,
} from './studioEvents.js'
import { allocateProductionId, persistedProductionIds } from './productionIdentity.js'
import {
  assertGreenlightCraftLead,
  assertGreenlightStaffingIdle,
  greenlightFreelancers,
  requireCommissionableWriter as requireCommissionableWriterFromFacts,
  requireGreenlightHeader,
  requireTalent,
  resolveGreenlightStaffing,
} from './productionAdmission.js'
import {
  QueueableCapacityRefusal,
  gateSlotAvailable,
  hasQueuedCastingSession,
  hasQueuedGreenlightScriptProject,
  hasQueuedPoolCommissionForConcept,
  queueCommissionOriginalScreenplay,
  queueCommissionScript,
  queueEntrySubjectId,
  queueGreenlightScriptProject,
  queueStartCastingSession,
  queueingActive,
  removeQueueEntry,
} from './productionQueue.js'
import {
  acceptScriptProject,
  assertScriptDevelopmentInvariants,
  commissionScriptProject,
  initialManagedScriptDevelopment,
  joinScreenplayWriterPool,
  linkScriptProjectToProduction,
  nextScriptProjectId,
  requestScriptRewrite,
  returnScriptProjectToReady,
  scriptOccupiedFacilitySlots,
  scriptProjectWriterIds,
} from './scriptDevelopment.js'
import {
  assertMovieBlueprintInvariants,
  blueprintForConcept,
  isOriginalScreenplay,
  mintOriginalConcept,
  movieBlueprint,
  normalizeScreenplayTitle,
  originalConceptId,
  persistedConceptIds,
  renameScreenplayRefusal,
  scriptDraftWeeks,
  writingPaceExperience,
} from './screenplay.js'
import { developmentOfficeTier } from './facilityEffects.js'
import type { ReceptionInputs } from './reception.js'
import { stream, type RngStream } from './rng.js'
import { resolveShape } from './shape.js'
import {
  AUTHORED_START_OVR,
  AUTHORED_TIER_COST,
  AUTHORED_TIER_RANGE,
  BALANCED_ARCHETYPES,
  DISCIPLINE_ORDER,
  GENRE_ORDER,
  ROLE_TO_DISCIPLINE,
  SKILL_ORDER,
  TUNING,
} from './tuning.js'
import { roleOVR } from './talentSummary.js'
import type {
  Action,
  ArchetypePreset,
  AuthoredTalentInput,
  BalancedTalentInput,
  CastSlot,
  Ceilings,
  Contract,
  CreativeRole,
  CustomTalentInput,
  DevRates,
  Discipline,
  DisciplineSkills,
  FilmParticipants,
  Forecast,
  GameState,
  MovieBlueprint,
  OriginalScreenplays,
  Genre,
  GenreExperience,
  LedgerEntry,
  FacilityEngagement,
  PlacementMutationRefusal,
  PlacedFacility,
  PlacementRequest,
  PotentialTier,
  Production,
  ProductionQueueEntry,
  ScriptProject,
  SkillBias,
  SkillProfiles,
  Talent,
  WorkHistory,
} from './types.js'
import { salaryCurve } from './worldgen.js'

// Fixed cast-slot iteration order for legacy salary summation.
const CAST_SLOTS: readonly CastSlot[] = ['lead', 'antagonist', 'support'] as const

// The valid §2 CreativeRole values (createTalent role validation).
const CREATIVE_ROLES: readonly CreativeRole[] = ['writer', 'director', 'actor', 'craft'] as const

// Production.id (D-11.A uniqueness fix). Base = `prod-${startTick padded}` — kept so
// the M0A corpus (≤1 greenlight/tick) is byte-identical. But the 2-concurrent rule
// (B3) lets a PLAYER greenlight two films at the SAME tick, which under the old scheme
// produced two `prod-0000` ids — the root cause of the duplicated-autopsy bug. So when
// the base is already taken, append the smallest free `-k` suffix. Deterministic; base
// id unchanged whenever it is free (i.e. always, in M0A).

// The production id the NEXT greenlight at the current tick WILL allocate — the SAME
// collision-safe allocation applyGreenlight uses (currentTick + every persisted id).
// Exposed so the UI can preview a Review/Commercial-Outlook forecast on the SAME forecast
// stream the greenlight will persist. Without this, a same-week SECOND greenlight previews on
// the bare `prod-<tick>` stream but the engine persists a forecast drawn from `prod-<tick>-1`
// → the two diverge (D-12 beta P1). Pure; draws from no stream. Identical to the base id in
// M0A (≤1 greenlight/tick → no collision) so no headless behavior changes.
export function predictProductionId(state: GameState): string {
  return allocateProductionId(state.market.tick, persistedProductionIds(state))
}

// Authored-talent id scheme (§10). Worldgen ids are `t-<role3>-NN` and `c-NN`;
// Imported identities can also use this prefix. The numeric suffix starts at the
// count of already-existing authored talent (authored === true) at creation
// time, zero-padded to 4 digits. Because createTalent only ever appends, this
// count is monotonic and yields a unique, deterministic, replay-stable id
// (`authored-0000`, `authored-0001`, …) with no GameState counter and no entropy.
function authoredTalentId(existing: readonly Talent[], prefix = 'authored'): string {
  let authoredCount = 0
  for (const t of existing) if (t.authored) authoredCount++
  const taken = new Set(existing.map(t => t.id))
  let id = `${prefix}-${String(authoredCount).padStart(4, '0')}`
  while (taken.has(id)) id = `${prefix}-${String(++authoredCount).padStart(4, '0')}`
  return id
}

// ── greenlight ───────────────────────────────────────────────────────────────
// Validate (throw on any failure per M16 + B3), then apply. `state` is the
// evolving state (may already reflect earlier actions in this call). Returns the
// next state; `state.rngState` is carried through unchanged.
function applyGreenlight(
  state: GameState,
  prod: Action & { kind: 'greenlight' },
  scriptProjectId?: string,
  // C2a-M4: the tick's OWN event sink, when this greenlight is being committed by
  // the queue's admission step rather than by a player action. Injected so the
  // week's rows keep one true order and one commit — an admission that opened its
  // own sink would stamp its rows into the log before the advance that freed the
  // slot had recorded a thing.
  injectedEvents?: StudioEventSink,
  queuedCarriedValidation?:QueuedCarriedValidation,
): GameState {
  const p = prod.production
  const currentTick = state.market.tick

  const { concept, scriptProject } = requireGreenlightHeader({
    foundingOpen: state.founding !== null,
    concepts: buyerScriptConcepts(state),
    development: buyerScriptDevelopment(state),
    casting: state.castingSessions,
  }, p, scriptProjectId)

  // M16.6 / B3 — THE CONCURRENCY CAP IS GONE (C2a-M4, owner law 1). What limits
  // a studio's slate is the rooms it has: this greenlight still has to acquire a
  // Development & Casting slot below, and if it cannot, the front door admits it
  // to the queue instead of throwing it away (§3.3). There is no global counter
  // left to consult.

  const staffing = resolveGreenlightStaffing(state.talent, p)
  const { writer, director, cast } = staffing
  // ReceptionInputs owns a mutable array type; never cast away the helper's
  // readonly contract or hand it a caller-owned craft array.
  const craftHires = [...staffing.craftHires]

  // M16.5 — talent exclusivity: none of the ids this greenlight ENGAGES (the
  // director, the three cast, all craft) may already be doing real work — a seat
  // in another active production company, or an active drafting/rewriting task.
  //
  // P04A.2 (Owner ruling §6/§7) — `p.writerId` is deliberately NOT in this list.
  // The screenplay's writer is being CREDITED here, not staffed: the credit is
  // permanent, attaches by exact stable id, and reserves nobody. Requiring the
  // credited writer to be idle deadlocked the one-writer studio — a finished
  // screenplay could not be greenlit while its own author wrote the next one,
  // and no legal action could free them. The writer keeps their credit below
  // (`participants`, `production.writerId`) and stays free to draft.
  // Shared staffing validation still refuses writerId doubling as a cast/craft seat
  // IN THIS SAME production (M16.7), so nothing here lets one person hold two
  // jobs on one picture. Writing exclusivity is unchanged: a writer already
  // drafting cannot be commissioned again (`requireCommissionableWriter`).
  // The ONE availability set (`busyTalentIds`): own production seats, own writing
  // tasks, research seats and INDUSTRY seats alike. The gate used to read only the
  // first two, so a person whose rival employment expired mid-production (released to
  // the hiring market while the rival picture keeps its seat) could be signed and
  // seated here, and the next save refused the world as "simultaneous active
  // assignments" (stabilization 2026-10-22, L-04). Writers are credited, not seated: a
  // writer reaches `engagedIds` only through a seat, and `requireCommissionableWriter`
  // applies the same one set on the writing side.
  assertGreenlightStaffingIdle(staffing.engagedIds, busyTalentIds(state))
  const tvReturnHolds = reservedTvReturnActors(state, currentTick, currentTick + TUNING.PRODUCTION_TICKS)
  if (staffing.engagedIds.some(id => tvReturnHolds.has(id))) throw new Error('A performer has a signed television return on the planned shooting dates.')
  // P17 Shape A (cameo contract §4): a seat holds from greenlight through release, so it may not consume any reserved
  // guest week; a long assignment never silently swallows a previously reserved appearance.
  if (state.namedParts?.some(part => part.bookings.some(booking => booking.status === 'booked' && staffing.engagedIds.includes(booking.talentId))))
    throw new Error('A performer is reserved for a named character on another picture.')
  const reservedGuests = reservedCameoTalentIds(state.cameos, currentTick)
  for (const talentId of staffing.engagedIds) {
    if (reservedGuests.has(talentId)) {
      throw new Error(`applyActions: greenlight rejected — talent "${talentId}" holds a reserved guest appearance in week ${reservedGuestWeeks(state.cameos, talentId).join(', ')}, which a production seat would consume`)
    }
  }
  // P14C.2a (773 D9, obligations first): no seat is assigned that cannot release before
  // its holder's effective retirement week, and a finishing or retired person takes no
  // seat at all. The ONE commit both `greenlight` and `greenlightScriptProject` (front
  // door and dequeue) run, so a queued greenlight meets the same law at its own week.
  // Director, cast, then craft — the fixed engaged order; the credited writer is not seated.
  const requestedSeats: readonly [string, CreativeRole][] = [
    [director.id, 'director'],
    ...CAST_SLOTS.map((slot): [string, CreativeRole] => [cast[slot].id, 'actor']),
    ...craftHires.map((person): [string, CreativeRole] => [person.id, 'craft']),
  ]
  for (const [talentId, profession] of requestedSeats) {
    // A new primary profession does not reopen a completed acting episode.
    // The helper also retains the current profession's global admission cap.
    if (outsideWorkConflict(state, talentId, currentTick, Number.POSITIVE_INFINITY))
      throw new Error(`The performer has an outside engagement during this production.`)
    const refusal = assignmentRefusal(state, talentId, currentTick, profession)
    if (refusal !== null) throw new Error(`applyActions: greenlight rejected — ${refusal}`)
  }

  // ── Apply ──────────────────────────────────────────────────────────────────
  // One allocator serves both preview and apply. Historical persisted ids stay reserved
  // even after cancellation, so distinct films can never share an accounting identity.
  const id = predictProductionId(state)
  const startTick = currentTick
  const remainingTicks = TUNING.PRODUCTION_TICKS
  // P16 r2 (review F23/F62): the rights law of this greenlight is read BEFORE anything is written — before the
  // operations allocator appends a `phaseEntered` row to an injected tick sink — so a refusal leaves no trace.
  if (state.hollywood) {
    const rightsRefusal = greenlightRightsRefusal(state, state.hollywood.playerStudioId, p.conceptId, currentTick, id)
    if (rightsRefusal !== null) throw new Error(`applyActions: greenlight rejected — ${rightsRefusal}`)
  }
  // P17: the continuation quote (legality, the live P16 rights read, the locked read) and the P16 link law run here,
  // BEFORE any write, beside the greenlight's own rights law; a refusal throws and leaves state untouched. Absent ⇒ the
  // predecessor path, byte for byte.
  const continuation = prod.continuation === undefined ? null : prepareContinuation(state, prod.continuation, {
    productionId: id,
    conceptId: p.conceptId,
    proposed: { writerId: p.writerId, directorId: p.directorId, cast: { ...p.cast } },
  })
  // P17 Shape A: the featured bookings' law (capability, the per-person matrix on the real employment, availability and
  // lifecycle owners, the accepted fee) runs here too, before any write. Absent ⇒ the predecessor path, byte for byte.
  const namedPart = prepareNamedPart(state, scriptProject?.id, id, [p.writerId, p.directorId, ...Object.values(p.cast), ...p.craftIds, ...(prod.cameos ?? []).map(guest => guest.talentId)])
  const cameoPrep = prepareCameoBookings(state, prod.cameos, {
    productionId: id,
    creditedIds: new Set([p.writerId, p.directorId, ...CAST_SLOTS.map((slot) => p.cast[slot]), ...p.craftIds]),
    cast,
    concept,
    shapeEffects: resolveShape(p.shape),
    promise: p.promise,
    shape: p.shape,
    carriedScreenplay: scriptProject !== undefined && Boolean(continuedScriptOwner(state, scriptProject.id)),
  })

  // Assemble the §5 ReceptionInputs the forecast reads at greenlight (M1/B16).
  const inp: ReceptionInputs = {
    concept,
    // RULING C: the shape being greenlit — becomes production.shape (locked) below.
    shape: p.shape,
    shapeEffects: resolveShape(p.shape),
    promise: p.promise,
    budget: p.budget,
    writer,
    director,
    cast,
    craftHires,
    market: state.market,
    standing: state.studio.standing,
    era: state.era,
    ...(scriptProject?.assessment
      ? {
          scriptStrengthOverride: {
            actual: scriptProject.assessment.actualStrength,
            perceived: scriptProject.assessment.perceivedStrength,
          },
        }
      : {}),
    // P17 (rev02 §5.3): the one continuation input, read once here and locked with the forecast snapshot.
    ...(continuation === null ? {} : { inheritedAwareness01: continuation.quote.inheritedAwareness01 }),
    // P17 Shape A: the committed guests' publicity and PERCEIVED execution, locked with the snapshot (absent ⇒ none).
    ...cameoPrep.inputs,
  }

  // forecastSnapshot — computed at greenlight (M1). computeForecast draws its ONE
  // gaussian from stream(seed,'forecast',id) internally — the DERIVED forecast
  // stream, NOT the sim stream. state.rngState is never touched here.
  const ctx: ForecastContext = {
    seed: state.seed,
    productionId: id,
    directorId: p.directorId,
    ...forecastHistoryForOwner(state),
  }
  // The core is the authority on money: a caller (UI adapter, Bridge, test) supplies the
  // budget, so refuse anything that is not a finite, non-negative amount before the forecast
  // reads it and before it can be debited or stored (stabilization 2026-10-22, L-15). Menu membership stays the caller's
  // presentation concern; sign and finiteness do not.
  for (const [label, amount] of [['negative', p.budget.negative], ['marketing', p.budget.marketing]] as const) {
    if (!Number.isFinite(amount) || amount < 0) {
      throw new Error(`applyActions: greenlight rejected — budget.${label} must be a finite, non-negative amount (got ${String(amount)})`)
    }
  }
  // D-12: the greenlight forecast saturates fame→opening reach AND applies the P2 economy
  // calibration (gross scale + awareness marketing) with the SAME helper as the realized release
  // when engaged, so forecast and result stay consistent; M0A (not engaged) uses the legacy path
  // (byte-identical). Both flags are the same production signal. D-17A/R2: the regime is the
  // PERSISTED fact, so a studio between contracts still forecasts on the engaged model — the
  // cliff must not survive at greenlight.
  const engaged = economyEngaged(state)
  const forecastSnapshot: Forecast = computeForecast(inp, ctx, engaged, engaged)

  // ── Ledger + cash (D-1 unchanged when employment NOT engaged; D-11 economics
  // when engaged). Both paths keep the reconciliation invariant: native games
  // begin from INITIAL_CASH; migrated pre-ledger games begin from their explicit
  // V11 cash/ledger checkpoint.
  // by logging every cash movement. The production entry always covers
  // negative + marketing; the salary/fee treatment differs by mode.
  const productionCost = p.budget.negative + p.budget.marketing
  let cash: number
  const ledgerAdds: LedgerEntry[] = []

  if (economyEngaged(state)) {
    // D-11.13 — every film requires exactly ONE Production/Craft Lead.
    assertGreenlightCraftLead(p.craftIds.length)
    // D-11.12 — each assigned talent must be Studio-Contracted OR an Available
    // Freelancer. Contracted talent cost nothing at greenlight (payroll covers
    // them, D-11.5); each freelancer costs a one-film fee (a direct project cost,
    // D-11.10), debited and logged separately from payroll.
    const freelancerMarket = new Set(freelancerMarketIds(state))
    // P04A.3 (Owner ruling) — `writer` is deliberately NOT in this list, mirroring
    // `staffing.engagedIds` above (which excludes `p.writerId` for the same reason,
    // M16.5/P04A.2). The credited writer of a finished screenplay is not newly
    // staffed labour at greenlight — the credit is permanent and reserves nobody's
    // time — so it is neither gated on D-11.12 contract/freelancer status nor
    // charged the D-11.10 one-film freelancer fee here.
    const freelancers = greenlightFreelancers(staffing.engaged, {
      contractedIds: new Set(staffing.engagedIds.filter((talentId) => isContracted(state, talentId))),
      freelancerIds: freelancerMarket,
    })
    let freelancerFees = 0
    for (const t of freelancers) {
      const fee = freelancerFee(state, t)
      freelancerFees += fee
      ledgerAdds.push({
        week: currentTick,
        kind: 'freelancerFee',
        amount: -fee,
        talentId: t.id,
        productionId: id,
        note: 'freelancer one-film fee',
      })
    }
    // P17 Shape A: each booking's fee is charged ONCE here as a direct production cost (cameo contract §4).
    ledgerAdds.push(...cameoFeeRows(cameoPrep, currentTick))
    // D-12 solvency gate — a voluntary greenlight (production + marketing + freelancer fees)
    // may not leave cash below zero. Unavoidable weekly costs may still go negative later.
    if (namedPart) ledgerAdds.push(namedPart.row)
    const aff = canAfford(state, productionCost + freelancerFees + cameoPrep.fees + (namedPart?.booking.fee ?? 0))
    if (!aff.ok) {
      throw new Error(`applyActions: greenlight rejected — ${aff.reason} (D-12 solvency gate)`)
    }
    cash = state.studio.cash - productionCost - freelancerFees
    // the fee rows fold after the freelancer rows, one subtraction each (L-03)
    for (const fact of cameoPrep.facts) cash -= fact.fee
    if (namedPart) cash -= namedPart.booking.fee
    ledgerAdds.unshift({
      week: currentTick,
      kind: 'production',
      amount: -productionCost,
      productionId: id,
      note: 'negative + marketing',
    })
  } else {
    // D-1 (open pool, headless corpus): debit negative + marketing + Σ salaries.
    let salaries = writer.salary + director.salary
    for (const slot of CAST_SLOTS) salaries += cast[slot].salary
    for (const c of craftHires) salaries += c.salary
    cash = state.studio.cash - (productionCost + salaries)
    ledgerAdds.push({
      week: currentTick,
      kind: 'production',
      amount: -(productionCost + salaries),
      productionId: id,
      note: 'negative + marketing + salaries (D-1)',
    })
  }

  // D-11.A — capture the immutable participant record at this LOCKED greenlight, but
  // ONLY when employment is engaged (so M0A/legacy productions carry no such field and
  // stay byte-identical). resolveShape(p.shape) matches the ReceptionInputs shapeEffects.
  const participants: FilmParticipants | undefined = economyEngaged(state)
    ? buildFilmParticipants(
        (id) => isContracted(state,id),
        { writer, director, cast, craftHires },
        concept,
        resolveShape(p.shape),
        p.promise,
        p.shape,
      )
    : undefined

  const production: Production = {
    id,
    conceptId: p.conceptId,
    // Own copies: a caller that keeps mutating its payload after the action must not be
    // able to rewrite authoritative state through a shared reference (L-15).
    shape: structuredClone(p.shape),
    promise: structuredClone(p.promise),
    writerId: p.writerId,
    directorId: p.directorId,
    craftIds: [...p.craftIds],
    cast: { ...p.cast },
    budget: { negative: p.budget.negative, marketing: p.budget.marketing },
    startTick,
    remainingTicks,
    forecastSnapshot,
    ...(participants ? { participants } : {}),
  }

  const withProduction: GameState = {
    ...state,
    ...(namedPart ? { namedParts: state.namedParts!.map(row => row.characterId === namedPart.characterId
      ? { ...row, bookings: [...row.bookings, namedPart.booking] } : row) } : {}),
    studio: {
      ...state.studio,
      cash,
      activeProductions: [...state.studio.activeProductions, production],
    },
    ledger: [...state.ledger, ...ledgerAdds],
  }
  // P17: the lineage edge and the featured bookings commit atomically with the production.
  const next = commitCameoBookings(continuation === null ? withProduction : commitContinuation(withProduction, continuation, id), cameoPrep)
  const greenlightEvents = injectedEvents ?? studioEventSinkFor(state)
  const withOperations =
    state.operations.mode === 'managed'
      ? {
          ...next,
          operations: addManagedProductionWorkflow(
            state.operations,
            production,
            new Set([
              ...scriptOccupiedFacilitySlots(buyerScriptDevelopment(state)),
              ...castingOccupiedFacilitySlots(state.castingSessions),
              // P18: the slots a live television season holds.
              ...televisionOccupiedFacilitySlots(state.television),
              ...trainingHeldSlots(state.actorTraining),
              // C2a-M2: the scenery crews the sets root is holding. A greenlight
              // opens in Development and takes no scenery slot, so this changes
              // nothing today — it is passed because the allocator's occupancy
              // view must be the same view everywhere, not the view that happens
              // to matter at one call site.
              ...setOccupiedFacilitySlots(
                state.sets,
                state.operations,
                state.scriptDevelopment,
                state.castingSessions,
                state.television,
              ),
            ]),
            greenlightEvents,
            // ── THE MARKER (charter §3.1) ────────────────────────────────────
            //
            // "The requirement binds only productions greenlit in managed mode at
            // V14+; legacy/headless untouched; migrated in-flight grandfathered;
            // DIRECTLY-CONSTRUCTED TEST STATES UNTOUCHED."
            //
            // Three of those four are already true by construction — a legacy or
            // headless studio never reaches this call at all, and a migrated
            // in-flight workflow keeps the `false` its migration gave it. The
            // fourth needs a fact, and `nextSetId` is that fact: it counts the
            // sets this world has EVER minted, and it is > 0 for every studio
            // founded through `activateStudioOperations` (2, the endowment) and
            // for every managed save the V14 migrator has lifted (also 2).
            //
            // ZERO means no set has ever existed in this world — a state assembled
            // field by field rather than founded — and a picture cannot be
            // required to stand on a kind of thing its world has never had. The
            // moment such a world commissions its very first set, the counter
            // moves and every greenlight after it binds.
            state.nextSetId > 0,
          ),
          // An INJECTED sink belongs to the tick and is committed once, at the end
          // of the advance, with every other row of the week.
          studioEvents:
            injectedEvents === undefined
              ? commitStudioEvents(state.studioEvents, greenlightEvents, state.market.tick)
              : state.studioEvents,
        }
      : next
  const linked = scriptProject === undefined
    ? withOperations
    : continuedScriptOwner(state,scriptProject.id)
      ? linkCarriedScriptToProduction(withOperations,scriptProject.id,production)
    : {
        ...withOperations,
        scriptDevelopment: linkScriptProjectToProduction(
          state.scriptDevelopment,
          scriptProject.id,
          production.id,
        ),
      }
  const settled = breakPromisesOnGreenlight(linked, linked.hollywood?.playerStudioId ?? '', production)
  // 1313-A/F: the casting competition mints here, where every greenlight admits its
  // production (direct and queue-admitted alike, 1312-F note 3). Only a script-project
  // greenlight can carry a casting session; the studio guard is `applyCancel`'s.
  const playerStudioId = settled.hollywood?.playerStudioId
  const competed = scriptProject === undefined || playerStudioId === undefined
    ? settled
    : recordCastingCompetition(settled, playerStudioId, production, scriptProject.id)
  // P16A (Save46): the accepted original greenlight is the story-property mint boundary, atomic
  // with the action — one property and one R1 genesis, or a work link onto the concept's existing
  // property when its remake authority greenlights it again (refused above, before any write, otherwise).
  if (playerStudioId === undefined) return competed
  // P17 (review P17-01; P16 contract §3 "a licensed continuation links to the existing parent and does not mint an
  // unencumbered R1"): a continuation under its own concept is LINKED to the parent property for the use it exercises,
  // so its release is titled under that parent and its producer gains no clean title. P16's own writer, pre-checked above.
  if (continuation !== null && continuation.link) {
    return linkContinuationAtGreenlight(competed, { studioId: playerStudioId, production, parentPropertyId: continuation.quote.storyPropertyId, use: continuation.quote.use, week: state.market.tick })
  }
  return mintStoryPropertyAtGreenlight(competed, { studioId: playerStudioId, production, week: state.market.tick },
    scriptProject!==undefined&&continuedScriptOwner(competed,scriptProject.id)?queuedCarriedValidation?.(competed):undefined)
}

// ── cancel (M15) ─────────────────────────────────────────────────────────────
// Valid only for a production in activeProductions (else throw). Remove it. No
// refund (cash unchanged), no standing effect.
function applyCancel(state: GameState, action: Action & { kind: 'cancel' }): GameState {
  const idx = state.studio.activeProductions.findIndex((pr) => pr.id === action.productionId)
  if (idx === -1 && continuedReleaseOwner(state,action.productionId)) return cancelContinuedProduction(state,action.productionId)
  if (idx === -1) {
    throw new Error(
      `applyActions: cancel references productionId "${action.productionId}" not in activeProductions`,
    )
  }
  const cancelled = state.studio.activeProductions[idx]!
  // P06A: a picture committed to release is past the point of cancellation. Removing it
  // here left an orphan release commitment, and the next tick entry and every save then
  // refused the world ("releaseAuthority row … is an orphan"). The prepared P16 work states
  // this refusal; it did not exist (stabilization 2026-10-22, L-14).
  if (releaseCommitmentFor(state.releaseAuthority, action.productionId) !== null) {
    throw new Error(
      `applyActions: cancel rejected — production "${action.productionId}" is committed to release (P06A); a committed picture cannot be cancelled`,
    )
  }
  const scriptDevelopment =
    state.scriptDevelopment.mode === 'managed'
      ? (carriedScriptForProduction(state,action.productionId)?state.scriptDevelopment:returnScriptProjectToReady(state.scriptDevelopment, action.productionId))
      : state.scriptDevelopment
  const withoutProduction: GameState = {
    ...state,
    studio: {
      ...state.studio,
      activeProductions: state.studio.activeProductions.filter(
        (pr) => pr.id !== action.productionId,
      ),
    },
    operations: removeManagedProductionWorkflow(state.operations, action.productionId),
    technology: discardUnfilmedProductionTechnology(state,action.productionId),
    scriptDevelopment,
  }
  // P17 Shape A (cameo contract §4): every UNPERFORMED booking on the picture closes once with its linked refund of
  // fee − retained; completed work and its earned fee are preserved.
  const settledParts = cancelNamedParts(withoutProduction, booking => booking.productionId === action.productionId ? 'The production was cancelled.' : null)
  const settledBackground = cancelMatchingBackgroundCalls(settledParts, call => call.productionId === action.productionId, 'productionCancelled')
  const settledCameos = settleCameoCancellation(settledBackground, (b) => b.productionId === action.productionId, state.market.tick, 'productionCancelled')
  // P14B.1 (6) / companion §4.4 / plan :243-252 / record 26 §2: BROKEN is recorded
  // IMMEDIATELY iff the SEPARATE target-specific physical proof finds no path for the
  // REMAINING count on the post-cancel state, in the promise's class mask. A joint
  // reservation conflict, an unsupported family or a FRAGILE remainder never breaks; an
  // absorbable cancellation is priced by trust; a picture that already filmed never un-satisfies.
  // P14B.5 (2c): the relationship driver fires on exactly the COMPLEMENTARY
  // condition — a first take EXISTS for the picture — beside the promise seam,
  // which is untouched; a picture without a take mints nothing here.
  const returned = returnCarriedScriptToReady(settledCameos,cancelled)
  const playerStudioId = state.hollywood?.playerStudioId
  return playerStudioId === undefined
    ? returned
    : recordCancelledAfterFirstTake(breakPromisesOnCancel(returned, playerStudioId, cancelled), playerStudioId, cancelled)
}

// ── createTalent (§10 / D-9.14 creation budget) ──────────────────────────────
// Validate: age ∈ [18,70]; role is a valid CreativeRole; workEthic ∈ [1,99];
// potentialTier valid; the creation BUDGET is not overspent (loud reject, M16).
// Then construct the full D-9 talent deterministically from the authored input +
// seed + talent id: starting skills near AUTHORED_START_OVR (biased by skillBias),
// ceilings from the tier band, workEthic exactly as chosen, fame = AUTHORED_START_FAME.
// perceived = actual at creation (skills AND persona). The player NEVER sets skills
// or fame directly.

const POTENTIAL_TIERS: readonly PotentialTier[] = [
  'Limited',
  'Steady',
  'Promising',
  'HighUpside',
  'ExceptionalUpside',
  'GenerationalUpside',
] as const

const iround = (x: number): number => Math.round(x)

// Total creation-budget cost (D-9.14). Rejected loudly if > AUTHORED_BUDGET.
function authoredTotalCost(a: AuthoredTalentInput): number {
  const tierCost = AUTHORED_TIER_COST[a.potentialTier]
  const weCost = TUNING.AUTHORED_WE_COST * (a.workEthic / 99)
  const biasCost = a.skillBias ? TUNING.AUTHORED_BIAS_COST * a.skillBias.magnitude : 0
  const secondaryCost = a.secondaryDiscipline ? TUNING.AUTHORED_SECONDARY_COST : 0
  return tierCost + weCost + biasCost + secondaryCost
}

// Build a discipline's authored actual skills around a center, applying skillBias
// (spike one skill, sag the rest) when it targets this discipline. perceived = actual.
function buildAuthoredDisciplineSkills(
  discipline: Discipline,
  center: number,
  bias: SkillBias | undefined,
): DisciplineSkills {
  const keys = SKILL_ORDER[discipline]
  const out: DisciplineSkills = {}
  // Bias magnitude scales the spread: a sharp specialist spikes ~+25, sags ~−12.
  const spike = bias && bias.discipline === discipline ? 25 * bias.magnitude : 0
  const sag = bias && bias.discipline === discipline ? 12 * bias.magnitude : 0
  const spikeIdx = bias && bias.discipline === discipline ? clamp(bias.skillIndex, 0, 5) : -1
  for (let i = 0; i < keys.length; i++) {
    let v = center
    if (spikeIdx >= 0) v += i === spikeIdx ? spike : -sag
    const a = clamp(iround(v), 1, 99)
    out[keys[i]!] = { actual: a, perceived: a } // perceived = actual at creation
  }
  return out
}

// Distribute a target ceiling-OVR into per-skill ceilings around it (respecting
// skillBias), jittered by AUTHORED_CEILING_JITTER, floored at current actual, ≤99.
function buildAuthoredDisciplineCeilings(
  discipline: Discipline,
  skills: DisciplineSkills,
  ceilingOVRTarget: number,
  bias: SkillBias | undefined,
  jitterS: RngStream,
): Record<string, number> {
  const keys = SKILL_ORDER[discipline]
  const rec: Record<string, number> = {}
  const spikeIdx = bias && bias.discipline === discipline ? clamp(bias.skillIndex, 0, 5) : -1
  const spike = bias && bias.discipline === discipline ? 6 * bias.magnitude : 0
  for (let i = 0; i < keys.length; i++) {
    const a = skills[keys[i]!]!.actual
    let target = ceilingOVRTarget + (i === spikeIdx ? spike : 0)
    target += jitterS.uniform(-TUNING.AUTHORED_CEILING_JITTER, TUNING.AUTHORED_CEILING_JITTER)
    rec[keys[i]!] = clamp(iround(target), a, 99)
  }
  return rec
}

// Full D-9.14 authored talent construction (deterministic given input + seed + id).
function constructAuthoredTalent(
  a: AuthoredTalentInput,
  id: string,
  seed: string,
): Talent {
  const s = stream(seed, 'worldgen', `authored-${id}`)
  const primary = ROLE_TO_DISCIPLINE[a.role]
  const secondary = a.secondaryDiscipline ? ROLE_TO_DISCIPLINE[a.secondaryDiscipline] : null

  // Ceiling-OVR target drawn from the tier band (the range shown to the player).
  const tierRange = AUTHORED_TIER_RANGE[a.potentialTier]
  const ceilingOVRTarget = s.uniform(tierRange[0], tierRange[1])

  // Starting skills: primary near AUTHORED_START_OVR (biased); secondary near
  // start − penalty; the rest weak at start − a larger penalty (so authored talent
  // is not a superstar). perceived = actual.
  const skills = {} as SkillProfiles
  for (const d of DISCIPLINE_ORDER) {
    let center: number
    if (d === primary) center = AUTHORED_START_OVR
    else if (d === secondary) center = AUTHORED_START_OVR - TUNING.AUTHORED_SECONDARY_PENALTY
    else center = TUNING.GEN_WEAK_MEAN - 4 // weak, well below primary
    skills[d] = buildAuthoredDisciplineSkills(d, center, a.skillBias)
  }

  // Ceilings: primary from the tier band; secondary one-tier-lower band feel via a
  // reduced target; weak disciplines get a low target. Floored at current actual.
  const ceilings = {} as Ceilings
  for (const d of DISCIPLINE_ORDER) {
    let target: number
    if (d === primary) target = ceilingOVRTarget
    else if (d === secondary) target = Math.max(AUTHORED_START_OVR, ceilingOVRTarget - 15)
    else target = TUNING.GEN_WEAK_MEAN
    ceilings[d] = buildAuthoredDisciplineCeilings(d, skills[d], target, a.skillBias, s)
  }

  // Work ethic = the chosen number exactly (visible, no jitter).
  const workEthic = clamp(iround(a.workEthic), 1, 99)

  // Dev rates: independent per-discipline uniform draws (as generation).
  const devRate = {} as DevRates
  for (const d of DISCIPLINE_ORDER) {
    devRate[d] = clamp(
      s.uniform(TUNING.DEV_RATE_MIN, TUNING.DEV_RATE_MAX),
      TUNING.DEV_RATE_MIN,
      TUNING.DEV_RATE_MAX,
    )
  }

  // Genre experience: authored talent starts blank (no career yet) — all zeros.
  const genreExperience = {} as GenreExperience
  for (const d of DISCIPLINE_ORDER) {
    const g = {} as Record<Genre, { actual: number; perceived: number }>
    for (const genre of GENRE_ORDER) g[genre] = { actual: 0, perceived: 0 }
    genreExperience[d] = g
  }

  const workHistory = {} as WorkHistory
  for (const d of DISCIPLINE_ORDER) workHistory[d] = 0

  const t = withResearchFoundation({
    id,
    name: a.name,
    role: a.role,
    age: a.age,
    actual: { ...a.actual },
    perceived: { ...a.actual }, // temperament perceived = actual (§10)
    fame: TUNING.AUTHORED_START_FAME,
    salary: 0, // set below
    authored: true,
    skills,
    ceilings,
    devRate,
    workEthic,
    genreExperience,
    workHistory,
    skill: 0, // set below
  })
  t.skill = roleOVR(t, primary) // legacy proxy = primary perceived OVR
  t.salary = salaryCurve(t)
  return t
}

function applyCreateTalent(state: GameState, action: Action & { kind: 'createTalent' }): GameState {
  const a = action.talent

  // Validation: age in [18,70] (a non-finite age passed both comparisons; L-15).
  if (!Number.isFinite(a.age) || a.age < 18 || a.age > 70) {
    throw new Error(`applyActions: createTalent age ${a.age} out of range [18, 70]`)
  }
  // Validation: role is a valid CreativeRole.
  if (!CREATIVE_ROLES.includes(a.role)) {
    throw new Error(`applyActions: createTalent role "${a.role}" is not a valid CreativeRole`)
  }
  // Validation: workEthic ∈ [1,99].
  if (!Number.isFinite(a.workEthic) || a.workEthic < 1 || a.workEthic > 99) {
    throw new Error(`applyActions: createTalent workEthic ${a.workEthic} out of range [1, 99]`)
  }
  // Validation: potentialTier is a valid tier.
  if (!POTENTIAL_TIERS.includes(a.potentialTier)) {
    throw new Error(`applyActions: createTalent potentialTier "${a.potentialTier}" is not valid`)
  }
  // Validation: skillBias magnitude ∈ [0,1] and skillIndex ∈ [0,5] when present.
  if (a.skillBias) {
    if (a.skillBias.magnitude < 0 || a.skillBias.magnitude > 1) {
      throw new Error(
        `applyActions: createTalent skillBias.magnitude ${a.skillBias.magnitude} out of range [0, 1]`,
      )
    }
    if (
      !Number.isInteger(a.skillBias.skillIndex) ||
      a.skillBias.skillIndex < 0 ||
      a.skillBias.skillIndex > 5
    ) {
      throw new Error(
        `applyActions: createTalent skillBias.skillIndex ${a.skillBias.skillIndex} out of range [0, 5]`,
      )
    }
  }
  // Validation: secondaryDiscipline is a valid CreativeRole when present.
  if (a.secondaryDiscipline !== undefined && !CREATIVE_ROLES.includes(a.secondaryDiscipline)) {
    throw new Error(
      `applyActions: createTalent secondaryDiscipline "${a.secondaryDiscipline}" is not a valid CreativeRole`,
    )
  }

  // D-9.14 budget: reject loudly if the request overspends the creation pool.
  const totalCost = authoredTotalCost(a)
  if (totalCost > TUNING.AUTHORED_BUDGET) {
    throw new Error(
      `applyActions: createTalent over budget — total cost ${totalCost.toFixed(2)} > AUTHORED_BUDGET ${TUNING.AUTHORED_BUDGET} ` +
        `(tier=${a.potentialTier}, workEthic=${a.workEthic}, bias=${a.skillBias ? a.skillBias.magnitude : 0}, secondary=${a.secondaryDiscipline ?? 'none'})`,
    )
  }

  const id = authoredTalentId(state.talent)
  const talent = constructAuthoredTalent(a, id, state.seed)
  return withCreatedTalent(state, talent)
}

// D-11.A — place a freshly-created talent into the industry WITHOUT auto-employing
// them (owner: "must not automatically become a free employee"). During founding →
// the founding applicant pool (signable under recruitment-fund rules, countable toward
// the minimum once signed). During operations → a Free Agent (signable via the Hiring
// Market). Idempotent (dedupe guard) so repeated confirm/back-nav never duplicates.
function withCreatedTalent(state: GameState, talent: Talent): GameState {
  // P14C.1 (record 762 §4): the ONE authored append, covering all three creators. The
  // EXACT authored age is the anchor and is recorded unrounded; the COMMITTED person
  // stores its floor (`createTalent` at :744 stores age unrounded, so a player-supplied
  // fraction really can reach here — 759-C amendment 14).
  const committed: Talent = { ...talent, age: Math.floor(talent.age) }
  const base: GameState = withTalentProvenance({ ...state, talent: [...state.talent, committed] }, talent)
  if (state.founding !== null) {
    const applicantIds = state.founding.applicantIds.includes(talent.id)
      ? state.founding.applicantIds
      : [...state.founding.applicantIds, talent.id]
    return { ...base, founding: { ...state.founding, applicantIds } }
  }
  const freeAgents = state.freeAgents.includes(talent.id)
    ? state.freeAgents
    : [...state.freeAgents, talent.id]
  return { ...base, freeAgents }
}

// ── §10 / D-11.A createCustomTalent (Full Custom) ────────────────────────────
// Build a Talent from the player's DIRECT authoritative edits (no creation budget).
// perceived = actual (persona AND skills). Every value is clamped to its authoritative
// bound (defensive; the UI validates too). Ceilings default to the skill value (no
// hidden upside) unless supplied; genre experience defaults to 0. devRate is a neutral
// deterministic draw. Legacy `skill` = primary perceived OVR. OVR is NOT an input.
function constructCustomTalent(a: CustomTalentInput, id: string, seed: string): Talent {
  const primary = ROLE_TO_DISCIPLINE[a.role]
  const s = stream(seed, 'worldgen', `custom-${id}`)

  const skills = {} as SkillProfiles
  const ceilings = {} as Ceilings
  for (const d of DISCIPLINE_ORDER) {
    const keys = SKILL_ORDER[d]
    const skillVals = a.skills[d] ?? []
    const ceilVals = a.ceilings?.[d]
    const ds: DisciplineSkills = {}
    const dc: Record<string, number> = {}
    for (let i = 0; i < keys.length; i++) {
      const v = clamp(iround(Number(skillVals[i] ?? 1)), 1, 99)
      ds[keys[i]!] = { actual: v, perceived: v } // perceived = actual at creation
      const rawCeil = ceilVals?.[i]
      const c = rawCeil === undefined ? v : clamp(iround(Number(rawCeil)), v, 99)
      dc[keys[i]!] = c
    }
    skills[d] = ds
    ceilings[d] = dc
  }

  // Dev rates: neutral deterministic per-discipline draws (independent of skills).
  const devRate = {} as DevRates
  for (const d of DISCIPLINE_ORDER) {
    devRate[d] = clamp(s.uniform(TUNING.DEV_RATE_MIN, TUNING.DEV_RATE_MAX), TUNING.DEV_RATE_MIN, TUNING.DEV_RATE_MAX)
  }

  // Genre experience: from the input where supplied (perceived = actual), else 0.
  const genreExperience = {} as GenreExperience
  for (const d of DISCIPLINE_ORDER) {
    const rec = {} as Record<Genre, { actual: number; perceived: number }>
    const supplied = a.genreExperience?.[d]
    for (const g of GENRE_ORDER) {
      const v = clamp(iround(Number(supplied?.[g] ?? 0)), 0, 100)
      rec[g] = { actual: v, perceived: v }
    }
    genreExperience[d] = rec
  }

  const workHistory = {} as WorkHistory
  for (const d of DISCIPLINE_ORDER) workHistory[d] = 0

  const t = withResearchFoundation({
    id,
    name: a.name,
    role: a.role,
    age: clamp(iround(a.age), 18, 70),
    actual: { ...a.actual },
    perceived: { ...a.actual },
    fame: clamp(a.fame, 0, 100),
    salary: 0, // set below
    authored: true,
    skills,
    ceilings,
    devRate,
    workEthic: clamp(iround(a.workEthic), 1, 99),
    genreExperience,
    workHistory,
    skill: 0, // set below
  })
  t.skill = roleOVR(t, primary)
  t.salary = salaryCurve(t)
  return t
}

// Build a PREVIEW Talent from a Full-Custom input WITHOUT mutating state — for the
// creator's live OVR / salary / contract-offer preview (D-11.A A3). id is a stable
// placeholder so the preview offer's per-talent jitter is deterministic.
export function previewCustomTalent(input: CustomTalentInput, seed: string): Talent {
  return constructCustomTalent(input, 'authored-preview', seed)
}

function applyCreateCustomTalent(state: GameState, action: Action & { kind: 'createCustomTalent' }): GameState {
  const a = action.talent
  if (typeof a.name !== 'string' || a.name.trim() === '') {
    throw new Error('applyActions: createCustomTalent requires a non-empty name')
  }
  if (!CREATIVE_ROLES.includes(a.role)) {
    throw new Error(`applyActions: createCustomTalent role "${a.role}" is not a valid CreativeRole`)
  }
  if (!Number.isFinite(a.age) || a.age < 18 || a.age > 70) {
    throw new Error(`applyActions: createCustomTalent age ${a.age} out of range [18, 70]`)
  }
  if (!Number.isFinite(a.workEthic) || a.workEthic < 1 || a.workEthic > 99) {
    throw new Error(`applyActions: createCustomTalent workEthic ${a.workEthic} out of range [1, 99]`)
  }
  if (!Number.isFinite(a.fame) || a.fame < 0 || a.fame > 100) {
    throw new Error(`applyActions: createCustomTalent fame ${a.fame} out of range [0, 100]`)
  }
  for (const d of DISCIPLINE_ORDER) {
    const vals = a.skills[d]
    if (!Array.isArray(vals) || vals.length !== SKILL_ORDER[d].length) {
      throw new Error(`applyActions: createCustomTalent skills.${d} must be ${SKILL_ORDER[d].length} values`)
    }
    for (const v of vals) {
      if (!Number.isFinite(v)) {
        throw new Error(`applyActions: createCustomTalent skills.${d} contains a non-finite value`)
      }
    }
  }
  const background = a.crossoverBackground
  if (background !== undefined && (a.role !== 'actor' || !CROSSOVER_BACKGROUNDS.includes(background))) {
    throw new Error('A crossover performer needs an acting role and a recognized background.')
  }
  const id = authoredTalentId(state.talent, background === undefined ? 'authored' : `authored-crossover-${background}`)
  const talent = constructCustomTalent(a, id, state.seed)
  return withCreatedTalent(state, talent)
}

// ── §10 / D-11.C createBalancedTalent (Balanced specialization) ──────────────
// Baseline: every skill starts at the floor; the archetype preset shapes the primary
// discipline (OVR ≈ 38–45) + a secondary baseline (+ an adjacent multi-hyphenate boost)
// + a small primary-genre baseline. The player's 40-point allocation then adds +1 per
// authoritative skill/genre point (bounds-checked). Ceilings from the chosen tier;
// workEthic as chosen; fame from the preset. perceived = actual. OVR is DERIVED.

// Adjacent discipline for a multi-hyphenate boost when the boost role's discipline equals
// the primary (so the boost always lands on a DIFFERENT discipline).
export const ADJACENT_DISCIPLINE: Record<Discipline, Discipline> = {
  acting: 'directing',
  writing: 'directing',
  directing: 'writing',
  craft: 'directing',
  research: 'craft',
}

// The discipline a preset's multi-hyphenate secondary boost actually lands on: the boost
// role's discipline, remapped to the ADJACENT discipline when it would collide with the
// primary (so the boost is always a DIFFERENT, genuinely-secondary discipline). Null when
// the preset has no secondary boost. SINGLE SOURCE OF TRUTH shared by the engine
// (constructBalancedTalent) and the creator UI baseline display, so the two cannot diverge.
export function balancedBoostDiscipline(preset: ArchetypePreset, primary: Discipline): Discipline | null {
  if (!preset.secondaryBoost) return null
  const d = ROLE_TO_DISCIPLINE[preset.secondaryBoost.role]
  return d === primary ? ADJACENT_DISCIPLINE[primary] : d
}

function findArchetype(presetId: string) {
  const p = BALANCED_ARCHETYPES.find((x) => x.id === presetId)
  if (p === undefined) throw new Error(`applyActions: createBalancedTalent unknown presetId "${presetId}"`)
  return p
}

// Total specialization points requested across skills + genre.
function balancedAllocationTotal(a: BalancedTalentInput): number {
  let total = 0
  const sk = a.allocation.skills
  if (sk) for (const d of DISCIPLINE_ORDER) for (const v of sk[d] ?? []) total += v
  const ge = a.allocation.genre
  if (ge) {
    for (const d of DISCIPLINE_ORDER) {
      const row = ge[d]
      if (row) for (const g of GENRE_ORDER) total += row[g] ?? 0
    }
  }
  return total
}

function constructBalancedTalent(a: BalancedTalentInput, id: string, seed: string): Talent {
  const preset = findArchetype(a.presetId)
  const primary = ROLE_TO_DISCIPLINE[a.role]
  const s = stream(seed, 'worldgen', `balanced-${id}`)
  const floor = TUNING.BALANCED_CREATOR_SKILL_FLOOR

  // 1–4. Baseline skill vectors per discipline (floor → preset primary → secondary
  // baseline → optional adjacent multi-hyphenate boost).
  const vec: Record<Discipline, number[]> = {
    acting: new Array(6).fill(floor),
    writing: new Array(6).fill(floor),
    directing: new Array(6).fill(floor),
    craft: new Array(6).fill(floor),
    research: new Array(6).fill(1),
  }
  for (const d of DISCIPLINE_ORDER) {
    if (d === primary) vec[d] = preset.primarySkills.map((v) => Math.max(floor, v))
    else vec[d] = new Array(6).fill(Math.max(floor, preset.secondaryBaseline))
  }
  const boostD = balancedBoostDiscipline(preset, primary)
  if (boostD && preset.secondaryBoost) {
    vec[boostD] = preset.secondaryBoost.skills.map((v) => Math.max(floor, v))
  }

  // 5. Apply the specialization allocation to skills (+1 per point; clamp 1..99).
  const skAlloc = a.allocation.skills
  if (skAlloc) {
    for (const d of DISCIPLINE_ORDER) {
      const incs = skAlloc[d]
      if (!incs) continue
      for (let i = 0; i < 6; i++) vec[d][i] = clamp(vec[d]![i]! + Math.max(0, iround(incs[i] ?? 0)), 1, 99)
    }
  }

  // Build SkillProfiles (perceived = actual).
  const skills = {} as SkillProfiles
  for (const d of DISCIPLINE_ORDER) {
    const keys = SKILL_ORDER[d]
    const ds: DisciplineSkills = {}
    for (let i = 0; i < keys.length; i++) {
      const v = clamp(iround(vec[d]![i]!), 1, 99)
      ds[keys[i]!] = { actual: v, perceived: v }
    }
    skills[d] = ds
  }

  // 6. Genre experience: preset primary baseline + allocation increments (perceived = actual).
  const genreAlloc = a.allocation.genre
  const genreExperience = {} as GenreExperience
  for (const d of DISCIPLINE_ORDER) {
    const rec = {} as Record<Genre, { actual: number; perceived: number }>
    for (const g of GENRE_ORDER) {
      const baseline = d === primary ? preset.genreBaseline[g] ?? 0 : 0
      const inc = genreAlloc?.[d]?.[g] ?? 0
      const v = clamp(iround(baseline + Math.max(0, inc)), 0, 100)
      rec[g] = { actual: v, perceived: v }
    }
    genreExperience[d] = rec
  }

  // 7. Ceilings from the chosen tier (primary from the tier band; others lower), floored
  //    at the current actual — reuses the authored ceiling curve.
  const tierRange = AUTHORED_TIER_RANGE[a.potentialTier]
  const ceilingOVRTarget = s.uniform(tierRange[0], tierRange[1])
  const ceilings = {} as Ceilings
  for (const d of DISCIPLINE_ORDER) {
    const target = d === primary ? ceilingOVRTarget : Math.max(TUNING.GEN_WEAK_MEAN, ceilingOVRTarget - 20)
    ceilings[d] = buildAuthoredDisciplineCeilings(d, skills[d], target, undefined, s)
  }

  // 8. Dev rates (deterministic), workEthic (chosen), fame (from preset).
  const devRate = {} as DevRates
  for (const d of DISCIPLINE_ORDER) {
    devRate[d] = clamp(s.uniform(TUNING.DEV_RATE_MIN, TUNING.DEV_RATE_MAX), TUNING.DEV_RATE_MIN, TUNING.DEV_RATE_MAX)
  }
  const workHistory = {} as WorkHistory
  for (const d of DISCIPLINE_ORDER) workHistory[d] = 0

  const t = withResearchFoundation({
    id,
    name: a.name,
    role: a.role,
    age: clamp(iround(a.age), 18, 70),
    actual: { ...a.actual },
    perceived: { ...a.actual },
    fame: clamp(preset.fame, 0, 100),
    salary: 0,
    authored: true,
    skills,
    ceilings,
    devRate,
    workEthic: clamp(iround(a.workEthic), 1, 99),
    genreExperience,
    workHistory,
    skill: 0,
  })
  t.skill = roleOVR(t, primary)
  t.salary = salaryCurve(t)
  return t
}

// Preview a Balanced-Career talent WITHOUT mutating state (live OVR/salary/contract).
export function previewBalancedTalent(input: BalancedTalentInput, seed: string): Talent {
  return constructBalancedTalent(input, 'authored-preview', seed)
}

function applyCreateBalancedTalent(state: GameState, action: Action & { kind: 'createBalancedTalent' }): GameState {
  const a = action.talent
  if (typeof a.name !== 'string' || a.name.trim() === '') {
    throw new Error('applyActions: createBalancedTalent requires a non-empty name')
  }
  if (!CREATIVE_ROLES.includes(a.role)) {
    throw new Error(`applyActions: createBalancedTalent role "${a.role}" is not a valid CreativeRole`)
  }
  if (!Number.isFinite(a.age) || a.age < 18 || a.age > 70) {
    throw new Error(`applyActions: createBalancedTalent age ${a.age} out of range [18, 70]`)
  }
  if (!Number.isFinite(a.workEthic) || a.workEthic < 1 || a.workEthic > 99) {
    throw new Error(`applyActions: createBalancedTalent workEthic ${a.workEthic} out of range [1, 99]`)
  }
  if (!POTENTIAL_TIERS.includes(a.potentialTier)) {
    throw new Error(`applyActions: createBalancedTalent potentialTier "${a.potentialTier}" is not valid`)
  }
  findArchetype(a.presetId) // throws on unknown preset
  // Validate the specialization allocation: non-negative finite integers, total ≤ budget.
  const sk = a.allocation.skills
  if (sk) {
    for (const d of DISCIPLINE_ORDER) {
      const incs = sk[d]
      if (incs === undefined) continue
      if (!Array.isArray(incs) || incs.length !== 6) {
        throw new Error(`applyActions: createBalancedTalent allocation.skills.${d} must be 6 values`)
      }
      for (const v of incs) {
        if (!Number.isFinite(v) || v < 0 || !Number.isInteger(v)) {
          throw new Error(`applyActions: createBalancedTalent allocation.skills.${d} must be non-negative integers`)
        }
      }
    }
  }
  const ge = a.allocation.genre
  if (ge) {
    for (const d of DISCIPLINE_ORDER) {
      const row = ge[d]
      if (row === undefined) continue
      for (const g of GENRE_ORDER) {
        const v = row[g]
        if (v === undefined) continue
        if (!Number.isFinite(v) || v < 0 || !Number.isInteger(v)) {
          throw new Error(`applyActions: createBalancedTalent allocation.genre.${d}.${g} must be a non-negative integer`)
        }
      }
    }
  }
  const total = balancedAllocationTotal(a)
  if (total > TUNING.BALANCED_CREATOR_SPECIALIZATION_POINTS) {
    throw new Error(
      `applyActions: createBalancedTalent allocation ${total} exceeds ${TUNING.BALANCED_CREATOR_SPECIALIZATION_POINTS} specialization points`,
    )
  }
  const id = authoredTalentId(state.talent)
  const talent = constructBalancedTalent(a, id, state.seed)
  return withCreatedTalent(state, talent)
}

// ── D-11 foundStudio — close the founding draft ──────────────────────────────
// Valid only during a founding draft with every required-discipline minimum met.
function applyFoundStudio(state: GameState, _action: Action & { kind: 'foundStudio' }): GameState {
  if (state.founding === null) {
    throw new Error('applyActions: foundStudio rejected — no founding draft is open (D-11.2)')
  }
  if (!foundingMinimumsMet(state)) {
    const gaps = foundingGaps(state)
    throw new Error(
      `applyActions: foundStudio rejected — required roster incomplete (missing actors:${gaps.actor} directors:${gaps.director} writers:${gaps.writer} craft:${gaps.craft}) (D-11.2)`,
    )
  }
  // P08A: the founding fact — a LANDMARK, recorded exactly once at the week the
  // draft closes. Founding opens the engaged economy (beginFounding), so the
  // recording gate is on; a migrated save that was founded before its recording
  // boundary receives no row (honest absence, never a reconstructed past).
  const week = state.market.tick
  const studioHistory = studioHistoryRecording(state)
    ? appendStudioHistory(
        state.studioHistory,
        [historyDraft({ week, kind: 'studioFounded', subjects: studioSubject() })],
        week,
      )
    : state.studioHistory
  return openTalentIntake({ ...state, founding: null, studioHistory })
}

// ── Production Operations V1 actions ────────────────────────────────────────
function applyActivateStudioOperations(
  state: GameState,
  _action: Action & { kind: 'activateStudioOperations' },
  writingContext: LiveWritingContext,
): GameState {
  // Activation changes construction authority from legacy-empty to the one
  // managed parcel registry plus a managed (empty) placement root. Validate the
  // complete pre-transition boundary first so a forged legacy capex row, cash
  // divergence, or malformed sibling workflow cannot be laundered into an
  // apparently vacant managed state.
  assertLiveStudioPlacementInvariants(state, undefined, writingContext)
  if (state.operations.mode !== 'legacy') {
    throw new Error('applyActions: activateStudioOperations rejected — studio operations are already managed')
  }
  if (state.operations.facilities.length !== 0 || state.operations.workflows.length !== 0) {
    throw new Error(
      'applyActions: activateStudioOperations rejected — legacy operations state is not an empty slate',
    )
  }
  if (
    state.construction.mode !== 'legacy' ||
    state.construction.parcels.length !== 0 ||
    state.construction.projects.length !== 0
  ) {
    throw new Error(
      'applyActions: activateStudioOperations rejected — legacy construction state is not an empty slate',
    )
  }
  if (state.placement.mode !== 'legacy' || state.placement.facilities.length !== 0) {
    throw new Error(
      'applyActions: activateStudioOperations rejected — legacy placement state is not an empty slate',
    )
  }
  if (!economyEngaged(state)) {
    throw new Error(
      'applyActions: activateStudioOperations rejected — the studio economy is not engaged',
    )
  }
  if (state.founding !== null) {
    throw new Error(
      'applyActions: activateStudioOperations rejected — the studio is still in its founding draft',
    )
  }
  if (state.studio.activeProductions.length !== 0) {
    throw new Error(
      'applyActions: activateStudioOperations rejected — the active production slate is not empty',
    )
  }
  if (state.sets.length !== 0 || state.nextSetId !== 0) {
    throw new Error(
      'applyActions: activateStudioOperations rejected — legacy set state is not an empty slate',
    )
  }
  // P09 §16/§17: the founding plant is whatever the PROPERTY provides — the five
  // founding facilities on the endowed lot (byte-identical to every prior
  // activation), NOTHING on the bare lot. The regime is read from the persisted
  // root, never inferred from the building count.
  const bareLot = state.foundingRegime === 'bare-lot'
  return {
    ...state,
    operations: initialManagedStudioOperations(foundingFacilitiesOf(state.property)),
    // The V12 managed construction root is the frozen shape (its one registry row
    // holds no project and no ground); placement owns every build on both lots.
    construction: initialManagedStudioConstruction(),
    placement: initialManagedStudioPlacement(),
    // C2a-M1 (charter §3.1): the founding endowment — TWO generic house sets,
    // one mounted on each founding soundstage. Minted HERE alongside
    // INITIAL_STUDIO_FACILITIES and synthesized identically by `migrateToV14`
    // for managed-mode saves, so an activated studio and a migrated one are the
    // same studio. Ordinals 0 and 1 are consumed and never handed out again.
    // P09: a bare lot has no founding soundstage to mount a house set on, so it
    // starts with NO sets and ordinal 0 unspent — nothing hidden is minted.
    sets: bareLot ? [] : endowedHouseSets(),
    nextSetId: bareLot ? 0 : ENDOWED_NEXT_SET_ID,
  }
}

// ── Placement Core V12 actions ──────────────────────────────────────────────
//
// THE BOUNDARY, stated once because it is easy to get wrong: `queryPlacement`
// REPORTS illegality (a preview must never explode), and the pure
// `commitPlacement` helper returns the caller's state BY REFERENCE when the quote
// is not ok (a refused build is provably byte-neutral). The ACTION layer is
// different: like every other action in this file it THROWS on an illegal
// command, because an action is an assertion that the command was legal. The two
// are reconciled here — the action asks the same single query, throws with the
// quote's `primary` code when it is not ok, and otherwise delegates the mutation
// to the one commit implementation.
function rejectIllegalPlacement(
  state: GameState,
  actionName: string,
  request: PlacementRequest,
  writingContext: LiveWritingContext,
): GameState {
  // Reject malformed/stale state before deriving any transition, so a forged
  // capex row, cash divergence, or mismatched facility set cannot be laundered
  // into an apparently legal placement.
  assertLiveStudioPlacementInvariants(state, undefined, writingContext)
  if (!placementRegimeReady(state)) {
    throw new Error(
      `applyActions: ${actionName} rejected — placement requires managed operations, a founded studio, and an engaged economy`,
    )
  }
  const quote = queryPlacement(state, request)
  if (!quote.ok) {
    // The D-12 solvency gate keeps its exact player-facing reason; every domain
    // rejection reports its code and the full ordered rejection set.
    const affordability = canAfford(state, quote.cost)
    const detail =
      quote.primary === 'insufficientFunds' && !affordability.ok
        ? `${affordability.reason} (D-12 solvency gate)`
        : `${String(quote.primary)} (${quote.rejections.join(', ')})`
    throw new Error(`applyActions: ${actionName} rejected — ${detail}`)
  }
  const next = commitPlacement(state, request)
  if (next === state) {
    throw new Error(
      `applyActions: ${actionName} rejected — the commit refused a placement its own query accepted`,
    )
  }
  return withFacilityHistoryRow(next, 'facilityCommitted', next.placement.facilities[next.placement.facilities.length - 1]!)
}

/**
 * P09-REQ-040 / P08-R2: the exact construction/facility milestones P08 history records —
 * commit (Construction started), demolition, move — appended at the ONE mutation site of
 * each, gated by the same recording law every other row obeys (a migrated save that was
 * never engaged records nothing; nothing is reconstructed). Completion rows are stamped
 * by the tick that opens the building. Exact placement identity, never a name lookup.
 */
function withFacilityHistoryRow(
  state: GameState,
  kind: 'facilityCommitted' | 'facilityDemolished' | 'facilityMoved',
  placed: PlacedFacility,
): GameState {
  if (!studioHistoryRecording(state)) return state
  const week = state.market.tick
  return {
    ...state,
    studioHistory: appendStudioHistory(
      state.studioHistory,
      [
        historyDraft({
          week,
          kind,
          subjects: facilitySubject(placed.id, placed.facilityId),
          placementId: placed.id,
          facilityId: placed.facilityId,
          blueprintId: placed.blueprintId,
          name: blueprintById(placed.blueprintId)?.name ?? placed.blueprintId,
        }),
      ],
      week,
    ),
  }
}

function applyPlaceFacility(
  state: GameState,
  action: Action & { kind: 'placeFacility' },
  writingContext: LiveWritingContext,
): GameState {
  return rejectIllegalPlacement(state, 'placeFacility', action.placement, writingContext)
}

/**
 * P13B-S6 — the two cancellation verbs, in the shape every destructive placement
 * verb already has: validate the whole state FIRST so a forged ledger cannot
 * launder an apparently lawful refund, then ask the ONE quote authority, then
 * apply — and abort loudly if the pure helper disagrees with the quote that just
 * passed. The thrown message carries the quote's own player sentence, because a
 * second copy of that sentence is a second chance to lie.
 */
function applyCancellation(
  state: GameState,
  action: Action & { kind: 'cancelInstallation' | 'cancelAdoption' },
  writingContext: LiveWritingContext,
): GameState {
  assertLiveStudioPlacementInvariants(state, undefined, writingContext)
  const target = action.kind === 'cancelInstallation'
    ? { projectId: action.projectId }
    : { adoptionId: action.adoptionId }
  const quote = cancellationQuote(state, target)
  if (!quote.ok) throw new Error(`applyActions: ${action.kind} rejected — ${quote.refusal ?? 'refused'}`)
  const next = action.kind === 'cancelInstallation'
    ? cancelInstallation(state, action.projectId)
    : cancelAdoption(state, action.adoptionId)
  if (next === state) {
    throw new Error(`applyActions: ${action.kind} rejected — the helper refused a cancellation its own quote accepted`)
  }
  return next
}

/**
 * C1-M3a — the shared action-layer discipline for the two destructive verbs.
 *
 * Identical in shape to `rejectIllegalPlacement`: validate the whole state FIRST,
 * so a forged ledger or facility set cannot be laundered into an apparently legal
 * demolition; then ask the one refusal authority; then apply, and abort loudly if
 * the pure helper disagrees with the probe that just passed.
 *
 * The thrown message names the refusal CODE. The structured refusal is what the
 * UI should render (C1-M3b) — it reaches it through the exported probes, not by
 * parsing this string.
 */
function rejectRefusedMutation(
  state: GameState,
  actionName: string,
  refusal: PlacementMutationRefusal | null,
  apply: (state: GameState) => GameState,
  writingContext: LiveWritingContext,
): GameState {
  assertLiveStudioPlacementInvariants(state, undefined, writingContext)
  if (refusal !== null) {
    const detail =
      refusal.code === 'facilityEngaged'
        ? `${refusal.code} — "${refusal.facilityId}" is held by ${String(refusal.holders.length)} active engagement(s): ${refusal.holders
            .map((holder: FacilityEngagement) => `${holder.kind}:${holder.holderId}`)
            .join(', ')}`
        : refusal.code === 'illegalDestination'
          ? `${refusal.code} — ${String(refusal.quote.primary)} (${refusal.quote.rejections.join(', ')})`
          : refusal.code
    throw new Error(`applyActions: ${actionName} rejected — ${detail}`)
  }
  const next = apply(state)
  if (next === state) {
    throw new Error(
      `applyActions: ${actionName} rejected — the helper refused a mutation its own probe accepted`,
    )
  }
  return next
}

function applyMoveFacility(
  state: GameState,
  action: Action & { kind: 'moveFacility' },
  writingContext: LiveWritingContext,
): GameState {
  const next = rejectRefusedMutation(
    state,
    'moveFacility',
    facilityMoveRefusal(state, action.move),
    (current) => moveFacility(current, action.move), writingContext,
  )
  const moved = next.placement.facilities.find((placed) => placed.id === action.move.placementId)
  return moved === undefined ? next : withFacilityHistoryRow(next, 'facilityMoved', moved)
}

function applyDemolishFacility(
  state: GameState,
  action: Action & { kind: 'demolishFacility' },
  writingContext: LiveWritingContext,
): GameState {
  const demolished = state.placement.facilities.find((placed) => placed.id === action.demolition.placementId)
  const next = rejectRefusedMutation(
    state,
    'demolishFacility',
    facilityDemolitionRefusal(state, action.demolition),
    (current) => demolishFacility(current, action.demolition), writingContext,
  )
  return demolished === undefined ? next : withFacilityHistoryRow(next, 'facilityDemolished', demolished)
}

// The retained V11 action, now an ALIAS: it commits the Annex blueprint at the
// legacy expansion parcel's origin. There is exactly one Annex law in V12 and one
// implementation of it; this action is the shortcut a surface that already knows
// where the Annex goes can keep calling.
function applyStartDevelopmentCastingAnnex(
  state: GameState,
  _action: Action & { kind: 'startDevelopmentCastingAnnex' },
  writingContext: LiveWritingContext,
): GameState {
  const identityCollision = annexCanonicalProductionIdCollision(state)
  if (identityCollision !== null) {
    throw new Error(
      `applyActions: startDevelopmentCastingAnnex rejected — canonical Annex id ${JSON.stringify(identityCollision)} is already reserved by persisted production history`,
    )
  }
  return rejectIllegalPlacement(
    state,
    'startDevelopmentCastingAnnex',
    legacyAnnexPlacementRequest(propertyOf(state)), writingContext,
  )
}

// ── C2a-M2 — the three Set verbs (charter §3.1) ─────────────────────────────
//
// Identical in shape to the placement verbs: validate the state FIRST so a forged
// ledger cannot launder an apparently legal build, then ask the ONE refusal
// authority, then apply — and abort loudly if the pure helper disagrees with the
// probe that just passed.
//
// The thrown message carries the refusal's own PLAYER SENTENCE, not a code. A set
// refusal is a thing a producer would say out loud ("Stage 7 already has the
// Graveyard on it — strike it first"), and it is the same sentence a surface
// renders, because a second copy of that sentence is a second chance to lie.
function rejectRefusedSetVerb(
  state: GameState,
  actionName: string,
  copy: SetRefusalCopy | null,
  apply: (state: GameState) => GameState,
  writingContext: LiveWritingContext,
): GameState {
  assertLiveStudioPlacementInvariants(state, undefined, writingContext)
  assertSetsInvariants(state)
  if (copy !== null) {
    throw new Error(`applyActions: ${actionName} rejected — ${copy.reason} ${copy.remedy}`)
  }
  const next = apply(state)
  if (next === state) {
    throw new Error(
      `applyActions: ${actionName} rejected — the helper refused a set verb its own probe accepted`,
    )
  }
  assertSetsInvariants(next)
  return next
}

function applyCommissionSet(
  state: GameState,
  action: Action & { kind: 'commissionSet' },
  writingContext: LiveWritingContext,
): GameState {
  // The SOLVENCY gate, not a bare cash comparison: a set is capital spending and
  // goes through the same D-12 gate every other capital verb does.
  const refusal = commissionSetRefusal(
    state,
    action.commission,
    (cost) => canAfford(state, cost).ok,
  )
  const stage = state.operations.facilities.find(
    (facility) => facility.id === action.commission.stageFacilityId,
  )
  return rejectRefusedSetVerb(
    state,
    'commissionSet',
    refusal === null
      ? null
      : setCommissionRefusalCopy(refusal, {
          ...(stage === undefined ? {} : { stageName: stage.name }),
        }),
    (current) => commissionSet(current, action.commission), writingContext,
  )
}

function applyRepairSet(state: GameState, action: Action & { kind: 'repairSet' }, writingContext: LiveWritingContext): GameState {
  const refusal = repairSetRefusal(state, action.setId, (cost) => canAfford(state, cost).ok)
  const set = setById(state.sets, action.setId)
  return rejectRefusedSetVerb(
    state,
    'repairSet',
    refusal === null
      ? null
      : setRepairRefusalCopy(refusal, { ...(set === null ? {} : { setName: set.name }) }),
    (current) => repairSet(current, action.setId), writingContext,
  )
}

function applyStrikeSet(state: GameState, action: Action & { kind: 'strikeSet' }, writingContext: LiveWritingContext): GameState {
  const refusal = strikeSetRefusal(state, action.setId)
  const set = setById(state.sets, action.setId)
  return rejectRefusedSetVerb(
    state,
    'strikeSet',
    refusal === null
      ? null
      : setStrikeRefusalCopy(refusal, { ...(set === null ? {} : { setName: set.name }) }),
    (current) => {
      // A struck set is PERMANENT history: the stage is clear, the studio has its
      // money back, and the record of what stood there survives the strike.
      const events = studioEventSinkFor(current)
      const next = strikeSet(current, action.setId, events)
      if (next === current) return current
      return {
        ...next,
        studioEvents: commitStudioEvents(next.studioEvents, events, next.market.tick),
      }
    }, writingContext,
  )
}

function requireActiveProductionForOperations(
  state: GameState,
  productionId: string,
  actionName: string,
): Production {
  const production = buyerOperatedProductions(state).find((candidate) => candidate.id === productionId)
  if (production === undefined) {
    throw new Error(
      `applyActions: ${actionName} references productionId "${productionId}" not in activeProductions`,
    )
  }
  return production
}

// ── C2a-M1 — the studioEvents gate on the ACTION path (charter §5) ──────────
// The same gate `tick` applies, in the same words: a studio with no managed
// operations has no studio history, so a legacy or headless caller collects a
// sink that keeps nothing. Action rows are stamped with `market.tick`, the week
// the command was actually given.
function studioEventSinkFor(state: GameState): StudioEventSink {
  return state.operations.mode === 'managed'
    ? new StudioEventSink(state.market.tick, true)
    : disabledStudioEventSink()
}

// ── THE THREE FRONT DOORS (charter §3.3) ────────────────────────────────────
//
// C2a-M4. "When capacity is unavailable: QUEUE, DON'T MAGICALLY FORBID" (owner
// law 2). Greenlight-on-dev-slot, commission (pool AND original), and casting
// start stop being refusals and become ADMISSIONS: the intent joins
// `state.productionQueue` with its full payload, its ordinal and the week it
// started waiting, and it is committed later — by the inserted tick step — the
// week a slot is actually free.
//
// WHAT IS QUEUED AND WHAT IS STILL REFUSED. Exactly one refusal converts: the
// NAMED `QueueableCapacityRefusal` the three allocators throw when the shared
// Development & Casting slot is gone. An unknown concept, an uncontracted writer,
// a busy writer, an ineligible slate, an unaffordable picture — every one of those
// still throws at the door, because waiting cannot fix any of them, and a queue
// that swallows illegal intents is a queue that lies about what will happen.
//
// NOTHING IS HELD WHILE QUEUED. The commit closure runs first and is discarded
// whole on refusal: no cash moved, no talent locked, no concept minted, no
// ordinal burned, no reservation written. That is only true because every one of
// these functions is pure — the state that comes back is the state that went in.

/** Append an admitted intent and record the Tier-W row that says so. */
function admitToQueue(
  state: GameState,
  queue: readonly ProductionQueueEntry[],
): GameState {
  const admitted = queue[queue.length - 1]!
  const events = studioEventSinkFor(state)
  events.append({
    kind: 'queueAdmitted',
    entryKind: admitted.kind,
    ordinal: admitted.ordinal,
  })
  return {
    ...state,
    productionQueue: queue,
    studioEvents: commitStudioEvents(state.studioEvents, events, state.market.tick),
  }
}

/**
 * Commit the verb, or — if and only if the shared slot is what stopped it — admit
 * it to the queue.
 *
 * `allowQueue` is FALSE on the dequeue path: the queue's own commit must let a
 * capacity refusal propagate, or an intent that cannot start yet would clone
 * itself onto the back of the queue it is already at the head of.
 */
function admitOrQueue(
  state: GameState,
  commit: () => GameState,
  enqueue: (queue: readonly ProductionQueueEntry[]) => readonly ProductionQueueEntry[],
  allowQueue = true,
): GameState {
  try {
    return commit()
  } catch (error) {
    if (
      !allowQueue ||
      !(error instanceof QueueableCapacityRefusal) ||
      !queueingActive(state.operations)
    ) {
      throw error
    }
    return admitToQueue(state, enqueue(state.productionQueue))
  }
}

/**
 * CANCEL A QUEUED INTENT (§3.3's `cancel-queued-intent` remedy).
 *
 * The one queue verb the player owns. A queued intent holds nothing — no slot,
 * no cash, no talent, no minted concept — so taking it out of the line releases
 * nothing and refunds nothing; it simply stops waiting. Recorded as a Tier-W
 * `queueIntentExpired` row with the studio itself as the stated reason, because
 * the log's job is to say why something left the queue, and "we changed our
 * minds" is a reason.
 */
function applyCancelQueuedIntent(
  state: GameState,
  action: Action & { kind: 'cancelQueuedIntent' },
): GameState {
  const entry = state.productionQueue.find((candidate) => candidate.ordinal === action.ordinal)
  if (entry === undefined) {
    throw new Error(
      `applyActions: cancelQueuedIntent references ordinal ${String(action.ordinal)}, which is not in the queue`,
    )
  }
  const events = studioEventSinkFor(state)
  // Captured BEFORE removeQueueEntry below — the subject still exists to be
  // named at this point, and won't after.
  const subjectId = queueEntrySubjectId(entry)
  events.append({
    kind: 'queueIntentExpired',
    entryKind: entry.kind,
    ordinal: entry.ordinal,
    reason: 'the studio withdrew the request before it reached the front of the queue',
    subjectId,
  })
  return {
    ...state,
    productionQueue: removeQueueEntry(state.productionQueue, entry.ordinal),
    studioEvents: commitStudioEvents(state.studioEvents, events, state.market.tick),
  }
}

/** What one dequeue attempt did: it started, it is still waiting, or it expired. */
export type QueuedIntentOutcome =
  | { outcome: 'granted'; state: GameState }
  | { outcome: 'waiting' }
  | { outcome: 'expired'; reason: string }

/**
 * THE DEQUEUE COMMIT (§3.3) — the same verb, asked again.
 *
 * Revalidation is not a second copy of the front door's legality rules; it is the
 * front door's own commit, run against the state of THIS week. Whatever the
 * engine refuses, the intent expires on, and the engine's own sentence becomes
 * the `queueIntentExpired` row's stated reason. There is exactly one
 * implementation of every one of these verbs, which is the only way a queued
 * picture and a played picture can be the same picture.
 *
 * `week` is the week that has ARRIVED — the advance is already past this week's
 * script and casting completions, so an intent granted here is stamped with the
 * week the player will see it start in, not the week it was still waiting.
 */
export function commitQueuedIntent(
  state: GameState,
  entry: ProductionQueueEntry,
  week: number,
  events: StudioEventSink,
  writingContext: LiveWritingContext = prepareLiveWritingContext(state),
  queuedCarriedValidation?:QueuedCarriedValidation,
): QueuedIntentOutcome {
  try {
    switch (entry.kind) {
      case 'commissionScript':
        return {
          outcome: 'granted',
          state: applyCommissionScript(
            state,
            { kind: 'commissionScript', project: entry.payload }, writingContext,
            week,
            false,
            queuedCarriedValidation,
          ),
        }
      case 'commissionOriginalScreenplay':
        return {
          outcome: 'granted',
          state: applyCommissionOriginalScreenplay(
            state,
            { kind: 'commissionOriginalScreenplay', screenplay: entry.payload }, writingContext,
            week,
            false,
            queuedCarriedValidation,
          ),
        }
      case 'startCastingSession':
        return {
          outcome: 'granted',
          state: applyStartCastingSession(
            state,
            { kind: 'startCastingSession', session: entry.payload }, writingContext,
            week,
            false,
            queuedCarriedValidation,
          ),
        }
      case 'greenlightScriptProject':
        return {
          outcome: 'granted',
          state: applyGreenlightScriptProject(
            state,
            { kind: 'greenlightScriptProject', production: entry.payload }, writingContext,
            week,
            false,
            events,
            queuedCarriedValidation,
          ),
        }
    }
  } catch (error) {
    if (error instanceof QueueableCapacityRefusal) return { outcome: 'waiting' }
    return {
      outcome: 'expired',
      reason: error instanceof Error ? error.message : String(error),
    }
  }
}

function applyAssignShootingDirector(
  state: GameState,
  action: Action & { kind: 'assignShootingDirector' },
): GameState {
  const production = requireActiveProductionForOperations(
    state,
    action.productionId,
    'assignShootingDirector',
  )
  const operations = assignShootingDirector(buyerOperationsForAllWork(state), production, action.directorId)
  // P05A W1 — DUE-AT-CALL SETTLEMENT. `calledWeek` is the stage-acquisition week,
  // and the Director call can happen after this week's arrival step has already
  // run, so the derived trip may be due the instant the blocker is created. That
  // arrival is not a player choice at this boundary any more than at the tick
  // boundary: the same transaction settles it — same transition, same single
  // `sceneryArrived` row — instead of exposing a one-week acknowledgment click.
  // Only this action's own production is examined; every other workflow belongs
  // to the tick's next-boundary step.
  const intermediate = withBuyerOperations(state, operations)
  const events = studioEventSinkFor(state)
  const settled = arriveDueScenery(
    operations,
    (workflow) =>
      workflow.productionId === action.productionId &&
      sceneryLoadInDecision(intermediate, workflow, state.market.tick).kind === 'arrived-pending',
    events,
  )
  if (settled === operations) return publishBuyerOperationsAction(state,intermediate)
  return publishBuyerOperationsAction(state,{
    ...withBuyerOperations(state,settled),
    studioEvents: commitStudioEvents(state.studioEvents, events, state.market.tick),
  })
}

function applyClearSceneryLoadIn(
  state: GameState,
  action: Action & { kind: 'clearSceneryLoadIn' },
): GameState {
  requireActiveProductionForOperations(state, action.productionId, 'clearSceneryLoadIn')
  // P05A W1 — MANUAL CLEAR IS THE GRANDFATHER'S CLICK AND NOBODY ELSE'S.
  //
  // The one classifier in `sceneryLoadIn.ts` owns legality here. A current
  // derived trip is never manually clearable: in transit it is refused as
  // before; already due, the engine settles it itself (Director-call
  // transaction or the next tick boundary) and an acknowledgment would mint a
  // duplicate decision for a non-choice. A workflow whose provenance cannot be
  // derived (absent bindings, malformed flag, missing body) is refused too —
  // fail closed, never guessed. Only the explicitly grandfathered picture
  // (`requiresSetBinding === false`, minted by the V14 migration) keeps the
  // click it has always had.
  const inFlight = buyerOperationsForAllWork(state).workflows.find(
    (workflow) => workflow.productionId === action.productionId,
  )
  if (inFlight !== undefined) {
    const decision = sceneryLoadInDecision(state, inFlight, state.market.tick)
    if (decision.kind === 'in-transit') {
      throw new Error(
        `applyActions: clearSceneryLoadIn rejected — productionId "${action.productionId}" scenery is still in transit (${String(decision.loadIn.weeksRemaining)} week(s) out)`,
      )
    }
    if (decision.kind === 'arrived-pending') {
      throw new Error(
        `applyActions: clearSceneryLoadIn rejected — productionId "${action.productionId}" scenery has already arrived; the engine settles the load-in and no acknowledgment is required`,
      )
    }
    if (decision.kind === 'withheld') {
      throw new Error(
        `applyActions: clearSceneryLoadIn rejected — productionId "${action.productionId}" load-in provenance is withheld (${decision.reason}); manual clear is reserved for explicitly grandfathered pictures`,
      )
    }
  }
  const events = studioEventSinkFor(state)
  return publishBuyerOperationsAction(state,{
    ...withBuyerOperations(state,clearSceneryLoadIn(buyerOperationsForAllWork(state), action.productionId, events)),
    studioEvents: commitStudioEvents(state.studioEvents, events, state.market.tick),
  })
}

function applyScheduleShootingTake(
  state: GameState,
  action: Action & { kind: 'scheduleShootingTake' },
): GameState {
  requireActiveProductionForOperations(state, action.productionId, 'scheduleShootingTake')
  return publishBuyerOperationsAction(state,withBuyerOperations(state,scheduleShootingTake(buyerOperationsForAllWork(state), action.productionId)))
}

// ── Script Projects V1 actions ───────────────────────────────────────────────
function assertCurrentScriptState(state: GameState, writingContext: LiveWritingContext, queuedCarriedValidation?:QueuedCarriedValidation): GameState {
  const carried=queuedCarriedValidation?queuedCarriedValidation(state):carriedProductionAuthority(state)
  assertScriptDevelopmentInvariants(state.scriptDevelopment, {
    studioId: state.hollywood?.playerStudioId,
    retirementWriting: liveRetirementWritingAuthority(state, writingContext),
    currentWeek: state.market.tick,
    concepts: [...state.concepts,...(carried?.concepts??[])],
    ...(carried===undefined?{}:{current49ProductionScripts:carried.productionScripts}),
    talent: state.talent,
    contracts: state.contracts,
    operations: state.operations,
    activeProductions: state.studio.activeProductions,
    releasedFilms: state.studio.releasedFilms,
  })
  assertCastingSessionsInvariants(state.castingSessions, {
    currentWeek: state.market.tick,
    operations: state.operations,
    scriptDevelopment: state.scriptDevelopment,
    talent: state.talent,
    professionAtWeek: (personId, week) => professionAtWeekIfKnown(state, personId, week),
  })
  return state
}

function applyActivateScriptDevelopment(
  state: GameState,
  _action: Action & { kind: 'activateScriptDevelopment' },
  writingContext: LiveWritingContext,
): GameState {
  if (state.scriptDevelopment.mode !== 'legacy') {
    throw new Error(
      'applyActions: activateScriptDevelopment rejected — screenplay development is already managed',
    )
  }
  if (state.scriptDevelopment.projects.length !== 0) {
    throw new Error(
      'applyActions: activateScriptDevelopment rejected — legacy screenplay state is not empty',
    )
  }
  if (state.operations.mode !== 'managed') {
    throw new Error(
      'applyActions: activateScriptDevelopment rejected — managed Studio Operations must be active first',
    )
  }
  if (!economyEngaged(state) || state.founding !== null) {
    throw new Error(
      'applyActions: activateScriptDevelopment rejected — the studio must be founded with its economy engaged',
    )
  }
  if (state.studio.activeProductions.length !== 0) {
    throw new Error(
      'applyActions: activateScriptDevelopment rejected — the active production slate is not empty',
    )
  }
  return assertCurrentScriptState({
    ...state,
    scriptDevelopment: initialManagedScriptDevelopment(),
  }, writingContext)
}

/**
 * The gates EVERY screenplay commission passes, pool or original. One list, so
 * "who may write, and when" cannot answer differently depending on which verb
 * the player used.
 */
function requireCommissionableWriter(
  state: GameState,
  writerId: string,
  verb: string,
): Talent {
  return requireCommissionableWriterFromFacts({
    foundingOpen: state.founding !== null,
    talent: state.talent,
    isCurrentlyContracted: (personId) => isContracted(state, personId),
    busyIds: () => busyTalentIds(state),
  }, writerId, verb)
}

/**
 * A paid draft must finish inside its writer's term. `completeDueScriptWork` runs at the
 * entry of the due week's advance, before that advance expires contracts, so
 * `dueWeek <= endWeekExclusive` is the exact bound; the rival commission in
 * `hollywoodTick.ts` already applies the same one. The ONE lawful exception is 880-B
 * retirement writing: a writer announced to retire at or after the term's end finishes
 * the draft under the retirement-writing authority once the contract has expired. That
 * announcement is either already recorded, or is the deterministic `hardBoundary` one
 * (careerLifecycle): a writer who reaches the hard age of their window by the term's end
 * is announced on that birthday, at the latest on the expiry week itself (880-B's
 * natural gap route). Every other draft that outlasted its contract used to pass here and
 * then strand the campaign on `active project … writer is not contracted` at the next
 * tick, action and save (stabilization 2026-10-22, L-01).
 */
function requireWriterTermCoversDraft(
  state: GameState,
  writerId: string,
  week: number,
  dueWeek: number,
  verb: string,
): void {
  // P17 Shape A (cameo contract §4): every writing interval [week, dueWeek) passes here, so this is the one place a
  // draft may not consume the writer's reserved guest week; an unrelated reserved week stays usable.
  if (reservedCameoTalentIds(state.cameos, week, dueWeek).has(writerId)) {
    throw new Error(`applyActions: ${verb} rejected — writer "${writerId}" holds a reserved guest appearance inside weeks ${week}–${dueWeek - 1}, which this writing would cover`)
  }
  const contract = activeContract(state, writerId, week)
  if (contract === undefined || dueWeek <= contract.endWeekExclusive) return
  const retirement = retirementRecordFor(state, writerId)
  if (retirement?.status === 'announced' && contract.endWeekExclusive <= retirement.effectiveWeek) return
  if (retirement === undefined && state.hollywood !== null) {
    const person = state.talent.find((candidate) => candidate.id === writerId)
    const row = state.talentProvenance.rows.find((candidate) => candidate.personId === writerId)
    const window = person === undefined ? null : retirementWindow(person.role)
    if (row !== undefined && window !== null && ageAt(row, week) < window.hard && ageAt(row, contract.endWeekExclusive) >= window.hard) return
  }
  throw new Error(
    `applyActions: ${verb} rejected — writer "${writerId}" is contracted through week ${String(contract.endWeekExclusive)}` +
      ` but this draft would be due at week ${String(dueWeek)}; renew the writer's contract where the market allows, or pick a writer whose term covers the draft`,
  )
}

/**
 * THE BLUEPRINT EVERY COMMISSION MINTS (charter §3.5 — ONE PRODUCTION PATH).
 *
 * A pool concept gets one too, on its FIRST commission, with a null ordinal and
 * no generated title: it was authored by the world, not written by this studio.
 * That is what makes the thirty founding premises genuinely "templates" and it is
 * what stops two kinds of production existing — every managed picture has beats,
 * and therefore every managed picture has set demand.
 */
function appendBlueprint(
  state: GameState,
  blueprint: MovieBlueprint,
  nextOrdinal: number,
): OriginalScreenplays {
  return {
    nextOrdinal,
    blueprints: [...state.originalScreenplays.blueprints, blueprint],
  }
}

function assertCurrentScreenplayState(state: GameState): GameState {
  assertMovieBlueprintInvariants(state.originalScreenplays, {
    currentWeek: state.market.tick,
    concepts: state.concepts,
    projects: state.scriptDevelopment.projects,
  })
  return state
}

function applyCommissionScript(
  state: GameState,
  action: Action & { kind: 'commissionScript' },
  writingContext: LiveWritingContext,
  week: number = state.market.tick,
  allowQueue = true,
  queuedCarriedValidation?:QueuedCarriedValidation,
): GameState {
  requireCommissionableWriter(state, action.project.writerId, 'commissionScript')
  // Adapting a premise the market already owns is the fast path, and it is the
  // C1 clock to the week (`00E`.9's bounded blast radius).
  const poolDraftWeeks = scriptDraftWeeks({
    origin: 'pool',
    officeTierAtMint: developmentOfficeTier(state),
    writerExperience: 0,
    writerCount: 1,
  })
  requireWriterTermCoversDraft(state, action.project.writerId, week, week + poolDraftWeeks, 'commissionScript')
  const projectId = nextScriptProjectId(state.scriptDevelopment)
  const concept = state.concepts.find((candidate) => candidate.id === action.project.conceptId)
  if (concept === undefined) {
    throw new Error(
      `applyActions: commissionScript references unknown concept "${action.project.conceptId}"`,
    )
  }
  if (
    allowQueue &&
    hasQueuedPoolCommissionForConcept(state.productionQueue, action.project.conceptId)
  ) {
    throw new Error(
      `applyActions: commissionScript rejected — concept "${action.project.conceptId}" already has a screenplay commission waiting in the production queue`,
    )
  }
  return admitOrQueue(
    state,
    () => {
      const scriptDevelopment = commissionScriptProject(
        state.scriptDevelopment,
        state.operations,
        action.project,
        week,
        new Set([...castingOccupiedFacilitySlots(state.castingSessions),...scriptOccupiedFacilitySlots({...state.scriptDevelopment,projects:buyerScriptDevelopment(state).projects.filter(p=>!state.scriptDevelopment.projects.some(own=>own.id===p.id))}),...televisionOccupiedFacilitySlots(state.television)]),
        poolDraftWeeks,
      )
      return assertCurrentScreenplayState(
        assertCurrentScriptState({
          ...state,
          scriptDevelopment,
          originalScreenplays: appendBlueprint(
            state,
            movieBlueprint({
              conceptId: concept.id,
              ordinal: null,
              mintedWeek: week,
              projectId,
              writerId: action.project.writerId,
              generatedTitle: null,
              genre: concept.genre,
              officeTierAtMint: developmentOfficeTier(state),
            }),
            state.originalScreenplays.nextOrdinal,
          ),
        }, writingContext, queuedCarriedValidation),
      )
    },
    (queue) => queueCommissionScript(queue, action.project, week),
    allowQueue,
  )
}

/**
 * COMMISSION AN ORIGINAL SCREENPLAY — the verb the whole milestone exists for
 * (charter §3.5). *A writer goes to work and eventually hands me a new movie.*
 *
 * THE MINT IS THE COMMIT. The concept, its identity, its latents, its working
 * title and its blueprint all come into existence here, in one action, at the
 * moment the Development & Casting slot is actually granted — and if the slot
 * cannot be granted, `commissionScriptProject` throws before any of it is
 * appended, so a refused commission burns no ordinal and orphans no concept.
 * That ordering is the whole cancellation story and it is why it needs no
 * abandon verb.
 *
 * THE IDENTITY IS RESERVED, not merely counted: the minted id is checked against
 * `persistedConceptIds`, which walks every root that holds a concept id, so an id
 * can never be re-minted onto a picture that already owns it (G17).
 */
function applyCommissionOriginalScreenplay(
  state: GameState,
  action: Action & { kind: 'commissionOriginalScreenplay' },
  writingContext: LiveWritingContext,
  week: number = state.market.tick,
  allowQueue = true,
  queuedCarriedValidation?:QueuedCarriedValidation,
): GameState {
  const payload = action.screenplay
  requireCommissionableWriter(state, payload.writerId, 'commissionOriginalScreenplay')
  if (!GENRE_ORDER.includes(payload.genre)) {
    throw new Error(
      `applyActions: commissionOriginalScreenplay rejected — "${payload.genre}" is not a genre this studio makes`,
    )
  }
  if (payload.promise.genre !== payload.genre) {
    throw new Error(
      'applyActions: commissionOriginalScreenplay rejected — the promise names a different genre than the screenplay',
    )
  }

  // ── THE QUEUE COMES BEFORE THE MINT (charter §3.3/§8.1) ───────────────────
  //
  // A queued original commission carries writer/genre/shape and NO conceptId,
  // because the mint IS the commit. Everything below this gate — the ordinal, the
  // concept id, the latents, the working title, the blueprint — comes into
  // existence only when the slot is actually granted, so an intent that waits and
  // then expires orphans no concept and burns no ordinal.
  if (allowQueue && queueingActive(state.operations) && !gateSlotAvailable(state)) {
    return admitToQueue(
      state,
      queueCommissionOriginalScreenplay(
        state.productionQueue,
        { writerId: payload.writerId, genre: payload.genre, shape: payload.shape, promise: payload.promise },
        week,
      ),
    )
  }

  const ordinal = state.originalScreenplays.nextOrdinal
  const conceptId = originalConceptId(ordinal)
  if (persistedConceptIds(state).has(conceptId)) {
    throw new Error(
      `applyActions: commissionOriginalScreenplay rejected — concept id "${conceptId}" is already in use`,
    )
  }
  const concept = mintOriginalConcept(state.seed, conceptId, payload.genre)
  const projectId = nextScriptProjectId(state.scriptDevelopment)
  const officeTierAtMint = developmentOfficeTier(state)
  const writer = requireTalent(state.talent, payload.writerId, 'commissionOriginalScreenplay')
  const draftWeeks = scriptDraftWeeks({
    origin: 'original',
    officeTierAtMint,
    writerExperience: writingPaceExperience([writer], payload.genre),
    writerCount: 1,
  })
  requireWriterTermCoversDraft(state, writer.id, week, week + draftWeeks, 'commissionOriginalScreenplay')

  // The EXISTING draft machinery, unchanged: it allocates the slot, marks the
  // writer busy, and refuses if either is impossible. Nothing below this line is
  // new production behaviour.
  const scriptDevelopment = commissionScriptProject(
    state.scriptDevelopment,
    state.operations,
    {
      conceptId,
      writerId: payload.writerId,
      shape: payload.shape,
      promise: payload.promise,
    },
    week,
    new Set([...castingOccupiedFacilitySlots(state.castingSessions),...scriptOccupiedFacilitySlots({...state.scriptDevelopment,projects:buyerScriptDevelopment(state).projects.filter(p=>!state.scriptDevelopment.projects.some(own=>own.id===p.id))}),...televisionOccupiedFacilitySlots(state.television)]),
    draftWeeks,
  )

  return assertCurrentScreenplayState(
    assertCurrentScriptState({
      ...state,
      // APPEND-ONLY, and world-shaped: eight fields, the same eight a worldgen
      // premise carries. Every studio-relative fact lives in the blueprint.
      concepts: [...state.concepts, concept],
      scriptDevelopment,
      originalScreenplays: appendBlueprint(
        state,
        movieBlueprint({
          conceptId,
          ordinal,
          mintedWeek: week,
          projectId,
          writerId: payload.writerId,
          generatedTitle: concept.title,
          genre: payload.genre,
          officeTierAtMint,
        }),
        ordinal + 1,
      ),
    }, writingContext, queuedCarriedValidation),
  )
}

/**
 * Put another writer on a screenplay in progress (`00E`.9's bounded pooling).
 * It buys time and touches nothing else — attribution, beats, latents and the
 * assessment are all out of its reach.
 */
function applyAssignScreenplayWriter(
  state: GameState,
  action: Action & { kind: 'assignScreenplayWriter' },
  writingContext: LiveWritingContext,
): GameState {
  const writer = requireCommissionableWriter(state, action.writerId, 'assignScreenplayWriter')
  const project = state.scriptDevelopment.projects.find(
    (candidate) => candidate.id === action.projectId,
  )
  if (project === undefined) {
    throw new Error(
      `applyActions: assignScreenplayWriter references unknown project "${action.projectId}"`,
    )
  }
  const blueprint = blueprintForConcept(state.originalScreenplays, project.conceptId)
  const concept = state.concepts.find((candidate) => candidate.id === project.conceptId)
  if (concept === undefined) {
    throw new Error(
      `applyActions: assignScreenplayWriter references unknown concept "${project.conceptId}"`,
    )
  }
  const pooled = [
    ...scriptProjectWriterIds(project)
      .map((id) => state.talent.find((person) => person.id === id))
      .filter((person): person is Talent => person !== undefined),
    writer,
  ]
  const draftWeeks = scriptDraftWeeks({
    origin: blueprint !== undefined && isOriginalScreenplay(blueprint) ? 'original' : 'pool',
    officeTierAtMint: blueprint?.officeTierAtMint ?? developmentOfficeTier(state),
    writerExperience: writingPaceExperience(pooled, concept.genre),
    writerCount: pooled.length,
  })
  // The pooled due week (`joinScreenplayWriterPool`) binds EVERY writer on the draft.
  const pooledDueWeek = Math.max(state.market.tick + 1, project.commissionedWeek + draftWeeks)
  for (const person of pooled) {
    requireWriterTermCoversDraft(state, person.id, state.market.tick, pooledDueWeek, 'assignScreenplayWriter')
  }
  return assertCurrentScriptState({
    ...state,
    scriptDevelopment: joinScreenplayWriterPool(
      state.scriptDevelopment,
      action.projectId,
      action.writerId,
      state.market.tick,
      draftWeeks,
    ),
  }, writingContext)
}

/**
 * RENAME — the player's title replaces the working one the studio's writers gave
 * it (charter §3.5).
 *
 * IT WRITES ONE FIELD. `FilmConcept.title` is the single stored display
 * authority and twenty-one live surfaces resolve it, so one write reaches all of
 * them and nothing has to be re-resolved.
 *
 * IDENTITY IS UNTOUCHED, BY THE SHAPE OF THE ACTION: it cannot name an id, a
 * project, an ordinal or a deterministic key, and the blueprint's
 * `generatedTitle` is immutable — a rename records the WEEK it happened beside
 * what the screenplay was originally called, and never overwrites it.
 *
 * TWO SURFACES KEEP THE OLD TITLE FOREVER, BY DESIGN — `TalentCareerEvent.
 * filmTitle` and `BroadcastItem.template`. A career record names the film as it
 * was called when the person made it, and a press clipping is a clipping. This is
 * stated here, in the contract, so a playtester who renames a released picture
 * and opens a talent profile reads a documented behaviour rather than filing a
 * bug. `tests/c2a-m3-rename.test.ts` asserts both stay frozen.
 */
function applyRenameScreenplay(
  state: GameState,
  action: Action & { kind: 'renameScreenplay' },
): GameState {
  const refusal = renameScreenplayRefusal(state.originalScreenplays, action.conceptId, action.title)
  if (refusal !== null) {
    throw new Error(`applyActions: renameScreenplay rejected — ${refusal.reason}`)
  }
  const title = normalizeScreenplayTitle(action.title)
  return assertCurrentScreenplayState({
    ...state,
    concepts: state.concepts.map((concept) =>
      concept.id === action.conceptId ? { ...concept, title } : concept,
    ),
    originalScreenplays: {
      ...state.originalScreenplays,
      blueprints: state.originalScreenplays.blueprints.map((blueprint) =>
        blueprint.conceptId === action.conceptId
          ? { ...blueprint, renamedWeek: state.market.tick }
          : blueprint,
      ),
    },
  })
}

function applyRequestScriptRewrite(
  state: GameState,
  action: Action & { kind: 'requestScriptRewrite' },
  writingContext: LiveWritingContext,
): GameState {
  if(continuedScriptOwner(state,action.projectId))return rewriteContinuedScript(state,action.projectId,writingContext)
  const project = state.scriptDevelopment.projects.find(
    (candidate) => candidate.id === action.projectId,
  )
  if (project === undefined) {
    throw new Error(
      `applyActions: requestScriptRewrite references unknown project "${action.projectId}"`,
    )
  }
  if (!isContracted(state, project.writerId)) {
    throw new Error(
      `applyActions: requestScriptRewrite rejected — writer "${project.writerId}" is not currently studio-contracted`,
    )
  }
  // P17 Shape A: a rewrite is due next week, so only a reserved guest week inside [week, week + 1) overlaps it.
  if (assignmentBlockedTalentIds(state, state.market.tick, state.market.tick + 1).has(project.writerId)) {
    throw new Error(
      `applyActions: requestScriptRewrite rejected — writer "${project.writerId}" already has an active assignment`,
    )
  }
  return assertCurrentScriptState({
    ...state,
    scriptDevelopment: requestScriptRewrite(
      state.scriptDevelopment,
      state.operations,
      action.projectId,
      state.market.tick,
      new Set([...castingOccupiedFacilitySlots(state.castingSessions),...scriptOccupiedFacilitySlots({...state.scriptDevelopment,projects:buyerScriptDevelopment(state).projects.filter(p=>!state.scriptDevelopment.projects.some(own=>own.id===p.id))}),...televisionOccupiedFacilitySlots(state.television)]),
    ),
  }, writingContext)
}

function applyAcceptScript(
  state: GameState,
  action: Action & { kind: 'acceptScript' },
  writingContext: LiveWritingContext,
): GameState {
  if(continuedScriptOwner(state,action.projectId))return acceptContinuedScript(state,action.projectId,writingContext)
  return assertCurrentScriptState({
    ...state,
    scriptDevelopment: acceptScriptProject(
      state.scriptDevelopment,
      action.projectId,
    ),
  }, writingContext)
}

function applyGreenlightScriptProject(
  state: GameState,
  action: Action & { kind: 'greenlightScriptProject' },
  writingContext: LiveWritingContext,
  week: number = state.market.tick,
  allowQueue = true,
  injectedEvents?: StudioEventSink,
  queuedCarriedValidation?:QueuedCarriedValidation,
): GameState {
  const project = buyerScriptDevelopment(state).projects.find(
    (candidate) => candidate.id === action.production.projectId,
  )
  if (project === undefined) {
    throw new Error(
      `applyActions: greenlightScriptProject references unknown project "${action.production.projectId}"`,
    )
  }
  // P04A.3 (Owner ruling §8) — THE WRITER'S CONTRACT DOES NOT GATE A GREENLIGHT.
  //
  // This gate used to throw when the credited writer was out of contract. That
  // contradicted the accepted law that a finished screenplay's writer holds a
  // permanent CREDIT, not an active assignment: greenlighting a completed
  // screenplay engages nobody's writing time, so there is nothing for a current
  // contract to authorise.
  //
  // Removing it here is not merely a relaxation, it is what keeps the surfaces
  // HONEST. `writerBlockers(..., 'package')` now publishes no writer blocker, so
  // leaving this throw in place would have meant the Casting board offering a
  // greenlight the engine then refused — a rejection with no warning anywhere,
  // which is the same shape as the P04A.1 deadlock this checkpoint exists to
  // clear. The projection and the engine agree again.
  //
  // Writing WORK is untouched: `requireCommissionableWriter` (commission) and
  // `applyRequestScriptRewrite` (rewrite) both still require a current contract
  // AND an idle writer, because those spend real studio-contracted time. So does
  // every non-writer seat — director, cast and craft keep D-11.12 eligibility and
  // the D-11.10 one-film fee in `applyGreenlight`.
  if (
    allowQueue &&
    hasQueuedGreenlightScriptProject(state.productionQueue, action.production.projectId)
  ) {
    throw new Error(
      `applyActions: greenlightScriptProject rejected — screenplay project "${action.production.projectId}" already has a greenlight waiting in the production queue`,
    )
  }
  // P17: a continuation request is quoted against THIS week's grant, and a featured booking against this week's quote,
  // so either starts now or refuses; it never waits in the queue, whose frozen payload leaf carries no P17 field.
  const namedPackage = state.namedParts?.some(row => row.projectId === project.id && row.decision?.kind !== 'omit') === true
  const continuationBearing = action.continuation !== undefined || (action.cameos?.length ?? 0) > 0 || namedPackage
  try {
    return admitOrQueue(
      state,
      () => applyGreenlightScriptProjectNow(state, action, writingContext, project, injectedEvents, queuedCarriedValidation),
      (queue) =>
        queueGreenlightScriptProject(queue, action.production.projectId, action.production, week),
      allowQueue && !continuationBearing,
    )
  } catch (error) {
    if (continuationBearing && allowQueue && error instanceof QueueableCapacityRefusal && queueingActive(state.operations)) {
      throw new Error(
        `applyActions: greenlightScriptProject rejected — ${error.message}; ${namedPackage ? 'a named-character greenlight' : 'a continuation or featured-guest greenlight'} cannot wait in the queue (its quote is bound to week ${week}): greenlight it when capacity is free`,
      )
    }
    throw error
  }
}

/**
 * The greenlight itself, once the Development & Casting slot is known to be
 * grantable. Split out so the front door and the queue's dequeue commit THE SAME
 * verb — a queued greenlight is not a second greenlight path, it is this one,
 * asked again later.
 */
function applyGreenlightScriptProjectNow(
  state: GameState,
  action: Action & { kind: 'greenlightScriptProject' },
  writingContext: LiveWritingContext,
  project: ScriptProject,
  injectedEvents?: StudioEventSink,
  queuedCarriedValidation?:QueuedCarriedValidation,
): GameState {
  const next = applyGreenlight(
    state,
    {
      kind: 'greenlight',
      production: {
        conceptId: project.conceptId,
        // Copy the screenplay facts into the production. The authoritative
        // append-only project and the production must never share mutable aliases.
        shape: { ...project.shape },
        promise: {
          genre: project.promise.genre,
          intendedSegments: [...project.promise.intendedSegments],
          ranges: {
            intimacy: [...project.promise.ranges.intimacy],
            tonalWeight: [...project.promise.ranges.tonalWeight],
            kineticEnergy: [...project.promise.ranges.kineticEnergy],
          },
        },
        writerId: project.writerId,
        directorId: action.production.directorId,
        craftIds: action.production.craftIds,
        cast: action.production.cast,
        budget: action.production.budget,
      },
      // P17: the request rides the action into the one greenlight verb (absent ⇒ the predecessor path, byte for byte)
      ...(action.continuation === undefined ? {} : { continuation: action.continuation }),
      ...(action.cameos === undefined ? {} : { cameos: action.cameos }),
    },
    project.id,
    injectedEvents,
    queuedCarriedValidation,
  )
  return assertCurrentScriptState(next, writingContext, queuedCarriedValidation)
}

// ── Casting Sessions V1 actions ─────────────────────────────────────────────
function applyActivateCastingSessions(
  state: GameState,
  _action: Action & { kind: 'activateCastingSessions' },
  writingContext: LiveWritingContext,
): GameState {
  if (state.castingSessions.mode !== 'legacy') {
    throw new Error(
      'applyActions: activateCastingSessions rejected — Casting Sessions are already managed',
    )
  }
  if (state.castingSessions.sessions.length !== 0) {
    throw new Error(
      'applyActions: activateCastingSessions rejected — legacy casting state is not empty',
    )
  }
  if (state.operations.mode !== 'managed' || state.scriptDevelopment.mode !== 'managed') {
    throw new Error(
      'applyActions: activateCastingSessions rejected — managed Studio Operations and Script Development must be active first',
    )
  }
  if (!economyEngaged(state) || state.founding !== null) {
    throw new Error(
      'applyActions: activateCastingSessions rejected — the studio must be founded with its economy engaged',
    )
  }
  return assertCurrentScriptState({
    ...state,
    castingSessions: initialManagedCastingSessions(),
  }, writingContext)
}

function applyStartCastingSession(
  state: GameState,
  action: Action & { kind: 'startCastingSession' },
  writingContext: LiveWritingContext,
  week: number = state.market.tick,
  allowQueue = true,
  queuedCarriedValidation?:QueuedCarriedValidation,
): GameState {
  if (state.founding !== null) {
    throw new Error(
      'applyActions: startCastingSession rejected — the studio is still in its founding draft',
    )
  }
  // The retained clients may submit again before the queued state is rendered.
  // Dequeue replays this same verb with `allowQueue = false`, so it must be
  // allowed to commit the one row that is already present.
  if (allowQueue && hasQueuedCastingSession(state.productionQueue, action.session.projectId)) {
    throw new Error(
      `applyActions: startCastingSession rejected — screenplay project "${action.session.projectId}" already has auditions waiting in the production queue`,
    )
  }
  const assignableTalentIds = new Set<string>(freelancerMarketIds(state))
  for (const person of state.talent) {
    if (isContracted(state, person.id)) assignableTalentIds.add(person.id)
  }
  return admitOrQueue(
    state,
    () =>
      assertCurrentScriptState({
        ...state,
        castingSessions: startCastingSession(
          state.castingSessions,
          state.operations,
          state.scriptDevelopment,
          action.session,
          week,
          {
            talent: state.talent,
            assignableTalentIds,
            busyTalentIds: busyTalentIds(state),
            // P18: the slots a live television season holds.
            externallyOccupiedSlots: televisionOccupiedFacilitySlots(state.television),
          },
        ),
      }, writingContext, queuedCarriedValidation),
    (queue) => queueStartCastingSession(queue, action.session, week),
    allowQueue,
  )
}

function applyAcknowledgeCastingSession(
  state: GameState,
  action: Action & { kind: 'acknowledgeCastingSession' },
  writingContext: LiveWritingContext,
): GameState {
  return assertCurrentScriptState({
    ...state,
    castingSessions: acknowledgeCastingSession(
      state.castingSessions,
      action.sessionId,
    ),
  }, writingContext)
}

// ── D-11 signContract — sign a talent to a studio contract (D-11.4/.5/.6) ─────
// During founding: talent must be in the applicant pool; the signing bonus draws
// the recruitment fund (NOT cash), tracked in founding.spentBonus. During ops:
// talent must be signable (free agent / hiring market); the bonus debits cash and
// is logged. Rejected if already contracted. Terms are the deterministic offer.
function applySignContract(state: GameState, action: Action & { kind: 'signContract' }): GameState {
  const { talentId, termWeeks } = action
  const week = state.market.tick
  requireTalent(state.talent, talentId, 'signContract talentId')
  // A term is a whole number of weeks; `clamp` alone let NaN and fractions through (L-15).
  if (!Number.isInteger(termWeeks) || termWeeks <= 0) {
    throw new Error(`applyActions: signContract rejected — termWeeks must be a positive whole number of weeks (got ${String(termWeeks)})`)
  }
  if (isContracted(state, talentId)) {
    throw new Error(`applyActions: signContract rejected — talent "${talentId}" is already contracted (D-11)`)
  }
  // R1 (companion §3.5): the player prices through the studio-aware entry, so a
  // release-then-re-sign of the SAME person is floored at the terminated
  // contract's annual salary (exploit E1).
  const offer = playerOffer(state, talentId, termWeeks, week)
  // P14C.2a (773 D7; 777 §7 amendment A1): the term cap runs BEFORE the market
  // membership check and before any charge, so an announced person's refusal names
  // `retirementAnnounced` and the effective week rather than "not available to sign".
  const capRefusal = contractEndRefusal(state, talentId, offer.endWeekExclusive)
  if (capRefusal !== null) throw new Error(`applyActions: signContract rejected — ${capRefusal}`)
  if (state.talent.find(person => person.id === talentId)?.role === 'scientist' && researchProgrammeFull(state)) {
    throw new Error(`This studio's research programme already employs its ${spelled(RESEARCH_SCIENTISTS_PER_STUDIO)} Scientists.`)
  }
  const contract: Contract = {
    talentId,
    annualSalary: offer.annualSalary,
    signingBonus: offer.signingBonus,
    startWeek: offer.startWeek,
    endWeekExclusive: offer.endWeekExclusive,
    termWeeks: offer.termWeeks,
  }

  if (state.founding !== null) {
    if (!state.founding.applicantIds.includes(talentId)) {
      throw new Error(
        `applyActions: signContract rejected — talent "${talentId}" is not in the founding applicant pool (D-11.2)`,
      )
    }
    const remaining = state.founding.budget - state.founding.spentBonus
    if (offer.signingBonus > remaining) {
      throw new Error(
        `applyActions: signContract rejected — signing bonus ${offer.signingBonus} exceeds remaining recruitment fund ${remaining} (D-11.2)`,
      )
    }
    return {
      ...state,
      founding: { ...state.founding, spentBonus: state.founding.spentBonus + offer.signingBonus },
      contracts: [...state.contracts, contract],
      freeAgents: state.freeAgents.filter((id) => id !== talentId),
      // D-17A/R2 — a signing is engagement; monotonic, never cleared.
      economyEngagedEver: true,
    }
  }

  // Operating phase: talent must be currently signable (hiring market ∪ free agents).
  if (!hiringMarketIds(state).includes(talentId)) {
    throw new Error(
      `applyActions: signContract rejected — talent "${talentId}" is not currently available to sign (D-11.14)`,
    )
  }
  // D-12 solvency gate — the signing bonus is a voluntary immediate commitment.
  const aff = canAfford(state, offer.signingBonus)
  if (!aff.ok) {
    throw new Error(`applyActions: signContract rejected — ${aff.reason} (D-12 solvency gate)`)
  }
  const entry: LedgerEntry = {
    week,
    kind: 'signingBonus',
    amount: -offer.signingBonus,
    talentId,
    note: 'contract signing bonus',
  }
  return {
    ...state,
    studio: { ...state.studio, cash: state.studio.cash - offer.signingBonus },
    contracts: [...state.contracts, contract],
    ledger: [...state.ledger, entry],
    freeAgents: state.freeAgents.filter((id) => id !== talentId),
    // D-17A/R2 — a signing is engagement; monotonic, never cleared.
    economyEngagedEver: true,
  }
}

// ── D-11 renewContract — extend during the renewal window (D-11.7) ────────────
function applyRenewContract(state: GameState, action: Action & { kind: 'renewContract' }): GameState {
  const { talentId, termWeeks } = action
  const week = state.market.tick
  // 1364 R-E (I3): renewal waits for the founding, as release does (R2), so an open draft employs nobody
  // its recruitment fund does not allocate.
  if (state.founding !== null) {
    throw new Error('applyActions: renewContract rejected — the founding draft is still open; renewal waits until the studio is founded (1364 R-E)')
  }
  // A term is a whole number of weeks (L-15); the shared offer guard says the same without the verb's name.
  if (!Number.isInteger(termWeeks) || termWeeks <= 0) {
    throw new Error(`applyActions: renewContract rejected — termWeeks must be a positive whole number of weeks (got ${String(termWeeks)})`)
  }
  const contract = activeContract(state, talentId)
  if (contract === undefined) {
    throw new Error(`applyActions: renewContract rejected — talent "${talentId}" has no active contract (D-11.7)`)
  }
  if (!renewalWindowOpen(contract, week)) {
    throw new Error(
      `applyActions: renewContract rejected — talent "${talentId}" is not in its renewal window (D-11.7)`,
    )
  }
  // P14A.1 case-aware admission (companion §2.1.3 / R6). For a person under an
  // open market case the incumbent's renewal is no longer an immediate
  // replacement of the running contract: it becomes the incumbent's PROPOSAL, a
  // draft starting at the old contract's `endWeekExclusive` and settled at the
  // decision week with everyone else's. Refused here with the typed reason that
  // redirects to that path. OUTSIDE a case the accepted D-11.7 semantics above
  // stand unchanged.
  if (caseOpenForTalent(state, talentId, week)) {
    throw new Error(
      `applyActions: renewContract rejected — talent "${talentId}" is underMarketCase; submit a proposal for the decision week instead (P14A §2.1.3)`,
    )
  }
  const offer = playerOffer(state, talentId, termWeeks, week)
  // P14C.2a (773 D7): no renewal binds past the effective week; refused before any charge.
  const capRefusal = contractEndRefusal(state, talentId, week + offer.termWeeks)
  if (capRefusal !== null) throw new Error(`applyActions: renewContract rejected — ${capRefusal}`)
  const renewed: Contract = {
    talentId,
    annualSalary: offer.annualSalary,
    signingBonus: offer.signingBonus,
    startWeek: week,
    endWeekExclusive: week + offer.termWeeks,
    termWeeks: offer.termWeeks,
  }
  // D-12 solvency gate — the renewal signing bonus is a voluntary immediate commitment.
  const affRenew = canAfford(state, offer.signingBonus)
  if (!affRenew.ok) {
    throw new Error(`applyActions: renewContract rejected — ${affRenew.reason} (D-12 solvency gate)`)
  }
  const entry: LedgerEntry = {
    week,
    kind: 'signingBonus',
    amount: -offer.signingBonus,
    talentId,
    note: 'renewal signing bonus',
  }
  return {
    ...state,
    studio: { ...state.studio, cash: state.studio.cash - offer.signingBonus },
    contracts: state.contracts.map((c) => (c === contract ? renewed : c)),
    ledger: [...state.ledger, entry],
  }
}

// ── D-11 releaseTalent — early release; financial consequence only (D-11.9) ───
function applyReleaseTalent(state: GameState, action: Action & { kind: 'releaseTalent' }): GameState {
  const { talentId } = action
  const week = state.market.tick
  const contract = activeContract(state, talentId)
  if (contract === undefined) {
    throw new Error(`applyActions: releaseTalent rejected — talent "${talentId}" has no active contract (D-11.9)`)
  }
  // R2 (companion §3.4): release is refused during the founding draft and for a
  // person seated on an active production, before any charge or record.
  // P15B Wave 3 (1352-A §4.3): the three refusals are the one legal release predicate every studio
  // shares (corporateConditionLive.ts releaseRefusal); the sentences are unchanged.
  const refusal = releaseRefusal(state, state.hollywood?.playerStudioId ?? '', talentId)
  if (refusal !== null) throw new Error(`applyActions: releaseTalent rejected — ${refusal}`)
  const cost = terminationCost(contract, week)
  const entry: LedgerEntry = {
    week,
    kind: 'termination',
    amount: -cost,
    talentId,
    note: 'early-release termination cost',
  }
  const released: GameState = {
    ...state,
    studio: { ...state.studio, cash: state.studio.cash - cost },
    contracts: state.contracts.filter((c) => c !== contract),
    ledger: [...state.ledger, entry],
    freeAgents: state.freeAgents.includes(talentId) ? state.freeAgents : [...state.freeAgents, talentId],
    technology: researchAfterEmploymentRelease(state, talentId),
  }
  // P14B.1 (6) / companion §4.4: every open promise this studio made this person is
  // BROKEN at the termination itself — "the causing event's receipt", not the next
  // weekly pass. No new charge and no second record: the trust driver is read from
  // the termination receipt P12 already writes.
  const playerStudioId = state.hollywood?.playerStudioId
  return playerStudioId === undefined ? released : breakPromisesOnTermination(released, playerStudioId, talentId)
}

// ── D-17B §2 — the publicity campaign action ─────────────────────────────────
// The ONE authorized player-controlled paid awareness lever (Owner authorization §4 B;
// §5: it is a PUBLICITY CAMPAIGN, never a "Publicity Office facility"). Deterministic and
// immediate: no RNG, no scheduling, no persistence beyond the two cooldown clocks.
//
// Effect, exactly as measured (contract §2):
//     lift       = maxLift · (1 − awareness/100)^PUBLICITY_SHAPE_EXP        (round-free)
//     awareness' = clamp(awareness + lift, 0, 100)
//     cash      -= cost                                                     (integer)
// The convex shape is the whole design: the same money buys progressively less as the
// studio becomes visible, so a healthy studio rationally declines to press the button and
// a distressed one gets ONE lever rather than a guaranteed rescue (§8). It is NOT a
// bailout — it costs real cash a distressed studio may not have, and `canAfford` refuses
// to let it drive cash below zero (the D-12.11 solvency gate, same rule as a greenlight).
//
// Every rejection throws with a NAMED reason (house style: loud, specific, quotable by the
// UI verbatim).
function applyPublicity(state: GameState, action: Action & { kind: 'publicity' }): GameState {
  const { tier } = action
  const week = state.market.tick
  const spec = TUNING.PUBLICITY_TIERS[tier]
  if (spec === undefined) {
    throw new Error(`applyActions: publicity rejected — unknown tier "${String(tier)}"`)
  }

  // (1) ENGAGED-ONLY. Publicity is D-17B economy law; the headless/M0A regime has no such
  // action, which is what keeps the acceptance corpus byte-identical and makes a
  // `publicity` ledger entry valid evidence of engagement (save.ts ENGAGED_KINDS).
  if (!economyEngaged(state)) {
    throw new Error(
      'applyActions: publicity rejected — the studio economy is not engaged; a publicity campaign is only available to a founded studio (D-17B §2)',
    )
  }

  // (2) NOT during a founding draft — no operations before the studio exists (the same
  // posture as greenlight/payroll/overhead).
  if (state.founding !== null) {
    throw new Error(
      'applyActions: publicity rejected — the studio is still in its founding draft (D-17B §2)',
    )
  }

  // (3) The GLOBAL cooldown: no two campaigns inside PUBLICITY_GLOBAL_COOLDOWN_WEEKS,
  // whatever their tiers. This is what stops the ladder being climbed as one long purchase.
  const last = state.publicity.lastUsedWeek
  if (last !== null && week - last < TUNING.PUBLICITY_GLOBAL_COOLDOWN_WEEKS) {
    const readyAt = last + TUNING.PUBLICITY_GLOBAL_COOLDOWN_WEEKS
    throw new Error(
      `applyActions: publicity rejected — a campaign ran in week ${String(last)}; the next campaign of any tier is available in week ${String(readyAt)} (global cooldown ${String(TUNING.PUBLICITY_GLOBAL_COOLDOWN_WEEKS)} weeks, D-17B §2)`,
    )
  }

  // (4) The PER-TIER cooldown: a bigger campaign is unavailable for longer.
  const lastTier = state.publicity.byTier[tier]
  if (lastTier !== null && week - lastTier < spec.cooldownWeeks) {
    const readyAt = lastTier + spec.cooldownWeeks
    throw new Error(
      `applyActions: publicity rejected — a ${tier} campaign ran in week ${String(lastTier)}; the next ${tier} campaign is available in week ${String(readyAt)} (tier cooldown ${String(spec.cooldownWeeks)} weeks, D-17B §2)`,
    )
  }

  // (5) The D-12.11 solvency gate — the SAME authoritative check every other voluntary
  // commitment uses. Publicity may never drive cash below zero.
  const aff = canAfford(state, spec.cost)
  if (!aff.ok) {
    throw new Error(`applyActions: publicity rejected — ${aff.reason} (D-12 solvency gate)`)
  }

  const awareness = state.studio.standing.audienceAwareness
  const lift = publicityLiftAt(tier, awareness)

  // Integer dollars enforced AT THE WRITE SITE (contract §5). The tier costs are integer
  // literals, so this is a guard against a future non-integer tuning edit rather than a
  // rounding step — the allocator's whole-dollar partition never sees this kind, so nothing
  // downstream would catch it.
  const cost = spec.cost
  if (!Number.isInteger(cost)) {
    throw new Error(
      `applyActions: publicity rejected — tier "${tier}" cost ${String(cost)} is not a whole dollar amount (D-17B §5)`,
    )
  }

  const entry: LedgerEntry = {
    week,
    kind: 'publicity',
    amount: -cost,
    // NO productionId: publicity is a STUDIO-level cost, never a per-film commitment (§5).
    note: `publicity: ${tier}`,
  }

  const standingAfter = {
    ...state.studio.standing,
    audienceAwareness: clamp(awareness + lift, 0, 100),
  }
  // P08A receipt (mutation site 3 of 3): the paid campaign's exact effect, frozen
  // with the ledger-row identity (`publicity-<week>-<tier>` is unique: the global
  // cooldown admits at most one campaign per week). Publicity is engaged-only, so
  // the recording gate is always on here; a zero-lift purchase at the ceiling
  // still records nothing because nothing changed.
  const studioHistory =
    studioHistoryRecording(state) && standingAfter.audienceAwareness !== awareness
      ? appendStudioHistory(
          state.studioHistory,
          [
            historyDraft({
              week,
              kind: 'standingChanged',
              subjects: studioSubject(),
              source: { kind: 'publicity', tier, sourceId: `publicity-${String(week)}-${tier}` },
              before: cloneStanding(state.studio.standing),
              after: cloneStanding(standingAfter),
              deltas: standingDeltas(state.studio.standing, standingAfter),
              formulaVersion: STANDING_FORMULA_VERSION,
              facts: { kind: 'publicity', tier, cost, lift: standingAfter.audienceAwareness - awareness },
            }),
          ],
          week,
        )
      : state.studioHistory

  return {
    ...state,
    studio: {
      ...state.studio,
      cash: state.studio.cash - cost,
      standing: standingAfter,
    },
    ledger: [...state.ledger, entry],
    publicity: {
      lastUsedWeek: week,
      byTier: { ...state.publicity.byTier, [tier]: week },
    },
    studioHistory,
  }
}

// ── §3 applyActions ──────────────────────────────────────────────────────────
// ── P06A commitPictureToRelease (charter W1; frozen design = recon r2 §6) ───
// The ONE explicit release commitment. Package 06 law, enforced here:
//   * legality comes from the ONE shared law (`commitPictureToReleaseRefusal`)
//     — an exact active Release Ready (tick-1) production with no existing row;
//   * acceptance persists ONE canonical-order commitment row and ONE permanent
//     `releaseCommitted` studio event (the world-cue deduplication witness);
//   * it advances NO time, consumes NO RNG, moves NO cash, touches NO
//     reservation/presence/result — the weekly batch stays tick.ts's alone;
//   * a duplicate names the existing commitment and refuses (ALREADY_COMMITTED
//     semantics for the bridge's engine-rejection envelope).
function applyCommitPictureToRelease(
  state: GameState,
  action: Action & { kind: 'commitPictureToRelease' },
): GameState {
  const refusal = commitPictureToReleaseRefusal(state, action.productionId)
  if (refusal !== null) {
    throw new Error(`applyActions: commitPictureToRelease rejected — ${refusal}`)
  }
  // P17 (charter r2 "at ... release ... request P16's live rights"): committing a continuation to release exercises its
  // R3 use, so the live grant is read again here for the producing studio.
  const producer = state.hollywood?.playerStudioId
  const rights = producer === undefined ? null : continuationReleaseAuthority(state, action.productionId, producer)
  if (rights !== null && rights.refusal !== null) {
    throw new Error(`applyActions: commitPictureToRelease rejected — ${rights.refusal}`)
  }
  const week = state.market.tick
  const commitEvents = studioEventSinkFor(state)
  commitEvents.append({ kind: 'releaseCommitted', productionId: action.productionId }, week)
  const continued=continuedReleaseOwner(state,action.productionId)
  if(continued){const h=state.hollywood!;return {...state,hollywood:{...h,businesses:h.businesses.map(b=>b.studioId===continued.business.studioId?{...b,releaseAuthority:withReleaseCommitment(b.releaseAuthority,action.productionId,week)}:b)},studioEvents:commitStudioEvents(state.studioEvents,commitEvents,week)}}
  return {
    ...state,
    releaseAuthority: withReleaseCommitment(state.releaseAuthority, action.productionId, week),
    studioEvents: commitStudioEvents(state.studioEvents, commitEvents, week),
  }
}

/** P16: a rights verb needs the player's studio identity; a world without an industry has none. */
function requirePlayerStudioId(state: GameState): string {
  const id = state.hollywood?.playerStudioId
  if (id === undefined) throw new Error('applyActions: rights verbs need an industry (hollywood is null)')
  return id
}

export function applyActions(state: GameState, actions: Action[]): GameState {
  const writingContext = prepareLiveWritingContext(state)
  // B3 — at most one greenlight per call. Reject two loudly (a harness abort).
  let greenlightCount = 0
  for (const action of actions) {
    if (action.kind === 'greenlight' || action.kind === 'greenlightScriptProject') {
      greenlightCount++
    }
  }
  if (greenlightCount > 1) {
    throw new Error(
      `applyActions: ${greenlightCount} greenlight actions in one call — at most one per call (B3)`,
    )
  }

  // P15B Wave 4 (closure/v1; 1362-O §5.2): an actually closed player studio takes no action.
  assertOperatingPlayer(state, 'applyActions')
  // Process in array order, threading the evolving state so a createTalent
  // earlier in the list is visible to a later greenlight.
  let next = state
  for (const action of actions) {
    switch (action.kind) {
      // P15B Wave 2 (1357-A §6.1): the one loan verb, refused in the charter's order before any write.
      case 'takeLoan':
        next = applyTakeLoan(next, action.principal)
        break
      case 'recruitScientist': {
        if (!next.hollywood || next.founding !== null || !next.operations.facilities.some(f => f.id === action.laboratoryFacilityId && f.capability === 'laboratory')) {
          throw new Error('Complete this Research Laboratory before recruiting its Scientist.')
        }
        const candidates = laboratoryCandidates(next)
        const scientist = action.scientistId === undefined
          ? candidates.find(candidate => !activeContract(next, candidate.id) && !rivalEmployment(next, candidate.id, next.market.tick)
            && contractEndRefusal(next, candidate.id, next.market.tick + RESEARCH_HIRING_TERM) === null)
          : candidates.find(candidate => candidate.id === action.scientistId)
        if (!scientist) {
          if (action.scientistId !== undefined) throw new Error('That person is not a research candidate for this studio.')
          const allEmployed = candidates.every(candidate => activeContract(next, candidate.id) !== undefined)
          throw new Error(allEmployed
            ? `This studio's research programme already employs its ${spelled(RESEARCH_SCIENTISTS_PER_STUDIO)} Scientists.`
            : 'No research candidate is available for this programme\'s 208-week contract.')
        }
        if (activeContract(next, scientist.id)) throw new Error(`This programme already employs ${scientist.name}.`)
        if (rivalEmployment(next, scientist.id, next.market.tick)) throw new Error('This Scientist is employed by another studio.')
        if (next.talent.some(t => t.id === scientist.id && t !== scientist)) throw new Error('The Scientist identity is already in use.')
        // An old save may recruit an original applicant before its first weekly
        // lab intake. Record that actual entry once; a known person keeps their birthday and history.
        const candidate = next.talent.includes(scientist) ? next
          : withTalentProvenance({...next, talent:[...next.talent,{...scientist, age:Math.floor(scientist.age)}],
              freeAgents:[...next.freeAgents,scientist.id]}, scientist)
        next = applySignContract(candidate,{kind:'signContract',talentId:scientist.id,termWeeks:RESEARCH_HIRING_TERM})
        break
      }
      case 'installAcousticInstruments':
      case 'assignResearchScientist':
      case 'releaseResearchSeat':
      case 'beginResearch':
      case 'setResearchBudget':
      case 'pauseResearch':
      case 'cancelResearch':
      case 'resumeResearch':
      case 'waitForTechnology':
      case 'purchaseTechnology':
      case 'adoptSynchronizedSound':
      case 'adoptTechnology':
      case 'setProductionTechnology':
        next = applyTechnologyAction(next, action)
        break
      case 'greenlight':
        next = applyGreenlight(next, action)
        break
      case 'cancel':
        next = applyCancel(next, action)
        break
      case 'createTalent':
        next = applyCreateTalent(next, action)
        break
      case 'createCustomTalent':
        next = applyCreateCustomTalent(next, action)
        break
      case 'createBalancedTalent':
        next = applyCreateBalancedTalent(next, action)
        break
      case 'foundStudio':
        // 1364 (1364-A §3): a recorded recruitment fund closes in the same pure transition as the draft.
        next = closeFoundingFund(applyFoundStudio(next, action))
        break
      case 'signContract': {
        // 1364 (1364-A §3): a founding signature's allocation attaches in the same action, after the
        // recorder has assigned the row's identity; the recorder's trailing call below is then a no-op.
        const draftOpen = next.founding !== null
        next = applySignContract(next, action)
        if (draftOpen) next = allocateFoundingSignature(recordPlayerEmployment(next), action.talentId)
        break
      }
      case 'renewContract':
        next = applyRenewContract(next, action)
        break
      case 'releaseTalent':
        next = applyReleaseTalent(next, action)
        break
      case 'publicity':
        next = applyPublicity(next, action)
        break
      case 'activateStudioOperations':
        next = applyActivateStudioOperations(next, action, writingContext)
        break
      case 'assignShootingDirector':
        next = applyAssignShootingDirector(next, action)
        break
      case 'clearSceneryLoadIn':
        next = applyClearSceneryLoadIn(next, action)
        break
      case 'scheduleShootingTake':
        next = applyScheduleShootingTake(next, action)
        break
      case 'activateScriptDevelopment':
        next = applyActivateScriptDevelopment(next, action, writingContext)
        break
      case 'commissionScript':
        next = applyCommissionScript(next, action, writingContext)
        break
      case 'commissionOriginalScreenplay':
        next = applyCommissionOriginalScreenplay(next, action, writingContext)
        break
      case 'assignScreenplayWriter':
        next = applyAssignScreenplayWriter(next, action, writingContext)
        break
      case 'cancelQueuedIntent':
        next = applyCancelQueuedIntent(next, action)
        break
      case 'renameScreenplay':
        next = applyRenameScreenplay(next, action)
        break
      case 'requestScriptRewrite':
        next = applyRequestScriptRewrite(next, action, writingContext)
        break
      case 'acceptScript':
        next = applyAcceptScript(next, action, writingContext)
        break
      case 'greenlightScriptProject':
        next = applyGreenlightScriptProject(next, action, writingContext)
        break
      case 'activateCastingSessions':
        next = applyActivateCastingSessions(next, action, writingContext)
        break
      case 'startCastingSession':
        next = applyStartCastingSession(next, action, writingContext)
        break
      case 'acknowledgeCastingSession':
        next = applyAcknowledgeCastingSession(next, action, writingContext)
        break
      case 'startDevelopmentCastingAnnex':
        next = applyStartDevelopmentCastingAnnex(next, action, writingContext)
        break
      case 'assignConstructionBuilder':
        next = assignConstructionBuilder(next, action.placementId, action.talentId)
        break
      case 'unassignConstructionBuilder':
        next = unassignConstructionBuilder(next, action.placementId)
        break
      case 'editLotRoute':
        next = editLotRoute(next, action, action.expectedCost)
        break
      case 'walkToWork':
        next = walkToWork(next, action)
        break
      case 'authorNamedPart':
      case 'chooseNamedPart':
        next = applyNamedPart(next, action)
        break
      case 'startActorTraining':
        next = startActorTraining(next, action)
        break
      case 'cancelActorTraining':
        next = cancelActorTraining(next, action.courseId)
        break
      case 'purchaseLandParcel':
        next = purchaseLandParcel(next, action.parcelId, action.expectedPrice)
        break
      case 'placeFacility':
        next = applyPlaceFacility(next, action, writingContext)
        break
      case 'moveFacility':
        next = applyMoveFacility(next, action, writingContext)
        break
      case 'demolishFacility':
        next = applyDemolishFacility(next, action, writingContext)
        break
      case 'cancelInstallation':
      case 'cancelAdoption':
        next = applyCancellation(next, action, writingContext)
        break
      case 'commissionSet':
        next = applyCommissionSet(next, action, writingContext)
        break
      case 'repairSet':
        next = applyRepairSet(next, action, writingContext)
        break
      case 'strikeSet':
        next = applyStrikeSet(next, action, writingContext)
        break
      case 'setProductionSetupRecipe':
        next = applySetProductionSetupRecipe(next, action)
        break
      case 'commitPictureToRelease':
        next = applyCommitPictureToRelease(next, action)
        break
      // P17: the authored SubProperty hook under the parent's live spin-off authority.
      case 'mintSubProperty':
        next = applyMintSubProperty(next, action)
        break
      // P17 Shape A: the explicit cancellation of one unperformed featured booking.
      case 'requestTalentRecommendation':
      case 'dismissTalentSubmission':
        next = applyTalentSubmission(next, action)
        break
      case 'inviteCrossover':
      case 'requestCrossoverAudition':
      case 'closeCrossoverContact':
        next = applyCastingOutreach(next, action)
        break
      case 'bookBackgroundActor':
        next = bookBackgroundActor(next, action.productionId, action.talentId)
        break
      case 'cancelBackgroundCall':
        next = cancelBackgroundCall(next, action.callId)
        break
      case 'cancelCameoBooking':
        next = applyCancelCameoBooking(next, action)
        break
      // P14B.7: the waiver is the engine's own verb; the dispatch adds no rule
      // of its own, so the action and the direct call agree exactly.
      case 'waivePromise':
        next = waivePromise(next, { promiseId: action.promiseId, substitute: action.substitute })
        break
      // P13B-S3: the five plan verbs write `physicalPlans` (and its history rows)
      // and NOTHING else — a queued plan reserves no cash, slot or engagement.
      case 'queuePhysicalPlan':
      case 'reorderPhysicalPlans':
      case 'cancelPhysicalPlan':
      case 'reviewPhysicalPlan':
      case 'setPhysicalPlanAdmission':
        next = applyPhysicalPlanAction(next, action)
        break
      // P16 (Save46): the player's rights verbs. Each is the engine's own symmetric function with the
      // player as the acting studio; a refusal throws before anything is written.
      case 'makeRightsOffer':
        next = makeOffer(next, { offerorId: requirePlayerStudioId(next), ...action.offer }, next.market.tick).state
        break
      case 'withdrawRightsOffer':
        next = withdrawOffer(next, action.offerId, requirePlayerStudioId(next), next.market.tick)
        break
      case 'acceptRightsOffer':
        next = acceptOffer(next, action.offerId, requirePlayerStudioId(next), next.market.tick)
        break
      case 'rejectRightsOffer':
        next = rejectOffer(next, action.offerId, requirePlayerStudioId(next), next.market.tick)
        break
      case 'requestDueDiligence':
        next = requestDiligence(next, { recipientId: requirePlayerStudioId(next), target: action.target, scope: action.scope }, next.market.tick).state
        break
      case 'absorbStudio':
        next = closeAbsorption(next, { ...action.absorption, buyerId: requirePlayerStudioId(next) }, next.market.tick)
        break
      case 'submitEstateBid':
        next = submitEstateBid(next, { estateId: action.estateId, lotId: action.lotId, bidderId: requirePlayerStudioId(next), amount: action.amount }, next.market.tick).state
        break
      // P18 (contract §3): the engine's own commitment; the dispatch adds no rule of its own.
      case 'pitchTvPilot':
        next = pitchTvPilot(next, action.commission)
        break
      case 'acceptTvOutsideRole':
        next = acceptTvOutsideRole(next, action.pitchId, action.talentId, action.expectedFee)
        break
      case 'declineTvOutsideRole':
        next = declineTvOutsideRole(next, action.pitchId)
        break
      case 'acceptTvPilot':
        next = acceptTvPilot(next, action.pitchId)
        break
      case 'offerTvReturn':
        next = offerTvReturn(next, action)
        break
      case 'acceptTvReturnCounter':
        next = acceptTvReturnCounter(next, action.dealId)
        break
      case 'waiveTvReturn':
        next = waiveTvReturn(next, action.dealId)
        break
      case 'declineTvRenewal':
        next = declineTvRenewal(next, action.firstSeasonId)
        break
      case 'orderSecondTvSeason':
        next = orderSecondTvSeason(next, action.firstSeasonId, action.roster)
        break
      case 'orderFirstTvSeason':
        next = orderFirstTvSeason(next, action.pilotSeasonId, action.roster)
        break
      case 'commissionTvSeason':
        next = commissionTvSeason(next, action.commission)
        break
      // Sprint 13 (contract §7): the engine's own settlement law; the dispatch adds no rule of its own.
      case 'fileTvEpisodeSchedule':
        next = fileTvEpisodeSchedule(next, action.seasonId, action.doubleBills)
        break
      case 'cancelTvSeason':
        next = cancelTvSeason(next, action.seasonId)
        break
      case 'settleTvObligations':
        next = settleTvObligations(next, { agreementId: action.agreementId, expectedRemaining: action.expectedRemaining, amount: action.amount })
        break
      default: {
        // Exhaustiveness guard: an unknown action kind is a loud abort (M16).
        const _exhaustive: never = action
        throw new Error(`applyActions: unknown action kind ${JSON.stringify(_exhaustive)}`)
      }
    }
    next = recordPlayerEmployment(next)
  }
  // P17 Shape A (cameo contract §4 employment exit): an own-employee appearance whose employment this batch ended or
  // transferred is cancelled once with the standard refund. No booking, no work.
  next = cancelExitedEmployeeBookings(next, next.market.tick)
  next = cancelNamedParts(next, booking => next.contracts.some(row => row.talentId === booking.talentId) ? null : 'The performer left studio employment.')

  // FAIL-CLOSED at the action boundary (charter §3.2), the twin of the tick
  // boundary's check. Greenlight, commission, and startCastingSession each
  // allocate against the other owners' slots already; this asks the union producer
  // whether the batch as a WHOLE left any slot with two owners. It must never fire
  // on a legal state.
  assertNoDoubleBookedResourceSlots(next)
  return next
}
