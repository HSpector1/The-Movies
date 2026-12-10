import { validateStarTrailers } from './starTrailerSave.js'
import { validateStaffPositions } from './staffCommutesSave.js'
import { validateNamedParts } from './namedPartsSave.js'
import { validateActorTraining } from './actorTrainingSave.js'
import { validateTalentSubmissions } from './talentSubmissionsSave.js'
import { validateCastingOutreach } from './castingOutreachSave.js'
import { validateBackgroundCalls } from './backgroundCalls.js'
import { validateConstructionBuilderEmployment } from './constructionBuilders.js'
import { absorbedPromiseAuthority } from './absorbedObligations.js'
import { P17_ROOT_KEYS, p17DowngradeRefusal, stripP17Roots, validateP17Roots } from './continuationSave.js'
import { P18_ROOT_KEYS, p18DowngradeRefusal, stripP18Roots, validateP18Roots } from './tvSave.js'
import { effectiveRoutes } from './lotRouteGrid.js'
import { validateLotRoadwork } from './lotRoadworkSave.js'
import { validateLandPurchases } from './landMarket.js'
import { TV_LEDGER_KINDS } from './tvTypes.js'
import { carriedProductionAuthority, type CarriedProductionAuthority } from './continuedScripts.js'
import { buyerScriptDevelopment } from './continuedScripts.js'
import { buyerOperationsForAllWork, buyerOperatedProductions } from './continuedWork.js'
import { facilityOffline } from './officeConversion.js'
import { validateAbsorptionRoot } from './acquisition.js'
import { validateRivalFacilityDisposalAuthority } from './rivalResearch.js'
import { retirementWritingAuthority, type RetirementWritingAuthority } from './retirementWriting.js';
import { initialTechnology, initialTechnologyV1, liftTechnologyV1, liftTechnologyV2, liftTechnologyV3, validateTechnology, validateTechnologyV1, validateTechnologyV2, validateTechnologyV3 } from './technology.js'
import { withResearchFoundation } from './researchPeople.js'
import { validateProductionSetup } from './productionSetup.js'
import { validateInstallationCancellation } from './installationCancellation.js'
import type { StudioTechnology, StudioTechnologyV1, StudioTechnologyV2, StudioTechnologyV3 } from './technologyTypes.js'
import { initializeHollywood } from './hollywood.js'
import { validateHollywood } from './hollywoodValidation.js'
import { validatePowerRankingArchive } from './powerRankingArchive.js'
import { initialP15Sequence } from './p15Phases.js'
// 1364 (1364-A §3), Save47: the recruitment-fund authority and its validated context.
import { initialFoundingFunding, recordFoundingFund, recordsFoundingFund, validateFoundingFunding, type FoundingFundingContext } from './foundingFunding.js'
import { initialSharedMarket, validateSharedMarketRoot } from './marketIntegration.js'
import { initialCampaignLegacy, validateCampaignLegacy } from './campaignLegacy.js'
import { corporateConditionDowngradeRefusal, initialCorporateCondition, validateCorporateConditionRoot } from './corporateConditionLive.js'
import { closureStops, initialStudioClosure, studioClosureDowngradeRefusal, validateStudioClosureRoot } from './studioClosure.js'
import { NO_P15B_ERA, type P15BEra } from './hollywoodValidation.js'
import { RIVAL_RESEARCH_MONEY_KINDS } from './hollywood.js'
import { P16_RIVAL_MONEY_KINDS, RIVAL_RESEARCH_RECEIPT_KINDS } from './hollywoodTypes.js'
import { observePredecessorEstates, observedEstateDowngradeRefusal, validateEstateJoins } from './estate.js'
import { cutoverRightsRoot, cutoverDowngradeRefusal, rightsRootIsEmpty, validateRightsRoot, type RightsRoot } from './rights.js'
import type { HollywoodState, RivalFinancePeriod } from './hollywoodTypes.js'
// ── §17 Save format + rev. 4 item M14 + D-9 SaveFileV2 (owner ruling) ─────────
// Historical V1/V2 foundation (the versioned union below now continues through V11):
//   SaveFileV1 (saveVersion: 1) — FROZEN. Describes the OLD (pre-D-9) world, whose
//     talent is the legacy scalar shape (TalentV1). Its validation rules are the
//     ORIGINAL rules, UNCHANGED. There is NO in-place migration of a V1 file: a V1
//     save always reads back as a V1 save with old-shape talent.
//   SaveFileV2 (saveVersion: 2) — the D-9 world. Its state.talent is the new
//     multi-discipline Talent shape (types.ts). This is what D-9 games save as.
//
// The two are DELIBERATELY NOT byte-identical (they carry different talent shapes).
// `validateSave` dispatches on saveVersion and LOUDLY rejects any unknown version.
//
// V1 → V2 CONVERSION (D-9.15 formulas, owner-overridden target = a NEW V2 file):
//   convertV1ToV2 / importLegacyV1 take a VALIDATED V1 save and produce a NEW
//   SaveFileV2. They NEVER mutate the caller's V1 input. New talent fields are
//   derived ONLY from stable existing data + state.seed + the talent id, via
//   stream(seed, 'migrate', old.id + '-' + field) — no wall-clock/UUID/locale/
//   fs-order/entropy. The conversion is IDEMPOTENT (converting the same V1 twice
//   yields byte-identical V2 talent under stableStringify) and leaves rngState
//   untouched (a resumed run replays identically).
//
// M14 divergence rules (shared by every version), all rejected loudly:
//   - unknown saveVersion
//   - envelope seed !== state.seed
//   - broadcastCache !== state.broadcastItems (deep equality; aired items only)
//
// stableStringify / deepEqual are UNCHANGED (byte-identity for §15.7).

import { clamp, smoothstep } from "./math.js";
import { RngStream, stream } from "./rng.js";
import { roleOVR } from "./talentSummary.js";
import {
  CASTING_RESULT_HALF_WIDTH,
  DISCIPLINE_ORDER,
  PERSON_DISCIPLINE_ORDER,
  GENRE_ORDER,
  ROLE_TO_DISCIPLINE,
  SKILL_ORDER,
  TUNING,
} from "./tuning.js";
import { assertReleaseAuthorityInvariants } from './releaseAuthority.js'
import { assertStudioHistoryInvariants, migratedStudioHistory } from './studioHistory.js'
import { initialPhysicalPlans, validatePhysicalPlans } from './physicalPlans.js'
import { projectLegacyTerminations, projectTalentMarketPreV28, talentMarketTerminationLaw, validateTalentMarketRoot } from './talentMarket.js'
import { projectPromisesPreV29, projectPromisesPreV32, validatePromiseRoots, validatePromiseRootsV30, validatePromiseRootsV39, validatePromiseRootsV40, validateWaivedPromiseLinks, validateDirectorWaiverLinks, validateOpportunityWaiverLinks } from './promises.js'
import { assertRelationshipsAtV31, projectRelationshipsPreV31, relationshipsAtV31, relationshipsAtV42, validateRelationshipsRoot } from './relationships.js'
import { ageAt, anchorOf, buildTalentProvenance, recomputeDue } from './aging.js'
import { COHORT_PROFESSIONS, deriveCohortRequest, isCohortWeek, retirementWindow, initialCareerLifecycle } from './careerLifecycle.js'
import type { ProfessionValidationContext } from './professionHistory.js'
import { assertProfessionHistoryDowngrade, scheduleProfessionReconciliation, stripProfessionHistory, TRANSITION_ROOT_FIELDS, validateProfessionHistory } from './professionHistory.js'
import { PRE_V28_TERMINATION_LAW, refreshLateFoundingApplicants } from './employment.js'
import type { TerminationLaw } from './employment.js'
import type {
  BroadcastItem,
  Ceilings,
  CreativeRole,
  DevRates,
  Discipline,
  DisciplineSkills,
  GameState,
  GameStateV8,
  GameStateV9,
  GameStateV10,
  GameStateV11,
  GameStateV12,
  GameStateV13,
  GameStateV14,
  GameStateV15,
  GameStateV16,
  GameStateV17,
  GameStateV18,
  GameStateV19,
  GameStateV20,
  GameStateV21,
  GameStateV22,
  GameStateV23,
  GameStateV24,
  GameStateV25,
  GameStateV26,
  GameStateV27,
  GameStateV28,
  GameStateV29,
  GameStateV30,
  GameStateV31,
  GameStateV32,
  GameStateV33,
  GameStateV34,
  GameStateV35,
  GameStateV36,
  GameStateV37,
  GameStateV38,
  GameStateV39,
  GameStateV40,
  GameStateV41,
  GameStateV42,
  GameStateV43,
  GameStateV44,
  GameStateV45,
  GameStateV46,
  GameStateV47,
  GameStateP15B,
  P15BStepRoots,
  GameStateV49,
  GameStateP17,
  GameStateP18,
  P15StepRoots,
  RelationshipEdge,
  CohortReceipt,
  FilmCreativeRole,
  RetirementRecord,
  TalentProvenanceRow,
  CancellationReceipt,
  PhysicalPlan,
  PlacedFacility,
  ProductionSetupRecord,
  FacilityCapability,
  GameStateV2,
  GameStateV3,
  GameStateV4,
  GameStateV5,
  GameStateV6,
  GameStateV7,
  Genre,
  LedgerEntry,
  LedgerEntryV10,
  LedgerEntryV11,
  LedgerKind,
  OriginalScreenplays,
  ProductionQueueEntry,
  ProductionWorkflow,
  PropertyState,
  PublicityState,
  ScriptDevelopment,
  ScriptProject,
  StudioEventLog,
  StudioSet,
  CastingSessions,
  StudioOperations,
  StudioConstruction,
  StudioPlacement,
  GenreExperience,
  Persona,
  SkillProfiles,
  Talent,
  TheatricalRun,
  WorkHistory,
} from "./types.js";
import { legacyTheatricalRun } from "./economy.js";
import { assertNoDoubleBookedResourceSlots } from "./occupancy.js";
import { rivalInstallationSlots } from "./technologyRival.js";
import {
  assertStudioOperationsInvariants,
  emptyStudioOperations,
} from "./operations.js";
import {
  acquisitionRank,
  nextProductionPhase,
  productionPhaseForRemainingTicksOrNull,
  requirementsForPhase,
  retainedCapabilitiesFor,
} from "./productionPhases.js";
import {
  assertScriptDevelopmentInvariants,
  emptyScriptDevelopment,
} from "./scriptDevelopment.js";
import {
  assertSetsInvariants,
  ENDOWED_NEXT_SET_ID,
  endowedHouseSets,
  SET_TYPES,
} from "./sets.js";
import { emptyStudioEventLog, isTierDStudioEventKind } from "./studioEvents.js";
import { assertMovieBlueprintInvariants } from "./screenplay.js";
import {
  assertCastingSessionsInvariants,
  emptyCastingSessions,
} from "./castingSessions.js";
import {
  assertStudioPlacementInvariants,
  emptyStudioPlacement,
  footprintCells,
  initialManagedStudioPlacement,
} from "./placement.js";
import {
  INITIAL_PROPERTY,
  LEGACY_EXPANSION_PARCEL_ID,
  clonePropertyState,
  parcelById,
} from "./lot.js";
import {
  DEVELOPMENT_CASTING_ANNEX_BLUEPRINT,
  FACILITY_BLUEPRINTS,
  FACILITY_DEMOLITION_LEDGER_NOTE,
  FACILITY_OPEX_LEDGER_NOTE,
} from "./tuning.js";
import {
  ANNEX_CAPEX,
  ANNEX_DURATION_WEEKS,
  ANNEX_FACILITY_ID,
  ANNEX_LEDGER_NOTE,
  ANNEX_PARCEL_ID,
  ANNEX_PROJECT_ID,
  ANNEX_PROJECT_KIND,
  assertStudioConstructionInvariants,
  emptyStudioConstruction,
  historicalCashLedgerCheckpoint,
  initialManagedStudioConstruction,
} from "./construction.js";

// ── Legacy (pre-D-9) talent + state shapes (SaveFileV1 typed honestly) ─────────
// The OLD talent scalar shape the frozen SaveFileV1 carries. Named TalentV1 so
// SaveFileV1 can be typed against old-shape data without pretending it is the new
// multi-discipline Talent.
export type TalentV1 = {
  id: string;
  name: string;
  role: CreativeRole;
  age: number;
  actual: Persona;
  perceived: Persona;
  skill: number; // 0..100 — the OLD scalar ability
  fame: number;
  salary: number;
  authored: boolean;
};

// The frozen V1 GameState — identical to the FROZEN GameStateV2 EXCEPT talent is
// TalentV1[]. Anchored to GameStateV2 (NOT the live GameState) so the D-11
// employment fields do NOT leak into the frozen V1 shape (D-11.16).
export type GameStateV1 = Omit<GameStateV2, "talent"> & { talent: TalentV1[] };

export type SaveFileV1 = {
  saveVersion: 1;
  seed: string;
  state: GameStateV1;
  broadcastCache: BroadcastItem[];
};

// The D-9 V2 envelope — FROZEN pre-employment shape (GameStateV2). D-9
// multi-discipline talent, no employment/contract/ledger/founding fields.
export type SaveFileV2 = {
  saveVersion: 2;
  seed: string;
  state: GameStateV2;
  broadcastCache: BroadcastItem[];
};

// The D-11 V3 envelope — FROZEN pre-D-12 shape (GameStateV3: V2 + employment surface).
// Anchored to GameStateV3 so the D-12 `theatricalRuns` field does NOT leak into V3.
export type SaveFileV3 = {
  saveVersion: 3;
  seed: string;
  state: GameStateV3;
  broadcastCache: BroadcastItem[];
};

// The D-12 V4 envelope — the frozen GameStateV4 (V3 + theatricalRuns). FROZEN + readable;
// D-14 no longer WRITES V4 (new games save V5), but old V4 saves load and upgrade cleanly.
export type SaveFileV4 = {
  saveVersion: 4;
  seed: string;
  state: GameStateV4;
  broadcastCache: BroadcastItem[];
};

// The D-14 V5 envelope — the FROZEN GameStateV5 (V4 + careerEvents). Anchored to
// GameStateV5 (not the live GameState) so the D-17A `economyEngagedEver` field does NOT
// leak into the frozen V5 shape, exactly as V3/V4 are anchored. D-17A no longer WRITES
// V5 (new games save V6), but old V5 saves load and upgrade cleanly.
export type SaveFileV5 = {
  saveVersion: 5;
  seed: string;
  state: GameStateV5;
  broadcastCache: BroadcastItem[];
};

// The D-17A V6 envelope — the FROZEN GameStateV6 (V5 + the persisted engagement fact, R2).
// Anchored to GameStateV6 (not the live GameState) so the D-17B `publicity` field does NOT
// leak into the frozen V6 shape, exactly as V3/V4/V5 are anchored. D-17B no longer WRITES
// V6 (new games save V7), but old V6 saves load and upgrade cleanly.
export type SaveFileV6 = {
  saveVersion: 6;
  seed: string;
  state: GameStateV6;
  broadcastCache: BroadcastItem[];
};

// The D-17B V7 envelope — the FROZEN GameStateV7 (V6 + publicity cooldown state, E4).
// Anchored to GameStateV7 so Production Operations V1 does NOT leak into the frozen
// accepted D-17B format. New games no longer write V7, but old V7 files remain readable.
export type SaveFileV7 = {
  saveVersion: 7;
  seed: string;
  state: GameStateV7;
  broadcastCache: BroadcastItem[];
};

// Production Operations V1 V8 envelope — the FROZEN GameStateV8 (V7 + authoritative
// operations mode/facilities/workflows). Script Projects V1 no longer writes V8.
export type SaveFileV8 = {
  saveVersion: 8;
  seed: string;
  state: GameStateV8;
  broadcastCache: BroadcastItem[];
};

// Script Projects V1 V9 envelope — the frozen GameStateV9 (V8 + authoritative
// screenplay-development state). New games no longer write V9.
export type SaveFileV9 = {
  saveVersion: 9;
  seed: string;
  state: GameStateV9;
  broadcastCache: BroadcastItem[];
};

// Casting Sessions V1 V10 envelope — the frozen GameStateV10 (V9 + authoritative
// audition-session state). V9 and V10 remain frozen and readable.
export type SaveFileV10 = {
  saveVersion: 10;
  seed: string;
  state: GameStateV10;
  broadcastCache: BroadcastItem[];
};

// Development & Casting Annex V1 V11 envelope — the FROZEN GameStateV11 (V10 plus
// the fixed-parcel project lifecycle). Anchored to GameStateV11 so Placement Core
// V12's placement root and widened ledger cannot leak into the accepted V11
// format. New games no longer write V11, but old V11 files remain readable.
export type SaveFileV11 = {
  saveVersion: 11;
  seed: string;
  state: GameStateV11;
  broadcastCache: BroadcastItem[];
};

// Placement Core V12 envelope — the FROZEN GameStateV12 (V11 plus the authored
// parcel map's placed-facility records). Anchored to GameStateV12 so C1-M1a's
// property root cannot leak into the accepted V12 format. New games no longer
// write V12, but old V12 files remain readable.
export type SaveFileV12 = {
  saveVersion: 12;
  seed: string;
  state: GameStateV12;
  broadcastCache: BroadcastItem[];
};

// Property State V13 envelope (C1-M1a) — the live GameState (V12 plus the studio
// property: bounds, roads, parcels, and the authored structures standing on it).
// Through V12 all of that was module constants, which is exactly why a V12 save
// could not describe a property that had ever changed. V1–V12 remain frozen and
// readable; a V12 file's property was implicit, and INITIAL_PROPERTY IS that
// implicit value, so the migration invents nothing.
export type SaveFileV13 = {
  saveVersion: 13;
  seed: string;
  state: GameStateV13;
  broadcastCache: BroadcastItem[];
};

// C2a-M1 SaveFileV14 — the live envelope (V13 plus the four Campaign-2 roots:
// the studio's Sets and their monotonic id counter, the production queue, the
// original-screenplay blueprints, and the studio's own event history). V13 joins
// V1–V12 as a frozen, readable historical format the moment this exists: a V13
// file's sets were not "empty", they were UNREPRESENTABLE, which is exactly why a
// V13 envelope may never carry them.
export type SaveFileV14 = {
  saveVersion: 14;
  seed: string;
  state: GameStateV14;
  broadcastCache: BroadcastItem[];
};

// P04A SaveFileV15 (§2.5) — the live envelope. V14 joins V1–V13 as a frozen,
// readable historical format the moment this exists: a V14 file's
// `queueIntentExpired` rows carry no subject identity, which is exactly why a
// V14 envelope may never carry `subjectId` on one. V15 owns NO new root (unlike
// every earlier bump in this union) — it widens one persisted leaf only:
// `StudioEvent`'s `queueIntentExpired` arm gains `subjectId`, captured before
// the queue entry is removed. GameStateV15 is therefore structurally identical
// to GameStateV14; the two envelope types differ only in their `saveVersion`
// tag and in what `validateSaveV15` additionally requires of that one leaf.
export type SaveFileV15 = {
  saveVersion: 15;
  seed: string;
  state: GameStateV15;
  broadcastCache: BroadcastItem[];
};

// P06A (charter W1) — the LIVE envelope. V16 mints exactly one new root,
// `releaseAuthority`; everything else is the frozen V15 shape.
export type SaveFileV16 = {
  saveVersion: 16;
  seed: string;
  state: GameStateV16;
  broadcastCache: BroadcastItem[];
};

// P08A — the LIVE envelope. V17 mints exactly one new root, `studioHistory`
// (the additive forward-recording history authority); everything else is the
// frozen V16 shape.
export type SaveFileV17 = {
  saveVersion: 17;
  seed: string;
  state: GameStateV17;
  broadcastCache: BroadcastItem[];
};

// P09 — the LIVE envelope. V18 mints exactly one new root, `foundingRegime`
// (the immutable founding history); everything else is the frozen V17 shape.
export type SaveFileV18 = {
  saveVersion: 18;
  seed: string;
  state: GameStateV18;
  broadcastCache: BroadcastItem[];
};

export type SaveFileV19 = {
  saveVersion: 19;
  seed: string;
  state: GameStateV19;
  broadcastCache: BroadcastItem[];
};

export type SaveFileV20 = {
  saveVersion: 20;
  seed: string;
  state: GameStateV20;
  broadcastCache: BroadcastItem[];
};

// P13B-S1 — frozen. V21 carries technology root v2 (named seats and single-pool
// per-week receipts); everything else is the frozen V20 shape.
export type SaveFileV21 = {
  saveVersion: 21;
  seed: string;
  state: GameStateV21;
  broadcastCache: BroadcastItem[];
};

// P13B-S2 — frozen. V22 carries technology root v3: per-Laboratory receipt rows,
// the 1/160,000 project-credit base and the cooperation week.
export type SaveFileV22 = {
  saveVersion: 22;
  seed: string;
  state: GameStateV22;
  broadcastCache: BroadcastItem[];
};

// P13B-S3 — frozen. V23 adds the one new root `physicalPlans`: the studio's
// persistent, ordered physical plans. Everything else is the V22 shape.
export type SaveFileV23 = {
  saveVersion: 23;
  seed: string;
  state: GameStateV23;
  broadcastCache: BroadcastItem[];
};

// P13B-S5 — frozen. V24 carries technology root v4: per-component adoption rows
// and the studio's durable equipment assets.
export type SaveFileV24 = {
  saveVersion: 24;
  seed: string;
  state: GameStateV24;
  broadcastCache: BroadcastItem[];
};

// P13B-S5-R07 — the LIVE envelope. V25 owns NO new root: it carries the widened
// `ProductionWorkflow.setup` / `.planRevision` leaves and the four setup history
// rows, which the frozen V24 shape has no schema for and therefore refuses.
export type SaveFileV25 = {
  saveVersion: 25;
  seed: string;
  state: GameStateV25;
  broadcastCache: BroadcastItem[];
};

// P13B-S6 — the LIVE envelope. V26 owns NO new root: it carries the widened
// `PlacedFacility.cancellation` and `TechnologyAdoption.cancelledWeek` leaves, the
// third `PlacementStatus` value and the `constructionRefund` ledger kind, none of
// which the frozen V25 shape has a schema for and all of which it therefore refuses.
export type SaveFileV26 = {
  saveVersion: 26;
  seed: string;
  state: GameStateV26;
  broadcastCache: BroadcastItem[];
};

// P13B-S8 — the LIVE envelope. V27 owns NO new root: it carries the four widened
// `RivalMoneyKind` movement keys on every rival finance period and the five rival
// research `IndustryReceipt` kinds, none of which the frozen V26 shape has a
// schema for and all of which it therefore refuses.
export type SaveFileV27 = {
  saveVersion: 27;
  seed: string;
  state: GameStateV27;
  broadcastCache: BroadcastItem[];
};

// P14A.1 — the LIVE envelope. V28 mints exactly ONE new root: `talentMarket`
// (cases, proposals, receipts and the pinned `representation` seam). Every other
// root is byte-identical to V27's.
export type SaveFileV28 = {
  saveVersion: 28;
  seed: string;
  state: GameStateV28;
  broadcastCache: BroadcastItem[];
};

// P14B.1 — the LIVE envelope. V29 mints exactly TWO new roots, `firstTakes` (the
// qualifying-event receipt of companion §4.2) and `promises` (the
// `ProfessionalPromise` records of §4.1), and widens ONE existing leaf: every
// stored proposal carries `promises: readonly string[]`, the material term the
// digest now covers. Every other root is byte-identical to V28's.
export type SaveFileV29 = {
  saveVersion: 29;
  seed: string;
  state: GameStateV29;
  broadcastCache: BroadcastItem[];
};

// P14B.4 (record 600): only V30 can carry a tagged P2 seat-class predicate; V29
// is the frozen prior shape it migrates from. Frozen prior shape since P14B.5.
export type SaveFileV30 = {
  saveVersion: 30;
  seed: string;
  state: GameStateV30;
  broadcastCache: BroadcastItem[];
};

// P14B.5: the live gameplay boundary. Only V31 carries the top-level
// `relationships` root; V30 is the frozen prior shape it migrates from.
export type SaveFileV31 = {
  saveVersion: 31;
  seed: string;
  state: GameStateV31;
  broadcastCache: BroadcastItem[];
};

// P14B.7: the live gameplay boundary. Only V32 carries `supersededByPromiseId` on
// a promise row; V31 is the frozen prior shape it migrates from, and the downgrade
// back is lossless exactly when no promise names a substitute.
export type SaveFileV32 = {
  saveVersion: 32;
  seed: string;
  state: GameStateV32;
  broadcastCache: BroadcastItem[];
};

// P14C.1: the live gameplay boundary. Only V33 carries the top-level
// `talentProvenance` root; V32 is the frozen prior shape it migrates from, and
// the downgrade back is lossless exactly while no age has materialized.
export type SaveFileV33 = {
  saveVersion: 33;
  seed: string;
  state: GameStateV33;
  broadcastCache: BroadcastItem[];
};

// P14C.2a: only V34 carries the top-level `careerLifecycle` root; V33 is the
// frozen prior shape it migrates from, and the downgrade back is lossless exactly
// while the root holds no record. Frozen since P14C.4.
export type SaveFileV34 = {
  saveVersion: 34;
  seed: string;
  state: GameStateV34;
  broadcastCache: BroadcastItem[];
};

// P14C.4: the live gameplay boundary. Only V35 carries the cohort receipts, INSIDE
// the lifecycle root; V34 is the frozen prior shape it migrates from, and the
// downgrade back is lossless exactly while no receipt exists.
export type SaveFileV35 = {
  saveVersion: 35;
  seed: string;
  state: GameStateV35;
  broadcastCache: BroadcastItem[];
};

/** P14C.2b (record 806 §2): the frozen V36 envelope — the single final extension. */
export type SaveFileV36 = {
  saveVersion: 36;
  seed: string;
  state: GameStateV36;
  broadcastCache: BroadcastItem[];
};

/** Record 840: the existing shape under the amended Scientist retirement law. */
export type SaveFileV37 = {
  saveVersion: 37;
  seed: string;
  state: GameStateV37;
  broadcastCache: BroadcastItem[];
};

/** The envelope the live writer stamps. Every caller whose meaning is "lift to what
 * `makeSave` writes" names this and `migrateToLive`, so the next save step moves one
 * definition instead of every call site (record 776). */
export type SaveFileV38 = {
  saveVersion: 38;
  seed: string;
  state: GameStateV38;
  broadcastCache: BroadcastItem[];
};

export type SaveFileV39 = Omit<SaveFileV38, 'saveVersion' | 'state'> & {
  saveVersion: 39;
  state: GameStateV39;
};
export type SaveFileV40 = Omit<SaveFileV39, 'saveVersion' | 'state'> & {
  saveVersion: 40;
  state: GameStateV40;
};
export type SaveFileV41 = Omit<SaveFileV40, 'saveVersion' | 'state'> & {
  saveVersion: 41;
  state: GameStateV41;
};
export type SaveFileV42 = Omit<SaveFileV41, 'saveVersion' | 'state'> & {
  saveVersion: 42;
  state: GameStateV42;
};
export type SaveFileV43 = Omit<SaveFileV42, 'saveVersion' | 'state'> & {
  saveVersion: 43;
  state: GameStateV43;
};
export type SaveFileV44 = Omit<SaveFileV43, 'saveVersion' | 'state'> & {
  saveVersion: 44;
  state: GameStateV44;
};
export type SaveFileV45 = Omit<SaveFileV44, 'saveVersion' | 'state'> & {
  saveVersion: 45;
  state: GameStateV45;
};
export type SaveFileV46 = Omit<SaveFileV45, 'saveVersion' | 'state'> & {
  saveVersion: 46;
  state: GameStateV46;
};
// 1364 (1364-A §3), Save47: the recruitment-fund authority `foundingFunding`, additive over Save46.
export type SaveFileV47 = Omit<SaveFileV46, 'saveVersion' | 'state'> & {
  saveVersion: 47;
  state: GameStateV47;
};
// ── P15B save era (record 1370-ar), Save48 — RENUMBER HERE ONLY ───────────────────────────────
// `P15B_SAVE_VERSION` is the ONE constant the P15B block stamps and checks; the predecessor is bound
// once beside it (founding's Save47, typed against its constant so a renumber of either side fails to
// compile until both move). A renumber is these two names and the V48 suffix of the five aliases below.
export const P15B_SAVE_VERSION = 48 as const;
const P15B_PREDECESSOR_VERSION: typeof FOUNDING_FUNDING_SAVE_VERSION = 47;
type P15BPredecessorSave = SaveFileV47;
export type SaveFileP15B = Omit<P15BPredecessorSave, 'saveVersion' | 'state'> & {
  saveVersion: typeof P15B_SAVE_VERSION;
  state: GameStateP15B;
};
// The conventional names other suites derive from `LIVE_SAVE_VERSION` (`validateSaveV<n>`,
// `convertV<n-1>ToV<n>`, `convertV<n>ToV<n-1>`, `migrateToV<n>`, `SaveFileV<n>`): aliases of the P15B
// names, renumbered with the constant above. Function declarations hoist, so the bindings are live.
export type SaveFileV48 = SaveFileP15B;
export const validateSaveV48 = (save: unknown): SaveFileP15B => validateSaveP15B(save);
export const convertV47ToV48 = (save: P15BPredecessorSave): SaveFileP15B => convertToP15BSave(save);
export const convertV48ToV47 = (save: SaveFileP15B): P15BPredecessorSave => convertFromP15BSave(save);
export const migrateToV48 = (save: SaveFile | { saveVersion: number }): SaveFileP15B => migrateToP15BSave(save);
export type SaveFileV49 = Omit<SaveFileV48, 'saveVersion' | 'state'> & {
  saveVersion: typeof P16_SAVE_VERSION;
  state: GameStateV49;
};
// P17 (Save50; continuationSave.ts): the `franchises` root over P16's Save49. Era-neutral step names; the number is
// the constant pair beside LIVE_SAVE_VERSION.
export type SaveFileP17 = Omit<SaveFileV49, 'saveVersion' | 'state'> & {
  saveVersion: typeof P17_SAVE_VERSION;
  state: GameStateP17;
};
// The conventional names other suites derive from `LIVE_SAVE_VERSION` (the P15B rule above): aliases of the P17 names.
export type SaveFileV50 = SaveFileP17;
export const validateSaveV50 = (save: unknown): SaveFileP17 => validateSaveP17(save);
export const convertV49ToV50 = (save: SaveFileV49): SaveFileP17 => convertPredecessorToP17(save);
export const convertV50ToV49 = (save: SaveFileP17): SaveFileV49 => convertP17ToPredecessor(save);
export const migrateToV50 = (save: SaveFile | { saveVersion: number }): SaveFileP17 => migrateToP17(save);
// P18 (Save51; tvSave.ts): the lazy `television` root over P17's Save50. Era-neutral step names, conventional aliases.
export type SaveFileP18 = Omit<SaveFileP17, 'saveVersion' | 'state'> & {
  saveVersion: typeof P18_SAVE_VERSION;
  state: GameStateP18;
};
export type SaveFileV51 = SaveFileP18;
export const validateSaveV51 = (save: unknown): SaveFileP18 => validateSaveP18(save);
export const convertV50ToV51 = (save: SaveFileP17): SaveFileP18 => convertPredecessorToP18(save);
export const convertV51ToV50 = (save: SaveFileP18): SaveFileP17 => convertP18ToPredecessor(save);
export const migrateToV51 = (save: SaveFile | { saveVersion: number }): SaveFileP18 => migrateToP18(save);
export type LiveSaveFile = SaveFileP18;

// Any envelope (the return of the version-dispatching validateSave/loadSave).
export type SaveFile =
  | SaveFileV1
  | SaveFileV2
  | SaveFileV3
  | SaveFileV4
  | SaveFileV5
  | SaveFileV6
  | SaveFileV7
  | SaveFileV8
  | SaveFileV9
  | SaveFileV10
  | SaveFileV11
  | SaveFileV12
  | SaveFileV13
  | SaveFileV14
  | SaveFileV15
  | SaveFileV16
  | SaveFileV17
  | SaveFileV18
  | SaveFileV19
  | SaveFileV20
  | SaveFileV21
  | SaveFileV22
  | SaveFileV23
  | SaveFileV24
  | SaveFileV25
  | SaveFileV26
  | SaveFileV27
  | SaveFileV28
  | SaveFileV29
  | SaveFileV30
  | SaveFileV31
  | SaveFileV32
  | SaveFileV33
  | SaveFileV34
  | SaveFileV35
  | SaveFileV36
  | SaveFileV37
  | SaveFileV38
  | SaveFileV39
  | SaveFileV40
  | SaveFileV41
  | SaveFileV42
  | SaveFileV43
  | SaveFileV44
  | SaveFileV45
  | SaveFileV46
  | SaveFileV47
  | SaveFileP15B
  | SaveFileV49
  | SaveFileP17
  | SaveFileP18;

// ── Stable stringify (UNCHANGED) ─────────────────────────────────────────────
// Recursively serializes with object keys sorted lexicographically, so the same
// logical value always yields byte-identical JSON regardless of insertion order.
// Arrays keep their order (order is meaningful). Only the JSON-representable
// subset is expected here (the save is plain data); undefined-valued object
// properties are omitted exactly as JSON.stringify would omit them.
export function stableStringify(value: unknown): string {
  return build(value);
}

function build(v: unknown): string {
  if (v === null) return "null";
  const t = typeof v;
  if (t === "number") {
    // Match JSON.stringify: non-finite numbers serialize as null.
    return Number.isFinite(v) ? String(v) : "null";
  }
  if (t === "boolean") return v ? "true" : "false";
  if (t === "string") return JSON.stringify(v);
  if (t === "undefined" || t === "function") return "null"; // only reached inside arrays
  if (Array.isArray(v)) {
    return `[${v.map((el) => (el === undefined ? "null" : build(el))).join(",")}]`;
  }
  if (t === "object") {
    const obj = v as Record<string, unknown>;
    const keys = Object.keys(obj).sort();
    const parts: string[] = [];
    for (const k of keys) {
      const val = obj[k];
      if (val === undefined || typeof val === "function") continue; // JSON omits these
      parts.push(`${JSON.stringify(k)}:${build(val)}`);
    }
    return `{${parts.join(",")}}`;
  }
  // bigint / symbol are not part of the save's data model
  throw new Error(`stableStringify: unsupported value of type ${t}`);
}

// ── Deep equality (UNCHANGED) ────────────────────────────────────────────────
// Structural equality over the JSON-representable save subset. Used for M14's
// broadcastCache ≡ state.broadcastItems check.
export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== typeof b) return false;
  if (a === null || b === null) return a === b;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b)) return false;
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i])) return false;
    }
    return true;
  }
  if (typeof a === "object" && typeof b === "object") {
    const ao = a as Record<string, unknown>;
    const bo = b as Record<string, unknown>;
    const ak = Object.keys(ao);
    const bk = Object.keys(bo);
    if (ak.length !== bk.length) return false;
    for (const k of ak) {
      if (!Object.prototype.hasOwnProperty.call(bo, k)) return false;
      if (!deepEqual(ao[k], bo[k])) return false;
    }
    return true;
  }
  return false;
}

// ── Shared envelope-shape checks (version-agnostic) ──────────────────────────
// Enforce the three version-agnostic M14 divergence rules. Throws loudly.
function checkEnvelope(
  s: Record<string, unknown>,
  label: string,
): Record<string, unknown> {
  if (typeof s.seed !== "string") {
    throw new Error(`${label}: envelope seed is missing or not a string`);
  }
  if (s.state === null || typeof s.state !== "object") {
    throw new Error(`${label}: state is missing or not an object`);
  }
  const state = s.state as Record<string, unknown>;
  if (state.seed !== s.seed) {
    throw new Error(
      `${label}: envelope seed ${JSON.stringify(s.seed)} does not equal state.seed ${JSON.stringify(state.seed)}`,
    );
  }
  if (!Array.isArray(s.broadcastCache)) {
    throw new Error(`${label}: broadcastCache is missing or not an array`);
  }
  if (!Array.isArray(state.broadcastItems)) {
    throw new Error(
      `${label}: state.broadcastItems is missing or not an array`,
    );
  }
  if (!deepEqual(s.broadcastCache, state.broadcastItems)) {
    throw new Error(
      `${label}: broadcastCache does not deep-equal state.broadcastItems (M14: the two must be identical)`,
    );
  }
  return state;
}

// V1–V7 intentionally retain their historical tolerance for unrelated additive
// fields. V11 authoritative facts are the narrow exception: accepting them under
// an old version tag would allow a caller to discard real project, debit, or
// facility history during migration. Reject only those four owned signatures.
function rejectV11AuthorityAtHistoricalBoundary(
  state: Record<string, unknown>,
  label: string,
): void {
  if (Object.prototype.hasOwnProperty.call(state, "construction")) {
    throw new Error(
      `${label}: state.construction belongs only to SaveFileV11 and cannot appear at this historical boundary`,
    );
  }
  if (Object.prototype.hasOwnProperty.call(state, "cashLedgerCheckpoint")) {
    throw new Error(
      `${label}: state.cashLedgerCheckpoint belongs only to SaveFileV11 and cannot appear at this historical boundary`,
    );
  }
  if (Array.isArray(state.ledger)) {
    for (let i = 0; i < state.ledger.length; i++) {
      const entry = state.ledger[i];
      if (
        isRecord(entry) &&
        (entry.kind === "constructionCapex" ||
          Object.prototype.hasOwnProperty.call(entry, "constructionProjectId"))
      ) {
        throw new Error(
          `${label}: state.ledger[${String(i)}] contains SaveFileV11 construction authority`,
        );
      }
    }
  }
  if (isRecord(state.operations) && Array.isArray(state.operations.facilities)) {
    for (let i = 0; i < state.operations.facilities.length; i++) {
      const facility = state.operations.facilities[i];
      if (isRecord(facility) && facility.id === ANNEX_FACILITY_ID) {
        throw new Error(
          `${label}: state.operations.facilities[${String(i)}] contains the SaveFileV11 Annex facility`,
        );
      }
    }
  }
}

// The same posture one version on: SaveFileV12 owns the placement root, the
// weekly facility-operating ledger kind, and every catalog identity beyond the
// single canonical Annex. Accepting any of them under an older version tag would
// let a caller discard real placed-facility, occupancy, or operating history
// during migration. Copied deliberately from the V11 guard above (law 19).
function rejectV12AuthorityAtHistoricalBoundary(
  state: Record<string, unknown>,
  label: string,
): void {
  if (Object.prototype.hasOwnProperty.call(state, "placement")) {
    throw new Error(
      `${label}: state.placement belongs only to SaveFileV12 and cannot appear at this historical boundary`,
    );
  }
  if (Array.isArray(state.ledger)) {
    for (let i = 0; i < state.ledger.length; i++) {
      const entry = state.ledger[i];
      if (isRecord(entry) && entry.kind === "facilityOpex") {
        throw new Error(
          `${label}: state.ledger[${String(i)}] contains SaveFileV12 facility operating authority`,
        );
      }
      if (
        isRecord(entry) &&
        entry.kind === "constructionCapex" &&
        typeof entry.constructionProjectId === "string" &&
        entry.constructionProjectId !== ANNEX_PROJECT_ID
      ) {
        throw new Error(
          `${label}: state.ledger[${String(i)}] carries a SaveFileV12 catalog project id`,
        );
      }
    }
  }
  if (isRecord(state.operations) && Array.isArray(state.operations.facilities)) {
    for (let i = 0; i < state.operations.facilities.length; i++) {
      const facility = state.operations.facilities[i];
      const facilityId = isRecord(facility) ? facility.id : undefined;
      if (
        typeof facilityId === "string" &&
        FACILITY_BLUEPRINTS.some((blueprint) =>
          facilityId.startsWith(`${blueprint.facilityIdBase}-`),
        )
      ) {
        throw new Error(
          `${label}: state.operations.facilities[${String(i)}] contains a SaveFileV12 placed facility`,
        );
      }
    }
  }
}

// The same posture one version on again (C1-M1a): SaveFileV13 owns the property
// root. Accepting it under an older version tag would let a caller silently
// discard a property that had grown — new bounds, a purchased parcel, a road
// spur, a structure — while claiming to write a historical format. Copied
// deliberately from the V11 and V12 guards above (law 19).
//
// Only the root itself is guarded here. Unlike the V12 ledger and facility
// authority, V13 adds no new ledger kind and no new facility identity: a property
// leaves no trace anywhere else in the state, so there is no second place a
// historical boundary could leak it.
function rejectV13AuthorityAtHistoricalBoundary(
  state: Record<string, unknown>,
  label: string,
): void {
  if (Object.prototype.hasOwnProperty.call(state, "property")) {
    throw new Error(
      `${label}: state.property belongs only to SaveFileV13 and cannot appear at this historical boundary`,
    );
  }
  // C1-M3a: the demolition refund is V13-only ledger authority, exactly as
  // constructionCapex was V11-only and facilityOpex V12-only. Accepting one under
  // an older tag would let a caller keep the credit while discarding the
  // placement history that justifies it.
  if (Array.isArray(state.ledger)) {
    for (let i = 0; i < state.ledger.length; i++) {
      const entry = state.ledger[i];
      if (isRecord(entry) && entry.kind === "facilityDemolitionRefund") {
        throw new Error(
          `${label}: state.ledger[${String(i)}] contains SaveFileV13 facility demolition authority`,
        );
      }
    }
  }
}

// The same posture one version on again (C2a-M1) — and this time the roots LEAK
// IDENTITIES, which is why the V12 three-legged pattern is copied rather than the
// V13 root-only one. `studioEvents` Tier D names productions and films;
// `productionQueue` names script projects and payload identities; the set family
// spends real money. Accepting any of them under an older tag would let a caller
// keep the history while writing a format that cannot describe it, and a
// production id whose only trace was discarded is a production id the engine can
// hand out twice.
//
// LEG 1 of 3 — the VALIDATOR leg (leg 2 is `assertFrozenBuilderCanProjectV14State`
// on the write side; leg 3 is the version-aware widened-leaf rule threaded
// through `checkOperationsState` / `checkScriptDevelopmentShape`).
function rejectV14AuthorityAtHistoricalBoundary(
  state: Record<string, unknown>,
  label: string,
): void {
  for (const root of V14_ROOT_KEYS) {
    if (Object.prototype.hasOwnProperty.call(state, root)) {
      throw new Error(
        `${label}: state.${root} belongs only to SaveFileV14 and cannot appear at this historical boundary`,
      );
    }
  }
  // The set capital family is V14-only ledger authority, exactly as
  // constructionCapex was V11-only, facilityOpex V12-only, and
  // facilityDemolitionRefund V13-only.
  if (Array.isArray(state.ledger)) {
    for (let i = 0; i < state.ledger.length; i++) {
      const entry = state.ledger[i];
      if (
        isRecord(entry) &&
        typeof entry.kind === "string" &&
        (V14_ONLY_LEDGER_KINDS as readonly string[]).includes(entry.kind)
      ) {
        throw new Error(
          `${label}: state.ledger[${String(i)}] contains SaveFileV14 set capital authority`,
        );
      }
    }
  }
}

// ── V1 validation (ORIGINAL rules, UNCHANGED) ────────────────────────────────
// Throws on any divergence; returns the narrowed SaveFileV1 (old-shape talent).
// The V1 rules are exactly the pre-D-9 rules; nothing about them changed.
export function validateSaveV1(save: unknown): SaveFileV1 {
  if (save === null || typeof save !== "object") {
    throw new Error("validateSaveV1: save is not an object");
  }
  const s = save as Record<string, unknown>;
  if (s.saveVersion !== 1) {
    throw new Error(
      `validateSaveV1: expected saveVersion 1, got ${JSON.stringify(s.saveVersion)}`,
    );
  }
  const state = checkEnvelope(s, "validateSaveV1");
  rejectV11AuthorityAtHistoricalBoundary(state, "validateSaveV1");
  rejectV12AuthorityAtHistoricalBoundary(state, "validateSaveV1");
  rejectV13AuthorityAtHistoricalBoundary(state, "validateSaveV1");
  rejectV14AuthorityAtHistoricalBoundary(state, "validateSaveV1");
  return save as SaveFileV1;
}

// ── V2 validation (D-9 shape) ────────────────────────────────────────────────
// Same envelope rules as V1; the difference is the talent shape it carries (not
// re-validated field-by-field here — the save is plain data, as V1 was).
export function validateSaveV2(save: unknown): SaveFileV2 {
  if (save === null || typeof save !== "object") {
    throw new Error("validateSaveV2: save is not an object");
  }
  const s = save as Record<string, unknown>;
  if (s.saveVersion !== 2) {
    throw new Error(
      `validateSaveV2: expected saveVersion 2, got ${JSON.stringify(s.saveVersion)}`,
    );
  }
  const state = checkEnvelope(s, "validateSaveV2");
  rejectV11AuthorityAtHistoricalBoundary(state, "validateSaveV2");
  rejectV12AuthorityAtHistoricalBoundary(state, "validateSaveV2");
  rejectV13AuthorityAtHistoricalBoundary(state, "validateSaveV2");
  rejectV14AuthorityAtHistoricalBoundary(state, "validateSaveV2");
  return save as SaveFileV2;
}

// ── V3 validation (D-11 shape) ───────────────────────────────────────────────
// Same envelope rules as V1/V2; the difference is the state carries the D-11
// employment surface (not re-validated field-by-field — the save is plain data).
export function validateSaveV3(save: unknown): SaveFileV3 {
  if (save === null || typeof save !== "object") {
    throw new Error("validateSaveV3: save is not an object");
  }
  const s = save as Record<string, unknown>;
  if (s.saveVersion !== 3) {
    throw new Error(
      `validateSaveV3: expected saveVersion 3, got ${JSON.stringify(s.saveVersion)}`,
    );
  }
  const state = checkEnvelope(s, "validateSaveV3");
  rejectV11AuthorityAtHistoricalBoundary(state, "validateSaveV3");
  rejectV12AuthorityAtHistoricalBoundary(state, "validateSaveV3");
  rejectV13AuthorityAtHistoricalBoundary(state, "validateSaveV3");
  rejectV14AuthorityAtHistoricalBoundary(state, "validateSaveV3");
  return save as SaveFileV3;
}

// The D-12 V4 envelope validator (adds theatricalRuns; same envelope shape check).
export function validateSaveV4(save: unknown): SaveFileV4 {
  if (save === null || typeof save !== "object") {
    throw new Error("validateSaveV4: save is not an object");
  }
  const s = save as Record<string, unknown>;
  if (s.saveVersion !== 4) {
    throw new Error(
      `validateSaveV4: expected saveVersion 4, got ${JSON.stringify(s.saveVersion)}`,
    );
  }
  const state = checkEnvelope(s, "validateSaveV4");
  rejectV11AuthorityAtHistoricalBoundary(state, "validateSaveV4");
  rejectV12AuthorityAtHistoricalBoundary(state, "validateSaveV4");
  rejectV13AuthorityAtHistoricalBoundary(state, "validateSaveV4");
  rejectV14AuthorityAtHistoricalBoundary(state, "validateSaveV4");
  return save as SaveFileV4;
}

// The D-14 V5 envelope validator (adds careerEvents; same envelope shape check).
export function validateSaveV5(save: unknown): SaveFileV5 {
  if (save === null || typeof save !== "object") {
    throw new Error("validateSaveV5: save is not an object");
  }
  const s = save as Record<string, unknown>;
  if (s.saveVersion !== 5) {
    throw new Error(
      `validateSaveV5: expected saveVersion 5, got ${JSON.stringify(s.saveVersion)}`,
    );
  }
  const state = checkEnvelope(s, "validateSaveV5");
  rejectV11AuthorityAtHistoricalBoundary(state, "validateSaveV5");
  rejectV12AuthorityAtHistoricalBoundary(state, "validateSaveV5");
  rejectV13AuthorityAtHistoricalBoundary(state, "validateSaveV5");
  rejectV14AuthorityAtHistoricalBoundary(state, "validateSaveV5");
  return save as SaveFileV5;
}

// The D-17A V6 envelope validator (adds economyEngagedEver; same envelope shape check
// PLUS one field check).
//
// THE ONE DELIBERATE EXCEPTION to this module's "the save is plain data, not re-validated
// field-by-field" rule: `economyEngagedEver` MUST be a boolean. Every other field is
// descriptive — a missing one degrades a display. This one is a REGIME fact: absent (or
// non-boolean) it would read as falsy and silently DISENGAGE a real studio's D-12 economy
// — no overhead, no solvency gate, no weekly Studio Revenue — which is exactly the R2
// failure this milestone closes. A wrong regime must fail loudly at load, not quietly at
// play.
export function validateSaveV6(save: unknown): SaveFileV6 {
  if (save === null || typeof save !== "object") {
    throw new Error("validateSaveV6: save is not an object");
  }
  const s = save as Record<string, unknown>;
  if (s.saveVersion !== 6) {
    throw new Error(
      `validateSaveV6: expected saveVersion 6, got ${JSON.stringify(s.saveVersion)}`,
    );
  }
  const state = checkEnvelope(s, "validateSaveV6");
  if (typeof state.economyEngagedEver !== "boolean") {
    throw new Error(
      `validateSaveV6: state.economyEngagedEver is missing or not a boolean (got ${JSON.stringify(state.economyEngagedEver)}) — the persisted engagement fact (R2) must be explicit; a missing value would silently disengage the studio economy`,
    );
  }
  rejectV11AuthorityAtHistoricalBoundary(state, "validateSaveV6");
  rejectV12AuthorityAtHistoricalBoundary(state, "validateSaveV6");
  rejectV13AuthorityAtHistoricalBoundary(state, "validateSaveV6");
  rejectV14AuthorityAtHistoricalBoundary(state, "validateSaveV6");
  return save as SaveFileV6;
}

// Shared V7 state validation. Kept label-parametric so V7 preserves its accepted error
// boundary while V8 inherits the exact same regime/publicity checks before validating its
// new authoritative operations state.
function checkV7State(state: Record<string, unknown>, label: string): void {
  if (typeof state.economyEngagedEver !== "boolean") {
    throw new Error(
      `${label}: state.economyEngagedEver is missing or not a boolean (got ${JSON.stringify(state.economyEngagedEver)}) — the persisted engagement fact (R2) must be explicit; a missing value would silently disengage the studio economy`,
    );
  }
  const publicity = state.publicity;
  if (publicity === null || typeof publicity !== "object") {
    throw new Error(`${label}: state.publicity is missing or not an object`);
  }
  const clocks = publicity as Record<string, unknown>;
  const validClock = (value: unknown): boolean =>
    value === null ||
    (typeof value === "number" && Number.isInteger(value) && value >= 0);
  if (!validClock(clocks.lastUsedWeek)) {
    throw new Error(
      `${label}: state.publicity.lastUsedWeek must be null or a non-negative integer (got ${JSON.stringify(clocks.lastUsedWeek)})`,
    );
  }
  const byTier = clocks.byTier;
  if (byTier === null || typeof byTier !== "object") {
    throw new Error(
      `${label}: state.publicity.byTier is missing or not an object`,
    );
  }
  const tierClocks = byTier as Record<string, unknown>;
  for (const tier of ["whisper", "push", "blitz"] as const) {
    if (!validClock(tierClocks[tier])) {
      throw new Error(
        `${label}: state.publicity.byTier.${tier} must be null or a non-negative integer (got ${JSON.stringify(tierClocks[tier])})`,
      );
    }
  }
}

// The D-17B V7 envelope validator inherits V6's mandatory regime-fact check and validates the
// complete publicity clock shape. A V7 file is never migrated/defaulted by migrateToV7: it
// passes through by identity. Accepting either field as missing would therefore not degrade a
// display — it would silently disengage the economy or crash the first publicity read. Both must
// fail loudly at the import boundary. Older V1–V6 files still receive deterministic defaults in
// their explicit converters.
export function validateSaveV7(save: unknown): SaveFileV7 {
  if (save === null || typeof save !== "object") {
    throw new Error("validateSaveV7: save is not an object");
  }
  const s = save as Record<string, unknown>;
  if (s.saveVersion !== 7) {
    throw new Error(
      `validateSaveV7: expected saveVersion 7, got ${JSON.stringify(s.saveVersion)}`,
    );
  }
  const state = checkEnvelope(s, "validateSaveV7");
  checkV7State(state, "validateSaveV7");
  rejectV11AuthorityAtHistoricalBoundary(state, "validateSaveV7");
  rejectV12AuthorityAtHistoricalBoundary(state, "validateSaveV7");
  rejectV13AuthorityAtHistoricalBoundary(state, "validateSaveV7");
  rejectV14AuthorityAtHistoricalBoundary(state, "validateSaveV7");
  return save as SaveFileV7;
}

const OPERATIONS_CAPABILITIES = [
  "development-casting",
  "soundstage",
  "set-scenery",
  "post",
] as const;
const OPERATIONS_PHASES = [
  "development",
  "preProduction",
  "rehearsal",
  "shooting",
  "postProduction",
  "releaseReady",
] as const;
const SHOOTING_TASK_STATUSES = [
  "unassigned",
  "blocked",
  "ready",
  "scheduled",
  "completed",
] as const;

type OperationsCapability = (typeof OPERATIONS_CAPABILITIES)[number];
type OperationsPhase = (typeof OPERATIONS_PHASES)[number];

const isRecord = (value: unknown): value is Record<string, unknown> => {
  if (value === null || typeof value !== "object" || Array.isArray(value))
    return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

const V8_STATE_KEYS = [
  "seed",
  "rngState",
  "market",
  "era",
  "studio",
  "talent",
  "concepts",
  "broadcastItems",
  "coverageContexts",
  "founding",
  "contracts",
  "ledger",
  "freeAgents",
  "theatricalRuns",
  "careerEvents",
  "economyEngagedEver",
  "publicity",
  "operations",
] as const;
const CREATIVE_ROLES = ["writer", "director", "actor", "craft"] as const;
const CAST_SLOTS = ["lead", "antagonist", "support"] as const;
const SEGMENT_IDS = ["youngAdult", "family", "adult", "prestige"] as const;
const CULTURAL_FORCES = [
  "escapism",
  "patriotism",
  "realism",
  "darkness",
  "optimism",
  "spectacle",
] as const;
const OPENINGS = ["immediateAction", "slowSetup", "mysteryHook"] as const;
const MIDPOINTS = ["reversal", "escalation", "revelation"] as const;
const ENDINGS = ["triumph", "bittersweet", "tragic", "ambiguous"] as const;
const FORECAST_BANDS = ["weak", "mixed", "strong"] as const;
const CONFIDENCES = ["low", "medium", "high"] as const;
const FORECAST_FACTORS = [
  "castFame",
  "roleFit",
  "directorSkill",
  "scriptStrength",
  "shapeAffinity",
  "segmentTaste",
  "culturalTiming",
  "unknownLead",
  "untestedDirectorGenre",
  "noSegmentHistory",
  "vaguePromise",
] as const;
const PARTICIPANT_ROLES = [
  "writer",
  "director",
  "lead",
  "antagonist",
  "support",
  "craft",
] as const;
const LEDGER_KINDS = [
  "production",
  "boxOffice",
  "payroll",
  "signingBonus",
  "termination",
  "freelancerFee",
  "studioRevenue",
  "overhead",
  "publicity",
] as const;
const V11_LEDGER_KINDS = [...LEDGER_KINDS, "constructionCapex"] as const;
const V12_LEDGER_KINDS = [...V11_LEDGER_KINDS, "facilityOpex"] as const;
const V13_LEDGER_KINDS = [
  ...V12_LEDGER_KINDS,
  "facilityDemolitionRefund",
] as const;
// C2a-M1 (§8.3): the set capital family. Commissioning a set spends capital,
// standing sets cost money to keep, and striking one recovers a depreciated
// fraction — three facts about ONE entity, on three kinds, so the whole capital
// life of a set is an auditable trail rather than an untyped `production` row.
// No producer exists until M2; the kinds and their boundary legs land now.
const V14_ONLY_LEDGER_KINDS = [
  "setCapex",
  "setMaintenance",
  "setDemolitionRefund",
] as const;
const V14_LEDGER_KINDS = [
  ...V13_LEDGER_KINDS,
  ...V14_ONLY_LEDGER_KINDS,
] as const;
// The four roots SaveFileV14 owns. One list, read by the historical-boundary
// guard, the state-key list, and the frozen-builder guard, so the three legs can
// never disagree about what V14 authority IS.
const V14_ROOT_KEYS = [
  "sets",
  "nextSetId",
  "productionQueue",
  "originalScreenplays",
  "studioEvents",
] as const;

// Historical validators use the exact facility/ledger laws they shipped with.
// V11 reuses their exhaustive structural checks under this explicitly wider,
// Annex-only policy, then validates the construction root and all correlations.
type LiveStateValidationPolicy =
  | "historical"
  | "annex-v1"
  | "placement-v12"
  // C1-M3a: the live V13 policy. It differs from "placement-v12" in exactly one
  // way — it admits the `facilityDemolitionRefund` ledger kind — and it exists so
  // that admission cannot leak backwards. A genuine SaveFileV12 is still
  // validated under "placement-v12" and still refuses the row, which is what
  // makes the historical boundary real rather than nominal.
  | "property-v13"
  // C2a-M1: the live V14 policy. It differs from "property-v13" in exactly three
  // ways — it admits the set capital ledger kinds, it REQUIRES the widened
  // `ProductionWorkflow.bindings` and `ScriptProject.writerIds` leaves, and it
  // admits the `set-unavailable` blocker arm — and it exists so none of that can
  // leak backwards. A genuine SaveFileV13 is still validated under
  // "property-v13" and still refuses every one of them, which is what makes the
  // historical boundary real rather than nominal.
  | "sets-v14"
  | "technology-v20"
  // P13B-S6: the live V26 policy. It differs from "technology-v20" in exactly two
  // ways — it admits the third `PlacementStatus` value (`cancelled`) and the
  // `constructionRefund` ledger kind — and it exists so neither can leak backwards.
  // A genuine SaveFileV24/V25 is still validated under "technology-v20" and still
  // refuses both, which is what keeps every frozen validator's two-value placement
  // law exactly as it shipped.
  | "cancellation-v26"
  // P13B-S8: the live V27 policy. It differs from "cancellation-v26" in exactly
  // two ways — it admits the four rival research movement kinds and the five
  // rival research receipt kinds — and it exists so neither can leak backwards.
  // A genuine SaveFileV26 is still validated under "cancellation-v26" and still
  // refuses both, which keeps every frozen validator's ten-kind rival finance
  // record exactly as it shipped.
  | "research-v27"
  // P15B: the live policy. It differs from "research-v27" in exactly one way — it admits the
  // loanPrincipal, loanInstallment and claimPayment ledger kinds — and exists so that admission cannot
  // leak backwards: a genuine file of any earlier era is still validated under "research-v27" and refuses the rows.
  | "loans-p15b"
  // Save49 extends the actual loan era with rights money; predecessors remain strict.
  | "rights-p16"
  // P18 (Save51): "rights-p16" extended by exactly the television money kinds; every earlier era refuses them.
  | "tv-p18";

/** Every policy that knows about the placement root and its catalog project ids. */
function placementAwarePolicy(policy: LiveStateValidationPolicy): boolean {
  return (
    policy === "placement-v12" ||
    policy === "property-v13" ||
    policy === "sets-v14" ||
    technologyAwarePolicy(policy)
  );
}

/** Every policy that admits V13's property root and its demolition-refund ledger kind. */
function propertyAwarePolicy(policy: LiveStateValidationPolicy): boolean {
  return policy === "property-v13" || policy === "sets-v14" || technologyAwarePolicy(policy);
}

/** The ONE policy that admits V14's roots, ledger kinds, and widened leaves. */
function setsAwarePolicy(policy: LiveStateValidationPolicy): boolean {
  return policy === "sets-v14" || technologyAwarePolicy(policy);
}

/**
 * Every policy that admits V20's technology roots, people and ledger kinds. The
 * V26 policy is one of them: S6 widened leaves ON TOP of the V20+ world, so
 * everything V20 admits it admits, and the two S6 facts are admitted only by the
 * narrower check that names them.
 */
function technologyAwarePolicy(policy: LiveStateValidationPolicy): boolean {
  return policy === "technology-v20" || cancellationAwarePolicy(policy);
}

/** The ONE policy that admits a cancelled placement record and its refund row. */
function cancellationAwarePolicy(policy: LiveStateValidationPolicy): boolean {
  return policy === "cancellation-v26" || researchAwarePolicy(policy);
}
/** Every policy that admits V27's rival research roots: the V27 policy and the V46 policy built on it. */
function researchAwarePolicy(policy: LiveStateValidationPolicy): boolean {
  return policy === "research-v27" || policy === "loans-p15b" || rightsAwarePolicy(policy);
}
/** The ONE policy that admits the P15B loan and claim ledger kinds. */
function loansAwarePolicy(policy: LiveStateValidationPolicy): boolean {
  return policy === "loans-p15b" || rightsAwarePolicy(policy);
}
/** The policies that admit the P16 rights money kinds: Save49's own and Save51's, which extends it. */
function rightsAwarePolicy(policy: LiveStateValidationPolicy): boolean {
  return policy === "rights-p16" || policy === "tv-p18";
}
const CAREER_REASON_CODES = [
  "substantialLeadExposure",
  "supportingRoleVisibility",
  "limitedAudienceReach",
  "strongAudienceResponse",
  "weakAudienceResponse",
  "exceededCommercialExpectations",
  "missedCommercialExpectations",
  "establishedStarSaturation",
  "noMeaningfulCareerChange",
] as const;

function v8Error(label: string, message: string): never {
  const normalized = label.startsWith("validateSaveV8: ")
    ? label.slice("validateSaveV8: ".length)
    : label;
  throw new Error(`validateSaveV8: ${normalized} ${message}`);
}

function v8Record(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) return v8Error(label, "must be a plain object");
  return value;
}

function v8Array(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) return v8Error(label, "must be an array");
  return value;
}

function v8ExactKeys(
  value: Record<string, unknown>,
  required: readonly string[],
  optional: readonly string[],
  label: string,
): void {
  const allowed = new Set([...required, ...optional]);
  for (const key of required) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) {
      v8Error(label, `is missing required field ${JSON.stringify(key)}`);
    }
  }
  for (const key of Object.keys(value)) {
    if (!allowed.has(key))
      v8Error(label, `has unknown field ${JSON.stringify(key)}`);
  }
}

function v8String(value: unknown, label: string, nonEmpty = false): string {
  if (typeof value !== "string" || (nonEmpty && value.length === 0)) {
    return v8Error(label, `must be ${nonEmpty ? "a non-empty " : "a "}string`);
  }
  return value;
}

function v8Boolean(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") return v8Error(label, "must be a boolean");
  return value;
}

function v8Number(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return v8Error(label, "must be a finite number");
  }
  return value;
}

function v8Integer(
  value: unknown,
  label: string,
  min?: number,
  max?: number,
): number {
  const number = v8Number(value, label);
  if (!Number.isInteger(number)) v8Error(label, "must be an integer");
  if (min !== undefined && number < min)
    v8Error(label, `must be at least ${min}`);
  if (max !== undefined && number > max)
    v8Error(label, `must be at most ${max}`);
  return number;
}

function v8Enum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  label: string,
): T {
  if (
    typeof value !== "string" ||
    !(allowed as readonly string[]).includes(value)
  ) {
    return v8Error(label, `must be one of ${allowed.join(", ")}`);
  }
  return value as T;
}

function v8OptionalString(
  record: Record<string, unknown>,
  key: string,
  label: string,
): void {
  if (Object.prototype.hasOwnProperty.call(record, key)) {
    v8String(record[key], `${label}.${key}`, true);
  }
}

function v8AssertPlainJson(value: unknown, label: string): void {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) v8Error(label, "contains a non-finite number");
    return;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      if (!Object.prototype.hasOwnProperty.call(value, i)) {
        v8Error(label, `contains a sparse array hole at index ${i}`);
      }
      v8AssertPlainJson(value[i], `${label}[${i}]`);
    }
    return;
  }
  if (isRecord(value)) {
    for (const [key, child] of Object.entries(value)) {
      v8AssertPlainJson(child, `${label}.${key}`);
    }
    return;
  }
  v8Error(label, `contains non-JSON value of type ${typeof value}`);
}

function v8NumberRecord(
  value: unknown,
  keys: readonly string[],
  label: string,
): Record<string, unknown> {
  const record = v8Record(value, label);
  v8ExactKeys(record, keys, [], label);
  for (const key of keys) v8Number(record[key], `${label}.${key}`);
  return record;
}

function v8StringArray(
  value: unknown,
  label: string,
  allowed?: ReadonlySet<string>,
): string[] {
  const array = v8Array(value, label);
  return array.map((entry, index) => {
    const string = v8String(entry, `${label}[${index}]`, true);
    if (allowed !== undefined && !allowed.has(string)) {
      v8Error(
        `${label}[${index}]`,
        `references unknown id ${JSON.stringify(string)}`,
      );
    }
    return string;
  });
}

function v8Persona(value: unknown, label: string): void {
  v8NumberRecord(value, ["warmth", "gravity", "physicality"], label);
}

function v8Expression(value: unknown, label: string): void {
  v8NumberRecord(value, ["intimacy", "tonalWeight", "kineticEnergy"], label);
}

function v8Range(value: unknown, label: string): void {
  const range = v8Array(value, label);
  if (range.length !== 2)
    v8Error(label, "must contain exactly two finite endpoints");
  v8Number(range[0], `${label}[0]`);
  v8Number(range[1], `${label}[1]`);
}

function v8FilmShape(value: unknown, label: string): void {
  const shape = v8Record(value, label);
  v8ExactKeys(shape, ["opening", "midpoint", "ending"], [], label);
  v8Enum(shape.opening, OPENINGS, `${label}.opening`);
  v8Enum(shape.midpoint, MIDPOINTS, `${label}.midpoint`);
  v8Enum(shape.ending, ENDINGS, `${label}.ending`);
}

function v8Promise(value: unknown, label: string): void {
  const promise = v8Record(value, label);
  v8ExactKeys(promise, ["genre", "intendedSegments", "ranges"], [], label);
  v8Enum(promise.genre, GENRE_ORDER, `${label}.genre`);
  const segments = v8Array(
    promise.intendedSegments,
    `${label}.intendedSegments`,
  );
  for (let i = 0; i < segments.length; i++) {
    v8Enum(segments[i], SEGMENT_IDS, `${label}.intendedSegments[${i}]`);
  }
  const ranges = v8Record(promise.ranges, `${label}.ranges`);
  v8ExactKeys(
    ranges,
    ["intimacy", "tonalWeight", "kineticEnergy"],
    [],
    `${label}.ranges`,
  );
  v8Range(ranges.intimacy, `${label}.ranges.intimacy`);
  v8Range(ranges.tonalWeight, `${label}.ranges.tonalWeight`);
  v8Range(ranges.kineticEnergy, `${label}.ranges.kineticEnergy`);
}

function v8Budget(value: unknown, label: string): void {
  v8NumberRecord(value, ["negative", "marketing"], label);
}

function v8Forecast(value: unknown, label: string): void {
  const forecast = v8Record(value, label);
  v8ExactKeys(
    forecast,
    ["segments", "expectedOpening", "expectedTotal", "expectedCriticScore"],
    [],
    label,
  );
  v8Number(forecast.expectedOpening, `${label}.expectedOpening`);
  v8Number(forecast.expectedTotal, `${label}.expectedTotal`);
  v8Number(forecast.expectedCriticScore, `${label}.expectedCriticScore`);
  const segments = v8Array(forecast.segments, `${label}.segments`);
  const seenSegments = new Set<string>();
  for (let i = 0; i < segments.length; i++) {
    const segmentLabel = `${label}.segments[${i}]`;
    const segment = v8Record(segments[i], segmentLabel);
    v8ExactKeys(
      segment,
      [
        "segmentId",
        "center",
        "estimate",
        "low",
        "high",
        "expectedBand",
        "confidence",
        "causalFactors",
        "uncertaintyFactors",
        "opening",
      ],
      [],
      segmentLabel,
    );
    const segmentId = v8Enum(
      segment.segmentId,
      SEGMENT_IDS,
      `${segmentLabel}.segmentId`,
    );
    if (seenSegments.has(segmentId)) {
      v8Error(`${segmentLabel}.segmentId`, "is duplicated");
    }
    if (segmentId !== SEGMENT_IDS[i]) {
      v8Error(
        `${segmentLabel}.segmentId`,
        `is out of canonical order (expected ${JSON.stringify(SEGMENT_IDS[i])} at index ${i})`,
      );
    }
    seenSegments.add(segmentId);
    for (const key of ["center", "estimate", "low", "high"] as const) {
      v8Number(segment[key], `${segmentLabel}.${key}`);
    }
    v8Enum(
      segment.expectedBand,
      FORECAST_BANDS,
      `${segmentLabel}.expectedBand`,
    );
    v8Enum(segment.confidence, CONFIDENCES, `${segmentLabel}.confidence`);
    for (const key of ["causalFactors", "uncertaintyFactors"] as const) {
      const factors = v8Array(segment[key], `${segmentLabel}.${key}`);
      for (let j = 0; j < factors.length; j++) {
        v8Enum(factors[j], FORECAST_FACTORS, `${segmentLabel}.${key}[${j}]`);
      }
    }
    v8NumberRecord(
      segment.opening,
      ["center", "estimate", "low", "high"],
      `${segmentLabel}.opening`,
    );
  }
  if (seenSegments.size !== SEGMENT_IDS.length) {
    v8Error(
      `${label}.segments`,
      "must contain each canonical segment exactly once",
    );
  }
}

function v8Participant(
  value: unknown,
  label: string,
  talentIds: ReadonlySet<string>,
): void {
  const participant = v8Record(value, label);
  v8ExactKeys(
    participant,
    [
      "talentId",
      "name",
      "role",
      "discipline",
      "greenlightOVR",
      "greenlightFit",
      "greenlightEP",
      "freelancer",
    ],
    [],
    label,
  );
  const talentId = v8String(participant.talentId, `${label}.talentId`, true);
  if (!talentIds.has(talentId))
    v8Error(`${label}.talentId`, "references unknown talent");
  v8String(participant.name, `${label}.name`, true);
  v8Enum(participant.role, PARTICIPANT_ROLES, `${label}.role`);
  v8Enum(participant.discipline, DISCIPLINE_ORDER, `${label}.discipline`);
  v8Number(participant.greenlightOVR, `${label}.greenlightOVR`);
  v8Number(participant.greenlightFit, `${label}.greenlightFit`);
  v8NumberRecord(
    participant.greenlightEP,
    ["low", "high", "expected"],
    `${label}.greenlightEP`,
  );
  v8Boolean(participant.freelancer, `${label}.freelancer`);
}

function v8Participants(
  value: unknown,
  label: string,
  talentIds: ReadonlySet<string>,
): void {
  const participants = v8Record(value, label);
  v8ExactKeys(participants, ["writer", "director", "cast", "craft"], [], label);
  v8Participant(participants.writer, `${label}.writer`, talentIds);
  v8Participant(participants.director, `${label}.director`, talentIds);
  const cast = v8Record(participants.cast, `${label}.cast`);
  v8ExactKeys(cast, CAST_SLOTS, [], `${label}.cast`);
  for (const slot of CAST_SLOTS)
    v8Participant(cast[slot], `${label}.cast.${slot}`, talentIds);
  const craft = v8Array(participants.craft, `${label}.craft`);
  for (let i = 0; i < craft.length; i++) {
    v8Participant(craft[i], `${label}.craft[${i}]`, talentIds);
  }
}

function v8Production(
  value: unknown,
  label: string,
  talentIds: ReadonlySet<string>,
  conceptIds: ReadonlySet<string>,
): string {
  const production = v8Record(value, label);
  v8ExactKeys(
    production,
    [
      "id",
      "conceptId",
      "shape",
      "promise",
      "writerId",
      "directorId",
      "craftIds",
      "cast",
      "budget",
      "startTick",
      "remainingTicks",
      "forecastSnapshot",
    ],
    ["participants"],
    label,
  );
  const id = v8String(production.id, `${label}.id`, true);
  const conceptId = v8String(production.conceptId, `${label}.conceptId`, true);
  if (!conceptIds.has(conceptId))
    v8Error(`${label}.conceptId`, "references unknown concept");
  v8FilmShape(production.shape, `${label}.shape`);
  v8Promise(production.promise, `${label}.promise`);
  for (const key of ["writerId", "directorId"] as const) {
    const talentId = v8String(production[key], `${label}.${key}`, true);
    if (!talentIds.has(talentId))
      v8Error(`${label}.${key}`, "references unknown talent");
  }
  v8StringArray(production.craftIds, `${label}.craftIds`, talentIds);
  const cast = v8Record(production.cast, `${label}.cast`);
  v8ExactKeys(cast, CAST_SLOTS, [], `${label}.cast`);
  for (const slot of CAST_SLOTS) {
    const talentId = v8String(cast[slot], `${label}.cast.${slot}`, true);
    if (!talentIds.has(talentId))
      v8Error(`${label}.cast.${slot}`, "references unknown talent");
  }
  v8Budget(production.budget, `${label}.budget`);
  v8Integer(production.startTick, `${label}.startTick`, 0);
  v8Integer(
    production.remainingTicks,
    `${label}.remainingTicks`,
    1,
    TUNING.PRODUCTION_TICKS,
  );
  v8Forecast(production.forecastSnapshot, `${label}.forecastSnapshot`);
  if (Object.prototype.hasOwnProperty.call(production, "participants")) {
    v8Participants(production.participants, `${label}.participants`, talentIds);
  }
  return id;
}

function v8Talent(value: unknown, label: string, policy: LiveStateValidationPolicy = "historical"): string {
  const talent = v8Record(value, label);
  v8ExactKeys(
    talent,
    [
      "id",
      "name",
      "role",
      "age",
      "actual",
      "perceived",
      "fame",
      "salary",
      "authored",
      "skills",
      "ceilings",
      "devRate",
      "workEthic",
      "genreExperience",
      "workHistory",
      "skill",
    ],
    [],
    label,
  );
  const id = v8String(talent.id, `${label}.id`, true);
  v8String(talent.name, `${label}.name`, true);
  v8Enum(talent.role, technologyAwarePolicy(policy) ? [...CREATIVE_ROLES, "scientist"] : CREATIVE_ROLES, `${label}.role`);
  // Generated ages are continuous; only finiteness is a runtime requirement.
  v8Number(talent.age, `${label}.age`);
  v8Persona(talent.actual, `${label}.actual`);
  v8Persona(talent.perceived, `${label}.perceived`);
  for (const key of ["fame", "salary", "workEthic", "skill"] as const) {
    v8Number(talent[key], `${label}.${key}`);
  }
  v8Boolean(talent.authored, `${label}.authored`);

  const disciplines = technologyAwarePolicy(policy) ? PERSON_DISCIPLINE_ORDER : DISCIPLINE_ORDER;
  const skills = v8Record(talent.skills, `${label}.skills`);
  const ceilings = v8Record(talent.ceilings, `${label}.ceilings`);
  const devRate = v8Record(talent.devRate, `${label}.devRate`);
  const workHistory = v8Record(talent.workHistory, `${label}.workHistory`);
  const genreExperience = v8Record(
    talent.genreExperience,
    `${label}.genreExperience`,
  );
  for (const record of [
    skills,
    ceilings,
    devRate,
    workHistory,
    genreExperience,
  ]) {
    v8ExactKeys(record, disciplines, [], label);
  }
  for (const discipline of disciplines) {
    const skillKeys = SKILL_ORDER[discipline];
    const disciplineSkills = v8Record(
      skills[discipline],
      `${label}.skills.${discipline}`,
    );
    const disciplineCeilings = v8Record(
      ceilings[discipline],
      `${label}.ceilings.${discipline}`,
    );
    v8ExactKeys(
      disciplineSkills,
      skillKeys,
      [],
      `${label}.skills.${discipline}`,
    );
    v8ExactKeys(
      disciplineCeilings,
      skillKeys,
      [],
      `${label}.ceilings.${discipline}`,
    );
    for (const skillKey of skillKeys) {
      const pair = v8Record(
        disciplineSkills[skillKey],
        `${label}.skills.${discipline}.${skillKey}`,
      );
      v8ExactKeys(
        pair,
        ["actual", "perceived"],
        [],
        `${label}.skills.${discipline}.${skillKey}`,
      );
      v8Number(pair.actual, `${label}.skills.${discipline}.${skillKey}.actual`);
      v8Number(
        pair.perceived,
        `${label}.skills.${discipline}.${skillKey}.perceived`,
      );
      v8Number(
        disciplineCeilings[skillKey],
        `${label}.ceilings.${discipline}.${skillKey}`,
      );
    }
    v8Number(devRate[discipline], `${label}.devRate.${discipline}`);
    v8Integer(workHistory[discipline], `${label}.workHistory.${discipline}`, 0);
    const disciplineExperience = v8Record(
      genreExperience[discipline],
      `${label}.genreExperience.${discipline}`,
    );
    v8ExactKeys(
      disciplineExperience,
      GENRE_ORDER,
      [],
      `${label}.genreExperience.${discipline}`,
    );
    for (const genre of GENRE_ORDER) {
      const pair = v8Record(
        disciplineExperience[genre],
        `${label}.genreExperience.${discipline}.${genre}`,
      );
      v8ExactKeys(
        pair,
        ["actual", "perceived"],
        [],
        `${label}.genreExperience.${discipline}.${genre}`,
      );
      v8Number(
        pair.actual,
        `${label}.genreExperience.${discipline}.${genre}.actual`,
      );
      v8Number(
        pair.perceived,
        `${label}.genreExperience.${discipline}.${genre}.perceived`,
      );
    }
  }
  return id;
}

function v8Concept(value: unknown, label: string): string {
  const concept = v8Record(value, label);
  v8ExactKeys(
    concept,
    [
      "id",
      "title",
      "genre",
      "baselineStrength",
      "originalityRaw",
      "baseNegativeCost",
      "requiredSlots",
      "roleRequirements",
    ],
    [],
    label,
  );
  const id = v8String(concept.id, `${label}.id`, true);
  v8String(concept.title, `${label}.title`, true);
  v8Enum(concept.genre, GENRE_ORDER, `${label}.genre`);
  v8Number(concept.baselineStrength, `${label}.baselineStrength`);
  v8Number(concept.originalityRaw, `${label}.originalityRaw`);
  v8Number(concept.baseNegativeCost, `${label}.baseNegativeCost`);
  const slots = v8Array(concept.requiredSlots, `${label}.requiredSlots`);
  for (let i = 0; i < slots.length; i++) {
    v8Enum(slots[i], CAST_SLOTS, `${label}.requiredSlots[${i}]`);
  }
  const requirements = v8Record(
    concept.roleRequirements,
    `${label}.roleRequirements`,
  );
  v8ExactKeys(requirements, CAST_SLOTS, [], `${label}.roleRequirements`);
  for (const slot of CAST_SLOTS) {
    const requirement = v8Record(
      requirements[slot],
      `${label}.roleRequirements.${slot}`,
    );
    v8ExactKeys(
      requirement,
      ["target", "tolerance"],
      [],
      `${label}.roleRequirements.${slot}`,
    );
    v8Persona(requirement.target, `${label}.roleRequirements.${slot}.target`);
    v8Number(
      requirement.tolerance,
      `${label}.roleRequirements.${slot}.tolerance`,
    );
  }
  return id;
}

function v8Market(value: unknown, label: string): void {
  const market = v8Record(value, label);
  v8ExactKeys(
    market,
    ["tick", "forces", "segments", "baseMarketValue", "competingSlate"],
    [],
    label,
  );
  v8Integer(market.tick, `${label}.tick`, 0);
  v8NumberRecord(market.forces, CULTURAL_FORCES, `${label}.forces`);
  v8Number(market.baseMarketValue, `${label}.baseMarketValue`);
  const segments = v8Array(market.segments, `${label}.segments`);
  const seenSegments = new Set<string>();
  for (let i = 0; i < segments.length; i++) {
    const segmentLabel = `${label}.segments[${i}]`;
    const segment = v8Record(segments[i], segmentLabel);
    v8ExactKeys(segment, ["id", "share", "taste"], [], segmentLabel);
    const id = v8Enum(segment.id, SEGMENT_IDS, `${segmentLabel}.id`);
    if (seenSegments.has(id)) v8Error(`${segmentLabel}.id`, "is duplicated");
    seenSegments.add(id);
    v8Number(segment.share, `${segmentLabel}.share`);
    v8Expression(segment.taste, `${segmentLabel}.taste`);
  }
  if (seenSegments.size !== SEGMENT_IDS.length) {
    v8Error(
      `${label}.segments`,
      "must contain each canonical segment exactly once",
    );
  }
  const competing = v8Array(market.competingSlate, `${label}.competingSlate`);
  for (let i = 0; i < competing.length; i++) {
    v8NumberRecord(
      competing[i],
      ["marketPressure"],
      `${label}.competingSlate[${i}]`,
    );
  }
}

function v8Era(value: unknown, label: string): void {
  const era = v8Record(value, label);
  v8ExactKeys(
    era,
    ["soundRequired", "televisionCompetition", "censorship", "costScale"],
    [],
    label,
  );
  v8Boolean(era.soundRequired, `${label}.soundRequired`);
  v8Boolean(era.televisionCompetition, `${label}.televisionCompetition`);
  v8Enum(
    era.censorship,
    ["none", "code", "ratings"] as const,
    `${label}.censorship`,
  );
  v8Number(era.costScale, `${label}.costScale`);
}

function v8FilmResult(
  value: unknown,
  label: string,
  talentIds: ReadonlySet<string>,
  conceptIds: ReadonlySet<string>,
): string {
  const film = v8Record(value, label);
  v8ExactKeys(
    film,
    [
      "productionId",
      "releaseTick",
      "delivered",
      "cohesion",
      "craft",
      "criticMean",
      "criticSigma",
      "criticScore",
      "reviewVariance",
      "segmentScores",
      "boxOffice",
      "conceptId",
      "directorId",
    ],
    ["participants", "forecast"],
    label,
  );
  const productionId = v8String(
    film.productionId,
    `${label}.productionId`,
    true,
  );
  v8Integer(film.releaseTick, `${label}.releaseTick`, 0);
  v8Expression(film.delivered, `${label}.delivered`);
  for (const key of [
    "cohesion",
    "craft",
    "criticMean",
    "criticSigma",
    "criticScore",
    "reviewVariance",
  ] as const) {
    v8Number(film[key], `${label}.${key}`);
  }
  v8NumberRecord(film.segmentScores, SEGMENT_IDS, `${label}.segmentScores`);
  v8NumberRecord(film.boxOffice, ["opening", "total"], `${label}.boxOffice`);
  const conceptId = v8String(film.conceptId, `${label}.conceptId`, true);
  if (!conceptIds.has(conceptId))
    v8Error(`${label}.conceptId`, "references unknown concept");
  const directorId = v8String(film.directorId, `${label}.directorId`, true);
  if (!talentIds.has(directorId))
    v8Error(`${label}.directorId`, "references unknown talent");
  if (Object.prototype.hasOwnProperty.call(film, "participants")) {
    v8Participants(film.participants, `${label}.participants`, talentIds);
  }
  if (Object.prototype.hasOwnProperty.call(film, "forecast")) {
    v8NumberRecord(
      film.forecast,
      ["expectedCriticScore", "expectedTotal", "expectedOpening"],
      `${label}.forecast`,
    );
  }
  return productionId;
}

function v8BroadcastItem(value: unknown, label: string): void {
  const item = v8Record(value, label);
  v8ExactKeys(
    item,
    ["subjectId", "topic", "facts", "template", "tick"],
    ["generatedCopy"],
    label,
  );
  v8String(item.subjectId, `${label}.subjectId`, true);
  v8Enum(
    item.topic,
    ["release", "talent", "studio", "cultural"] as const,
    `${label}.topic`,
  );
  v8String(item.template, `${label}.template`);
  v8Integer(item.tick, `${label}.tick`, 0);
  v8OptionalString(item, "generatedCopy", label);
  const facts = v8Record(item.facts, `${label}.facts`);
  v8ExactKeys(
    facts,
    ["subjectId", "direction"],
    ["filmId", "forecastBand", "realizedBand", "primaryCause"],
    `${label}.facts`,
  );
  v8String(facts.subjectId, `${label}.facts.subjectId`, true);
  v8Enum(
    facts.direction,
    ["better", "worse", "asExpected"] as const,
    `${label}.facts.direction`,
  );
  v8OptionalString(facts, "filmId", `${label}.facts`);
  for (const key of ["forecastBand", "realizedBand"] as const) {
    if (Object.prototype.hasOwnProperty.call(facts, key)) {
      v8Enum(facts[key], FORECAST_BANDS, `${label}.facts.${key}`);
    }
  }
  if (Object.prototype.hasOwnProperty.call(facts, "primaryCause")) {
    v8Enum(
      facts.primaryCause,
      ["craft", "cohesion", "promise", "timing", "reach"] as const,
      `${label}.facts.primaryCause`,
    );
  }
}

function v8CoverageContext(value: unknown, label: string): void {
  const context = v8Record(value, label);
  v8ExactKeys(
    context,
    ["subjectId", "previousAngle", "previousResult", "lastMentionTick"],
    [],
    label,
  );
  v8String(context.subjectId, `${label}.subjectId`, true);
  v8Enum(
    context.previousAngle,
    ["doubt", "praise", "neutral"] as const,
    `${label}.previousAngle`,
  );
  if (context.previousResult !== null) {
    v8Enum(
      context.previousResult,
      ["better", "worse", "asExpected"] as const,
      `${label}.previousResult`,
    );
  }
  v8Integer(context.lastMentionTick, `${label}.lastMentionTick`, 0);
}

function v8Founding(
  value: unknown,
  label: string,
  talentIds: ReadonlySet<string>,
): void {
  if (value === null) return;
  const founding = v8Record(value, label);
  v8ExactKeys(founding, ["applicantIds", "budget", "spentBonus"], [], label);
  v8StringArray(founding.applicantIds, `${label}.applicantIds`, talentIds);
  v8Number(founding.budget, `${label}.budget`);
  v8Number(founding.spentBonus, `${label}.spentBonus`);
}

function v8Contract(
  value: unknown,
  label: string,
  talentIds: ReadonlySet<string>,
): void {
  const contract = v8Record(value, label);
  v8ExactKeys(
    contract,
    [
      "talentId",
      "annualSalary",
      "signingBonus",
      "startWeek",
      "endWeekExclusive",
      "termWeeks",
    ],
    [],
    label,
  );
  const talentId = v8String(contract.talentId, `${label}.talentId`, true);
  if (!talentIds.has(talentId))
    v8Error(`${label}.talentId`, "references unknown talent");
  v8Number(contract.annualSalary, `${label}.annualSalary`);
  v8Number(contract.signingBonus, `${label}.signingBonus`);
  v8Integer(contract.startWeek, `${label}.startWeek`, 0);
  v8Integer(contract.endWeekExclusive, `${label}.endWeekExclusive`, 0);
  v8Integer(contract.termWeeks, `${label}.termWeeks`, 0);
}

function v8LedgerEntry(
  value: unknown,
  label: string,
  talentIds: ReadonlySet<string>,
  policy: LiveStateValidationPolicy = "historical",
): void {
  const entry = v8Record(value, label);
  const constructionAware = policy === "annex-v1" || placementAwarePolicy(policy);
  v8ExactKeys(
    entry,
    ["week", "kind", "amount", "note"],
    constructionAware
      ? ["talentId", "productionId", "constructionProjectId"]
      : ["talentId", "productionId"],
    label,
  );
  v8Integer(entry.week, `${label}.week`, 0);
  // P16 r2 (review F30): "rights-p16" is its predecessor policy's kind list EXTENDED by the P16 kinds (it is
  // cancellation-aware, so the chain below yields the predecessor list); a later era's kinds join additively.
  v8Enum(
    entry.kind,
    [...(loansAwarePolicy(policy)
      ? [...V14_LEDGER_KINDS, "researchPayroll", "researchSpend", "technologyAdoption", "constructionRefund", "loanPrincipal", "loanInstallment", "claimPayment"]
      : cancellationAwarePolicy(policy)
      ? [...V14_LEDGER_KINDS, "researchPayroll", "researchSpend", "technologyAdoption", "constructionRefund"]
      : technologyAwarePolicy(policy)
      ? [...V14_LEDGER_KINDS, "researchPayroll", "researchSpend", "technologyAdoption"]
      : policy === "sets-v14"
      ? V14_LEDGER_KINDS
      : policy === "property-v13"
        ? V13_LEDGER_KINDS
        : policy === "placement-v12"
          ? V12_LEDGER_KINDS
          : policy === "annex-v1"
            ? V11_LEDGER_KINDS
            : LEDGER_KINDS),
      ...(rightsAwarePolicy(policy) ? [...P16_LEDGER_KINDS,'absorbedRunRevenue'] : []),
      ...(policy === "tv-p18" ? [...TV_LEDGER_KINDS, "landPurchase", "lotRoadwork", "actorTraining"] : [])],
    `${label}.kind`,
  );
  v8Number(entry.amount, `${label}.amount`);
  // P15B (V46): a principal is a positive whole receipt, an installment and a claim payment negative
  // whole charges; the loan rows carry no correlation and a claim payment names its claimant.
  if (loansAwarePolicy(policy) && ["loanPrincipal", "loanInstallment", "claimPayment"].includes(String(entry.kind))) {
    const positive = entry.kind === "loanPrincipal";
    if (!Number.isInteger(entry.amount) || (positive ? (entry.amount as number) <= 0 : (entry.amount as number) >= 0)) {
      v8Error(`${label}.amount`, `${String(entry.kind)} ${positive ? "must be a positive whole-dollar receipt" : "must be a negative whole-dollar charge"}`);
    }
    for (const key of ["productionId", "constructionProjectId", ...(entry.kind === "claimPayment" ? [] : ["talentId"])]) {
      if (Object.hasOwn(entry, key)) v8Error(`${label}.${key}`, "is forbidden for a loan ledger row");
    }
    if (entry.kind === "claimPayment") v8String(entry.talentId, `${label}.talentId`, true);
  }
  if (["landPurchase","lotRoadwork","actorTraining"].includes(String(entry.kind)) && ["talentId", "productionId", "constructionProjectId"].some(key => Object.hasOwn(entry, key))) v8Error(label, "this ledger category cannot identify a person, production or construction project");
  if (rightsAwarePolicy(policy) && entry.kind === 'absorbedRunRevenue') {
    if ((entry.amount as number) <= 0) v8Error(`${label}.amount`, 'must be positive earned run revenue');
    for(const key of ['talentId','productionId','constructionProjectId']) if(Object.hasOwn(entry,key)) v8Error(`${label}.${key}`,'is forbidden for absorption run revenue');
  }
  // P16: a rights money row is a whole-dollar amount with no correlation key; a diligence fee is a charge.
  // P18: a television row is a whole-dollar movement with no correlation key; receipts positive, unit spend, advance
  // refund and cancellation charge negative (contract §5).
  // Its reconciliation with the television receipts is the Save51 root validator's (tvSave.ts).
  if (policy === "tv-p18" && (TV_LEDGER_KINDS as readonly string[]).includes(String(entry.kind))) {
    const positive = entry.kind === "tvAdvance" || entry.kind === "tvMilestonePayment";
    if (!Number.isInteger(entry.amount) || (positive ? (entry.amount as number) <= 0 : (entry.amount as number) >= 0)) {
      v8Error(`${label}.amount`, `${String(entry.kind)} ${positive ? "must be a positive whole-dollar receipt" : "must be a negative whole-dollar charge"}`);
    }
    for (const key of ["talentId", "productionId", "constructionProjectId"]) {
      if (Object.hasOwn(entry, key)) v8Error(`${label}.${key}`, "is forbidden for a television ledger row");
    }
  }
  if (rightsAwarePolicy(policy) && (P16_LEDGER_KINDS as readonly string[]).includes(String(entry.kind))) {
    if (entry.kind !== "acquisitionOutlay" && !Number.isInteger(entry.amount)) v8Error(`${label}.amount`, "must be a whole-dollar rights amount");
    if (entry.kind === "dueDiligenceFee" && (entry.amount as number) >= 0) v8Error(`${label}.amount`, "must be a negative whole-dollar diligence charge");
    for (const key of ["talentId", "productionId", "constructionProjectId"]) {
      if (Object.hasOwn(entry, key)) v8Error(`${label}.${key}`, "is forbidden for a rights ledger row");
    }
  }
  if (technologyAwarePolicy(policy) && ["researchPayroll", "researchSpend", "technologyAdoption"].includes(String(entry.kind))) {
    if (!Number.isInteger(entry.amount) || (entry.amount as number) >= 0) v8Error(`${label}.amount`, "must be a negative whole-dollar charge");
    for (const key of ["talentId", "productionId", "constructionProjectId"]) {
      if (Object.hasOwn(entry, key)) v8Error(`${label}.${key}`, "is forbidden for a technology ledger row");
    }
  }
  v8String(entry.note, `${label}.note`);
  if (Object.prototype.hasOwnProperty.call(entry, "talentId")) {
    const talentId = v8String(entry.talentId, `${label}.talentId`, true);
    if (!talentIds.has(talentId))
      v8Error(`${label}.talentId`, "references unknown talent");
  }
  v8OptionalString(entry, "productionId", label);
  if (placementAwarePolicy(policy)) {
    // Placement Core V12 widens the correlation to any catalog project id and adds
    // the weekly operating row. The exact identity, week, price, and note are
    // proved against the placement record by assertStudioPlacementInvariants; this
    // structural pass only enforces what a row may CARRY.
    const hasConstructionProjectId = Object.prototype.hasOwnProperty.call(
      entry,
      "constructionProjectId",
    );
    // C1-M3a: the refund shares the capex row's correlation field, because the
    // shared project id IS the link between committing capital and recovering it.
    const correlatedKind =
      entry.kind === "constructionCapex" ||
      (propertyAwarePolicy(policy) && entry.kind === "facilityDemolitionRefund") ||
      // P13B-S6: the cancellation refund shares the capex row's correlation for the
      // same reason the demolition refund does — the project id IS the link between
      // committing capital and getting part of it back.
      (cancellationAwarePolicy(policy) && entry.kind === "constructionRefund");
    if (correlatedKind) {
      if (!hasConstructionProjectId) {
        v8Error(
          `${label}.constructionProjectId`,
          `is required for ${String(entry.kind)}`,
        );
      }
      v8String(entry.constructionProjectId, `${label}.constructionProjectId`, true);
      if (
        Object.prototype.hasOwnProperty.call(entry, "talentId") ||
        Object.prototype.hasOwnProperty.call(entry, "productionId")
      ) {
        v8Error(
          label,
          `${String(entry.kind)} cannot carry talentId or productionId`,
        );
      }
    } else if (hasConstructionProjectId) {
      v8Error(
        `${label}.constructionProjectId`,
        propertyAwarePolicy(policy)
          ? "is forbidden unless kind is constructionCapex or facilityDemolitionRefund"
          : "is forbidden unless kind is constructionCapex",
      );
    }
    if (propertyAwarePolicy(policy) && entry.kind === "facilityDemolitionRefund") {
      // A refund is the one INFLOW in the construction family. A negative or zero
      // "refund" would be a disguised charge; the exact depreciated amount and its
      // correlation to a real prior capex row are proved by the placement
      // invariants, which run over the whole state.
      if (typeof entry.amount !== "number" || !(entry.amount > 0)) {
        v8Error(`${label}.amount`, "must be a positive credit");
      }
      if (entry.note !== FACILITY_DEMOLITION_LEDGER_NOTE) {
        v8Error(
          `${label}.note`,
          `must equal ${JSON.stringify(FACILITY_DEMOLITION_LEDGER_NOTE)}`,
        );
      }
    }
    if (entry.kind === "facilityOpex") {
      if (
        Object.prototype.hasOwnProperty.call(entry, "talentId") ||
        Object.prototype.hasOwnProperty.call(entry, "productionId")
      ) {
        v8Error(
          label,
          "facilityOpex cannot carry talentId or productionId",
        );
      }
      if (entry.note !== FACILITY_OPEX_LEDGER_NOTE) {
        v8Error(
          `${label}.note`,
          `must equal ${JSON.stringify(FACILITY_OPEX_LEDGER_NOTE)}`,
        );
      }
    }
    // C2a-M1: what a SET capital row may carry. A set is not a facility and not
    // a film, so a set row correlates to neither: no talentId, no productionId,
    // and no constructionProjectId (the `else if` above already refuses that
    // one, since a set kind is never a `correlatedKind`). The set's own identity
    // travels in the note, which is why the note must say something. M2's
    // producers add the exact-note law when there are exact notes to pin.
    if ((V14_ONLY_LEDGER_KINDS as readonly string[]).includes(String(entry.kind))) {
      if (
        Object.prototype.hasOwnProperty.call(entry, "talentId") ||
        Object.prototype.hasOwnProperty.call(entry, "productionId")
      ) {
        v8Error(
          label,
          `${String(entry.kind)} cannot carry talentId or productionId`,
        );
      }
      v8String(entry.note, `${label}.note`, true);
      if (entry.kind === "setDemolitionRefund") {
        // The one INFLOW in the set family, exactly as facilityDemolitionRefund
        // is in the facility family. A negative or zero "refund" is a disguised
        // charge wearing a credit's name.
        if (typeof entry.amount !== "number" || !(entry.amount > 0)) {
          v8Error(`${label}.amount`, "must be a positive credit");
        }
      } else if (typeof entry.amount !== "number" || !(entry.amount < 0)) {
        v8Error(`${label}.amount`, "must be a debit");
      }
    }
  } else if (policy === "annex-v1") {
    const hasConstructionProjectId = Object.prototype.hasOwnProperty.call(
      entry,
      "constructionProjectId",
    );
    if (entry.kind === "constructionCapex") {
      if (!hasConstructionProjectId) {
        v8Error(
          `${label}.constructionProjectId`,
          "is required for constructionCapex",
        );
      }
      if (entry.constructionProjectId !== ANNEX_PROJECT_ID) {
        v8Error(
          `${label}.constructionProjectId`,
          `must equal ${JSON.stringify(ANNEX_PROJECT_ID)}`,
        );
      }
      if (
        Object.prototype.hasOwnProperty.call(entry, "talentId") ||
        Object.prototype.hasOwnProperty.call(entry, "productionId")
      ) {
        v8Error(
          label,
          "constructionCapex cannot carry talentId or productionId",
        );
      }
      if (entry.note !== ANNEX_LEDGER_NOTE) {
        v8Error(
          `${label}.note`,
          `must equal ${JSON.stringify(ANNEX_LEDGER_NOTE)}`,
        );
      }
    } else if (hasConstructionProjectId) {
      v8Error(
        `${label}.constructionProjectId`,
        "is forbidden unless kind is constructionCapex",
      );
    }
  }
}

function v8TheatricalRun(
  value: unknown,
  label: string,
  releasedIds: ReadonlySet<string>,
  conceptIds: ReadonlySet<string>,
): void {
  const run = v8Record(value, label);
  v8ExactKeys(
    run,
    [
      "productionId",
      "conceptId",
      "releaseTick",
      "totalWeeks",
      "weekIndex",
      "weeklyGross",
      "studioShare",
      "cumulativeGrossPaid",
      "cumulativeStudioRevenuePaid",
      "economyModelVersion",
      "status",
    ],
    [],
    label,
  );
  const productionId = v8String(
    run.productionId,
    `${label}.productionId`,
    true,
  );
  if (!releasedIds.has(productionId)) {
    v8Error(`${label}.productionId`, "references an unknown released film");
  }
  const conceptId = v8String(run.conceptId, `${label}.conceptId`, true);
  if (!conceptIds.has(conceptId))
    v8Error(`${label}.conceptId`, "references unknown concept");
  v8Integer(run.releaseTick, `${label}.releaseTick`, 0);
  const totalWeeks = v8Integer(run.totalWeeks, `${label}.totalWeeks`, 1);
  v8Integer(run.weekIndex, `${label}.weekIndex`, 0, totalWeeks);
  const weeklyGross = v8Array(run.weeklyGross, `${label}.weeklyGross`);
  if (weeklyGross.length !== totalWeeks) {
    v8Error(`${label}.weeklyGross`, "length must equal totalWeeks");
  }
  for (let i = 0; i < weeklyGross.length; i++) {
    v8Number(weeklyGross[i], `${label}.weeklyGross[${i}]`);
  }
  for (const key of [
    "studioShare",
    "cumulativeGrossPaid",
    "cumulativeStudioRevenuePaid",
  ] as const) {
    v8Number(run[key], `${label}.${key}`);
  }
  v8Integer(run.economyModelVersion, `${label}.economyModelVersion`, 0);
  v8Enum(
    run.status,
    ["active", "completed", "legacyCompleted"] as const,
    `${label}.status`,
  );
}

function v8CareerEvent(
  value: unknown,
  label: string,
  talentIds: ReadonlySet<string>,
  releasedIds: ReadonlySet<string>,
): void {
  const event = v8Record(value, label);
  v8ExactKeys(
    event,
    [
      "eventId",
      "talentId",
      "filmId",
      "filmTitle",
      "releaseWeek",
      "genre",
      "role",
      "billingWeight",
      "discipline",
      "ovrBefore",
      "ovrAfter",
      "skillsBefore",
      "skillsAfter",
      "skillDeltas",
      "genreExpBefore",
      "genreExpAfter",
      "workHistoryBefore",
      "workHistoryAfter",
      "starPowerBefore",
      "starPowerAfter",
      "starPowerDelta",
      "realizedOpening",
      "realizedTotal",
      "audienceScore",
      "criticScore",
      "forecastComparator",
      "reasonCodes",
    ],
    [],
    label,
  );
  v8String(event.eventId, `${label}.eventId`, true);
  const talentId = v8String(event.talentId, `${label}.talentId`, true);
  if (!talentIds.has(talentId))
    v8Error(`${label}.talentId`, "references unknown talent");
  const filmId = v8String(event.filmId, `${label}.filmId`, true);
  if (!releasedIds.has(filmId))
    v8Error(`${label}.filmId`, "references unknown released film");
  v8String(event.filmTitle, `${label}.filmTitle`, true);
  v8Integer(event.releaseWeek, `${label}.releaseWeek`, 0);
  v8Enum(event.genre, GENRE_ORDER, `${label}.genre`);
  v8Enum(event.role, PARTICIPANT_ROLES, `${label}.role`);
  v8Enum(event.discipline, DISCIPLINE_ORDER, `${label}.discipline`);
  for (const key of [
    "billingWeight",
    "ovrBefore",
    "ovrAfter",
    "genreExpBefore",
    "genreExpAfter",
    "workHistoryBefore",
    "workHistoryAfter",
    "starPowerBefore",
    "starPowerAfter",
    "starPowerDelta",
    "realizedOpening",
    "realizedTotal",
    "audienceScore",
    "criticScore",
    "forecastComparator",
  ] as const) {
    v8Number(event[key], `${label}.${key}`);
  }
  const discipline = v8Enum(
    event.discipline,
    DISCIPLINE_ORDER,
    `${label}.discipline`,
  );
  const skillKeys = SKILL_ORDER[discipline];
  v8NumberRecord(event.skillsBefore, skillKeys, `${label}.skillsBefore`);
  v8NumberRecord(event.skillsAfter, skillKeys, `${label}.skillsAfter`);
  v8NumberRecord(event.skillDeltas, skillKeys, `${label}.skillDeltas`);
  const reasons = v8Array(event.reasonCodes, `${label}.reasonCodes`);
  for (let i = 0; i < reasons.length; i++) {
    v8Enum(reasons[i], CAREER_REASON_CODES, `${label}.reasonCodes[${i}]`);
  }
}

function v8Publicity(value: unknown, label: string): void {
  const publicity = v8Record(value, label);
  v8ExactKeys(publicity, ["lastUsedWeek", "byTier"], [], label);
  const validateClock = (clock: unknown, clockLabel: string): void => {
    if (clock !== null) v8Integer(clock, clockLabel, 0);
  };
  validateClock(publicity.lastUsedWeek, `${label}.lastUsedWeek`);
  const byTier = v8Record(publicity.byTier, `${label}.byTier`);
  v8ExactKeys(byTier, ["whisper", "push", "blitz"], [], `${label}.byTier`);
  for (const tier of ["whisper", "push", "blitz"] as const) {
    validateClock(byTier[tier], `${label}.byTier.${tier}`);
  }
}

function checkV8LiveState(
  state: Record<string, unknown>,
  policy: LiveStateValidationPolicy = "historical",
  carriedProduction?: CarriedProductionAuthority): void {
  const label = "state";
  v8ExactKeys(state, V8_STATE_KEYS, [], label);
  v8AssertPlainJson(state, label);
  v8String(state.seed, "state.seed");
  const rngState = v8String(state.rngState, "state.rngState", true);
  try {
    RngStream.deserialize(rngState);
  } catch (error) {
    v8Error("state.rngState", `is invalid — ${(error as Error).message}`);
  }
  v8Market(state.market, "state.market");
  v8Era(state.era, "state.era");

  const talent = v8Array(state.talent, "state.talent");
  const talentIds = new Set<string>();
  for (let i = 0; i < talent.length; i++) {
    const id = v8Talent(talent[i], `state.talent[${i}]`, policy);
    if (talentIds.has(id)) v8Error(`state.talent[${i}].id`, "is duplicated");
    talentIds.add(id);
  }

  const concepts = v8Array(state.concepts, "state.concepts");
  const conceptIds = new Set<string>();
  for (let i = 0; i < concepts.length; i++) {
    const id = v8Concept(concepts[i], `state.concepts[${i}]`);
    if (conceptIds.has(id)) v8Error(`state.concepts[${i}].id`, "is duplicated");
    conceptIds.add(id);
  }

  const ownConceptIds=new Set(conceptIds);
  for(const concept of carriedProduction?.concepts??[])conceptIds.add(v8Concept(concept,"current49.carriedConcept"));
  for(const production of carriedProduction?.originalProductions??[])v8Production(production,"current49.carriedProduction",talentIds,conceptIds);
  const studio = v8Record(state.studio, "state.studio");
  v8ExactKeys(
    studio,
    ["cash", "standing", "activeProductions", "releasedFilms"],
    [],
    "state.studio",
  );
  v8Number(studio.cash, "state.studio.cash");
  v8NumberRecord(
    studio.standing,
    ["audienceAwareness", "industryPrestige", "commercialConfidence"],
    "state.studio.standing",
  );
  const active = v8Array(
    studio.activeProductions,
    "state.studio.activeProductions",
  );
  const activeIds = new Set<string>();
  for (let i = 0; i < active.length; i++) {
    if(carriedProduction){
      const row=v8Record(active[i],"current49.nativeProduction");
      if(!ownConceptIds.has(row.conceptId as string)){
        const project=carriedProduction.productionScripts.get(row.id as string);
        if(!project||project.conceptId!==row.conceptId||project.status!=="inProduction")v8Error("current49.nativeProduction","lacks exact carried production receipt");
      }
    }
    const id = v8Production(
      active[i],
      `state.studio.activeProductions[${i}]`,
      talentIds,
      conceptIds,
    );
    if (activeIds.has(id)) {
      v8Error(`state.studio.activeProductions[${i}].id`, "is duplicated");
    }
    activeIds.add(id);
  }
  const released = v8Array(studio.releasedFilms, "state.studio.releasedFilms");
  const releasedIds = new Set<string>();
  for (let i = 0; i < released.length; i++) {
    if(carriedProduction){
      const row=v8Record(released[i],"current49.nativeProduction");
      if(!ownConceptIds.has(row.conceptId as string)){
        const project=carriedProduction.productionScripts.get(row.productionId as string);
        if(!project||project.conceptId!==row.conceptId||project.status!=="produced")v8Error("current49.nativeProduction","lacks exact carried production receipt");
      }
    }
    const id = v8FilmResult(
      released[i],
      `state.studio.releasedFilms[${i}]`,
      talentIds,
      conceptIds,
    );
    if (releasedIds.has(id))
      v8Error(`state.studio.releasedFilms[${i}].productionId`, "is duplicated");
    if (activeIds.has(id)) {
      v8Error(
        `state.studio.releasedFilms[${i}].productionId`,
        "is also an active production",
      );
    }
    releasedIds.add(id);
  }

  v8Founding(state.founding, "state.founding", talentIds);
  const contracts = v8Array(state.contracts, "state.contracts");
  for (let i = 0; i < contracts.length; i++) {
    v8Contract(contracts[i], `state.contracts[${i}]`, talentIds);
  }
  const ledger = v8Array(state.ledger, "state.ledger");
  for (let i = 0; i < ledger.length; i++) {
    v8LedgerEntry(ledger[i], `state.ledger[${i}]`, talentIds, policy);
  }
  v8StringArray(state.freeAgents, "state.freeAgents", talentIds);
  const theatricalRuns = v8Array(state.theatricalRuns, "state.theatricalRuns");
  for (let i = 0; i < theatricalRuns.length; i++) {
    v8TheatricalRun(
      theatricalRuns[i],
      `state.theatricalRuns[${i}]`,
      releasedIds,
      conceptIds,
    );
  }
  const careerEvents = v8Array(state.careerEvents, "state.careerEvents");
  for (let i = 0; i < careerEvents.length; i++) {
    v8CareerEvent(
      careerEvents[i],
      `state.careerEvents[${i}]`,
      talentIds,
      releasedIds,
    );
  }
  const broadcasts = v8Array(state.broadcastItems, "state.broadcastItems");
  for (let i = 0; i < broadcasts.length; i++) {
    v8BroadcastItem(broadcasts[i], `state.broadcastItems[${i}]`);
  }
  const coverage = v8Array(state.coverageContexts, "state.coverageContexts");
  for (let i = 0; i < coverage.length; i++) {
    v8CoverageContext(coverage[i], `state.coverageContexts[${i}]`);
  }
  v8Boolean(state.economyEngagedEver, "state.economyEngagedEver");
  v8Publicity(state.publicity, "state.publicity");
  // `operations` receives exact-key and cross-state validation separately below.
  v8Record(state.operations, "state.operations");
}

function requiredNonEmptyString(
  record: Record<string, unknown>,
  field: string,
  label: string,
): string {
  const value = record[field];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${label}.${field} must be a non-empty string`);
  }
  return value;
}

function requiredArray(
  record: Record<string, unknown>,
  field: string,
  label: string,
): unknown[] {
  const value = record[field];
  if (!Array.isArray(value))
    throw new Error(`${label}.${field} is missing or not an array`);
  return value;
}

function asCapability(value: unknown, label: string): OperationsCapability {
  if (!(OPERATIONS_CAPABILITIES as readonly unknown[]).includes(value)) {
    throw new Error(
      `${label} must be a known facility capability (got ${JSON.stringify(value)})`,
    );
  }
  return value as OperationsCapability;
}

function asPhase(value: unknown, label: string): OperationsPhase {
  if (!(OPERATIONS_PHASES as readonly unknown[]).includes(value)) {
    throw new Error(
      `${label} must be a known production phase (got ${JSON.stringify(value)})`,
    );
  }
  return value as OperationsPhase;
}

// C2a-M0: `phaseForRemainingTicks`, `REQUIRED_CAPABILITIES`, and `NEXT_PHASE`
// used to be a SECOND copy of the engine's phase machinery, living here so the
// validator could refuse a malformed workflow without importing typed core logic.
// Two copies of one table is two tables, and C2 is about to change what a phase
// requires — so all three now come from `productionPhases.ts`, the single source
// `operations.ts` reads as well. The validator keeps its own reading of the
// countdown (null, not a throw) because it is holding untrusted JSON and owns the
// message; that is a named function over the shared table, not a second table.

/**
 * The V14 `ProductionWorkflow.bindings` leaf (§8.1). Structural, plus the ONE
 * cross-check that makes the leaf trustworthy: `stageFacilityId` MIRRORS the
 * workflow's live soundstage reservation. The reservation is the authority; the
 * binding is its record. A save that disagreed with itself about which stage a
 * picture stands on would be a save whose migration derivation (§8.3) is a guess.
 *
 * The other four fields are M2's and are only range-checked here: `setId`,
 * `lockedNovelty`, and `lockedUplift` are bound atomically with the stage at
 * rehearsal entry, and `requiresSetBinding` is minted at greenlight.
 */
function checkWorkflowBindings(
  value: unknown,
  label: string,
  soundstageFacilityIds: ReadonlySet<string>,
): void {
  if (!isRecord(value)) {
    throw new Error(`${label} must be a plain object`);
  }
  v8ExactKeys(
    value,
    [
      "requiresSetBinding",
      "stageFacilityId",
      "setId",
      "lockedNovelty",
      "lockedUplift",
      "heldSinceWeek",
    ],
    [],
    label,
  );
  v8Boolean(value.requiresSetBinding, `${label}.requiresSetBinding`);

  const expectedStage =
    soundstageFacilityIds.size === 1 ? [...soundstageFacilityIds][0]! : null;
  if (value.stageFacilityId !== expectedStage) {
    throw new Error(
      `${label}.stageFacilityId must be ${expectedStage === null ? "null" : JSON.stringify(expectedStage)} — the workflow's live soundstage reservation`,
    );
  }

  if (value.setId !== null) v8String(value.setId, `${label}.setId`, true);
  if (value.lockedNovelty !== null) {
    const lockedNovelty = v8Number(value.lockedNovelty, `${label}.lockedNovelty`);
    if (lockedNovelty < 0 || lockedNovelty > 1) {
      v8Error(`${label}.lockedNovelty`, "must be within [0, 1]");
    }
  }
  if (value.lockedUplift !== null) {
    v8Number(value.lockedUplift, `${label}.lockedUplift`);
  }
  if (value.heldSinceWeek !== null) {
    v8Integer(value.heldSinceWeek, `${label}.heldSinceWeek`, 0);
  }
  // A locked uplift term without a bound set is a snapshot of nothing.
  if (
    value.setId === null &&
    (value.lockedNovelty !== null || value.lockedUplift !== null)
  ) {
    throw new Error(
      `${label} cannot carry a locked uplift term without a bound set`,
    );
  }
}

// Validate the complete authoritative operations surface rather than accepting it as
// display-only data. A malformed reservation or workflow changes the release clock, so
// it must fail at import instead of silently overbooking a facility or desynchronizing a
// production. This is deliberately local to the save boundary; it consumes no RNG and
// mutates nothing.
function checkOperationsContext(
  context: { operations: unknown; activeProductions: unknown; engaged: unknown; founding: unknown },
  label: string,
  policy: LiveStateValidationPolicy = "historical",
): StudioOperations {
  if (!isRecord(context.operations)) {
    throw new Error(`${label}: context.operations is missing or not an object`);
  }
  const operations = context.operations;
  v8ExactKeys(
    operations,
    ["mode", "facilities", "workflows"],
    [],
    `${label}: context.operations`,
  );
  if (operations.mode !== "legacy" && operations.mode !== "managed") {
    throw new Error(
      `${label}: context.operations.mode must be "legacy" or "managed" (got ${JSON.stringify(operations.mode)})`,
    );
  }
  const facilitiesRaw = requiredArray(
    operations,
    "facilities",
    `${label}: context.operations`,
  );
  const workflowsRaw = requiredArray(
    operations,
    "workflows",
    `${label}: context.operations`,
  );

  if (operations.mode === "legacy") {
    if (facilitiesRaw.length !== 0 || workflowsRaw.length !== 0) {
      throw new Error(
        `${label}: legacy operations must have empty facilities and workflows (migration never invents operational history)`,
      );
    }
    return operations as StudioOperations;
  }

  if (context.engaged !== true || context.founding !== null) {
    throw new Error(
      `${label}: managed operations require a founded, economy-engaged studio`,
    );
  }

  const facilities = new Map<
    string,
    { capability: FacilityCapability; capacity: number }
  >();
  for (let i = 0; i < facilitiesRaw.length; i++) {
    const itemLabel = `${label}: context.operations.facilities[${i}]`;
    const raw = facilitiesRaw[i];
    if (!isRecord(raw)) throw new Error(`${itemLabel} is not an object`);
    v8ExactKeys(raw, ["id", "name", "capability", "capacity"], [], itemLabel);
    const id = requiredNonEmptyString(raw, "id", itemLabel);
    requiredNonEmptyString(raw, "name", itemLabel);
    if (facilities.has(id))
      throw new Error(`${label}: duplicate facility id ${JSON.stringify(id)}`);
    const capability = technologyAwarePolicy(policy) && raw.capability === "laboratory"
      ? "laboratory" : asCapability(raw.capability, `${itemLabel}.capability`);
    // P13B-S4: under a placement-aware policy a body CLOSED for a conversion
    // carries `capacity: 0` for the duration of the work. That is a domain law
    // about WHICH ids may be zero and when, and it is proved exactly by
    // assertStudioPlacementInvariants over the whole state immediately after this
    // shape pass — so the shape pass admits the zero and nothing else. A frozen
    // V8–V11 projection predates conversion entirely and keeps the strict floor.
    const placementAware = placementAwarePolicy(policy);
    if (
      typeof raw.capacity !== "number" ||
      !Number.isInteger(raw.capacity) ||
      raw.capacity < (placementAware ? 0 : 1)
    ) {
      throw new Error(
        `${itemLabel}.capacity must be a ${placementAware ? "non-negative" : "positive"} integer`,
      );
    }
    facilities.set(id, { capability, capacity: raw.capacity });
  }
  // The four-capability presence law is a fact about the ENDOWED founding plant,
  // which is the only plant V8–V11 histories can carry. Under a placement-aware
  // policy this is the nested frozen projection of a V12+ save, and the exact
  // facility set — founding (as the PROPERTY provides it, P09) plus placed — is
  // proved immediately afterwards by the placement authority, which is the one
  // law a bare-lot studio (empty until it builds) answers to.
  if (!placementAwarePolicy(policy)) {
    for (const capability of OPERATIONS_CAPABILITIES) {
      if (
        ![...facilities.values()].some(
          (facility) => facility.capability === capability,
        )
      ) {
        throw new Error(
          `${label}: managed operations have no facility for ${capability}`,
        );
      }
    }
  }

  if (
    !Array.isArray(context.activeProductions)
  ) {
    throw new Error(
      `${label}: context.activeProductions is missing or not an array`,
    );
  }
  const productions = new Map<string, Record<string, unknown>>();
  for (let i = 0; i < context.activeProductions.length; i++) {
    const raw = context.activeProductions[i];
    const itemLabel = `${label}: context.activeProductions[${i}]`;
    if (!isRecord(raw)) throw new Error(`${itemLabel} is not an object`);
    const id = requiredNonEmptyString(raw, "id", itemLabel);
    if (productions.has(id))
      throw new Error(
        `${label}: duplicate active production id ${JSON.stringify(id)}`,
      );
    productions.set(id, raw);
  }

  const workflowIds = new Set<string>();
  const occupiedSlots = new Set<string>();
  const taskIds = new Set<string>();
  for (let i = 0; i < workflowsRaw.length; i++) {
    const raw = workflowsRaw[i];
    const itemLabel = `${label}: context.operations.workflows[${i}]`;
    if (!isRecord(raw)) throw new Error(`${itemLabel} is not an object`);
    // LEG 3 of the V14 boundary (§8.3, the widened-leaf rule): the workflow key
    // list is VERSION-AWARE. Pre-V14 boundaries still refuse `bindings`
    // outright; V14 requires it. A leaf that is merely "allowed" on both sides
    // would make the historical boundary nominal — a V13 file could carry a
    // stage binding it has no schema for, and a V14 file could omit the leaf its
    // migrator promises is always there.
    v8ExactKeys(
      raw,
      setsAwarePolicy(policy)
        ? ["productionId", "phase", "reservations", "shootingTask", "blocker", "bindings"]
        : ["productionId", "phase", "reservations", "shootingTask", "blocker"],
      [],
      itemLabel,
    );
    const productionId = requiredNonEmptyString(raw, "productionId", itemLabel);
    if (workflowIds.has(productionId)) {
      throw new Error(
        `${label}: duplicate workflow for production ${JSON.stringify(productionId)}`,
      );
    }
    workflowIds.add(productionId);
    const production = productions.get(productionId);
    if (!production) {
      throw new Error(
        `${itemLabel} references missing active production ${JSON.stringify(productionId)}`,
      );
    }
    const phase = asPhase(raw.phase, `${itemLabel}.phase`);
    if (
      typeof production.remainingTicks !== "number" ||
      !Number.isInteger(production.remainingTicks)
    ) {
      throw new Error(
        `${itemLabel} owns a production with invalid remainingTicks`,
      );
    }
    const expectedPhase = productionPhaseForRemainingTicksOrNull(
      production.remainingTicks,
    );
    if (phase !== expectedPhase) {
      throw new Error(
        `${itemLabel}.phase ${JSON.stringify(phase)} disagrees with remainingTicks ${production.remainingTicks} (expected ${JSON.stringify(expectedPhase)})`,
      );
    }

    const reservationsRaw = requiredArray(raw, "reservations", itemLabel);
    const reservationCapabilities: OperationsCapability[] = [];
    const soundstageFacilityIds = new Set<string>();
    for (let j = 0; j < reservationsRaw.length; j++) {
      const reservation = reservationsRaw[j];
      const reservationLabel = `${itemLabel}.reservations[${j}]`;
      if (!isRecord(reservation))
        throw new Error(`${reservationLabel} is not an object`);
      v8ExactKeys(
        reservation,
        ["productionId", "facilityId", "capability", "slot", "phase"],
        [],
        reservationLabel,
      );
      if (reservation.productionId !== productionId) {
        throw new Error(
          `${reservationLabel}.productionId must match its owning workflow`,
        );
      }
      const facilityId = requiredNonEmptyString(
        reservation,
        "facilityId",
        reservationLabel,
      );
      const facility = facilities.get(facilityId);
      if (!facility) {
        throw new Error(
          `${reservationLabel} references missing facility ${JSON.stringify(facilityId)}`,
        );
      }
      const capability = asCapability(
        reservation.capability,
        `${reservationLabel}.capability`,
      );
      if (capability !== facility.capability) {
        throw new Error(
          `${reservationLabel}.capability disagrees with facility ${JSON.stringify(facilityId)}`,
        );
      }
      if (
        typeof reservation.slot !== "number" ||
        !Number.isInteger(reservation.slot) ||
        reservation.slot < 0 ||
        reservation.slot >= facility.capacity
      ) {
        throw new Error(
          `${reservationLabel}.slot must be an integer in [0, ${facility.capacity - 1}]`,
        );
      }
      if (reservation.phase !== phase) {
        throw new Error(
          `${reservationLabel}.phase must match its owning workflow phase`,
        );
      }
      const slotKey = `${facilityId}\u0000${reservation.slot}`;
      if (occupiedSlots.has(slotKey)) {
        throw new Error(
          `${label}: facility slot (${JSON.stringify(facilityId)}, ${reservation.slot}) is reserved more than once`,
        );
      }
      occupiedSlots.add(slotKey);
      reservationCapabilities.push(capability);
      if (capability === "soundstage") soundstageFacilityIds.add(facilityId);
    }
    // ── WHAT A WORKFLOW MAY HOLD (C2a-M4; charter §3.2, ruling `00E`.5) ─────
    //
    // The predecessor was one equality: a workflow holds EXACTLY its phase's
    // requirements. THE RESOURCE-RELEASE LAW makes that false on purpose — when
    // a phase's work completes its resources release, even if the next phase's
    // resource is unavailable, so a wrapped picture waiting for Post stands in
    // the `shooting` phase holding NOTHING.
    //
    // The successor is the same equality plus its one exception, and the
    // exception is bounded on both sides: a workflow WAITING for its next phase
    // holds at least what that phase genuinely requires and it already had (the
    // retained set), and never more than its current phase's own requirements.
    // The upper half of the band is what keeps a pre-M4 save readable — a
    // picture that was already holding when the law arrived keeps holding until
    // its next transition attempt releases it.
    const waitingTarget = waitingBlockerTargetPhase(raw.blocker, phase);
    const actualCapabilities = [...reservationCapabilities].sort();
    const requiredCapabilities = [...requirementsForPhase(phase)].sort();
    if (waitingTarget === null) {
      if (!deepEqual(actualCapabilities, requiredCapabilities)) {
        throw new Error(
          `${itemLabel}.reservations must provide exactly ${requiredCapabilities.join(" + ") || "no facilities"} for ${phase}`,
        );
      }
    } else {
      const retained = [...retainedCapabilitiesFor(phase, waitingTarget)].sort();
      const held: FacilityCapability[] = [...actualCapabilities];
      for (const capability of retained) {
        const at = held.indexOf(capability);
        if (at < 0) {
          throw new Error(
            `${itemLabel}.reservations released ${capability}, which entering ${waitingTarget} requires it to keep`,
          );
        }
        held.splice(at, 1);
      }
      const surplus = [...requiredCapabilities];
      for (const capability of actualCapabilities) {
        const at = surplus.indexOf(capability);
        if (at < 0) {
          throw new Error(
            `${itemLabel}.reservations hold ${capability}, which ${phase} does not require`,
          );
        }
        surplus.splice(at, 1);
      }
    }

    if (setsAwarePolicy(policy)) {
      checkWorkflowBindings(
        raw.bindings,
        `${itemLabel}.bindings`,
        soundstageFacilityIds,
      );
    }

    const task = raw.shootingTask;
    let taskRecord: Record<string, unknown> | null = null;
    if (task !== null) {
      if (!isRecord(task))
        throw new Error(`${itemLabel}.shootingTask must be null or an object`);
      taskRecord = task;
      v8ExactKeys(
        task,
        ["id", "productionId", "directorId", "soundstageFacilityId", "status"],
        [],
        `${itemLabel}.shootingTask`,
      );
      if (phase !== "shooting") {
        throw new Error(
          `${itemLabel}.shootingTask may exist only during shooting`,
        );
      }
      const taskId = requiredNonEmptyString(
        task,
        "id",
        `${itemLabel}.shootingTask`,
      );
      if (taskIds.has(taskId))
        throw new Error(
          `${label}: duplicate shooting task id ${JSON.stringify(taskId)}`,
        );
      taskIds.add(taskId);
      if (task.productionId !== productionId) {
        throw new Error(
          `${itemLabel}.shootingTask.productionId must match its owning workflow`,
        );
      }
      if (
        typeof production.directorId !== "string" ||
        task.directorId !== production.directorId
      ) {
        throw new Error(
          `${itemLabel}.shootingTask.directorId must be the production's locked director`,
        );
      }
      if (
        typeof task.soundstageFacilityId !== "string" ||
        !soundstageFacilityIds.has(task.soundstageFacilityId)
      ) {
        throw new Error(
          `${itemLabel}.shootingTask must target the production's reserved soundstage`,
        );
      }
      if (
        !(SHOOTING_TASK_STATUSES as readonly unknown[]).includes(task.status)
      ) {
        throw new Error(`${itemLabel}.shootingTask.status is invalid`);
      }
      if (production.remainingTicks === 4 && task.status !== "completed") {
        throw new Error(
          `${itemLabel}.shootingTask must be completed in the second shooting week`,
        );
      }
      if (production.remainingTicks === 5 && task.status === "completed") {
        throw new Error(
          `${itemLabel}.shootingTask cannot be completed before the first shooting week advances`,
        );
      }
    } else if (phase === "shooting" && waitingTarget === null) {
      throw new Error(`${itemLabel}.shootingTask is required during shooting`);
    } else if (phase === "shooting" && reservationCapabilities.length > 0) {
      // C2a-M4: a shooting workflow may be task-less ONLY when it has wrapped —
      // the work finished, the stage went back, and the picture is waiting for
      // Post holding nothing. A picture still standing on a stage still has a
      // take.
      throw new Error(
        `${itemLabel}.shootingTask is required while the picture still holds its stage`,
      );
    }

    const blocker = raw.blocker;
    if (blocker !== null && !isRecord(blocker)) {
      throw new Error(`${itemLabel}.blocker must be null or an object`);
    }
    if (isRecord(blocker)) {
      if (blocker.kind === "facility-capacity") {
        v8ExactKeys(
          blocker,
          ["kind", "capability", "targetPhase"],
          [],
          `${itemLabel}.blocker`,
        );
        const capability = asCapability(
          blocker.capability,
          `${itemLabel}.blocker.capability`,
        );
        const targetPhase = asPhase(
          blocker.targetPhase,
          `${itemLabel}.blocker.targetPhase`,
        );
        if (nextProductionPhase(phase) !== targetPhase) {
          throw new Error(
            `${itemLabel}.blocker.targetPhase must be the next scheduled phase`,
          );
        }
        if (!requirementsForPhase(targetPhase).includes(capability)) {
          throw new Error(
            `${itemLabel}.blocker.capability is not required by its target phase`,
          );
        }
        if (taskRecord !== null && taskRecord.status !== "completed") {
          throw new Error(
            `${itemLabel} cannot have a capacity blocker before its shooting task completes`,
          );
        }
        // C2a-M4: a wrapped picture has no task at all, and the countdown is the
        // only witness left that its shooting actually finished.
        if (taskRecord === null && phase === "shooting" && production.remainingTicks !== 4) {
          throw new Error(
            `${itemLabel} cannot have released its stage before its shooting task completes`,
          );
        }
      } else if (blocker.kind === "scenery-load-in") {
        v8ExactKeys(blocker, ["kind", "taskId"], [], `${itemLabel}.blocker`);
        if (
          taskRecord === null ||
          taskRecord.status !== "blocked" ||
          blocker.taskId !== taskRecord.id
        ) {
          throw new Error(
            `${itemLabel}.blocker must reference its blocked shooting task`,
          );
        }
      } else if (blocker.kind === "set-unavailable" && setsAwarePolicy(policy)) {
        // The ONE new persisted blocker arm (§8.1), version-aware like
        // `bindings`: a pre-V14 boundary falls through to "invalid kind" and
        // refuses it. It carries NO capability, so it gets its own exact-key
        // list and is deliberately OUT of scope of the capability ∈
        // REQUIRED_CAPABILITIES cross-check above — a picture waiting on a SET
        // is not waiting on a facility slot. `occupiedBy` / `remedies` /
        // `alsoMissing` are derived studioQueueView fields and are never
        // persisted, which is why they are not in this list.
        v8ExactKeys(blocker, ["kind", "targetPhase"], [], `${itemLabel}.blocker`);
        const targetPhase = asPhase(
          blocker.targetPhase,
          `${itemLabel}.blocker.targetPhase`,
        );
        if (nextProductionPhase(phase) !== targetPhase) {
          throw new Error(
            `${itemLabel}.blocker.targetPhase must be the next scheduled phase`,
          );
        }
      } else {
        throw new Error(`${itemLabel}.blocker.kind is invalid`);
      }

      // The acquisition order (§3.2) at the save boundary: a workflow may only
      // wait on a resource ranked strictly above everything it holds, which is
      // what makes circular wait unrepresentable rather than merely unlikely.
      // Checked after the blocker's own legality so a forged blocker is refused
      // by the specific law it breaks.
      if (waitingTarget !== null) {
        const waitedRank = acquisitionRank(
          blocker.kind === "facility-capacity"
            ? asCapability(blocker.capability, `${itemLabel}.blocker.capability`)
            : "soundstage",
        );
        for (const capability of actualCapabilities) {
          if (acquisitionRank(capability) >= waitedRank) {
            throw new Error(
              `${itemLabel} waits on a resource ranked at or below the ${capability} it holds (acquisition order)`,
            );
          }
        }
      }
    }
    if (
      taskRecord?.status === "blocked" &&
      (!isRecord(blocker) || blocker.kind !== "scenery-load-in")
    ) {
      throw new Error(
        `${itemLabel}.shootingTask status "blocked" requires its scenery-load-in blocker`,
      );
    }
    if (
      isRecord(blocker) &&
      blocker.kind === "scenery-load-in" &&
      taskRecord?.status !== "blocked"
    ) {
      throw new Error(
        `${itemLabel}.scenery-load-in blocker requires a blocked shooting task`,
      );
    }
  }

  if (workflowIds.size !== productions.size) {
    const missing = [...productions.keys()].filter(
      (id) => !workflowIds.has(id),
    );
    throw new Error(
      `${label}: managed active productions must have exactly one workflow${missing.length ? ` (missing ${missing.map((id) => JSON.stringify(id)).join(", ")})` : ""}`,
    );
  }
  // The canonical operations module owns exact V1 facility identity/order and every
  // cross-state lifecycle invariant. Calling it after the defensive shape checks above
  // prevents malformed JSON from reaching typed core logic while keeping save acceptance
  // in lockstep with the simulation's authoritative rules.
  assertStudioOperationsInvariants(
    operations as StudioOperations,
    context.activeProductions as GameState["studio"]["activeProductions"],
    policy === "annex-v1"
      ? {
          facilityPolicy: "annex-v1",
          annexOperational: facilities.has(ANNEX_FACILITY_ID),
        }
      : placementAwarePolicy(policy)
        ? // The exact V12 facility set is a function of the placement root, which
          // this nested frozen-V11 projection deliberately cannot see. The V12
          // validator proves it immediately afterwards through
          // assertStudioPlacementInvariants; here only the generic capacity,
          // reservation, and workflow law applies. P13B-S4: that includes WHICH
          // bodies are lawfully at zero capacity while a conversion closes them,
          // so the generic floor defers to the same authority.
          { facilityPolicy: "configured", offlineFacilityIds: "deferred" as const }
        : undefined,
  );
  return operations as StudioOperations;
}

function checkOperationsState(state: Record<string, unknown>, label: string, policy: LiveStateValidationPolicy = 'historical'): StudioOperations {
  const studio = v8Record(state.studio, label + '.studio');
  return checkOperationsContext({operations:state.operations,activeProductions:studio.activeProductions,
    engaged:state.economyEngagedEver,founding:state.founding},label,policy);
}

// Production Operations V1 V8 validator. Operations affect countdown advancement and
// player-action legality, so the live envelope validates their full structural/cross-state
// invariants instead of defaulting corrupt current-version data.
function validateSaveV8WithPolicy(
  save: unknown,
  policy: LiveStateValidationPolicy,
  carriedProduction?: CarriedProductionAuthority): SaveFileV8 {
  if (!isRecord(save))
    throw new Error("validateSaveV8: save is not a plain object");
  const s = save;
  v8ExactKeys(
    s,
    ["saveVersion", "seed", "state", "broadcastCache"],
    [],
    "save",
  );
  if (s.saveVersion !== 8) {
    throw new Error(
      `validateSaveV8: expected saveVersion 8, got ${JSON.stringify(s.saveVersion)}`,
    );
  }
  const state = checkEnvelope(s, "validateSaveV8");
  if (!isRecord(state))
    throw new Error("validateSaveV8: state is not a plain object");
  checkV7State(state, "validateSaveV8");
  checkV8LiveState(state, policy, carriedProduction);
  checkOperationsState(state, "validateSaveV8", policy);
  v8AssertPlainJson(s.broadcastCache, "broadcastCache");
  return save as SaveFileV8;
}

export function validateSaveV8(save: unknown): SaveFileV8 {
  return validateSaveV8WithPolicy(save, "historical");
}

const V9_STATE_KEYS = [...V8_STATE_KEYS, "scriptDevelopment"] as const;
// C2a-M1 (owner ruling `00E`.9): the corpus bound on the pooled writers list.
const MAX_SCRIPT_WRITERS = 5;
const SCRIPT_PROJECT_STATUSES = [
  "drafting",
  "review",
  "rewriting",
  "ready",
  "inProduction",
  "produced",
] as const;

function v9Error(label: string, message: string): never {
  throw new Error(`validateSaveV9: ${label} ${message}`);
}

function v9Record(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) return v9Error(label, "must be a plain object");
  return value;
}

function v9ExactKeys(
  value: Record<string, unknown>,
  required: readonly string[],
  label: string,
): void {
  const allowed = new Set(required);
  for (const key of required) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) {
      v9Error(label, `is missing required field ${JSON.stringify(key)}`);
    }
  }
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) {
      v9Error(label, `has unknown field ${JSON.stringify(key)}`);
    }
  }
}

function v9String(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    return v9Error(label, "must be a non-empty string");
  }
  return value;
}

function v9Number(
  value: unknown,
  label: string,
  min?: number,
  max?: number,
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return v9Error(label, "must be a finite number");
  }
  if (min !== undefined && value < min)
    v9Error(label, `must be at least ${String(min)}`);
  if (max !== undefined && value > max)
    v9Error(label, `must be at most ${String(max)}`);
  return value;
}

function v9Integer(
  value: unknown,
  label: string,
  min?: number,
  max?: number,
): number {
  const number = v9Number(value, label, min, max);
  if (!Number.isInteger(number)) v9Error(label, "must be an integer");
  return number;
}

function v9NullableInteger(
  value: unknown,
  label: string,
): number | null {
  if (value === null) return null;
  return v9Integer(value, label, 0);
}

function v9FilmShape(value: unknown, label: string): void {
  const shape = v9Record(value, label);
  v9ExactKeys(shape, ["opening", "midpoint", "ending"], label);
  if (!(OPENINGS as readonly unknown[]).includes(shape.opening))
    v9Error(`${label}.opening`, "is invalid");
  if (!(MIDPOINTS as readonly unknown[]).includes(shape.midpoint))
    v9Error(`${label}.midpoint`, "is invalid");
  if (!(ENDINGS as readonly unknown[]).includes(shape.ending))
    v9Error(`${label}.ending`, "is invalid");
}

function v9Promise(value: unknown, label: string): void {
  const promise = v9Record(value, label);
  v9ExactKeys(promise, ["genre", "intendedSegments", "ranges"], label);
  if (!(GENRE_ORDER as readonly unknown[]).includes(promise.genre))
    v9Error(`${label}.genre`, "is invalid");
  if (!Array.isArray(promise.intendedSegments))
    v9Error(`${label}.intendedSegments`, "must be an array");
  for (let i = 0; i < promise.intendedSegments.length; i++) {
    if (!(SEGMENT_IDS as readonly unknown[]).includes(promise.intendedSegments[i])) {
      v9Error(`${label}.intendedSegments[${String(i)}]`, "is invalid");
    }
  }
  const ranges = v9Record(promise.ranges, `${label}.ranges`);
  v9ExactKeys(
    ranges,
    ["intimacy", "tonalWeight", "kineticEnergy"],
    `${label}.ranges`,
  );
  for (const key of ["intimacy", "tonalWeight", "kineticEnergy"] as const) {
    const range = ranges[key];
    if (!Array.isArray(range) || range.length !== 2) {
      v9Error(`${label}.ranges.${key}`, "must contain exactly two endpoints");
    }
    v9Number(range[0], `${label}.ranges.${key}[0]`);
    v9Number(range[1], `${label}.ranges.${key}[1]`);
  }
}

function checkScriptDevelopmentShape(
  value: unknown,
  policy: LiveStateValidationPolicy = "historical",
): ScriptDevelopment {
  const development = v9Record(value, "state.scriptDevelopment");
  v9ExactKeys(development, ["mode", "projects"], "state.scriptDevelopment");
  if (development.mode !== "legacy" && development.mode !== "managed") {
    v9Error(
      "state.scriptDevelopment.mode",
      'must be "legacy" or "managed"',
    );
  }
  if (!Array.isArray(development.projects)) {
    v9Error("state.scriptDevelopment.projects", "must be an array");
  }
  for (let i = 0; i < development.projects.length; i++) {
    const label = `state.scriptDevelopment.projects[${String(i)}]`;
    const project = v9Record(development.projects[i], label);
    // LEG 3 of the V14 boundary (§8.3): `writerIds` is version-aware exactly as
    // `bindings` is. A V13 file has no schema for a writers list and REFUSES one;
    // a V14 file must carry it.
    v9ExactKeys(
      project,
      setsAwarePolicy(policy)
        ? [
            "id",
            "conceptId",
            "writerId",
            "writerIds",
            "shape",
            "promise",
            "status",
            "rewriteCount",
            "commissionedWeek",
            "dueWeek",
            "assessment",
            "reservation",
            "productionId",
          ]
        : [
            "id",
            "conceptId",
            "writerId",
            "shape",
            "promise",
            "status",
            "rewriteCount",
            "commissionedWeek",
            "dueWeek",
            "assessment",
            "reservation",
            "productionId",
          ],
      label,
    );
    v9String(project.id, `${label}.id`);
    v9String(project.conceptId, `${label}.conceptId`);
    const writerId = v9String(project.writerId, `${label}.writerId`);
    if (setsAwarePolicy(policy)) {
      // The bounded pooling list (owner ruling `00E`.9). Its cap is the corpus
      // bound; `writerId` stays the project's attribution and must therefore be
      // the FIRST member, so the two can never name different authors.
      if (!Array.isArray(project.writerIds)) {
        v9Error(`${label}.writerIds`, "must be an array");
      }
      const writerIds = project.writerIds as unknown[];
      if (writerIds.length < 1 || writerIds.length > MAX_SCRIPT_WRITERS) {
        v9Error(
          `${label}.writerIds`,
          `must hold between 1 and ${String(MAX_SCRIPT_WRITERS)} writers`,
        );
      }
      const seen = new Set<string>();
      for (let w = 0; w < writerIds.length; w++) {
        const id = v9String(writerIds[w], `${label}.writerIds[${String(w)}]`);
        if (seen.has(id)) v9Error(`${label}.writerIds[${String(w)}]`, "is duplicated");
        seen.add(id);
      }
      if (writerIds[0] !== writerId) {
        v9Error(`${label}.writerIds[0]`, "must be the project's attributed writer");
      }
    }
    v9FilmShape(project.shape, `${label}.shape`);
    v9Promise(project.promise, `${label}.promise`);
    if (!(SCRIPT_PROJECT_STATUSES as readonly unknown[]).includes(project.status)) {
      v9Error(`${label}.status`, "is invalid");
    }
    v9Integer(project.rewriteCount, `${label}.rewriteCount`, 0, 1);
    v9Integer(project.commissionedWeek, `${label}.commissionedWeek`, 0);
    v9NullableInteger(project.dueWeek, `${label}.dueWeek`);

    if (project.assessment !== null) {
      const assessment = v9Record(project.assessment, `${label}.assessment`);
      v9ExactKeys(
        assessment,
        ["actualStrength", "perceivedStrength"],
        `${label}.assessment`,
      );
      v9Number(
        assessment.actualStrength,
        `${label}.assessment.actualStrength`,
        0,
        100,
      );
      v9Number(
        assessment.perceivedStrength,
        `${label}.assessment.perceivedStrength`,
        0,
        100,
      );
    }

    if (project.reservation !== null) {
      const reservation = v9Record(
        project.reservation,
        `${label}.reservation`,
      );
      v9ExactKeys(
        reservation,
        ["projectId", "facilityId", "capability", "slot"],
        `${label}.reservation`,
      );
      v9String(reservation.projectId, `${label}.reservation.projectId`);
      v9String(reservation.facilityId, `${label}.reservation.facilityId`);
      if (reservation.capability !== "development-casting") {
        v9Error(
          `${label}.reservation.capability`,
          'must be "development-casting"',
        );
      }
      v9Integer(reservation.slot, `${label}.reservation.slot`, 0);
    }

    if (project.productionId !== null) {
      v9String(project.productionId, `${label}.productionId`);
    }
  }
  return development as ScriptDevelopment;
}

// Script Projects V1 V9 validator. The frozen V8 projection is validated through
// the exact historical V8 boundary first; the new field then receives exact-key,
// scalar, lifecycle, reference, package-correlation, and shared-capacity checks.
function validateSaveV9WithPolicy(
  save: unknown,
  policy: LiveStateValidationPolicy,
  retirementWriting?: RetirementWritingAuthority,
  carriedProduction?: CarriedProductionAuthority): SaveFileV9 {
  if (!isRecord(save))
    throw new Error("validateSaveV9: save is not a plain object");
  v9ExactKeys(
    save,
    ["saveVersion", "seed", "state", "broadcastCache"],
    "save",
  );
  if (save.saveVersion !== 9) {
    throw new Error(
      `validateSaveV9: expected saveVersion 9, got ${JSON.stringify(save.saveVersion)}`,
    );
  }
  const state = v9Record(
    checkEnvelope(save, "validateSaveV9"),
    "state",
  );
  v9ExactKeys(state, V9_STATE_KEYS, "state");

  const { scriptDevelopment: rawScriptDevelopment, ...v8State } = state;
  try {
    validateSaveV8WithPolicy({
      saveVersion: 8,
      seed: save.seed,
      state: v8State,
      broadcastCache: save.broadcastCache,
    }, policy, carriedProduction);
  } catch (error) {
    throw new Error(
      `validateSaveV9: frozen V8 state is invalid — ${(error as Error).message}`,
    );
  }

  const scriptDevelopment = checkScriptDevelopmentShape(
    rawScriptDevelopment,
    policy,
  );
  const typedState = state as GameStateV9;
  try {
    assertScriptDevelopmentInvariants(scriptDevelopment, {
      studioId: retirementWriting?.playerStudioId,
      retirementWriting,
      currentWeek: typedState.market.tick,
      concepts: [...typedState.concepts,...(carriedProduction?.concepts??[])],
      ...(carriedProduction===undefined?{}:{current49ProductionScripts:carriedProduction.productionScripts}),
      talent: typedState.talent,
      contracts: typedState.contracts,
      operations: typedState.operations,
      activeProductions: typedState.studio.activeProductions,
      releasedFilms: typedState.studio.releasedFilms,
    });
  } catch (error) {
    throw new Error(`validateSaveV9: ${(error as Error).message}`);
  }
  return save as SaveFileV9;
}

export function validateSaveV9(save: unknown): SaveFileV9 {
  return validateSaveV9WithPolicy(save, "historical");
}

const V10_STATE_KEYS = [...V9_STATE_KEYS, "castingSessions"] as const;
const CASTING_SESSION_STATUSES = ["auditioning", "review", "complete"] as const;

function v10Error(label: string, message: string): never {
  throw new Error(`validateSaveV10: ${label} ${message}`);
}

function v10Record(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) return v10Error(label, "must be a plain object");
  return value;
}

function v10ExactKeys(
  value: Record<string, unknown>,
  required: readonly string[],
  label: string,
): void {
  const allowed = new Set(required);
  for (const key of required) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) {
      v10Error(label, `is missing required field ${JSON.stringify(key)}`);
    }
  }
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) {
      v10Error(label, `has unknown field ${JSON.stringify(key)}`);
    }
  }
}

function v10String(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    return v10Error(label, "must be a non-empty string");
  }
  return value;
}

function v10Integer(
  value: unknown,
  label: string,
  min?: number,
  max?: number,
): number {
  if (typeof value !== "number" || !Number.isFinite(value) || !Number.isInteger(value)) {
    return v10Error(label, "must be a finite integer");
  }
  if (min !== undefined && value < min) {
    v10Error(label, `must be at least ${String(min)}`);
  }
  if (max !== undefined && value > max) {
    v10Error(label, `must be at most ${String(max)}`);
  }
  return value;
}

function checkCastingResultShape(value: unknown, label: string): void {
  const result = v10Record(value, label);
  v10ExactKeys(result, ["talentId", "estimate", "low", "high"], label);
  v10String(result.talentId, `${label}.talentId`);
  const estimate = v10Integer(result.estimate, `${label}.estimate`, 0, 100);
  const low = v10Integer(result.low, `${label}.low`, 0, 100);
  const high = v10Integer(result.high, `${label}.high`, 0, 100);
  if (low !== Math.max(0, estimate - CASTING_RESULT_HALF_WIDTH)) {
    v10Error(`${label}.low`, "must equal estimate minus 6, clamped at 0");
  }
  if (high !== Math.min(100, estimate + CASTING_RESULT_HALF_WIDTH)) {
    v10Error(`${label}.high`, "must equal estimate plus 6, clamped at 100");
  }
}

function checkCastingPair(
  value: unknown,
  label: string,
  checkItem: (item: unknown, itemLabel: string) => void,
): void {
  if (!Array.isArray(value) || value.length !== 2) {
    v10Error(label, "must contain exactly two entries");
  }
  checkItem(value[0], `${label}[0]`);
  checkItem(value[1], `${label}[1]`);
}

function checkCastingSessionsShape(value: unknown): CastingSessions {
  const casting = v10Record(value, "state.castingSessions");
  v10ExactKeys(casting, ["mode", "sessions"], "state.castingSessions");
  if (casting.mode !== "legacy" && casting.mode !== "managed") {
    v10Error(
      "state.castingSessions.mode",
      'must be "legacy" or "managed"',
    );
  }
  if (!Array.isArray(casting.sessions)) {
    v10Error("state.castingSessions.sessions", "must be an array");
  }

  for (let i = 0; i < casting.sessions.length; i++) {
    const label = `state.castingSessions.sessions[${String(i)}]`;
    const session = v10Record(casting.sessions[i], label);
    v10ExactKeys(
      session,
      [
        "id",
        "projectId",
        "status",
        "slate",
        "startedWeek",
        "dueWeek",
        "reservation",
        "results",
      ],
      label,
    );
    v10String(session.id, `${label}.id`);
    v10String(session.projectId, `${label}.projectId`);
    if (!(CASTING_SESSION_STATUSES as readonly unknown[]).includes(session.status)) {
      v10Error(`${label}.status`, "is invalid");
    }

    const slate = v10Record(session.slate, `${label}.slate`);
    v10ExactKeys(slate, CAST_SLOTS, `${label}.slate`);
    for (const slot of CAST_SLOTS) {
      checkCastingPair(slate[slot], `${label}.slate.${slot}`, (candidate, candidateLabel) => {
        v10String(candidate, candidateLabel);
      });
    }

    v10Integer(session.startedWeek, `${label}.startedWeek`, 0);
    if (session.dueWeek !== null) {
      v10Integer(session.dueWeek, `${label}.dueWeek`, 0);
    }

    if (session.reservation !== null) {
      const reservation = v10Record(session.reservation, `${label}.reservation`);
      v10ExactKeys(
        reservation,
        ["sessionId", "facilityId", "capability", "slot"],
        `${label}.reservation`,
      );
      v10String(reservation.sessionId, `${label}.reservation.sessionId`);
      v10String(reservation.facilityId, `${label}.reservation.facilityId`);
      if (reservation.capability !== "development-casting") {
        v10Error(
          `${label}.reservation.capability`,
          'must be "development-casting"',
        );
      }
      v10Integer(reservation.slot, `${label}.reservation.slot`, 0);
    }

    if (session.results !== null) {
      const results = v10Record(session.results, `${label}.results`);
      v10ExactKeys(results, CAST_SLOTS, `${label}.results`);
      for (const slot of CAST_SLOTS) {
        checkCastingPair(
          results[slot],
          `${label}.results.${slot}`,
          checkCastingResultShape,
        );
      }
    }
  }
  return casting as CastingSessions;
}

// Casting Sessions V1 V10 validator. Validate the exact frozen V9 projection
// first, then the one new root. Structural checks happen before cross-state core
// invariants so malformed JSON never reaches typed simulation code.
function validateSaveV10WithPolicy(
  save: unknown,
  policy: LiveStateValidationPolicy,
  retirementWriting?: RetirementWritingAuthority,
  // Stabilization 2026-10-22, L-02: the recorded profession history, threaded from the live
  // era like `retirementWriting`, so the casting slate law can date a candidate's role.
  // Genuine V10–V37 files carry none and keep the strict law.
  professionContext?: ProfessionValidationContext,
  carriedProduction?: CarriedProductionAuthority): SaveFileV10 {
  if (!isRecord(save)) {
    throw new Error("validateSaveV10: save is not a plain object");
  }
  v10ExactKeys(
    save,
    ["saveVersion", "seed", "state", "broadcastCache"],
    "save",
  );
  if (save.saveVersion !== 10) {
    throw new Error(
      `validateSaveV10: expected saveVersion 10, got ${JSON.stringify(save.saveVersion)}`,
    );
  }
  const state = v10Record(
    checkEnvelope(save, "validateSaveV10"),
    "state",
  );
  v10ExactKeys(state, V10_STATE_KEYS, "state");

  const { castingSessions: rawCastingSessions, ...v9State } = state;
  try {
    validateSaveV9WithPolicy({
      saveVersion: 9,
      seed: save.seed,
      state: v9State,
      broadcastCache: save.broadcastCache,
    }, policy, retirementWriting, carriedProduction);
  } catch (error) {
    throw new Error(
      `validateSaveV10: frozen V9 state is invalid — ${(error as Error).message}`,
    );
  }

  const castingSessions = checkCastingSessionsShape(rawCastingSessions);
  const typedState = state as GameStateV10;
  try {
    assertCastingSessionsInvariants(castingSessions, {
      currentWeek: typedState.market.tick,
      operations: typedState.operations,
      scriptDevelopment: typedState.scriptDevelopment,
      talent: typedState.talent,
      ...(professionContext === undefined
        ? {}
        : { professionAtWeek: (personId: string, week: number) => professionContext.professionAtWeek(personId, week) }),
    });
    // C2a-M0 fail-closed (charter §3.2). This is the first point in the validator
    // where ALL THREE Development & Casting owners are typed and present, which is
    // why the cross-owner union check lands here rather than in the operations
    // validator above. Defense-in-depth: the per-owner walks inside the assertion
    // already refuse the collisions they can see; this one asks the union producer
    // the whole question, across every capability, in one place.
    assertNoDoubleBookedResourceSlots({
      operations: typedState.operations,
      scriptDevelopment: typedState.scriptDevelopment,
      castingSessions,
    });
  } catch (error) {
    throw new Error(`validateSaveV10: ${(error as Error).message}`);
  }
  return save as SaveFileV10;
}

export function validateSaveV10(save: unknown): SaveFileV10 {
  return validateSaveV10WithPolicy(save, "historical");
}

const V11_STATE_KEYS = [...V10_STATE_KEYS, "construction"] as const;
const V11_OPTIONAL_STATE_KEYS = ["cashLedgerCheckpoint"] as const;

function v11Error(label: string, message: string): never {
  throw new Error(`validateSaveV11: ${label} ${message}`);
}

function v11Record(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) return v11Error(label, "must be a plain object");
  return value;
}

function v11ExactKeys(
  value: Record<string, unknown>,
  required: readonly string[],
  label: string,
  optional: readonly string[] = [],
): void {
  const allowed = new Set([...required, ...optional]);
  for (const key of required) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) {
      v11Error(label, `is missing required field ${JSON.stringify(key)}`);
    }
  }
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) {
      v11Error(label, `has unknown field ${JSON.stringify(key)}`);
    }
  }
}

function checkCashLedgerCheckpointShape(
  value: unknown,
  ledgerLength: number,
): void {
  const checkpoint = v11Record(value, "state.cashLedgerCheckpoint");
  v11ExactKeys(
    checkpoint,
    ["cash", "ledgerLength"],
    "state.cashLedgerCheckpoint",
  );
  if (typeof checkpoint.cash !== "number" || !Number.isFinite(checkpoint.cash)) {
    v11Error("state.cashLedgerCheckpoint.cash", "must be a finite number");
  }
  const length = v11Integer(
    checkpoint.ledgerLength,
    "state.cashLedgerCheckpoint.ledgerLength",
  );
  if (length > ledgerLength) {
    v11Error(
      "state.cashLedgerCheckpoint.ledgerLength",
      "cannot exceed state.ledger.length",
    );
  }
}

function v11Integer(value: unknown, label: string): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    !Number.isInteger(value) ||
    value < 0
  ) {
    return v11Error(label, "must be a non-negative finite integer");
  }
  return value;
}

function checkConstructionShape(
  value: unknown,
  policy: LiveStateValidationPolicy = "annex-v1",
): StudioConstruction {
  const construction = v11Record(value, "state.construction");
  v11ExactKeys(construction, ["mode", "parcels", "projects"], "state.construction");
  if (construction.mode !== "legacy" && construction.mode !== "managed") {
    v11Error("state.construction.mode", 'must be "legacy" or "managed"');
  }
  if (!Array.isArray(construction.parcels)) {
    v11Error("state.construction.parcels", "must be an array");
  }
  if (!Array.isArray(construction.projects)) {
    v11Error("state.construction.projects", "must be an array");
  }

  for (let i = 0; i < construction.parcels.length; i++) {
    const label = `state.construction.parcels[${String(i)}]`;
    const parcel = v11Record(construction.parcels[i], label);
    v11ExactKeys(parcel, ["id", "projectId"], label);
    if (parcel.id !== ANNEX_PARCEL_ID) {
      v11Error(`${label}.id`, `must equal ${JSON.stringify(ANNEX_PARCEL_ID)}`);
    }
    if (parcel.projectId !== null && parcel.projectId !== ANNEX_PROJECT_ID) {
      v11Error(
        `${label}.projectId`,
        `must be null or ${JSON.stringify(ANNEX_PROJECT_ID)}`,
      );
    }
  }

  if (placementAwarePolicy(policy) && construction.projects.length > 0) {
    v11Error(
      "state.construction.projects",
      "must be empty in SaveFileV12; placement owns every capital project",
    );
  }
  for (let i = 0; i < construction.projects.length; i++) {
    const label = `state.construction.projects[${String(i)}]`;
    const project = v11Record(construction.projects[i], label);
    v11ExactKeys(
      project,
      [
        "id",
        "kind",
        "parcelId",
        "facilityId",
        "status",
        "capex",
        "startedWeek",
        "dueWeek",
        "completedWeek",
      ],
      label,
    );
    if (project.id !== ANNEX_PROJECT_ID) {
      v11Error(`${label}.id`, `must equal ${JSON.stringify(ANNEX_PROJECT_ID)}`);
    }
    if (project.kind !== ANNEX_PROJECT_KIND) {
      v11Error(`${label}.kind`, `must equal ${JSON.stringify(ANNEX_PROJECT_KIND)}`);
    }
    if (project.parcelId !== ANNEX_PARCEL_ID) {
      v11Error(
        `${label}.parcelId`,
        `must equal ${JSON.stringify(ANNEX_PARCEL_ID)}`,
      );
    }
    if (project.facilityId !== ANNEX_FACILITY_ID) {
      v11Error(
        `${label}.facilityId`,
        `must equal ${JSON.stringify(ANNEX_FACILITY_ID)}`,
      );
    }
    if (project.status !== "building" && project.status !== "completed") {
      v11Error(`${label}.status`, 'must be "building" or "completed"');
    }
    if (project.capex !== ANNEX_CAPEX) {
      v11Error(`${label}.capex`, `must equal ${String(ANNEX_CAPEX)}`);
    }
    const startedWeek = v11Integer(project.startedWeek, `${label}.startedWeek`);
    const dueWeek = v11Integer(project.dueWeek, `${label}.dueWeek`);
    if (dueWeek !== startedWeek + ANNEX_DURATION_WEEKS) {
      v11Error(
        `${label}.dueWeek`,
        `must equal startedWeek + ${String(ANNEX_DURATION_WEEKS)}`,
      );
    }
    if (project.completedWeek !== null) {
      v11Integer(project.completedWeek, `${label}.completedWeek`);
    }
  }
  return construction as StudioConstruction;
}

// Development & Casting Annex V1 V11 validator. The frozen V10 projection is
// structurally validated under the exact Annex facility/ledger policy, never the
// research-only configured policy. Construction then owns lifecycle, capex, cash,
// and facility-presence correlations.
function validateSaveV11WithPolicy(
  save: unknown,
  policy: LiveStateValidationPolicy,
  retirementWriting?: RetirementWritingAuthority,
  professionContext?: ProfessionValidationContext,
  carriedProduction?: CarriedProductionAuthority): SaveFileV11 {
  if (!isRecord(save)) {
    throw new Error("validateSaveV11: save is not a plain object");
  }
  v11ExactKeys(
    save,
    ["saveVersion", "seed", "state", "broadcastCache"],
    "save",
  );
  if (save.saveVersion !== 11) {
    throw new Error(
      `validateSaveV11: expected saveVersion 11, got ${JSON.stringify(save.saveVersion)}`,
    );
  }
  const state = v11Record(checkEnvelope(save, "validateSaveV11"), "state");
  v11ExactKeys(
    state,
    V11_STATE_KEYS,
    "state",
    V11_OPTIONAL_STATE_KEYS,
  );
  if (!placementAwarePolicy(policy)) {
    rejectV12AuthorityAtHistoricalBoundary(state, "validateSaveV11");
    rejectV13AuthorityAtHistoricalBoundary(state, "validateSaveV11");
    rejectV14AuthorityAtHistoricalBoundary(state, "validateSaveV11");
  }

  const hasCashLedgerCheckpoint = Object.prototype.hasOwnProperty.call(
    state,
    "cashLedgerCheckpoint",
  );
  const {
    construction: rawConstruction,
    cashLedgerCheckpoint: rawCashLedgerCheckpoint,
    ...v10State
  } = state;
  try {
    validateSaveV10WithPolicy(
      {
        saveVersion: 10,
        seed: save.seed,
        state: v10State,
        broadcastCache: save.broadcastCache,
      },
      placementAwarePolicy(policy) ? policy : "annex-v1", retirementWriting, professionContext, carriedProduction,
    );
  } catch (error) {
    throw new Error(
      `validateSaveV11: frozen V10 state is invalid — ${(error as Error).message}`,
    );
  }

  checkConstructionShape(rawConstruction, policy);
  if (hasCashLedgerCheckpoint) {
    checkCashLedgerCheckpointShape(
      rawCashLedgerCheckpoint,
      (state.ledger as unknown[]).length,
    );
  }
  // Under the V12 policy this projection is a fragment of a larger state: the
  // construction/cash law it owns is proved by the placement authority, which the
  // V12 validator runs over the WHOLE state immediately after this returns.
  if (!placementAwarePolicy(policy)) {
    try {
      // The checker reads no V12 root, so a frozen V11 fragment is a valid input.
      assertStudioConstructionInvariants(state as unknown as GameState, { retirementWriting, carriedProduction, professionAtWeek: professionContext === undefined ? undefined : (personId: string, week: number) => professionContext.professionAtWeek(personId, week) });
    } catch (error) {
      throw new Error(`validateSaveV11: ${(error as Error).message}`);
    }
  }
  return save as SaveFileV11;
}

export function validateSaveV11(save: unknown): SaveFileV11 {
  return validateSaveV11WithPolicy(save, "annex-v1");
}

const V12_STATE_KEYS = [...V11_STATE_KEYS, "placement"] as const;
const PLACEMENT_STATUSES = ["underConstruction", "operational"] as const;
/** P13B-S6's third value. Admitted by the V26 policy and by no frozen one. */
const CANCELLED_PLACEMENT_STATUS = "cancelled";

function v12Error(label: string, message: string): never {
  throw new Error(`validateSaveV12: ${label} ${message}`);
}

function v12Record(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) return v12Error(label, "must be a plain object");
  return value;
}

function v12ExactKeys(
  value: Record<string, unknown>,
  required: readonly string[],
  label: string,
  optional: readonly string[] = [],
): void {
  const allowed = new Set([...required, ...optional]);
  for (const key of required) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) {
      v12Error(label, `is missing required field ${JSON.stringify(key)}`);
    }
  }
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) {
      v12Error(label, `has unknown field ${JSON.stringify(key)}`);
    }
  }
}

function v12Integer(value: unknown, label: string, min = 0): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    !Number.isInteger(value) ||
    value < min
  ) {
    return v12Error(label, `must be a finite integer no less than ${String(min)}`);
  }
  return value;
}

function v12Cell(value: unknown, label: string): void {
  const cell = v12Record(value, label);
  v12ExactKeys(cell, ["gx", "gy"], label);
  v12Integer(cell.gx, `${label}.gx`);
  v12Integer(cell.gy, `${label}.gy`);
}

// Structural shape only. Occupancy, footprint, terrain, clearance, road access,
// identity, capex, and operating correlations are DOMAIN law and belong to
// assertStudioPlacementInvariants, which runs over the whole state below.
function checkPlacementShape(value: unknown, policy: LiveStateValidationPolicy = "placement-v12"): StudioPlacement {
  const placement = v12Record(value, "state.placement");
  v12ExactKeys(
    placement,
    ["mode", "nextPlacementId", "facilities"],
    "state.placement",
    policy === "tv-p18" ? ["builderBookings"] : [],
  );
  if (placement.mode !== "legacy" && placement.mode !== "managed") {
    v12Error("state.placement.mode", 'must be "legacy" or "managed"');
  }
  v12Integer(placement.nextPlacementId, "state.placement.nextPlacementId", 1);
  if (!Array.isArray(placement.facilities)) {
    v12Error("state.placement.facilities", "must be an array");
  }
  for (let i = 0; i < placement.facilities.length; i++) {
    const label = `state.placement.facilities[${String(i)}]`;
    const placed = v12Record(placement.facilities[i], label);
    v12ExactKeys(
      placed,
      [
        "id",
        "blueprintId",
        "parcelId",
        "origin",
        "cells",
        "facilityId",
        "projectId",
        "status",
        "placedWeek",
        "completesWeek",
      ],
      label,
      technologyAwarePolicy(policy) ? ["installation"] : [],
    );
    const installation = technologyAwarePolicy(policy) && Object.hasOwn(placed, "installation");
    if (installation) {
      const module = v12Record(placed.installation, `${label}.installation`);
      v12ExactKeys(module, ["targetFacilityId"], `${label}.installation`);
      v8String(module.targetFacilityId, `${label}.installation.targetFacilityId`, true);
    }
    v12Integer(placed.id, `${label}.id`, 1);
    v8String(placed.blueprintId, `${label}.blueprintId`, true);
    if (placed.blueprintId === "programmable-lighting-stage" && policy !== "tv-p18")
      throw new Error("The programmable lighting retrofit does not belong to this save version.");
    v8String(placed.parcelId, `${label}.parcelId`, true);
    v12Cell(placed.origin, `${label}.origin`);
    if (!Array.isArray(placed.cells) || (!installation && placed.cells.length === 0)) {
      v12Error(`${label}.cells`, "must be a non-empty array");
    }
    for (let c = 0; c < placed.cells.length; c++) {
      v12Cell(placed.cells[c], `${label}.cells[${String(c)}]`);
    }
    v8String(placed.facilityId, `${label}.facilityId`, true);
    v8String(placed.projectId, `${label}.projectId`, true);
    if (
      placed.status !== PLACEMENT_STATUSES[0] &&
      placed.status !== PLACEMENT_STATUSES[1] &&
      // P13B-S6: the third value exists only from V26. Every frozen policy keeps the
      // two-value law it shipped with, so a genuine V12 through V25 file carrying a
      // cancelled record is refused exactly as it always was.
      !(cancellationAwarePolicy(policy) && placed.status === CANCELLED_PLACEMENT_STATUS)
    ) {
      v12Error(
        `${label}.status`,
        `must be one of ${[...PLACEMENT_STATUSES, ...(cancellationAwarePolicy(policy) ? [CANCELLED_PLACEMENT_STATUS] : [])]
          .map((status) => JSON.stringify(status))
          .join(", ")}`,
      );
    }
    v12Integer(placed.placedWeek, `${label}.placedWeek`);
    v12Integer(placed.completesWeek, `${label}.completesWeek`);
  }
  return placement as unknown as StudioPlacement;
}

// Placement Core V12 validator. The frozen V11 projection is structurally
// validated under the placement policy (which widens the capex correlation, adds
// the operating row, and requires the V11 project root to have retired), then the
// placement authority proves the whole state: footprints, terrain, occupancy,
// clearance, road access, identity, lifecycle clock, capital and operating rows,
// cash reconciliation, and the exact operational facility set.
//
// C1-M1a adds the policy parameter, for exactly the reason validateSaveV11 has
// one. Under `property-v13` this runs as a FRAGMENT of a larger state: the
// placement law it owns is geometry against a property, and the property root
// lives one level up where this projection cannot see it. Proving placements here
// would prove them against INITIAL_PROPERTY — right for every V12 file (whose
// property was implicitly the constants) but WRONG for a V13 world whose property
// has grown. So the whole-state proof is deferred to `validateSaveV13`, which runs
// the same one authority over the state INCLUDING its property, immediately after
// this returns. Structure, envelope, and the frozen V11 law all still run here.
function validateSaveV12WithPolicy(
  save: unknown,
  policy: "placement-v12" | "property-v13" | "sets-v14" | "technology-v20" | "cancellation-v26" | "research-v27" | "loans-p15b" | "rights-p16" | "tv-p18",
  retirementWriting?: RetirementWritingAuthority,
  professionContext?: ProfessionValidationContext,
  carriedProduction?: CarriedProductionAuthority): SaveFileV12 {
  if (!isRecord(save)) {
    throw new Error("validateSaveV12: save is not a plain object");
  }
  v12ExactKeys(
    save,
    ["saveVersion", "seed", "state", "broadcastCache"],
    "save",
  );
  if (save.saveVersion !== 12) {
    throw new Error(
      `validateSaveV12: expected saveVersion 12, got ${JSON.stringify(save.saveVersion)}`,
    );
  }
  const state = v12Record(checkEnvelope(save, "validateSaveV12"), "state");
  v12ExactKeys(state, V12_STATE_KEYS, "state", V11_OPTIONAL_STATE_KEYS);
  if (!propertyAwarePolicy(policy)) {
    rejectV13AuthorityAtHistoricalBoundary(state, "validateSaveV12");
  }
  if (!setsAwarePolicy(policy)) {
    rejectV14AuthorityAtHistoricalBoundary(state, "validateSaveV12");
  }

  const { placement: rawPlacement, ...v11State } = state;
  try {
    validateSaveV11WithPolicy(
      {
        saveVersion: 11,
        seed: save.seed,
        state: v11State,
        broadcastCache: save.broadcastCache,
      },
      // C1-M3a: thread the LIVE policy down so a V13 save's demolition-refund
      // rows survive the frozen-V12 projection, while a genuine V12 file is still
      // validated under "placement-v12" and still refuses them. C2a-M1 threads
      // "sets-v14" the same way, one version on.
      propertyAwarePolicy(policy) ? policy : "placement-v12", retirementWriting, professionContext, carriedProduction,
    );
  } catch (error) {
    throw new Error(
      `validateSaveV12: frozen V11 state is invalid — ${(error as Error).message}`,
    );
  }

  checkPlacementShape(rawPlacement, policy);
  if (!propertyAwarePolicy(policy)) {
    try {
      // A frozen V12 state carries no property root, so the authority reads the
      // initial authored property — which IS the property every V12 file was
      // written against. See `propertyOf`.
      assertStudioPlacementInvariants(state as unknown as GameState, { retirementWriting, carriedProduction, professionAtWeek: professionContext === undefined ? undefined : (personId: string, week: number) => professionContext.professionAtWeek(personId, week) });
    } catch (error) {
      throw new Error(`validateSaveV12: ${(error as Error).message}`);
    }
  }
  return save as SaveFileV12;
}

export function validateSaveV12(save: unknown): SaveFileV12 {
  return validateSaveV12WithPolicy(save, "placement-v12");
}

// ── Property State V13 (C1-M1a) ──────────────────────────────────────────────

const V13_STATE_KEYS = [...V12_STATE_KEYS, "property"] as const;
const PROPERTY_STRUCTURE_ROLES = ["landmark", "founding"] as const;

function v13Error(label: string, message: string): never {
  throw new Error(`validateSaveV13: ${label} ${message}`);
}

function v13Rect(value: unknown, label: string): void {
  const rect = v12Record(value, label);
  v12ExactKeys(rect, ["x0", "y0", "x1", "y1"], label);
  for (const key of ["x0", "y0", "x1", "y1"] as const) {
    if (
      typeof rect[key] !== "number" ||
      !Number.isFinite(rect[key]) ||
      !Number.isInteger(rect[key])
    ) {
      v13Error(`${label}.${key}`, "must be a finite integer");
    }
  }
}

// Structural shape only, exactly as `checkPlacementShape` is. Bounds sanity,
// on-property containment, structure overlap, and the provides-links law are
// DOMAIN law and belong to assertStudioPlacementInvariants, which runs over the
// whole state below.
function checkPropertyShape(value: unknown, purchasedLand: boolean): PropertyState {
  const property = v12Record(value, "state.property");
  v12ExactKeys(
    property,
    ["bounds", "roads", "parcels", "structures"],
    "state.property",
  );

  const bounds = v12Record(property.bounds, "state.property.bounds");
  v12ExactKeys(bounds, ["width", "depth"], "state.property.bounds");
  v12Integer(bounds.width, "state.property.bounds.width", 1);
  v12Integer(bounds.depth, "state.property.bounds.depth", 1);

  if (!Array.isArray(property.roads)) {
    v13Error("state.property.roads", "must be an array");
  }
  for (let i = 0; i < property.roads.length; i++) {
    v13Rect(property.roads[i], `state.property.roads[${String(i)}]`);
  }

  if (!Array.isArray(property.parcels)) {
    v13Error("state.property.parcels", "must be an array");
  }
  for (let i = 0; i < property.parcels.length; i++) {
    const label = `state.property.parcels[${String(i)}]`;
    const parcel = v12Record(property.parcels[i], label);
    v12ExactKeys(
      parcel,
      ["id", "label", "terrain", "rect", "ownedFromStart"],
      label,
    );
    v8String(parcel.id, `${label}.id`, true);
    v8String(parcel.label, `${label}.label`, true);
    if (parcel.terrain !== "buildable" && parcel.terrain !== "blocked") {
      v13Error(`${label}.terrain`, 'must be "buildable" or "blocked"');
    }
    v13Rect(parcel.rect, `${label}.rect`);
    if (parcel.ownedFromStart !== true && !(purchasedLand && parcel.ownedFromStart === false)) {
      v13Error(`${label}.ownedFromStart`, "must be true");
    }
  }

  if (!Array.isArray(property.structures)) {
    v13Error("state.property.structures", "must be an array");
  }
  for (let i = 0; i < property.structures.length; i++) {
    const label = `state.property.structures[${String(i)}]`;
    const structure = v12Record(property.structures[i], label);
    v12ExactKeys(
      structure,
      ["id", "label", "role", "origin", "footprint", "providesFacilityIds"],
      label,
    );
    v8String(structure.id, `${label}.id`, true);
    v8String(structure.label, `${label}.label`, true);
    if (
      structure.role !== PROPERTY_STRUCTURE_ROLES[0] &&
      structure.role !== PROPERTY_STRUCTURE_ROLES[1]
    ) {
      v13Error(
        `${label}.role`,
        `must be one of ${PROPERTY_STRUCTURE_ROLES.map((role) => JSON.stringify(role)).join(", ")}`,
      );
    }
    v12Cell(structure.origin, `${label}.origin`);
    const footprint = v12Record(structure.footprint, `${label}.footprint`);
    v12ExactKeys(footprint, ["width", "depth"], `${label}.footprint`);
    v12Integer(footprint.width, `${label}.footprint.width`, 1);
    v12Integer(footprint.depth, `${label}.footprint.depth`, 1);
    if (!Array.isArray(structure.providesFacilityIds)) {
      v13Error(`${label}.providesFacilityIds`, "must be an array");
    }
    for (let f = 0; f < structure.providesFacilityIds.length; f++) {
      v8String(
        structure.providesFacilityIds[f],
        `${label}.providesFacilityIds[${String(f)}]`,
        true,
      );
    }
  }

  return property as unknown as PropertyState;
}

// Property State V13 validator (C1-M1a). The frozen V12 projection is structurally
// validated under the property policy (which defers the placement geometry proof
// to this level, where the property is visible), the property root is structurally
// checked, and then the ONE placement authority proves the whole state: property
// bounds, road and parcel rectangles, structure geometry, provides-links, and
// every V12 placement law — this time against the property the state actually
// carries rather than the authored constants.
function validateSaveV13WithPolicy(
  save: unknown,
  policy: "property-v13" | "sets-v14" | "technology-v20" | "cancellation-v26" | "research-v27" | "loans-p15b" | "rights-p16" | "tv-p18",
  retirementWriting?: RetirementWritingAuthority,
  professionContext?: ProfessionValidationContext,
  carriedProduction?: CarriedProductionAuthority): SaveFileV13 {
  if (!isRecord(save)) {
    throw new Error("validateSaveV13: save is not a plain object");
  }
  v12ExactKeys(
    save,
    ["saveVersion", "seed", "state", "broadcastCache"],
    "save",
  );
  if (save.saveVersion !== 13) {
    throw new Error(
      `validateSaveV13: expected saveVersion 13, got ${JSON.stringify(save.saveVersion)}`,
    );
  }
  const state = v12Record(checkEnvelope(save, "validateSaveV13"), "state");
  v12ExactKeys(state, V13_STATE_KEYS, "state", V11_OPTIONAL_STATE_KEYS);
  if (!setsAwarePolicy(policy)) {
    rejectV14AuthorityAtHistoricalBoundary(state, "validateSaveV13");
  }

  const { property: rawProperty, ...v12State } = state;
  try {
    validateSaveV12WithPolicy(
      {
        saveVersion: 12,
        seed: save.seed,
        state: v12State,
        broadcastCache: save.broadcastCache,
      },
      policy, retirementWriting, professionContext, carriedProduction,
    );
  } catch (error) {
    throw new Error(
      `validateSaveV13: frozen V12 state is invalid — ${(error as Error).message}`,
    );
  }

  checkPropertyShape(rawProperty, policy === "tv-p18");
  try {
    assertStudioPlacementInvariants(state as unknown as GameState, { retirementWriting, carriedProduction, professionAtWeek: professionContext === undefined ? undefined : (personId: string, week: number) => professionContext.professionAtWeek(personId, week) });
  } catch (error) {
    throw new Error(`validateSaveV13: ${(error as Error).message}`);
  }
  return save as SaveFileV13;
}

export function validateSaveV13(save: unknown): SaveFileV13 {
  return validateSaveV13WithPolicy(save, "property-v13");
}

// ── Sets, queue, screenplays, and history — SaveFileV14 (C2a-M1) ─────────────

const V14_STATE_KEYS = [...V13_STATE_KEYS, ...V14_ROOT_KEYS] as const;
const SET_STATUSES = ["under-construction", "standing", "retired"] as const;
const STUDIO_EVENT_KINDS = [
  "wrapped",
  "premiere",
  "constructionCompleted",
  "setBuilt",
  "setRetired",
  "reservationGranted",
  "reservationReleased",
  "phaseEntered",
  "sceneryArrived",
  "queueAdmitted",
  "queueIntentExpired",
] as const;
const QUEUE_ENTRY_KINDS = [
  "commissionScript",
  "commissionOriginalScreenplay",
  "startCastingSession",
  "greenlightScriptProject",
] as const;

function v14Error(label: string, message: string): never {
  throw new Error(`validateSaveV14: ${label} ${message}`);
}

function v14Record(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) return v14Error(label, "must be a plain object");
  return value;
}

function v14Array(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) return v14Error(label, "must be an array");
  return value;
}

function v14String(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    return v14Error(label, "must be a non-empty string");
  }
  return value;
}

function v14Integer(value: unknown, label: string, min = 0): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    !Number.isInteger(value) ||
    value < min
  ) {
    return v14Error(label, `must be a finite integer no less than ${String(min)}`);
  }
  return value;
}

function v14Bounded(value: unknown, label: string, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    return v14Error(label, `must be a finite number within [${String(min)}, ${String(max)}]`);
  }
  return value;
}

/**
 * `state.sets` + `state.nextSetId` (§8.1). Structural, plus the identity law that
 * makes the counter meaningful: ids are `set-<n>` with `n < nextSetId`, and no id
 * repeats. `nextSetId` NEVER rolls back — that is what stops a struck set's id
 * from being handed to a different set later and quietly rewriting which picture
 * shot where.
 *
 * `mountedOn` is proved against the studio's real soundstages, because a set
 * mounted on a building that is not a stage is not a set anybody can shoot on.
 */
function checkSetsShape(
  value: unknown,
  nextSetIdRaw: unknown,
  soundstageFacilityIds: ReadonlySet<string>,
): readonly StudioSet[] {
  const sets = v14Array(value, "state.sets");
  const nextSetId = v14Integer(nextSetIdRaw, "state.nextSetId", 0);
  const ids = new Set<string>();
  const genres = [...GENRE_ORDER];
  for (let i = 0; i < sets.length; i++) {
    const label = `state.sets[${String(i)}]`;
    const set = v14Record(sets[i], label);
    v14ExactKeys(
      set,
      [
        "id",
        "name",
        "blueprintId",
        "mountedOn",
        "setType",
        "status",
        "completesWeek",
        "quality",
        "novelty",
        "condition",
        "genreWeights",
        "priorityGenre",
      ],
      label,
    );
    const id = v14String(set.id, `${label}.id`);
    if (ids.has(id)) v14Error(`${label}.id`, "is duplicated");
    ids.add(id);
    const ordinal = /^set-(0|[1-9][0-9]*)$/.exec(id);
    if (ordinal === null) {
      v14Error(`${label}.id`, 'must be "set-" followed by its mint ordinal');
    }
    if (Number(ordinal[1]) >= nextSetId) {
      v14Error(
        `${label}.id`,
        `was never minted — state.nextSetId is ${String(nextSetId)}`,
      );
    }
    v14String(set.name, `${label}.name`);
    v14String(set.blueprintId, `${label}.blueprintId`);
    const mountedOn = v14String(set.mountedOn, `${label}.mountedOn`);
    if (!soundstageFacilityIds.has(mountedOn)) {
      v14Error(`${label}.mountedOn`, "must name one of the studio's soundstages");
    }
    if (!(SET_TYPES as readonly string[]).includes(v14String(set.setType, `${label}.setType`))) {
      v14Error(`${label}.setType`, "is not in the authored SET_TYPES vocabulary");
    }
    if (!(SET_STATUSES as readonly unknown[]).includes(set.status)) {
      v14Error(`${label}.status`, "is invalid");
    }
    if (set.completesWeek !== null) {
      v14Integer(set.completesWeek, `${label}.completesWeek`, 0);
    }
    // A set still going up owes the player a completion week; a standing or
    // retired one is done being promised anything.
    if (set.status === "under-construction" && set.completesWeek === null) {
      v14Error(`${label}.completesWeek`, "is required while a set is under construction");
    }
    v14Bounded(set.quality, `${label}.quality`, 0, 100);
    v14Bounded(set.novelty, `${label}.novelty`, 0, 1);
    v14Bounded(set.condition, `${label}.condition`, 0, 100);
    const weights = v14Record(set.genreWeights, `${label}.genreWeights`);
    v14ExactKeys(weights, genres, `${label}.genreWeights`);
    for (const genre of genres) {
      v14Bounded(weights[genre], `${label}.genreWeights.${genre}`, 0, 1);
    }
    if (!genres.includes(set.priorityGenre as (typeof genres)[number])) {
      v14Error(`${label}.priorityGenre`, "is not a known genre");
    }
  }
  return sets as unknown as readonly StudioSet[];
}

function v14ExactKeys(
  value: Record<string, unknown>,
  required: readonly string[],
  label: string,
): void {
  const allowed = new Set(required);
  for (const key of required) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) {
      v14Error(label, `is missing required field ${JSON.stringify(key)}`);
    }
  }
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) v14Error(label, `has unknown field ${JSON.stringify(key)}`);
  }
}

/**
 * The next phase a workflow is WAITING for, or null when it is not waiting.
 *
 * C2a-M4: the two next-phase blocker arms — `facility-capacity` and
 * `set-unavailable` — are the only states in which the resource-release law lets
 * a workflow hold less than its phase requires. Read structurally and defensively
 * here, because this runs over untrusted JSON: a malformed blocker is not a
 * licence to hold nothing, so anything that does not read as a legal next-phase
 * wait returns null and the strict equality applies.
 */
function waitingBlockerTargetPhase(
  blocker: unknown,
  phase: OperationsPhase,
): OperationsPhase | null {
  if (!isRecord(blocker)) return null;
  if (blocker.kind !== "facility-capacity" && blocker.kind !== "set-unavailable") return null;
  const target = nextProductionPhase(phase);
  return target !== null && blocker.targetPhase === target ? target : null;
}

/**
 * `state.productionQueue` (§8.1). Structural only, and deliberately so: a queued
 * intent's payload is REVALIDATED at dequeue against the state of that week, not
 * trusted because it was legal when it was admitted. What this proves is the
 * ordering law — ordinals are unique and strictly ascending, because the ordinal
 * IS the queue's fairness guarantee (§3.3) — and that no row carries a production
 * id, which it cannot, because no production exists before greenlight.
 */
function checkProductionQueueShape(value: unknown): readonly ProductionQueueEntry[] {
  const queue = v14Array(value, "state.productionQueue");
  let previousOrdinal = -1;
  for (let i = 0; i < queue.length; i++) {
    const label = `state.productionQueue[${String(i)}]`;
    const entry = v14Record(queue[i], label);
    const kind = entry.kind;
    if (!(QUEUE_ENTRY_KINDS as readonly unknown[]).includes(kind)) {
      v14Error(`${label}.kind`, "is not a known queue entry kind");
    }
    v14ExactKeys(
      entry,
      kind === "greenlightScriptProject"
        ? ["kind", "ordinal", "queuedWeek", "scriptProjectId", "payload"]
        : ["kind", "ordinal", "queuedWeek", "payload"],
      label,
    );
    const ordinal = v14Integer(entry.ordinal, `${label}.ordinal`, 0);
    if (ordinal <= previousOrdinal) {
      v14Error(`${label}.ordinal`, "must be strictly ascending — the ordinal is the queue order");
    }
    previousOrdinal = ordinal;
    v14Integer(entry.queuedWeek, `${label}.queuedWeek`, 0);
    if (kind === "greenlightScriptProject") {
      v14String(entry.scriptProjectId, `${label}.scriptProjectId`);
    }
    v14Record(entry.payload, `${label}.payload`);
    v8AssertPlainJson(entry.payload, label);
  }
  return queue as unknown as readonly ProductionQueueEntry[];
}

/**
 * `state.originalScreenplays` (§8.1). The blueprint root is APPEND-ONLY history:
 * ordinals are unique, `nextOrdinal` is above every minted one, and a concept id
 * appears at most once — a screenplay's provenance is minted exactly once and is
 * never re-minted (owner ruling `00E`.7).
 */
function checkOriginalScreenplaysShape(value: unknown): OriginalScreenplays {
  const root = v14Record(value, "state.originalScreenplays");
  v14ExactKeys(root, ["nextOrdinal", "blueprints"], "state.originalScreenplays");
  const nextOrdinal = v14Integer(root.nextOrdinal, "state.originalScreenplays.nextOrdinal", 0);
  const blueprints = v14Array(root.blueprints, "state.originalScreenplays.blueprints");
  const conceptIds = new Set<string>();
  const ordinals = new Set<number>();
  for (let i = 0; i < blueprints.length; i++) {
    const label = `state.originalScreenplays.blueprints[${String(i)}]`;
    const blueprint = v14Record(blueprints[i], label);
    v14ExactKeys(
      blueprint,
      [
        "conceptId",
        "ordinal",
        "mintedWeek",
        "projectId",
        "writerId",
        "generatedTitle",
        "renamedWeek",
        "beats",
        "officeTierAtMint",
      ],
      label,
    );
    const conceptId = v14String(blueprint.conceptId, `${label}.conceptId`);
    if (conceptIds.has(conceptId)) v14Error(`${label}.conceptId`, "is duplicated");
    conceptIds.add(conceptId);
    if (blueprint.ordinal !== null) {
      const ordinal = v14Integer(blueprint.ordinal, `${label}.ordinal`, 0);
      if (ordinal >= nextOrdinal) {
        v14Error(`${label}.ordinal`, "was never minted — it is at or above nextOrdinal");
      }
      if (ordinals.has(ordinal)) v14Error(`${label}.ordinal`, "is duplicated");
      ordinals.add(ordinal);
    }
    v14Integer(blueprint.mintedWeek, `${label}.mintedWeek`, 0);
    v14String(blueprint.projectId, `${label}.projectId`);
    v14String(blueprint.writerId, `${label}.writerId`);
    if (blueprint.generatedTitle !== null) {
      v14String(blueprint.generatedTitle, `${label}.generatedTitle`);
    }
    if (blueprint.renamedWeek !== null) {
      v14Integer(blueprint.renamedWeek, `${label}.renamedWeek`, 0);
    }
    const beats = v14Array(blueprint.beats, `${label}.beats`);
    for (let b = 0; b < beats.length; b++) {
      const beatLabel = `${label}.beats[${String(b)}]`;
      const beat = v14Record(beats[b], beatLabel);
      v14ExactKeys(beat, ["name", "requiredSetType"], beatLabel);
      v14String(beat.name, `${beatLabel}.name`);
      const setType = v14String(beat.requiredSetType, `${beatLabel}.requiredSetType`);
      if (!(SET_TYPES as readonly string[]).includes(setType)) {
        v14Error(
          `${beatLabel}.requiredSetType`,
          "is not in the authored SET_TYPES vocabulary",
        );
      }
    }
    v14String(blueprint.officeTierAtMint, `${label}.officeTierAtMint`);
  }
  return root as unknown as OriginalScreenplays;
}

/**
 * `state.studioEvents` (§5/§8.1). The laws that make the log trustworthy:
 *
 *   * `seq` is unique and STRICTLY ASCENDING, and every row's seq is below
 *     `nextSeq` — the counter never rewinds, so a consumer's cursor stays
 *     meaningful across a compaction.
 *   * NO row carries a `seen` or `consumed` field. That is enforced by the
 *     per-kind exact-key lists, and it is the reason two identical playthroughs
 *     export identical bytes.
 *   * Tier W rows are inside the retention window; Tier D rows may be any age.
 *     Compaction is a pure function of `market.tick`, so a row outside the window
 *     is a row the engine could not have produced.
 *   * No row is dated in the future.
 */
function checkStudioEventsShape(value: unknown, currentWeek: number): StudioEventLog {
  const log = v14Record(value, "state.studioEvents");
  v14ExactKeys(log, ["nextSeq", "rows"], "state.studioEvents");
  const nextSeq = v14Integer(log.nextSeq, "state.studioEvents.nextSeq", 0);
  const rows = v14Array(log.rows, "state.studioEvents.rows");
  const oldestKeptWeek = currentWeek - (TUNING.STUDIO_EVENT_WINDOW_WEEKS - 1);
  let previousSeq = -1;
  for (let i = 0; i < rows.length; i++) {
    const label = `state.studioEvents.rows[${String(i)}]`;
    const row = v14Record(rows[i], label);
    const kind = row.kind;
    if (!(STUDIO_EVENT_KINDS as readonly unknown[]).includes(kind)) {
      v14Error(`${label}.kind`, "is not a known studio event kind");
    }
    v14ExactKeys(row, ["seq", "week", "kind", ...studioEventPayloadKeys(kind as string)], label);
    const seq = v14Integer(row.seq, `${label}.seq`, 0);
    if (seq <= previousSeq) {
      v14Error(`${label}.seq`, "must be strictly ascending");
    }
    previousSeq = seq;
    if (seq >= nextSeq) {
      v14Error(`${label}.seq`, "is at or above nextSeq — the sequence never rewinds");
    }
    const week = v14Integer(row.week, `${label}.week`, 0);
    if (week > currentWeek) {
      v14Error(`${label}.week`, "is in the future");
    }
    if (!isTierDStudioEventKind(kind as never) && week < oldestKeptWeek) {
      v14Error(
        `${label}.week`,
        `is outside the ${String(TUNING.STUDIO_EVENT_WINDOW_WEEKS)}-week retention window and should have been compacted`,
      );
    }
    for (const key of studioEventPayloadKeys(kind as string)) {
      if (key === "setId" && kind === "wrapped") {
        if (row.setId !== null) v14String(row.setId, `${label}.setId`);
        continue;
      }
      if (key === "refund" || key === "ordinal") {
        v14Integer(row[key], `${label}.${key}`, key === "refund" ? 0 : 0);
        continue;
      }
      if (key === "phase") {
        if (!(OPERATIONS_PHASES as readonly unknown[]).includes(row.phase)) {
          v14Error(`${label}.phase`, "is not a known production phase");
        }
        continue;
      }
      v14String(row[key], `${label}.${key}`);
    }
  }
  return log as unknown as StudioEventLog;
}

/** The payload keys each event kind carries beyond `seq`/`week`/`kind`. */
function studioEventPayloadKeys(kind: string): readonly string[] {
  switch (kind) {
    case "wrapped":
      return ["productionId", "stageFacilityId", "setId"];
    case "premiere":
      return ["filmId"];
    case "constructionCompleted":
      return ["placementId"];
    case "setBuilt":
      return ["setId"];
    case "setRetired":
      return ["setId", "refund"];
    case "reservationGranted":
    case "reservationReleased":
      return ["ownerId", "resourceKey"];
    case "phaseEntered":
      return ["productionId", "phase"];
    case "sceneryArrived":
      return ["productionId"];
    case "queueAdmitted":
      return ["entryKind", "ordinal"];
    case "queueIntentExpired":
      return ["entryKind", "ordinal", "reason"];
    default:
      return [];
  }
}

/**
 * The C2a-M1 live validator. The frozen V13 projection is validated under the
 * sets policy — which is what admits the widened `bindings` / `writerIds` leaves
 * and the set capital ledger kinds one level down — and then the four new roots
 * receive their own exact-key, scalar, range, identity, and ordering checks.
 *
 * The GATE (§5 pin 6) is proved here rather than assumed: a legacy-mode studio
 * has no operations, and therefore no sets, no queue, and no history. A legacy
 * save carrying any of them is a save the engine could not have written.
 */
export function validateSaveV14(save: unknown): SaveFileV14 {
  return validateSaveV14WithPolicy(save, "sets-v14");
}

function validateSaveV14WithPolicy(save: unknown, policy: "sets-v14" | "technology-v20" | "cancellation-v26" | "research-v27" | "loans-p15b" | "rights-p16" | "tv-p18", retirementWriting?: RetirementWritingAuthority, professionContext?: ProfessionValidationContext,
  carriedProduction?: CarriedProductionAuthority): SaveFileV14 {
  if (!isRecord(save)) {
    throw new Error("validateSaveV14: save is not a plain object");
  }
  v12ExactKeys(save, ["saveVersion", "seed", "state", "broadcastCache"], "save");
  if (save.saveVersion !== 14) {
    throw new Error(
      `validateSaveV14: expected saveVersion 14, got ${JSON.stringify(save.saveVersion)}`,
    );
  }
  const state = v14Record(checkEnvelope(save, "validateSaveV14"), "state");
  v12ExactKeys(state, V14_STATE_KEYS, "state", V11_OPTIONAL_STATE_KEYS);

  const {
    sets: rawSets,
    nextSetId: rawNextSetId,
    productionQueue: rawQueue,
    originalScreenplays: rawScreenplays,
    studioEvents: rawEvents,
    ...v13State
  } = state;
  try {
    validateSaveV13WithPolicy(
      {
        saveVersion: 13,
        seed: save.seed,
        state: v13State,
        broadcastCache: save.broadcastCache,
      },
      policy, retirementWriting, professionContext, carriedProduction,
    );
  } catch (error) {
    throw new Error(
      `validateSaveV14: frozen V13 state is invalid — ${(error as Error).message}`,
    );
  }

  const typedState = state as unknown as GameStateV14;
  const managed = typedState.operations.mode === "managed";
  const soundstageFacilityIds = new Set<string>(
    typedState.operations.facilities
      .filter((facility) => facility.capability === "soundstage")
      .map((facility) => facility.id),
  );

  checkSetsShape(rawSets, rawNextSetId, soundstageFacilityIds);
  checkProductionQueueShape(rawQueue);
  checkOriginalScreenplaysShape(rawScreenplays);
  checkStudioEventsShape(rawEvents, typedState.market.tick);

  if (!managed) {
    // THE GATE. Legacy and headless worlds own no studio operations, so they own
    // no studio history — and that is exactly what keeps the M0A acceptance
    // corpus byte-identical across this bump without re-baselining it.
    if ((rawSets as unknown[]).length !== 0 || rawNextSetId !== 0) {
      v14Error("state.sets", "must be empty while studio operations are legacy");
    }
    if ((rawQueue as unknown[]).length !== 0) {
      v14Error("state.productionQueue", "must be empty while studio operations are legacy");
    }
    if (typedState.originalScreenplays.blueprints.length !== 0) {
      v14Error(
        "state.originalScreenplays.blueprints",
        "must be empty while studio operations are legacy",
      );
    }
    if (typedState.studioEvents.rows.length !== 0 || typedState.studioEvents.nextSeq !== 0) {
      v14Error("state.studioEvents", "must be empty while studio operations are legacy");
    }
  }

  // C2a-M2 — the SET cross-reference laws, at the boundary a forged file has to
  // cross. `checkSetsShape` above has already proved structure, ranges, id
  // monotonicity and that every `mountedOn` names a real soundstage; what is left
  // needs the REST of the state and therefore belongs to the sets authority: one
  // set per stage, a scenery crew for every set under work, the build/repair
  // discriminator, and — the one that matters most — that a picture recorded as
  // filming on a set is filming on a set that is actually standing.
  //
  // The message is re-labelled rather than re-worded: the authority owns the
  // sentence, and this owns saying which validator refused the file.
  try {
    assertSetsInvariants(typedState as unknown as GameState);
  } catch (error) {
    throw new Error(`validateSaveV14: ${(error as Error).message}`);
  }

  // C2a-M3 — the MOVIE BLUEPRINT cross-reference laws, at the same boundary and
  // for the same reason. `checkOriginalScreenplaysShape` above has proved
  // structure, key lists, ordinal uniqueness and that every beat asks for an
  // authored location; what is left needs the rest of the state and belongs to
  // the screenplay authority: that every blueprint resolves a concept AND the
  // project that commissioned it, that the project commissioned THAT concept,
  // that a generated id matches the ordinal that minted it, that the beats are
  // its genre's beats in order, and — the one a forged file would reach for —
  // that a screenplay recorded as never renamed still carries exactly the title
  // its writers gave it.
  try {
    assertMovieBlueprintInvariants(typedState.originalScreenplays, {
      currentWeek: typedState.market.tick,
      concepts: typedState.concepts,
      projects: typedState.scriptDevelopment.projects,
    });
  } catch (error) {
    throw new Error(`validateSaveV14: ${(error as Error).message}`);
  }

  return save as SaveFileV14;
}

// ── The subject-identity leaf — SaveFileV15 (P04A §2.5) ──────────────────────
// V15 owns NO new root: it widens exactly one persisted leaf, the
// `queueIntentExpired` event's `subjectId`. Every other root, kind, and
// invariant is exactly what V14 already proves, so this validator proves ITS
// leaf directly and delegates everything else to `validateSaveV14` itself —
// against a synthetic V14 envelope with `subjectId` stripped from every
// `queueIntentExpired` row first, because V14's own exact-key check does not
// know that field and must not be asked to. The strip is not a discard: the
// untouched original `state` (with `subjectId` intact) is what the loop below
// checks next, and what this function returns on success.
export function validateSaveV15(save: unknown): SaveFileV15 {
  return validateSaveV15WithPolicy(save, "sets-v14");
}

function validateSaveV15WithPolicy(save: unknown, policy: "sets-v14" | "technology-v20" | "cancellation-v26" | "research-v27" | "loans-p15b" | "rights-p16" | "tv-p18", retirementWriting?: RetirementWritingAuthority, professionContext?: ProfessionValidationContext,
  carriedProduction?: CarriedProductionAuthority): SaveFileV15 {
  if (!isRecord(save)) {
    throw new Error("validateSaveV15: save is not a plain object");
  }
  v12ExactKeys(save, ["saveVersion", "seed", "state", "broadcastCache"], "save");
  if (save.saveVersion !== 15) {
    throw new Error(
      `validateSaveV15: expected saveVersion 15, got ${JSON.stringify(save.saveVersion)}`,
    );
  }
  const state = v14Record(checkEnvelope(save, "validateSaveV15"), "state");
  // V15 owns no new root: the identical state-key allowlist V14 validates.
  v12ExactKeys(state, V14_STATE_KEYS, "state", V11_OPTIONAL_STATE_KEYS);

  const rawStudioEvents = state.studioEvents;
  if (!isRecord(rawStudioEvents) || !Array.isArray(rawStudioEvents.rows)) {
    throw new Error(
      "validateSaveV15: state.studioEvents.rows is missing or not an array",
    );
  }
  const rows = rawStudioEvents.rows;

  const strippedRows = rows.map((row) => {
    if (isRecord(row) && row.kind === "queueIntentExpired") {
      const { subjectId: _subjectId, ...rest } = row;
      return rest;
    }
    return row;
  });
  try {
    validateSaveV14WithPolicy({
      saveVersion: 14,
      seed: save.seed,
      state: {
        ...state,
        studioEvents: { ...rawStudioEvents, rows: strippedRows },
      },
      broadcastCache: save.broadcastCache,
    }, policy, retirementWriting, professionContext, carriedProduction);
  } catch (error) {
    throw new Error(
      `validateSaveV15: frozen V14 state is invalid — ${(error as Error).message}`,
    );
  }

  // The one leaf V14 does not know about: every `queueIntentExpired` row's
  // `subjectId` must be present and either a string or null — never absent,
  // never any other type, never guessed from title.
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!isRecord(row) || row.kind !== "queueIntentExpired") continue;
    const label = `validateSaveV15: state.studioEvents.rows[${String(i)}].subjectId`;
    if (!Object.prototype.hasOwnProperty.call(row, "subjectId")) {
      throw new Error(`${label} is missing`);
    }
    if (row.subjectId !== null && typeof row.subjectId !== "string") {
      throw new Error(`${label} must be a string or null`);
    }
  }

  return save as SaveFileV15;
}

// P06A validateSaveV16 (charter W1). The V15 allowlist plus the ONE new root.
// Frozen-V15 validity is checked by stripping `releaseAuthority` and delegating
// to validateSaveV15 (the exact discipline V15 used over V14); then the new
// root is validated STRICTLY — exact row keys, canonical ascending-productionId
// order, deterministic commitment identity, and full semantic invariants
// (orphan / non-ready / zero-tick refusals) via assertReleaseAuthorityInvariants.
export function validateSaveV16(save: unknown): SaveFileV16 {
  return validateSaveV16WithPolicy(save, "sets-v14");
}

function validateSaveV16WithPolicy(save: unknown, policy: "sets-v14" | "technology-v20" | "cancellation-v26" | "research-v27" | "loans-p15b" | "rights-p16" | "tv-p18", retirementWriting?: RetirementWritingAuthority, professionContext?: ProfessionValidationContext,
  carriedProduction?: CarriedProductionAuthority): SaveFileV16 {
  if (!isRecord(save)) {
    throw new Error("validateSaveV16: save is not a plain object");
  }
  v12ExactKeys(save, ["saveVersion", "seed", "state", "broadcastCache"], "save");
  if (save.saveVersion !== 16) {
    throw new Error(
      `validateSaveV16: expected saveVersion 16, got ${JSON.stringify(save.saveVersion)}`,
    );
  }
  const state = v14Record(checkEnvelope(save, "validateSaveV16"), "state");
  if (!Object.prototype.hasOwnProperty.call(state, "releaseAuthority")) {
    throw new Error("validateSaveV16: state.releaseAuthority is missing");
  }
  const { releaseAuthority: rawAuthority, ...v15State } = state;
  // The V15 discipline, repeated: strip what the frozen validators cannot know
  // — V16's own `releaseCommitted` event rows — before delegating, then
  // validate the stripped rows under V16's own law below. The frozen V14
  // event-kind allowlist stays exactly what it was.
  const rawStudioEventsV16 = v15State.studioEvents;
  if (!isRecord(rawStudioEventsV16) || !Array.isArray(rawStudioEventsV16.rows)) {
    throw new Error("validateSaveV16: state.studioEvents.rows is missing or not an array");
  }
  const commitmentRows: unknown[] = [];
  const nonCommitmentRows = rawStudioEventsV16.rows.filter((row) => {
    if (isRecord(row) && row.kind === "releaseCommitted") {
      commitmentRows.push(row);
      return false;
    }
    return true;
  });
  try {
    validateSaveV15WithPolicy({
      saveVersion: 15,
      seed: save.seed,
      state: {
        ...v15State,
        studioEvents: { ...rawStudioEventsV16, rows: nonCommitmentRows },
      },
      broadcastCache: save.broadcastCache,
    }, policy, retirementWriting, professionContext, carriedProduction);
  } catch (error) {
    throw new Error(
      `validateSaveV16: frozen V15 state is invalid — ${(error as Error).message}`,
    );
  }
  for (let i = 0; i < commitmentRows.length; i++) {
    const row = commitmentRows[i];
    const label = `state.studioEvents releaseCommitted row ${String(i)}`;
    if (!isRecord(row)) throw new Error(`validateSaveV16: ${label} is not an object`);
    v12ExactKeys(row, ["seq", "week", "kind", "productionId"], label);
    if (!Number.isInteger(row.seq) || (row.seq as number) < 0) {
      throw new Error(`validateSaveV16: ${label}.seq must be a non-negative integer`);
    }
    if (!Number.isInteger(row.week) || (row.week as number) < 0) {
      throw new Error(`validateSaveV16: ${label}.week must be a non-negative integer`);
    }
    if (typeof row.productionId !== "string" || row.productionId.length === 0) {
      throw new Error(`validateSaveV16: ${label}.productionId must be a non-empty string`);
    }
  }
  if (!isRecord(rawAuthority)) {
    throw new Error("validateSaveV16: state.releaseAuthority is not a plain object");
  }
  v12ExactKeys(rawAuthority, ["commitments"], "state.releaseAuthority");
  if (!Array.isArray(rawAuthority.commitments)) {
    throw new Error("validateSaveV16: state.releaseAuthority.commitments is not an array");
  }
  for (let i = 0; i < rawAuthority.commitments.length; i++) {
    const row = rawAuthority.commitments[i];
    const label = `state.releaseAuthority.commitments[${String(i)}]`;
    if (!isRecord(row)) {
      throw new Error(`validateSaveV16: ${label} is not a plain object`);
    }
    v12ExactKeys(row, ["productionId", "commitmentId", "committedAtWeek"], label);
    if (typeof row.productionId !== "string" || row.productionId.length === 0) {
      throw new Error(`validateSaveV16: ${label}.productionId must be a non-empty string`);
    }
    if (typeof row.commitmentId !== "string" || row.commitmentId.length === 0) {
      throw new Error(`validateSaveV16: ${label}.commitmentId must be a non-empty string`);
    }
    if (typeof row.committedAtWeek !== "number") {
      throw new Error(`validateSaveV16: ${label}.committedAtWeek must be a number`);
    }
  }
  const typed = save as SaveFileV16;
  assertReleaseAuthorityInvariants(typed.state, "validateSaveV16");
  return typed;
}

// P08A validateSaveV17. The V16 allowlist plus the ONE new root. Frozen-V16
// validity is checked by stripping `studioHistory` and delegating to
// validateSaveV16 (the exact discipline V16 used over V15); then the new root is
// validated STRICTLY — exact keys, ascending monotonic eventIds, the recording
// boundary, exact-delta receipts — via assertStudioHistoryInvariants.
export function validateSaveV17(save: unknown): SaveFileV17 {
  return validateSaveV17WithPolicy(save, "sets-v14");
}

function validateSaveV17WithPolicy(save: unknown, policy: "sets-v14" | "technology-v20" | "cancellation-v26" | "research-v27" | "loans-p15b" | "rights-p16" | "tv-p18", retirementWriting?: RetirementWritingAuthority, professionContext?: ProfessionValidationContext,
  carriedProduction?: CarriedProductionAuthority): SaveFileV17 {
  if (!isRecord(save)) {
    throw new Error("validateSaveV17: save is not a plain object");
  }
  v12ExactKeys(save, ["saveVersion", "seed", "state", "broadcastCache"], "save");
  if (save.saveVersion !== 17) {
    throw new Error(
      `validateSaveV17: expected saveVersion 17, got ${JSON.stringify(save.saveVersion)}`,
    );
  }
  const state = v14Record(checkEnvelope(save, "validateSaveV17"), "state");
  if (!Object.prototype.hasOwnProperty.call(state, "studioHistory")) {
    throw new Error("validateSaveV17: state.studioHistory is missing");
  }
  const { studioHistory: rawHistory, ...v16State } = state;
  try {
    validateSaveV16WithPolicy({
      saveVersion: 16,
      seed: save.seed,
      state: v16State,
      broadcastCache: save.broadcastCache,
    }, policy, retirementWriting, professionContext, carriedProduction);
  } catch (error) {
    throw new Error(
      `validateSaveV17: frozen V16 state is invalid — ${(error as Error).message}`,
    );
  }
  if (!isRecord(rawHistory)) {
    throw new Error("validateSaveV17: state.studioHistory is not a plain object");
  }
  v12ExactKeys(rawHistory, ["recordingStartedWeek", "nextEventId", "rows"], "state.studioHistory");
  if (!Array.isArray(rawHistory.rows)) {
    throw new Error("validateSaveV17: state.studioHistory.rows is not an array");
  }
  for (let i = 0; i < rawHistory.rows.length; i++) {
    const row = rawHistory.rows[i];
    const label = `state.studioHistory.rows[${String(i)}]`;
    if (!isRecord(row)) throw new Error(`validateSaveV17: ${label} is not a plain object`);
    const technologyMilestone = technologyAwarePolicy(policy) && row.kind === "technologyMilestone";
    if (technologyMilestone && row.technologyId === "programmable-lighting-cues" && policy !== "tv-p18")
      throw new Error("Programmable lighting history does not belong to this save version.");
    // P13B-S3: plan rows exist only on the live P13 chain, the same gate the
    // technology milestone row uses — a frozen older validator never learns them.
    const physicalPlanRow = technologyAwarePolicy(policy) && typeof row.kind === "string" && PLAN_HISTORY_KINDS.includes(row.kind);
    if (typeof row.kind !== "string" || !STUDIO_HISTORY_KINDS.includes(row.kind) && !technologyMilestone && !physicalPlanRow) {
      throw new Error(`validateSaveV17: ${label}.kind ${JSON.stringify(row.kind)} is not a known history kind`);
    }
    if (typeof row.significance !== "string" || !STUDIO_HISTORY_SIGNIFICANCES.includes(row.significance)) {
      throw new Error(`validateSaveV17: ${label}.significance is not a known class`);
    }
    if (!Array.isArray(row.subjects)) throw new Error(`validateSaveV17: ${label}.subjects is not an array`);
    const keys = technologyMilestone
      ? [...HISTORY_BASE_KEYS, "technologyId", "milestone"]
      : physicalPlanRow
      ? [...HISTORY_BASE_KEYS, "planId", "reason"]
      : STUDIO_HISTORY_ROW_KEYS[row.kind as keyof typeof STUDIO_HISTORY_ROW_KEYS];
    v12ExactKeys(row, keys, label);
  }
  const typed = save as SaveFileV17;
  assertStudioHistoryInvariants(typed.state.studioHistory, "validateSaveV17");
  return typed;
}

const PLAN_HISTORY_KINDS: readonly string[] = [
  "planQueued",
  "planStarted",
  "planHeld",
  "planBlocked",
  "planCancelled",
];
const STUDIO_HISTORY_KINDS: readonly string[] = [
  "studioFounded",
  "standingChanged",
  "standingDriftFolded",
  "filmReleased",
  "theatricalRunCompleted",
  "facilityCommitted",
  "facilityCompleted",
  "facilityDemolished",
  "facilityMoved",
  "careerMilestone",
];
const STUDIO_HISTORY_SIGNIFICANCES: readonly string[] = ["landmark", "major", "standard", "routine"];
const HISTORY_BASE_KEYS = ["eventId", "week", "kind", "significance", "subjects"] as const;
const STUDIO_HISTORY_ROW_KEYS = {
  studioFounded: [...HISTORY_BASE_KEYS],
  standingChanged: [...HISTORY_BASE_KEYS, "source", "before", "after", "deltas", "formulaVersion", "facts"],
  standingDriftFolded: [...HISTORY_BASE_KEYS, "weekStart", "weekEnd", "count", "before", "after", "deltas", "formulaVersion"],
  filmReleased: [...HISTORY_BASE_KEYS, "productionId", "conceptId", "title", "firstRelease"],
  theatricalRunCompleted: [...HISTORY_BASE_KEYS, "productionId", "totalWeeks"],
  facilityCommitted: [...HISTORY_BASE_KEYS, "placementId", "facilityId", "blueprintId", "name"],
  facilityCompleted: [...HISTORY_BASE_KEYS, "placementId", "facilityId", "blueprintId", "name"],
  facilityDemolished: [...HISTORY_BASE_KEYS, "placementId", "facilityId", "blueprintId", "name"],
  facilityMoved: [...HISTORY_BASE_KEYS, "placementId", "facilityId", "blueprintId", "name"],
  careerMilestone: [...HISTORY_BASE_KEYS, "talentId", "careerEventId", "filmId", "personName"],
} as const;

// P09 validateSaveV18 — strip-and-delegate: the ONE new root is validated
// here; the remainder is the frozen V17 shape and is proved by the frozen V17
// validator on the stripped state (which carries the property, so the
// property-driven founding-facility law judges a bare lot correctly).
export function validateSaveV18(save: unknown): SaveFileV18 {
  return validateSaveV18WithPolicy(save, "sets-v14");
}

function validateSaveV18WithPolicy(save: unknown, policy: "sets-v14" | "technology-v20" | "cancellation-v26" | "research-v27" | "loans-p15b" | "rights-p16" | "tv-p18", retirementWriting?: RetirementWritingAuthority, professionContext?: ProfessionValidationContext,
  carriedProduction?: CarriedProductionAuthority): SaveFileV18 {
  if (!isRecord(save)) {
    throw new Error("validateSaveV18: save is not a plain object");
  }
  v12ExactKeys(save, ["saveVersion", "seed", "state", "broadcastCache"], "save");
  if (save.saveVersion !== 18) {
    throw new Error(
      `validateSaveV18: expected saveVersion 18, got ${JSON.stringify(save.saveVersion)}`,
    );
  }
  const state = v14Record(checkEnvelope(save, "validateSaveV18"), "state");
  if (!Object.prototype.hasOwnProperty.call(state, "foundingRegime")) {
    throw new Error("validateSaveV18: state.foundingRegime is missing");
  }
  const { foundingRegime, ...v17State } = state;
  try {
    validateSaveV17WithPolicy({
      saveVersion: 17,
      seed: save.seed,
      state: v17State,
      broadcastCache: save.broadcastCache,
    }, policy, retirementWriting, professionContext, carriedProduction);
  } catch (error) {
    throw new Error(
      `validateSaveV18: frozen V17 state is invalid — ${(error as Error).message}`,
    );
  }
  if (foundingRegime !== "endowed" && foundingRegime !== "bare-lot") {
    throw new Error(
      `validateSaveV18: state.foundingRegime ${JSON.stringify(foundingRegime)} is not a known founding regime`,
    );
  }
  // The regime is exact immutable history and must agree with the authored
  // ground: a bare lot was founded with NO founding structure, an endowed lot
  // with at least one. Neither may be laundered into the other.
  const property = v14Record(state.property, "state.property");
  const structures = Array.isArray(property.structures) ? property.structures : [];
  const foundingStructures = structures.filter(
    (structure) => isRecord(structure) && structure.role === "founding",
  ).length;
  if (foundingRegime === "bare-lot" && foundingStructures !== 0) {
    throw new Error(
      "validateSaveV18: a bare-lot studio cannot carry founding structures on its property",
    );
  }
  if (foundingRegime === "endowed" && foundingStructures === 0) {
    throw new Error(
      "validateSaveV18: an endowed studio must carry its founding structures on its property",
    );
  }
  return save as SaveFileV18;
}

// ── Version-dispatching validation (LOUD rejection of unknown versions) ──────
// Returns the correctly-narrowed envelope for a known version; throws for any
// other saveVersion. Every version remains anchored to its own frozen or live
// state shape; the envelopes are deliberately not interchangeable.
export function validateSave(save: unknown): SaveFile {
  if (save === null || typeof save !== "object") {
    throw new Error("validateSave: save is not an object");
  }
  const s = save as Record<string, unknown>;
  if (s.saveVersion === 1) return validateSaveV1(save);
  if (s.saveVersion === 2) return validateSaveV2(save);
  if (s.saveVersion === 3) return validateSaveV3(save);
  if (s.saveVersion === 4) return validateSaveV4(save);
  if (s.saveVersion === 5) return validateSaveV5(save);
  if (s.saveVersion === 6) return validateSaveV6(save);
  if (s.saveVersion === 7) return validateSaveV7(save);
  if (s.saveVersion === 8) return validateSaveV8(save);
  if (s.saveVersion === 9) return validateSaveV9(save);
  if (s.saveVersion === 10) return validateSaveV10(save);
  if (s.saveVersion === 11) return validateSaveV11(save);
  if (s.saveVersion === 12) return validateSaveV12(save);
  if (s.saveVersion === 13) return validateSaveV13(save);
  if (s.saveVersion === 14) return validateSaveV14(save);
  if (s.saveVersion === 15) return validateSaveV15(save);
  if (s.saveVersion === 16) return validateSaveV16(save);
  if (s.saveVersion === 17) return validateSaveV17(save);
  if (s.saveVersion === 18) return validateSaveV18(save);
  if (s.saveVersion === 19) return validateSaveV19(save);
  if (s.saveVersion === 20) return validateSaveV20(save);
  if (s.saveVersion === 21) return validateSaveV21(save);
  if (s.saveVersion === 22) return validateSaveV22(save);
  if (s.saveVersion === 23) return validateSaveV23(save);
  if (s.saveVersion === 24) return validateSaveV24(save);
  if (s.saveVersion === 25) return validateSaveV25(save);
  if (s.saveVersion === 26) return validateSaveV26(save);
  if (s.saveVersion === 27) return validateSaveV27(save);
  if (s.saveVersion === 28) return validateSaveV28(save);
  if (s.saveVersion === 29) return validateSaveV29(save);
  if (s.saveVersion === 30) return validateSaveV30(save);
  if (s.saveVersion === 31) return validateSaveV31(save);
  if (s.saveVersion === 32) return validateSaveV32(save);
  if (s.saveVersion === 33) return validateSaveV33(save);
  if (s.saveVersion === 34) return validateSaveV34(save);
  if (s.saveVersion === 35) return validateSaveV35(save);
  if (s.saveVersion === 36) return validateSaveV36(save);
  if (s.saveVersion === 37) return validateSaveV37(save);
  if (s.saveVersion === 38) return validateSaveV38(save);
  if (s.saveVersion === 39) return validateSaveV39(save);
  if (s.saveVersion === 40) return validateSaveV40(save);
  if (s.saveVersion === 41) return validateSaveV41(save);
  if (s.saveVersion === 42) return validateSaveV42(save);
  if (s.saveVersion === 43) return validateSaveV43(save);
  if (s.saveVersion === 44) return validateSaveV44(save);
  if (s.saveVersion === 45) return validateSaveV45(save);
  if (s.saveVersion === 46) return validateSaveV46(save);
  if (s.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return validateSaveV47(save);
  if (s.saveVersion === P15B_SAVE_VERSION) return validateSaveP15B(save);
  if (s.saveVersion === P16_SAVE_VERSION) return validateSaveV49(save);
  if (s.saveVersion === P17_SAVE_VERSION) return validateSaveP17(save);
  if (s.saveVersion === P18_SAVE_VERSION) return validateSaveP18(save);
  throw new Error(
    `validateSave: unknown saveVersion ${JSON.stringify(s.saveVersion)} (this build handles versions 1 through ${LIVE_SAVE_VERSION} only)`,
  );
}

// ── Build validated envelopes from state ─────────────────────────────────────

// A frozen builder is a projection boundary, not a type assertion. TypeScript's
// structural assignability permits a later GameState to be passed wherever an
// earlier state is expected, and V1–V7 validators intentionally retain historical
// compatibility rather than rejecting every additive root. Constructing each old
// root from an allowlist prevents present and future fields from being mislabeled
// under an older saveVersion without changing what old files the validators accept.
function projectStateV1(state: GameStateV1): GameStateV1 {
  return {
    seed: state.seed,
    rngState: state.rngState,
    market: state.market,
    era: state.era,
    studio: state.studio,
    talent: state.talent,
    concepts: state.concepts,
    broadcastItems: state.broadcastItems,
    coverageContexts: state.coverageContexts,
  };
}

function projectStateV2(state: GameStateV2): GameStateV2 {
  return {
    seed: state.seed,
    rngState: state.rngState,
    market: state.market,
    era: state.era,
    studio: state.studio,
    talent: state.talent.map(projectTalentPreV20),
    concepts: state.concepts,
    broadcastItems: state.broadcastItems,
    coverageContexts: state.coverageContexts,
  };
}

function historicalLedgerProjection(
  ledger: readonly LedgerEntry[],
): LedgerEntryV10[] {
  for (const entry of ledger) {
    if (
      entry.kind === "constructionCapex" ||
      Object.prototype.hasOwnProperty.call(entry, "constructionProjectId")
    ) {
      throw new Error(
        "frozen save projection cannot discard authoritative V11 construction ledger state",
      );
    }
    if (entry.kind === "facilityOpex") {
      throw new Error(
        "frozen save projection cannot discard authoritative V12 facility operating ledger state",
      );
    }
    if (entry.kind === "facilityDemolitionRefund") {
      throw new Error(
        "frozen save projection cannot discard authoritative V13 facility demolition ledger state",
      );
    }
  }
  // The discriminant and forbidden-correlation checks above narrow this exact
  // array logically; preserve its identity at the historical projection boundary.
  return ledger as readonly LedgerEntryV10[] as LedgerEntryV10[];
}

type HistoricalProjectionSource<T extends GameStateV3> = Omit<T, "ledger"> & {
  // Keep each mutable array intact rather than requiring the historical array
  // to be assignable to a mutable array of the wider element union. Both the
  // documented frozen state and live V11 state are valid positive inputs; the
  // runtime projector below rejects V11-only rows before narrowing the output.
  ledger: LedgerEntryV10[] | LedgerEntry[];
};

function projectStateV3(
  state: HistoricalProjectionSource<GameStateV3>,
): GameStateV3 {
  return {
    ...projectStateV2(state),
    founding: state.founding,
    contracts: state.contracts,
    ledger: historicalLedgerProjection(state.ledger),
    freeAgents: state.freeAgents,
  };
}

function projectStateV4(
  state: HistoricalProjectionSource<GameStateV4>,
): GameStateV4 {
  return {
    ...projectStateV3(state),
    theatricalRuns: state.theatricalRuns,
  };
}

function projectStateV5(
  state: HistoricalProjectionSource<GameStateV5>,
): GameStateV5 {
  return {
    ...projectStateV4(state),
    careerEvents: state.careerEvents,
  };
}

function projectStateV6(
  state: HistoricalProjectionSource<GameStateV6>,
): GameStateV6 {
  return {
    ...projectStateV5(state),
    economyEngagedEver: state.economyEngagedEver,
  };
}

function projectStateV7(
  state: HistoricalProjectionSource<GameStateV7>,
): GameStateV7 {
  return {
    ...projectStateV6(state),
    publicity: state.publicity,
  };
}

// ── The V14 LEAF projection (C2a-M1) ────────────────────────────────────────
//
// `ProductionWorkflow.bindings` and `ScriptProject.writerIds` are widened
// persisted LEAVES (§8.2), not roots — they ride inside `operations` and
// `scriptDevelopment`, which every frozen projection copies wholesale. A frozen
// envelope must carry the shape ITS OWN VERSION shipped, and the pre-V14
// validators enforce exactly that, so the leaves are enumerated away here.
//
// DROPPING THEM IS LOSSLESS BY CONSTRUCTION, which is why this is a projection
// and not a refusal:
//   * `assertFrozenBuilderCanProjectV14State` has already refused any state whose
//     bindings carry authority — a bound set, a locked uplift term, a
//     `requiresSetBinding` marker, a `set-unavailable` blocker;
//   * what remains, `stageFacilityId` and `heldSinceWeek`, is DERIVED from the
//     soundstage reservation the frozen envelope still carries — which is
//     precisely how §8.3 reconstructs it on the way back up;
//   * `writerIds` is `[writerId]`, and `writerId` is frozen V9 state.
// So the round trip puts back identical bytes.
//
// Positively enumerated, never clone-then-delete: a future leaf must be given a
// home here deliberately rather than surviving by omission.
function projectWorkflowPreV14(workflow: ProductionWorkflow): ProductionWorkflow {
  return {
    productionId: workflow.productionId,
    phase: workflow.phase,
    reservations: workflow.reservations,
    shootingTask: workflow.shootingTask,
    blocker: workflow.blocker,
  } as unknown as ProductionWorkflow;
}

function projectOperationsPreV14(operations: StudioOperations): StudioOperations {
  return {
    ...operations,
    workflows: operations.workflows.map(projectWorkflowPreV14),
  };
}

function projectScriptDevelopmentPreV14(
  development: ScriptDevelopment,
): ScriptDevelopment {
  return {
    ...development,
    projects: development.projects.map(
      (project) =>
        ({
          id: project.id,
          conceptId: project.conceptId,
          writerId: project.writerId,
          shape: project.shape,
          promise: project.promise,
          status: project.status,
          rewriteCount: project.rewriteCount,
          commissionedWeek: project.commissionedWeek,
          dueWeek: project.dueWeek,
          assessment: project.assessment,
          reservation: project.reservation,
          productionId: project.productionId,
        }) as unknown as ScriptProject,
    ),
  };
}

function projectStateV8(
  state: HistoricalProjectionSource<GameStateV8>,
): GameStateV8 {
  return {
    ...projectStateV7(state),
    operations: projectOperationsPreV14(state.operations),
  };
}

function projectStateV9(
  state: HistoricalProjectionSource<GameStateV9>,
): GameStateV9 {
  return {
    ...projectStateV8(state),
    scriptDevelopment: projectScriptDevelopmentPreV14(state.scriptDevelopment),
  };
}

function projectStateV10(
  state: HistoricalProjectionSource<GameStateV10>,
): GameStateV10 {
  return {
    ...projectStateV9(state),
    castingSessions: state.castingSessions,
  };
}

// The V11 ledger projection: a V12 value may cross this boundary only when it
// carries no V12-only row. Construction capex survives (V11 owned it) provided it
// still identifies the one canonical Annex project.
function historicalConstructionLedgerProjection(
  ledger: readonly LedgerEntry[],
): LedgerEntryV11[] {
  for (const entry of ledger) {
    if (entry.kind === "facilityOpex") {
      throw new Error(
        "frozen save projection cannot discard authoritative V12 facility operating ledger state",
      );
    }
    if (entry.kind === "facilityDemolitionRefund") {
      throw new Error(
        "frozen save projection cannot discard authoritative V13 facility demolition ledger state",
      );
    }
    if (
      entry.kind === "constructionCapex" &&
      entry.constructionProjectId !== ANNEX_PROJECT_ID
    ) {
      throw new Error(
        "frozen save projection cannot relabel an authoritative V12 catalog project as the canonical Annex",
      );
    }
  }
  return ledger as readonly LedgerEntryV11[] as LedgerEntryV11[];
}

type HistoricalProjectionSourceV11 = Omit<GameStateV11, "ledger"> & {
  ledger: LedgerEntryV11[] | LedgerEntry[];
  // A live V12 value is a valid positive input; `projectStateV11` never copies
  // this key and `assertFrozenBuilderCanProjectV12State` refuses any placement
  // root that is not empty, so no authority can be discarded here.
  placement?: StudioPlacement;
};

function projectStateV11(state: HistoricalProjectionSourceV11): GameStateV11 {
  return {
    seed: state.seed,
    rngState: state.rngState,
    market: state.market,
    era: state.era,
    studio: state.studio,
    talent: state.talent.map(projectTalentPreV20),
    concepts: state.concepts,
    broadcastItems: state.broadcastItems,
    coverageContexts: state.coverageContexts,
    founding: state.founding,
    contracts: state.contracts,
    ledger: historicalConstructionLedgerProjection(state.ledger),
    freeAgents: state.freeAgents,
    theatricalRuns: state.theatricalRuns,
    careerEvents: state.careerEvents,
    economyEngagedEver: state.economyEngagedEver,
    publicity: state.publicity,
    operations: projectOperationsPreV14(state.operations),
    scriptDevelopment: projectScriptDevelopmentPreV14(state.scriptDevelopment),
    castingSessions: state.castingSessions,
    construction: state.construction,
    ...(state.cashLedgerCheckpoint === undefined
      ? {}
      : { cashLedgerCheckpoint: state.cashLedgerCheckpoint }),
  };
}

type HistoricalProjectionSourceV12 = GameStateV12 & {
  // A live V13 value is a valid positive input; `projectStateV12` never copies
  // this key and `assertFrozenBuilderCanProjectV13State` refuses any property
  // that has grown beyond the authored initial one, so nothing can be discarded.
  property?: PropertyState;
};

/**
 * P13B-S6: the placement root as every version BEFORE V26 knows it — each record
 * enumerated positively down to its own version's shape, with the `cancellation`
 * leaf projected away. A record that actually carries cancellation authority
 * (a receipt, or the third status value) is REFUSED rather than flattened: a
 * frozen envelope that quietly dropped it would misreport a refunded project as an
 * ordinary running job, which is exactly the silent history loss every other
 * frozen projection in this file exists to prevent.
 */
function projectPlacementPreV26(placement: StudioPlacement): StudioPlacement {
  return {
    ...placement,
    facilities: placement.facilities.map((placed) => {
      if (placed.status === 'cancelled' || (placed.cancellation ?? null) !== null) {
        throw new Error(
          `frozen save projection cannot discard authoritative V26 cancellation state on placed facility ${String(placed.id)}`,
        );
      }
      const { cancellation: _cancellation, ...frozen } = placed;
      return frozen as PlacedFacility;
    }),
  };
}

// The frozen V12 projection. Enumerated positively (never a clone-then-delete)
// and deliberately NOT built on projectStateV11, whose ledger narrowing exists to
// refuse V12 rows at a historical boundary.
function projectStateV12(state: HistoricalProjectionSourceV12): GameStateV12 {
  return {
    seed: state.seed,
    rngState: state.rngState,
    market: state.market,
    era: state.era,
    studio: state.studio,
    talent: state.talent.map(projectTalentPreV20),
    concepts: state.concepts,
    broadcastItems: state.broadcastItems,
    coverageContexts: state.coverageContexts,
    founding: state.founding,
    contracts: state.contracts,
    ledger: state.ledger,
    freeAgents: state.freeAgents,
    theatricalRuns: state.theatricalRuns,
    careerEvents: state.careerEvents,
    economyEngagedEver: state.economyEngagedEver,
    publicity: state.publicity,
    operations: projectOperationsPreV14(state.operations),
    scriptDevelopment: projectScriptDevelopmentPreV14(state.scriptDevelopment),
    castingSessions: state.castingSessions,
    construction: state.construction,
    placement: projectPlacementPreV26(state.placement),
    ...(state.cashLedgerCheckpoint === undefined
      ? {}
      : { cashLedgerCheckpoint: state.cashLedgerCheckpoint }),
  };
}

// The frozen V13 projection (C1-M1a). Same positive enumeration one version on,
// plus the property root that makes the studio's ground savable. FROZEN as of
// C2a-M1: it deliberately does not copy the four V14 roots, and
// `assertFrozenBuilderCanProjectV14State` refuses any state that would lose
// something real by having them dropped here.
function projectStateV13(state: GameStateV13): GameStateV13 {
  return {
    ...projectStateV12(state),
    property: state.property,
  };
}

// The live projection (C2a-M1). Positive enumeration again, one version on: the
// studio's sets and the counter that names them, the queue of admitted intents,
// the original-screenplay blueprints, and the studio's own history.
// P13B S5-R07: the V25 writer widened `ProductionWorkflow` with `setup` and
// `planRevision`. Every frozen envelope from V14 through V24 carries the V14
// workflow shape (`bindings` included, nothing newer), so the frozen builders
// project a live workflow down positively — the same discipline as
// `projectWorkflowPreV14`, one version later. Never clone-then-delete.
function projectWorkflowV14Frozen(workflow: ProductionWorkflow): ProductionWorkflow {
  return {
    productionId: workflow.productionId,
    phase: workflow.phase,
    reservations: workflow.reservations,
    shootingTask: workflow.shootingTask,
    blocker: workflow.blocker,
    bindings: workflow.bindings,
  } as unknown as ProductionWorkflow;
}

function projectOperationsV14Frozen(operations: StudioOperations): StudioOperations {
  return { ...operations, workflows: operations.workflows.map(projectWorkflowV14Frozen) };
}

function projectStateV14(state: GameStateV14): GameStateV14 {
  return {
    ...projectStateV13(state),
    // The frozen projections below this one enumerate the widened V14 LEAVES
    // away, because a frozen envelope must carry its own version's shape. The
    // live envelope carries them, so they are restored here — positively, at the
    // one version that owns them (and the V25 workflow leaves projected away).
    operations: projectOperationsV14Frozen(state.operations),
    scriptDevelopment: state.scriptDevelopment,
    sets: state.sets,
    nextSetId: state.nextSetId,
    productionQueue: state.productionQueue,
    originalScreenplays: state.originalScreenplays,
    studioEvents: state.studioEvents,
  };
}

// The live projection (P04A). V15 owns no new root — it widens the
// `queueIntentExpired.subjectId` leaf, which V14's own pass-through of
// `studioEvents` above already carries verbatim. One version on, positively,
// for the same reason every projection in this chain is: a frozen envelope
// must carry its own version's shape, and the live one already does.
function projectStateV15(state: GameStateV15): GameStateV15 {
  return {
    ...projectStateV14(state),
  };
}

function assertFrozenBuilderCanProjectV11State(
  state: object,
  builder: string,
  targetVersion: number,
): void {
  const candidate = state as Record<string, unknown>;
  if (Object.prototype.hasOwnProperty.call(candidate, "construction")) {
    const construction = candidate.construction;
    const isEmptyLegacy = deepEqual(construction, emptyStudioConstruction());
    const isVacantManaged = deepEqual(
      construction,
      initialManagedStudioConstruction(),
    );
    if (!isEmptyLegacy && !isVacantManaged) {
      throw new Error(
        `${builder}: cannot downgrade or discard authoritative V11 construction history`,
      );
    }
  }

  if (Object.prototype.hasOwnProperty.call(candidate, "cashLedgerCheckpoint")) {
    const checkpoint = candidate.cashLedgerCheckpoint;
    const ledger = Array.isArray(candidate.ledger) ? candidate.ledger : [];
    if (
      !isRecord(checkpoint) ||
      typeof checkpoint.cash !== "number" ||
      !Number.isFinite(checkpoint.cash) ||
      typeof checkpoint.ledgerLength !== "number" ||
      !Number.isInteger(checkpoint.ledgerLength) ||
      checkpoint.ledgerLength < 0 ||
      checkpoint.ledgerLength > ledger.length
    ) {
      throw new Error(
        `${builder}: cannot project a malformed V11 cash-ledger checkpoint`,
      );
    }
    if (checkpoint.ledgerLength !== ledger.length) {
      throw new Error(
        `${builder}: cannot downgrade or move the authoritative V11 cash-ledger checkpoint after post-checkpoint activity`,
      );
    }
    const studio = isRecord(candidate.studio) ? candidate.studio : null;
    const prefixCash = ledger.reduce<number>((cash, raw) => {
      if (!isRecord(raw) || typeof raw.amount !== "number" || !Number.isFinite(raw.amount)) {
        throw new Error(
          `${builder}: cannot project a malformed historical ledger owned by the V11 cash-ledger checkpoint`,
        );
      }
      return cash + raw.amount;
    }, TUNING.INITIAL_CASH);
    if (
      studio === null ||
      typeof studio.cash !== "number" ||
      !Number.isFinite(studio.cash) ||
      studio.cash !== checkpoint.cash ||
      checkpoint.cash === prefixCash
    ) {
      throw new Error(
        `${builder}: cannot downgrade or repair a semantically invalid V11 cash-ledger checkpoint`,
      );
    }
    if (targetVersion < 3 && ledger.length > 0) {
      throw new Error(
        `${builder}: cannot discard the historical ledger prefix required by the V11 cash-ledger checkpoint`,
      );
    }
  }

  if (Array.isArray(candidate.ledger)) {
    for (const raw of candidate.ledger) {
      if (
        isRecord(raw) &&
        (raw.kind === "constructionCapex" ||
          Object.prototype.hasOwnProperty.call(raw, "constructionProjectId"))
      ) {
        throw new Error(
          `${builder}: cannot downgrade or discard authoritative V11 construction ledger state`,
        );
      }
    }
  }

  if (isRecord(candidate.operations) && Array.isArray(candidate.operations.facilities)) {
    if (
      candidate.operations.facilities.some(
        (facility) => isRecord(facility) && facility.id === ANNEX_FACILITY_ID,
      )
    ) {
      throw new Error(
        `${builder}: cannot downgrade or discard the operational V11 Annex facility`,
      );
    }
  }
}

// The same guard one version on. A frozen builder may cross this boundary only
// when the state carries no authoritative V12 placement history: an empty legacy
// or empty managed placement root loses nothing, anything else would discard a
// real placed facility, its land, its debit, or its operating charges.
function assertFrozenBuilderCanProjectV12State(
  state: object,
  builder: string,
): void {
  const candidate = state as Record<string, unknown>;
  if (Object.prototype.hasOwnProperty.call(candidate, "placement")) {
    const placement = candidate.placement;
    const isEmptyLegacy = deepEqual(placement, emptyStudioPlacement());
    const isEmptyManaged = deepEqual(placement, initialManagedStudioPlacement());
    if (!isEmptyLegacy && !isEmptyManaged) {
      throw new Error(
        `${builder}: cannot downgrade or discard authoritative V12 placement history`,
      );
    }
  }
  if (Array.isArray(candidate.ledger)) {
    for (const raw of candidate.ledger) {
      if (!isRecord(raw)) continue;
      if (raw.kind === "facilityOpex") {
        throw new Error(
          `${builder}: cannot downgrade or discard authoritative V12 facility operating ledger state`,
        );
      }
      if (
        raw.kind === "constructionCapex" &&
        typeof raw.constructionProjectId === "string" &&
        raw.constructionProjectId !== ANNEX_PROJECT_ID
      ) {
        throw new Error(
          `${builder}: cannot downgrade or relabel an authoritative V12 catalog project`,
        );
      }
    }
  }
  if (isRecord(candidate.operations) && Array.isArray(candidate.operations.facilities)) {
    for (const facility of candidate.operations.facilities) {
      const facilityId = isRecord(facility) ? facility.id : undefined;
      if (
        typeof facilityId === "string" &&
        FACILITY_BLUEPRINTS.some((blueprint) =>
          facilityId.startsWith(`${blueprint.facilityIdBase}-`),
        )
      ) {
        throw new Error(
          `${builder}: cannot downgrade or discard an operational V12 placed facility`,
        );
      }
    }
  }
}

// The same guard one version on again (C1-M1a). A frozen builder may cross this
// boundary only when the state's property is still the INITIAL authored property
// — the exact value every ≤V12 file implicitly carried, so projecting it away
// loses nothing and `convertV12ToV13` puts back the identical bytes. A property
// that has grown (wider bounds, a new parcel, a new or removed structure) has no
// home in any historical format and may never be silently dropped to write one.
function assertFrozenBuilderCanProjectV13State(
  state: object,
  builder: string,
): void {
  const candidate = state as Record<string, unknown>;
  if (Array.isArray(candidate.ledger)) {
    for (const raw of candidate.ledger) {
      if (isRecord(raw) && raw.kind === "facilityDemolitionRefund") {
        throw new Error(
          `${builder}: cannot downgrade or discard authoritative V13 facility demolition ledger state`,
        );
      }
    }
  }
  if (Object.prototype.hasOwnProperty.call(candidate, "property")) {
    if (!deepEqual(candidate.property, INITIAL_PROPERTY)) {
      throw new Error(
        `${builder}: cannot downgrade or discard an authoritative V13 property`,
      );
    }
  }
}

// LEG 2 of the V14 historical boundary (C2a-M1) — the WRITE side. The validator
// leg refuses V14 authority ARRIVING under an old tag; this one refuses V14
// authority LEAVING through an old builder.
//
// A frozen builder may cross this boundary only when the state carries no
// authoritative V14 history: no standing or retired set, no counter that has
// handed out an id, no queued intent, no minted blueprint, no recorded event, no
// set capital row, and no workflow that has bound anything. Every one of those is
// a fact with no home in any historical format, and none of them may be silently
// dropped to write one.
//
// The UNTOUCHED ENDOWMENT is the one exemption, on the same test every other
// exemption on this boundary answers: CAN THE MIGRATOR PUT THE IDENTICAL BYTES
// BACK? For two house sets and `nextSetId: 2` it can, byte for byte, because
// that is the exact value `convertV13ToV14` synthesises for every migrated
// managed studio. A studio that has built, struck or re-mounted a set has moved
// off it and is refused. The enforcing code is below and is the authority; this
// paragraph previously claimed the opposite and was wrong.
function assertFrozenBuilderCanProjectV14State(
  state: object,
  builder: string,
): void {
  const candidate = state as Record<string, unknown>;
  if (Array.isArray(candidate.ledger)) {
    for (const raw of candidate.ledger) {
      if (
        isRecord(raw) &&
        typeof raw.kind === "string" &&
        (V14_ONLY_LEDGER_KINDS as readonly string[]).includes(raw.kind)
      ) {
        throw new Error(
          `${builder}: cannot downgrade or discard authoritative V14 set capital ledger state`,
        );
      }
    }
  }
  // The ENDOWMENT is not authoritative history — it is the exact value every
  // managed studio carries before it has done anything, and `convertV13ToV14`
  // puts back the identical bytes. This is the same exemption V12 grants the
  // vacant managed placement root and V13 grants `INITIAL_PROPERTY`: a state
  // that has built nothing loses nothing by crossing the boundary. A studio that
  // has built, struck, or re-mounted a set has moved off it and is refused.
  if (Object.prototype.hasOwnProperty.call(candidate, "sets")) {
    const isLegacyEmpty =
      deepEqual(candidate.sets, []) && candidate.nextSetId === 0;
    const isUntouchedEndowment =
      deepEqual(candidate.sets, endowedHouseSets()) &&
      candidate.nextSetId === ENDOWED_NEXT_SET_ID;
    if (!isLegacyEmpty && !isUntouchedEndowment) {
      throw new Error(
        `${builder}: cannot downgrade or discard authoritative V14 sets`,
      );
    }
  }
  if (Array.isArray(candidate.productionQueue) && candidate.productionQueue.length > 0) {
    throw new Error(
      `${builder}: cannot downgrade or discard the authoritative V14 production queue`,
    );
  }
  if (isRecord(candidate.originalScreenplays)) {
    const screenplays = candidate.originalScreenplays;
    if (
      (Array.isArray(screenplays.blueprints) && screenplays.blueprints.length > 0) ||
      screenplays.nextOrdinal !== 0
    ) {
      throw new Error(
        `${builder}: cannot downgrade or discard authoritative V14 screenplay provenance`,
      );
    }
  }
  // THE EVENT LEDGER. Refused the moment it holds ANYTHING — a row of either
  // tier, or a `nextSeq` that has ever counted.
  //
  // The test is not "is this fact important", it is the one every exemption on
  // this boundary already answers: CAN THE MIGRATOR PUT THE IDENTICAL BYTES BACK?
  // For an untouched endowment it can, which is why that is exempt. For a log it
  // cannot — `convertV13ToV14` gives a migrated world an EMPTY history, because
  // inventing rows for events nobody observed would be manufacturing history. So
  // a V13 envelope written from a studio that has recorded anything is a file
  // that silently forgets what the studio did, and `nextSeq` would rewind on the
  // way back up, which pin 3 forbids outright.
  if (isRecord(candidate.studioEvents)) {
    const events = candidate.studioEvents;
    if (
      (Array.isArray(events.rows) && events.rows.length > 0) ||
      events.nextSeq !== 0
    ) {
      throw new Error(
        `${builder}: cannot downgrade or discard authoritative V14 studio history`,
      );
    }
  }
  if (isRecord(candidate.operations) && Array.isArray(candidate.operations.workflows)) {
    for (const workflow of candidate.operations.workflows) {
      if (!isRecord(workflow) || !isRecord(workflow.bindings)) continue;
      const bindings = workflow.bindings;
      if (
        bindings.requiresSetBinding === true ||
        bindings.setId !== null ||
        bindings.lockedNovelty !== null ||
        bindings.lockedUplift !== null
      ) {
        throw new Error(
          `${builder}: cannot downgrade or discard an authoritative V14 set binding`,
        );
      }
      if (isRecord(workflow.blocker) && workflow.blocker.kind === "set-unavailable") {
        throw new Error(
          `${builder}: cannot downgrade or discard an authoritative V14 set-unavailable blocker`,
        );
      }
    }
  }
}

function assertFrozenBuilderRetainsTechnology(state: object, builder: string): void {
  if ('technology' in state) {
    const technology = state.technology;
    if (!isRecord(technology) || !Number.isSafeInteger(technology.recordingStartedWeek) || (technology.recordingStartedWeek as number) < 0 ||
      !(deepEqual(technology, initialTechnology(technology.recordingStartedWeek as number)) || deepEqual(technology, initialTechnologyV1(technology.recordingStartedWeek as number)))) {
      throw new Error(`${builder}: cannot downgrade or discard authoritative V20 technology`);
    }
  }
  if ('talent' in state && Array.isArray(state.talent)) {
    for (const person of state.talent) {
      if (!isRecord(person)) continue;
      if (person.role === 'scientist') throw new Error(`${builder}: cannot downgrade or discard a Scientist`);
      for (const key of ['skills', 'ceilings', 'devRate', 'genreExperience', 'workHistory']) {
        const record = person[key];
        if (!isRecord(record) || !Object.hasOwn(record, 'research')) continue;
        const expected = key === 'skills'
          ? Object.fromEntries(SKILL_ORDER.research.map(skill => [skill, { actual: 1, perceived: 1 }]))
          : key === 'ceilings' ? Object.fromEntries(SKILL_ORDER.research.map(skill => [skill, 1]))
          : key === 'genreExperience' ? Object.fromEntries(GENRE_ORDER.map(genre => [genre, { actual: 0, perceived: 0 }]))
          : key === 'devRate' ? 1 : 0;
        if (!deepEqual(record.research, expected)) throw new Error(`${builder}: cannot downgrade or discard research person authority`);
      }
    }
  }
}

function projectTalentPreV20(person: Talent): Talent {
  const copy = { ...person };
  for (const key of ['skills', 'ceilings', 'devRate', 'genreExperience', 'workHistory'] as const) {
    const { research: _research, ...legacy } = person[key];
    Object.assign(copy, { [key]: legacy });
  }
  return copy;
}

function assertFrozenBuilderRetainsHollywood(state: object, builder: string): void {
  const original = state as Record<string, unknown>;
  // P17 (Save50): the root exists only once a franchise does, so its presence is recorded authority no frozen builder
  // can carry; the outermost step refuses first, by name.
  // P18 (Save51): the same rule one step up — a present television root, or any television row or counterparty
  // licence it recorded, refuses first, by name.
  if (P18_ROOT_KEYS.some((key) => Object.hasOwn(original, key)) || p18DowngradeRefusal(original) !== null) throw new Error(`${builder}: ${p18DowngradeRefusal(original)}`);
  if (P17_ROOT_KEYS.some((key) => Object.hasOwn(original, key))) throw new Error(`${builder}: ${p17DowngradeRefusal(original)}`);
  // P16 (Save46): no frozen builder carries a recorded rights record or a rights money movement;
  // the empty root and zero kinds strip exactly as the P15 roots do.
  if (Object.hasOwn(original, 'rights')) {
    const refusal = p16DowngradeRefusal(original);
    if (refusal !== null) throw new Error(`${builder}: ${refusal}`);
    return assertFrozenBuilderRetainsHollywood(stripP16MoneyKinds(stripP16Root(original)), builder);
  }
  // P15B (1370-ar, Save48): the outermost step strips first, so founding's and R8's branches below see the state
  // their readers admit. No frozen builder carries a recorded condition, closure or loan fact: the one refusal
  // names every non-empty root, non-zero loan movement or loan ledger row, and the empty roots and zero kinds strip.
  // r3 (1362-O item 9): the predecessor steps' own refusals are appended, as convertFromP15BSave does, never masked.
  if (P15B_ROOT_KEYS.some((key) => Object.hasOwn(original, key)) || hasP15BMoney(original)) {
    const refusal = p15bDowngradeRefusal(original);
    if (refusal !== null) throw new Error(`${builder}: ${[refusal, ...predecessorDowngradeRefusals(original as unknown as GameStateP15B)].join('; ')}`);
    return assertFrozenBuilderRetainsHollywood(stripP15BMoney(stripP15BRoots(original)), builder);
  }
  // 1364 (Save47): no frozen builder carries a recorded recruitment fund; the null root strips.
  if (Object.hasOwn(original, FOUNDING_FUNDING_KEY)) {
    const root = original[FOUNDING_FUNDING_KEY] as { fund?: { provenance?: unknown; allocations?: unknown[] } | null } | null;
    if (root !== null && typeof root === 'object' && root.fund !== null && root.fund !== undefined) {
      throw new Error(`${builder}: cannot downgrade or discard the recorded founding fund (${String(root.fund.provenance)}, ${root.fund.allocations?.length ?? 0} allocations)`);
    }
    return assertFrozenBuilderRetainsHollywood(stripFoundingFunding(original), builder);
  }
  // Builders receive states rather than versioned envelopes. Presence here only selects
  // a strict current proof; it never relaxes an older public reader's accepted shape.
  if (hasRecoveryShape(original)) {
    const validated = validateSaveV46({ saveVersion: 46, seed: original.seed, state,
      broadcastCache: original.broadcastItems });
    const refusal = recoveryDowngradeRefusal(validated.state);
    if (refusal !== null) throw new Error(`${builder}: ${refusal}`);
    return assertFrozenBuilderRetainsHollywood(stripEmptyRecovery(validated.state), builder);
  }
  // The shared P15 step (Save45; 1356-A §5): no frozen builder carries a recorded P15 row. The one
  // refusal names every non-empty root (1361-F ruling 4); the empty roots strip.
  if (P15_ROOT_KEYS.some((key) => Object.hasOwn(original, key))) {
    const refusal = p15DowngradeRefusal(original);
    if (refusal !== null) throw new Error(`${builder}: ${refusal}`);
    return assertFrozenBuilderRetainsHollywood(stripP15Roots(original), builder);
  }
  const raw = Object.hasOwn(original, 'firstTakeSubjects')
    ? convertV40ToV39({ saveVersion: 40, seed: original.seed, state, broadcastCache: original.broadcastItems } as SaveFileV40).state as unknown as Record<string, unknown>
    : original;
  const lifecycle = raw.careerLifecycle;
  if (lifecycle !== null && typeof lifecycle === 'object' && TRANSITION_ROOT_FIELDS.some(key => Object.hasOwn(lifecycle, key))) {
    const current = validateSaveV39({ saveVersion: 39, seed: raw.seed, state: raw, broadcastCache: raw.broadcastItems });
    assertNoDirectorPromises(current, builder);
  }
  assertProfessionHistoryDowngrade(state, builder);
  assertFrozenBuilderRetainsTechnology(state, builder);
  if ('hollywood' in state && state.hollywood !== null && state.hollywood !== undefined) {
    throw new Error(`${builder}: cannot downgrade or discard authoritative V19 Hollywood`);
  }
}

// Build a validated V1 envelope from a legacy GameStateV1 (broadcastCache mirrors
// the state's aired items, per M14). Kept so V1 fixtures/back-compat are typed.
export function makeSaveV1(state: GameStateV1 | GameState): SaveFileV1 {
  assertFrozenBuilderRetainsHollywood(state, "makeSaveV1");
  assertFrozenBuilderCanProjectV11State(state, "makeSaveV1", 1);
  assertFrozenBuilderCanProjectV12State(state, "makeSaveV1");
  assertFrozenBuilderCanProjectV13State(state, "makeSaveV1");
  assertFrozenBuilderCanProjectV14State(state, "makeSaveV1");
  const frozenState = projectStateV1(state);
  const save: SaveFileV1 = {
    saveVersion: 1,
    seed: frozenState.seed,
    state: frozenState,
    broadcastCache: frozenState.broadcastItems,
  };
  return validateSaveV1(save);
}

// Build a validated V2 envelope from a FROZEN (pre-employment) GameStateV2. Kept
// so V2 fixtures / the V1→V2 conversion stay typed against the frozen shape.
export function makeSaveV2(state: GameStateV2 | GameState): SaveFileV2 {
  assertFrozenBuilderRetainsHollywood(state, "makeSaveV2");
  assertFrozenBuilderCanProjectV11State(state, "makeSaveV2", 2);
  assertFrozenBuilderCanProjectV12State(state, "makeSaveV2");
  assertFrozenBuilderCanProjectV13State(state, "makeSaveV2");
  assertFrozenBuilderCanProjectV14State(state, "makeSaveV2");
  const frozenState = projectStateV2(state);
  const save: SaveFileV2 = {
    saveVersion: 2,
    seed: frozenState.seed,
    state: frozenState,
    broadcastCache: frozenState.broadcastItems,
  };
  return validateSaveV2(save);
}

// Build a validated V3 envelope from a FROZEN GameStateV3 (pre-D-12). Kept typed against
// the frozen shape for the V2→V3 conversion and V3 fixtures.
export function makeSaveV3(
  state: HistoricalProjectionSource<GameStateV3>,
): SaveFileV3 {
  assertFrozenBuilderRetainsHollywood(state, "makeSaveV3");
  assertFrozenBuilderCanProjectV11State(state, "makeSaveV3", 3);
  assertFrozenBuilderCanProjectV12State(state, "makeSaveV3");
  assertFrozenBuilderCanProjectV13State(state, "makeSaveV3");
  assertFrozenBuilderCanProjectV14State(state, "makeSaveV3");
  const frozenState = projectStateV3(state);
  const save: SaveFileV3 = {
    saveVersion: 3,
    seed: frozenState.seed,
    state: frozenState,
    broadcastCache: frozenState.broadcastItems,
  };
  return validateSaveV3(save);
}

// Build a validated V4 envelope from a FROZEN GameStateV4 (pre-D-14). Kept typed against
// the frozen shape for the V3→V4 conversion and V4 fixtures. D-14 no longer writes V4.
export function makeSaveV4(
  state: HistoricalProjectionSource<GameStateV4>,
): SaveFileV4 {
  assertFrozenBuilderRetainsHollywood(state, "makeSaveV4");
  assertFrozenBuilderCanProjectV11State(state, "makeSaveV4", 4);
  assertFrozenBuilderCanProjectV12State(state, "makeSaveV4");
  assertFrozenBuilderCanProjectV13State(state, "makeSaveV4");
  assertFrozenBuilderCanProjectV14State(state, "makeSaveV4");
  const frozenState = projectStateV4(state);
  const save: SaveFileV4 = {
    saveVersion: 4,
    seed: frozenState.seed,
    state: frozenState,
    broadcastCache: frozenState.broadcastItems,
  };
  return validateSaveV4(save);
}

// Build a validated V5 envelope from a FROZEN GameStateV5 (pre-D-17A). Kept typed against
// the frozen shape for the V4→V5 conversion and V5 fixtures. D-17A no longer writes V5.
export function makeSaveV5(
  state: HistoricalProjectionSource<GameStateV5>,
): SaveFileV5 {
  assertFrozenBuilderRetainsHollywood(state, "makeSaveV5");
  assertFrozenBuilderCanProjectV11State(state, "makeSaveV5", 5);
  assertFrozenBuilderCanProjectV12State(state, "makeSaveV5");
  assertFrozenBuilderCanProjectV13State(state, "makeSaveV5");
  assertFrozenBuilderCanProjectV14State(state, "makeSaveV5");
  const frozenState = projectStateV5(state);
  const save: SaveFileV5 = {
    saveVersion: 5,
    seed: frozenState.seed,
    state: frozenState,
    broadcastCache: frozenState.broadcastItems,
  };
  return validateSaveV5(save);
}

// Build a validated V6 envelope from a FROZEN GameStateV6 (pre-D-17B). Kept typed against the
// frozen shape for the V5→V6 conversion and V6 fixtures. D-17B no longer writes V6.
export function makeSaveV6(
  state: HistoricalProjectionSource<GameStateV6>,
): SaveFileV6 {
  assertFrozenBuilderRetainsHollywood(state, "makeSaveV6");
  assertFrozenBuilderCanProjectV11State(state, "makeSaveV6", 6);
  assertFrozenBuilderCanProjectV12State(state, "makeSaveV6");
  assertFrozenBuilderCanProjectV13State(state, "makeSaveV6");
  assertFrozenBuilderCanProjectV14State(state, "makeSaveV6");
  const frozenState = projectStateV6(state);
  const save: SaveFileV6 = {
    saveVersion: 6,
    seed: frozenState.seed,
    state: frozenState,
    broadcastCache: frozenState.broadcastItems,
  };
  return validateSaveV6(save);
}

// Build a validated V7 envelope from the FROZEN D-17B GameStateV7. Kept typed against
// that frozen shape for V6→V7 conversion and V7 fixtures. V8 no longer writes V7.
export function makeSaveV7(
  state: HistoricalProjectionSource<GameStateV7>,
): SaveFileV7 {
  assertFrozenBuilderRetainsHollywood(state, "makeSaveV7");
  assertFrozenBuilderCanProjectV11State(state, "makeSaveV7", 7);
  assertFrozenBuilderCanProjectV12State(state, "makeSaveV7");
  assertFrozenBuilderCanProjectV13State(state, "makeSaveV7");
  assertFrozenBuilderCanProjectV14State(state, "makeSaveV7");
  // Structural typing permits present and future live roots where GameStateV7 is
  // expected. Use the same positive allowlist as the other frozen builders so no
  // later field can be mislabeled as V7 or make this builder's output unmigratable.
  const frozenState = projectStateV7(state);
  const save: SaveFileV7 = {
    saveVersion: 7,
    seed: frozenState.seed,
    state: frozenState,
    broadcastCache: frozenState.broadcastItems,
  };
  return validateSaveV7(save);
}

// Build a validated frozen V8 envelope. Positive projection is required because
// structural typing permits every later live root here.
export function makeSaveV8(
  state: HistoricalProjectionSource<GameStateV8>,
): SaveFileV8 {
  assertFrozenBuilderRetainsHollywood(state, "makeSaveV8");
  assertFrozenBuilderCanProjectV11State(state, "makeSaveV8", 8);
  assertFrozenBuilderCanProjectV12State(state, "makeSaveV8");
  assertFrozenBuilderCanProjectV13State(state, "makeSaveV8");
  assertFrozenBuilderCanProjectV14State(state, "makeSaveV8");
  const frozenState = projectStateV8(state);
  const save: SaveFileV8 = {
    saveVersion: 8,
    seed: frozenState.seed,
    state: frozenState,
    broadcastCache: frozenState.broadcastItems,
  };
  return validateSaveV8(save);
}

// Build a validated frozen V9 envelope. Casting state belongs only to V10 and
// must never leak under the historical version number.
export function makeSaveV9(
  state: HistoricalProjectionSource<GameStateV9>,
): SaveFileV9 {
  assertFrozenBuilderRetainsHollywood(state, "makeSaveV9");
  assertFrozenBuilderCanProjectV11State(state, "makeSaveV9", 9);
  assertFrozenBuilderCanProjectV12State(state, "makeSaveV9");
  assertFrozenBuilderCanProjectV13State(state, "makeSaveV9");
  assertFrozenBuilderCanProjectV14State(state, "makeSaveV9");
  const frozenState = projectStateV9(state);
  const save: SaveFileV9 = {
    saveVersion: 9,
    seed: frozenState.seed,
    state: frozenState,
    broadcastCache: frozenState.broadcastItems,
  };
  return validateSaveV9(save);
}

// Build a frozen V10 envelope. Current V11 values may cross this projection only
// while their construction state is empty/vacant and therefore loses no history.
export function makeSaveV10(
  state: HistoricalProjectionSource<GameStateV10>,
): SaveFileV10 {
  assertFrozenBuilderRetainsHollywood(state, "makeSaveV10");
  assertFrozenBuilderCanProjectV11State(state, "makeSaveV10", 10);
  assertFrozenBuilderCanProjectV12State(state, "makeSaveV10");
  assertFrozenBuilderCanProjectV13State(state, "makeSaveV10");
  assertFrozenBuilderCanProjectV14State(state, "makeSaveV10");
  const frozenState = projectStateV10(state);
  const save: SaveFileV10 = {
    saveVersion: 10,
    seed: frozenState.seed,
    state: frozenState,
    broadcastCache: frozenState.broadcastItems,
  };
  return validateSaveV10(save);
}

// Build a frozen V11 envelope. Placement state belongs only to V12; a current
// value may cross this projection only while its placement root is empty and
// therefore loses no history.
export function makeSaveV11(
  state: HistoricalProjectionSourceV11,
): SaveFileV11 {
  assertFrozenBuilderRetainsHollywood(state, "makeSaveV11");
  assertFrozenBuilderCanProjectV12State(state, "makeSaveV11");
  assertFrozenBuilderCanProjectV13State(state, "makeSaveV11");
  assertFrozenBuilderCanProjectV14State(state, "makeSaveV11");
  const frozenState = projectStateV11(state);
  const save: SaveFileV11 = {
    saveVersion: 11,
    seed: frozenState.seed,
    state: frozenState,
    broadcastCache: frozenState.broadcastItems,
  };
  return validateSaveV11(save);
}

// Build a frozen V12 envelope. The property root belongs only to V13; a current
// value may cross this projection only while its property is still the initial
// authored one and therefore loses no history.
export function makeSaveV12(
  state: HistoricalProjectionSourceV12,
): SaveFileV12 {
  assertFrozenBuilderRetainsHollywood(state, "makeSaveV12");
  assertFrozenBuilderCanProjectV13State(state, "makeSaveV12");
  assertFrozenBuilderCanProjectV14State(state, "makeSaveV12");
  const frozenState = projectStateV12(state);
  const save: SaveFileV12 = {
    saveVersion: 12,
    seed: frozenState.seed,
    state: frozenState,
    broadcastCache: frozenState.broadcastItems,
  };
  return validateSaveV12(save);
}

// Build the current V13 envelope (C1-M1a). Live state already owns an explicit
// property root, so this boundary never invents migration defaults.
export function makeSaveV13(state: GameStateV13): SaveFileV13 {
  assertFrozenBuilderRetainsHollywood(state, "makeSaveV13");
  // FROZEN as of C2a-M1: V13 is now a historical format, so writing one is a
  // downgrade and gets the same guard every other frozen builder has.
  assertFrozenBuilderCanProjectV14State(state, "makeSaveV13");
  const currentState = projectStateV13(state);
  const save: SaveFileV13 = {
    saveVersion: 13,
    seed: currentState.seed,
    state: currentState,
    broadcastCache: currentState.broadcastItems,
  };
  return validateSaveV13(save);
}

// Build the current V14 envelope (C2a-M1). Live state already owns explicit sets,
// queue, screenplay, and history roots, so this is a projection with no
// synthesis: nothing is invented on the way out.
//
// FROZEN as of P04A: V14 is now a historical format the moment SaveFileV15
// exists as the live boundary (see `makeSave` below) — writing a bare V14
// envelope from live state is a downgrade in spirit, but this builder is kept
// for the frozen historical-format test suites and internal migration chain,
// exactly like every earlier `makeSaveVN`.
export function makeSaveV14(state: GameStateV14): SaveFileV14 {
  assertFrozenBuilderRetainsHollywood(state, "makeSaveV14");
  const currentState = projectStateV14(state);
  const save: SaveFileV14 = {
    saveVersion: 14,
    seed: currentState.seed,
    state: currentState,
    broadcastCache: currentState.broadcastItems,
  };
  return validateSaveV14(save);
}

// Build the V15 envelope (P04A §2.5). Live state already owns the widened
// `queueIntentExpired.subjectId` leaf (there is no new root to carry), so this
// is a projection with no synthesis: nothing is invented on the way out. This
// IS the `makeSave` default as of P04A — see `makeSave` below.
export function makeSaveV15(state: GameStateV15): SaveFileV15 {
  assertFrozenBuilderRetainsHollywood(state, "makeSaveV15");
  const currentState = projectStateV15(state);
  const save: SaveFileV15 = {
    saveVersion: 15,
    seed: currentState.seed,
    state: currentState,
    broadcastCache: currentState.broadcastItems,
  };
  return validateSaveV15(save);
}

function projectStateV16(state: GameStateV16): GameStateV16 {
  return {
    ...projectStateV15(state),
    releaseAuthority: {
      commitments: state.releaseAuthority.commitments.map((row) => ({
        productionId: row.productionId,
        commitmentId: row.commitmentId,
        committedAtWeek: row.committedAtWeek,
      })),
    },
  };
}

function projectStateV17(state: GameStateV17): GameStateV17 {
  return {
    ...projectStateV16(state),
    studioHistory: {
      recordingStartedWeek: state.studioHistory.recordingStartedWeek,
      nextEventId: state.studioHistory.nextEventId,
      rows: state.studioHistory.rows.map((row) => clonePlainJson(row)),
    },
  };
}

// P09 — the LIVE V18 projection: positive enumeration of exactly the roots V18 owns.
function projectStateV18(state: GameStateV18): GameStateV18 {
  return {
    ...projectStateV17(state),
    foundingRegime: state.foundingRegime,
  };
}

// P09 makeSaveV18 — the LIVE builder.
export function makeSaveV18(state: GameStateV18): SaveFileV18 {
  assertFrozenBuilderRetainsHollywood(state, "makeSaveV18");
  const currentState = projectStateV18(state);
  const save: SaveFileV18 = {
    saveVersion: 18,
    seed: currentState.seed,
    state: currentState,
    broadcastCache: currentState.broadcastItems,
  };
  return validateSaveV18(save);
}

// P08A makeSaveV17 — the frozen V17 builder (a V18 state projects down: the
// regime root is simply not carried, exactly as makeSaveV16 drops the history).
export function makeSaveV17(state: GameStateV17): SaveFileV17 {
  assertFrozenBuilderRetainsHollywood(state, "makeSaveV17");
  const currentState = projectStateV17(state);
  const save: SaveFileV17 = {
    saveVersion: 17,
    seed: currentState.seed,
    state: currentState,
    broadcastCache: currentState.broadcastItems,
  };
  return validateSaveV17(save);
}

// P06A makeSaveV16 — the frozen V16 builder (a V17 state projects down: the
// history root is simply not carried, exactly as makeSaveV15 drops releaseAuthority).
export function makeSaveV16(state: GameStateV16): SaveFileV16 {
  assertFrozenBuilderRetainsHollywood(state, "makeSaveV16");
  const currentState = projectStateV16(state);
  const save: SaveFileV16 = {
    saveVersion: 16,
    seed: currentState.seed,
    state: currentState,
    broadcastCache: currentState.broadcastItems,
  };
  return validateSaveV16(save);
}

// P13B-S5-R07-T3: the ONE live save version, beside the writer that stamps it.
// Every caller that asks "is this envelope a migration?" compares against this
// constant rather than a literal that goes stale the next time `makeSave` moves
// (the bridge and the ui adapter both still compared against 23 at V25).
export const FOUNDING_FUNDING_SAVE_VERSION = 47 as const;
// P16 (Save49): ONE era constant. `P16_SAVE_VERSION` is the only place the P16 era number is spelled;
// `LIVE_SAVE_VERSION` derives from it, every `saveVersion === P16_SAVE_VERSION` dispatch line below reads
// it, and the predecessor constant names the era the P16 step converts from. The integrator renumbers
// here (see the P16 package REPORT, "save-version renumbering").
export const P16_SAVE_VERSION = 49 as const;
export const P16_PREDECESSOR_SAVE_VERSION: typeof P15B_SAVE_VERSION = 48;
// P17 (Save50): the same ONE-constant rule; every `saveVersion === P17_SAVE_VERSION` dispatch line reads it.
export const P17_SAVE_VERSION = 50 as const;
export const P17_PREDECESSOR_SAVE_VERSION: typeof P16_SAVE_VERSION = 49;
// P18 (Save51): the same ONE-constant rule; every `saveVersion === P18_SAVE_VERSION` dispatch line reads it.
export const P18_SAVE_VERSION = 51 as const;
export const P18_PREDECESSOR_SAVE_VERSION: typeof P17_SAVE_VERSION = 50;
export const LIVE_SAVE_VERSION = P18_SAVE_VERSION;

// makeSave: the live boundary (P18_SAVE_VERSION). Frozen prior values migrate explicitly.
// The plain-JSON state is detached once; only final serialization sorts it.
export function makeSave(state: GameState): SaveFileP18 {
  const save = validateSaveP18({ saveVersion: P18_SAVE_VERSION, seed: state.seed, state, broadcastCache: state.broadcastItems });
  // Validation precedes detachment, so undefined/non-JSON authority cannot be
  // silently repaired by stringify before the boundary sees it.
  return JSON.parse(JSON.stringify(save)) as SaveFileP18;
}

// ── Load / export / import ───────────────────────────────────────────────────

// Validate then return the save (the load-path entry point), dispatching on
// version. Kept distinct from validateSave so intent at call sites is legible.
export function loadSave(save: unknown): SaveFile {
  return validateSave(save);
}

// Serialize a save to a deterministic JSON string (stable key order → §15.7).
// Validates first (either version) so an invalid save never reaches output.
export function exportSave(save: SaveFile): string {
  validateSave(save);
  return stableStringify(save);
}

/** Construct, validate once, and immediately serialize the detached current save. */
export function exportCurrentState(state: GameState): string {
  return stableStringify(makeSave(state));
}

// Parse a JSON string and validate it as a SaveFile (loud rejection on any
// divergence, including unknown version). Throws on malformed JSON too.
export function importSave(json: string): SaveFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (e) {
    throw new Error(`importSave: not valid JSON — ${(e as Error).message}`);
  }
  return validateSave(parsed);
}

// ═══════════════════════════════════════════════════════════════════════════════
// D-9.15 (owner-overridden) — deterministic V1 → V2 conversion.
//   Input:  a validated SaveFileV1 (old-shape talent).
//   Output: a NEW SaveFileV2 (new-shape talent). The V1 input is NEVER mutated.
//   Derivation: for each talent, all new fields from stream(seed,'migrate',
//   old.id + '-' + field). rngState is copied through UNCHANGED (replay-exact).
// ═══════════════════════════════════════════════════════════════════════════════

const iround = (x: number): number => Math.round(x);

// A migrate stream for one talent + one field key: stream(seed, 'migrate',
// old.id + '-' + field). Distinct key family per (talent, field) so migration
// draws never collide with worldgen or sim draws (D-9.15).
function migrateStream(seed: string, oldId: string, field: string): RngStream {
  return stream(seed, "migrate", `${oldId}-${field}`);
}

// Build a DisciplineSkills record from six actual centers + a perceived stream.
function buildDisciplineSkillsFromCenters(
  discipline: Discipline,
  centers: number[],
  perceivedS: RngStream,
): DisciplineSkills {
  const keys = SKILL_ORDER[discipline];
  const out: DisciplineSkills = {};
  for (let i = 0; i < keys.length; i++) {
    const a = clamp(iround(centers[i]!), 1, 99);
    const p = clamp(
      iround(a + perceivedS.gaussian(0, TUNING.MIGRATE_PERCEIVED_SD)),
      1,
      99,
    );
    out[keys[i]!] = { actual: a, perceived: p };
  }
  return out;
}

// Convert ONE old-shape talent to the new D-9 Talent, deterministically.
// Field-draw order follows D-9.15's numbered steps; each step keys its own
// migrate stream so draw counts are independent of what other steps drew.
export function migrateTalent(old: TalentV1, seed: string): Talent {
  const primary: Discipline = ROLE_TO_DISCIPLINE[old.role];

  // Step 2 — primary skills centered on old.skill (per-skill variation; not all
  // identical). Center draws from the 'skill' key; perceived from the 'perceived' key.
  const skillS = migrateStream(seed, old.id, "skill");
  const perceivedS = migrateStream(seed, old.id, "perceived");

  // Step 4 — secondary/weak disciplines. Decide secondary from the 'secondary' key.
  const secondaryS = migrateStream(seed, old.id, "secondary");
  const others = DISCIPLINE_ORDER.filter((d) => d !== primary);
  let secondary: Discipline | null = null;
  let muSecondary = 0;
  if (secondaryS.next() < TUNING.MIGRATE_SECONDARY_P) {
    secondary = others[Math.floor(secondaryS.next() * others.length)]!;
    const penalty = secondaryS.uniform(
      TUNING.MIGRATE_SECONDARY_PENALTY[0],
      TUNING.MIGRATE_SECONDARY_PENALTY[1],
    );
    muSecondary = clamp(old.skill - penalty, 20, 90);
  }

  // Per-discipline actual centers, then skills (perceived split), in DISCIPLINE_ORDER.
  const skills = {} as SkillProfiles;
  for (const d of DISCIPLINE_ORDER) {
    const centers: number[] = new Array(6);
    if (d === primary) {
      for (let i = 0; i < 6; i++) {
        centers[i] = clamp(
          old.skill + skillS.gaussian(0, TUNING.MIGRATE_SKILL_SD),
          1,
          99,
        );
      }
    } else if (d === secondary) {
      for (let i = 0; i < 6; i++) {
        centers[i] = clamp(
          muSecondary + skillS.gaussian(0, TUNING.MIGRATE_SKILL_SD),
          1,
          99,
        );
      }
    } else {
      // weak discipline: each skill drawn at μ ~ N(MIGRATE_WEAK_MEAN, MIGRATE_WEAK_SD)
      for (let i = 0; i < 6; i++) {
        centers[i] = clamp(
          skillS.gaussian(TUNING.MIGRATE_WEAK_MEAN, TUNING.MIGRATE_WEAK_SD),
          1,
          99,
        );
      }
    }
    skills[d] = buildDisciplineSkillsFromCenters(d, centers, perceivedS);
  }

  // Step 5 — ceilings: clamp(round(max(actual, actual + headroom·ageRunwayMult)),
  // actual, 99). ageRunwayMult inlined via the shared talentSummary curve would
  // create a cycle; use the same closed form directly here.
  const ageMult = ageRunwayMultLocal(old.age);
  const headroomS = migrateStream(seed, old.id, "headroom");
  const ceilings = {} as Ceilings;
  for (const d of DISCIPLINE_ORDER) {
    const keys = SKILL_ORDER[d];
    const rec: Record<string, number> = {};
    for (const key of keys) {
      const a = skills[d][key]!.actual;
      const headroom =
        headroomS.truncatedNormal(
          TUNING.MIGRATE_HEADROOM_MEAN,
          TUNING.MIGRATE_HEADROOM_SD,
          TUNING.GEN_HEADROOM_LO,
          TUNING.GEN_HEADROOM_HI,
        ) * ageMult;
      rec[key] = clamp(iround(a + headroom), a, 99);
    }
    ceilings[d] = rec;
  }

  // Step 6 — work ethic (own migrate key; independent of skill/fame).
  const weS = migrateStream(seed, old.id, "workethic");
  const workEthic = clamp(
    iround(
      weS.truncatedNormal(TUNING.MIGRATE_WE_MEAN, TUNING.MIGRATE_WE_SD, 1, 99),
    ),
    1,
    99,
  );

  // Step 7 — dev rates: uniform(DEV_RATE_MIN, DEV_RATE_MAX) per discipline.
  const devrateS = migrateStream(seed, old.id, "devrate");
  const devRate = {} as DevRates;
  for (const d of DISCIPLINE_ORDER) {
    devRate[d] = clamp(
      devrateS.uniform(TUNING.DEV_RATE_MIN, TUNING.DEV_RATE_MAX),
      TUNING.DEV_RATE_MIN,
      TUNING.DEV_RATE_MAX,
    );
  }

  // Step 8 — genre experience defaults: primary (discipline,genre) seeded small
  // (scaled by old.age); secondary/weak at 0.
  const expS = migrateStream(seed, old.id, "genreexp");
  const expAgeMult = clamp(0.6 + (old.age - 20) / 60, 0.6, 1.4);
  const genreExperience = {} as GenreExperience;
  for (const d of DISCIPLINE_ORDER) {
    const rec = {} as Record<Genre, { actual: number; perceived: number }>;
    for (const g of GENRE_ORDER) {
      if (d === primary) {
        const a = clamp(
          iround(
            expS.truncatedNormal(
              TUNING.GEN_EXP_MEAN,
              TUNING.GEN_EXP_SD,
              TUNING.GEN_EXP_LO,
              TUNING.GEN_EXP_HI,
            ) * expAgeMult,
          ),
          0,
          100,
        );
        const p = clamp(
          iround(a + expS.gaussian(0, TUNING.GEN_EXP_PERCEIVED_SD)),
          0,
          100,
        );
        rec[g] = { actual: a, perceived: p };
      } else {
        rec[g] = { actual: 0, perceived: 0 };
      }
    }
    genreExperience[d] = rec;
  }

  // Step 9 — workHistory all-zero (no pre-migration completed work recorded).
  const workHistory = {} as WorkHistory;
  for (const d of DISCIPLINE_ORDER) workHistory[d] = 0;

  // Assemble. name/age/role/fame/actual/perceived preserved exactly (Step 1 & the
  // ruling's preservation list). salary/authored kept as-is (Step 10). Legacy
  // `skill` retained for shape but reset to roleOVR(primary, perceived) so it is a
  // faithful proxy of the new profile (Step 12/D-9.13 spirit) — a documented,
  // deterministic choice; salary is NOT recomputed (no ledger drift on load, Step 10).
  const t: Talent = {
    id: old.id,
    name: old.name,
    role: old.role,
    age: old.age,
    actual: { ...old.actual },
    perceived: { ...old.perceived },
    fame: old.fame,
    salary: old.salary, // unchanged (Step 10) — no ledger drift on load
    authored: old.authored,
    skills,
    ceilings,
    devRate,
    workEthic,
    genreExperience,
    workHistory,
    skill: old.skill, // set to the proxy below
  };
  t.skill = roleOVR(t, primary);
  return t;
}

// ageRunwayMult local closed form (D-9.8) — duplicated here to avoid a save→
// talentSummary→worldgen import cycle; identical curve.
function ageRunwayMultLocal(age: number): number {
  return (
    TUNING.DEV_AGE_FLOOR +
    (1 - TUNING.DEV_AGE_FLOOR) *
      (1 - smoothstep(TUNING.DEV_AGE_YOUNG, TUNING.DEV_AGE_OLD, age))
  );
}

// Convert a VALIDATED SaveFileV1 into a NEW SaveFileV2. The V1 input is NEVER
// mutated: a fresh state object is built, talent are freshly migrated, and the
// rngState string is carried through UNCHANGED (a resumed run replays identically).
// Deterministic and idempotent: converting the same V1 twice yields V2 talent that
// are byte-identical under stableStringify.
export function convertV1ToV2(v1: SaveFileV1): SaveFileV2 {
  const validated = validateSaveV1(v1); // defensive: never trust an unvalidated input
  const oldState = validated.state;
  const seed = oldState.seed;

  const migratedTalent: Talent[] = oldState.talent.map((old) =>
    migrateTalent(old, seed),
  );

  const newState: GameStateV2 = {
    ...oldState,
    talent: migratedTalent, // the ONLY field whose shape changes
    // rngState carried through UNCHANGED — the resumed run replays identically.
  };

  return makeSaveV2(newState);
}

// importLegacyV1 — parse a legacy V1 JSON string and return a NEW SaveFileV2.
// Loudly rejects anything that is not a valid V1 save. The input string is
// untouched; the returned V2 is a fresh object.
export function importLegacyV1(json: string): SaveFileV2 {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (e) {
    throw new Error(`importLegacyV1: not valid JSON — ${(e as Error).message}`);
  }
  const v1 = validateSaveV1(parsed);
  return convertV1ToV2(v1);
}

// ═══════════════════════════════════════════════════════════════════════════════
// D-11.16 — deterministic V2 → V3 conversion (same precedent as D-9.15).
//   Input:  a validated SaveFileV2 (pre-employment shape).
//   Output: a NEW SaveFileV3. The V2 input is NEVER mutated.
//   A converted legacy save has NO employment (founding: null, contracts/ledger/
//   freeAgents empty), so the D-11.0 engagement gate stays inactive until its first
//   signing — legacy play continues open-pool. rngState is copied through UNCHANGED;
//   the conversion is deterministic and idempotent (byte-identical under
//   stableStringify); the original file is never overwritten.
// ═══════════════════════════════════════════════════════════════════════════════
export function convertV2ToV3(v2: SaveFileV2): SaveFileV3 {
  const validated = validateSaveV2(v2); // defensive: never trust an unvalidated input
  const oldState = validated.state;

  const newState: GameStateV3 = {
    ...oldState,
    // D-11 employment surface — empty on conversion (no employment in a V2 save).
    founding: null,
    contracts: [],
    ledger: [],
    freeAgents: [],
    // rngState carried through UNCHANGED — the resumed run replays identically.
  };

  return makeSaveV3(newState);
}

// importLegacyV2 — parse a legacy V2 JSON string and return a NEW SaveFileV3.
// Loudly rejects anything that is not a valid V2 save. Input untouched.
export function importLegacyV2(json: string): SaveFileV3 {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (e) {
    throw new Error(`importLegacyV2: not valid JSON — ${(e as Error).message}`);
  }
  const v2 = validateSaveV2(parsed);
  return convertV2ToV3(v2);
}

// importLegacyV1ToV3 — parse a legacy V1 JSON string and return a NEW SaveFileV3
// (via V1 → V2 → V3). Deterministic and idempotent. Input untouched.
export function importLegacyV1ToV3(json: string): SaveFileV3 {
  return convertV2ToV3(importLegacyV1(json));
}

// ═══════════════════════════════════════════════════════════════════════════════
// D-12 — deterministic V3 → V4 conversion.
//   Each already-released film becomes a `legacyCompleted` TheatricalRun: it already
//   received the FULL gross once under V3, so it is recorded (studioShare 1.0, model 0)
//   and NEVER repaid. Unreleased/active productions carry no run and transition to the
//   D-12 model only at their next new-economy release. rngState carried UNCHANGED; input
//   never mutated; idempotent (byte-identical under stableStringify on repeat).
// ═══════════════════════════════════════════════════════════════════════════════
export function convertV3ToV4(v3: SaveFileV3): SaveFileV4 {
  const validated = validateSaveV3(v3); // defensive: never trust an unvalidated input
  const oldState = validated.state;
  const theatricalRuns: TheatricalRun[] = oldState.studio.releasedFilms.map(
    (f) => legacyTheatricalRun(f),
  );
  const newState: GameStateV4 = {
    ...oldState,
    theatricalRuns,
    // rngState carried through UNCHANGED — the resumed run replays identically.
  };
  return makeSaveV4(newState);
}

// ═══════════════════════════════════════════════════════════════════════════════
// D-14 — deterministic V4 → V5 conversion.
//   Adds an EMPTY career-event ledger. Preserves ALL current talent values (fame,
//   skills, everything) exactly; synthesizes NO fictional historical deltas and grants
//   NO fame for prior films. Detailed career history is available only from the
//   migration point forward. rngState carried UNCHANGED; input never mutated; idempotent
//   (byte-identical under stableStringify on repeat).
// ═══════════════════════════════════════════════════════════════════════════════
export function convertV4ToV5(v4: SaveFileV4): SaveFileV5 {
  const validated = validateSaveV4(v4); // defensive: never trust an unvalidated input
  const oldState = validated.state;
  // NOTE: this literal is a FROZEN GameStateV5 — it must NOT carry the D-17A
  // `economyEngagedEver` field. The V5→V6 step reconstructs that fact (convertV5ToV6).
  const newState: GameStateV5 = {
    ...oldState,
    careerEvents: [], // empty ledger — no invented pre-D-14 history; fame preserved as-is.
  };
  return makeSaveV5(newState);
}

// ═══════════════════════════════════════════════════════════════════════════════
// D-17A / R2 — deterministic V5 → V6 conversion (the engagement-cliff closure).
//   Adds the persisted, monotonic `economyEngagedEver` fact. A V5 save does not carry
//   it, so it is RECONSTRUCTED from evidence that only an engaged studio can have
//   produced (proven exact for all five save classes in the Phase-0 migration proof):
//     • an open founding draft;
//     • any contract (past or present is not recoverable — a current one is proof);
//     • any ledger entry of an ENGAGED-ONLY kind (payroll/overhead/signingBonus/
//       termination/freelancerFee/studioRevenue). `boxOffice` and `production` are
//       DELIBERATELY EXCLUDED: the headless/M0A path writes both;
//     • any theatrical run recorded under the D-12 economy model (version ≥ 1) — a
//       migrated V3 run is `legacyCompleted` at model 0 and proves nothing.
//   A never-engaged (headless/M0A/legacy) save reconstructs to FALSE and every branch
//   behaves exactly as before. rngState carried UNCHANGED; input never mutated;
//   deterministic and idempotent (byte-identical under stableStringify on repeat).
// ═══════════════════════════════════════════════════════════════════════════════

// The ledger kinds ONLY an engaged studio can write (D-11/D-12 economics). Excludes
// `production` and `boxOffice`, which the non-engaged D-1 path also writes.
//
// Compile-exhaustive by kind: adding a LedgerKind now fails until its engagement
// evidence status is decided explicitly. `production` and `boxOffice` are the
// two false entries because the never-engaged D-1 path can write both. Publicity
// and Annex capex are managed-player-only by their owning action gates.
const LEDGER_KIND_PROVES_ENGAGEMENT = {
  production: false,
  boxOffice: false,
  payroll: true,
  signingBonus: true,
  termination: true,
  freelancerFee: true,
  studioRevenue: true,
  overhead: true,
  publicity: true,
  constructionCapex: true,
  landPurchase: true,
  lotRoadwork: true,
  actorTraining: true,
  // V12: a placed facility can only exist in a founded, engaged, managed studio,
  // so its weekly operating charge is decisive engagement evidence.
  facilityOpex: true,
  // C1-M3a: demolishing one requires having built one, so the refund is decisive
  // engagement evidence for exactly the same reason its capex row is.
  facilityDemolitionRefund: true,
  // C2a-M1: a set can only exist in a founded, engaged, managed studio — the
  // endowment is minted by `activateStudioOperations` and by nothing else — so
  // every row in the set capital family is decisive engagement evidence for
  // exactly the reason the facility family's rows are.
  setCapex: true,
  setMaintenance: true,
  setDemolitionRefund: true,
  researchPayroll: true,
  researchSpend: true,
  technologyAdoption: true,
  // P13B-S6: a cancellation refund can only follow a capital commitment this
  // studio made, so it proves engagement for exactly the reason the capex row does.
  constructionRefund: true,
  // P15B (V46; 1357-A §6.3): `false`. A loan row is written only for an already-engaged studio, so it
  // proves nothing the regime check does not already know; a claim payment likewise (Wave 4).
  loanPrincipal: false,
  loanInstallment: false,
  claimPayment: false,
  // P16 kinds are present for current LedgerKind exhaustiveness only.
  // This historical V5→V6 reconstruction retains their former falsy lookup
  // behavior; modern rights transactions are not V5 engagement evidence.
  rightsConsideration: false,
  dueDiligenceFee: false,
  acquisitionOutlay: false,
  // Current49 acquired run cash preserves the former falsy V5→V6 lookup; it is not V5 evidence.
  absorbedRunRevenue: false,
  // P18 kinds are present for current LedgerKind exhaustiveness only; television cash is not V5 evidence.
  tvAdvance: false,
  tvMilestonePayment: false,
  tvProductionSpend: false,
  tvAdvanceRefund: false,
  tvCancellationCharge: false,
} as const satisfies Record<LedgerKind, boolean>;

function ledgerKindProvesEngagement(kind: LedgerKind): boolean {
  return LEDGER_KIND_PROVES_ENGAGEMENT[kind];
}

export function convertV5ToV6(v5: SaveFileV5): SaveFileV6 {
  const validated = validateSaveV5(v5); // defensive: never trust an unvalidated input
  const oldState = validated.state;
  const everEngaged =
    oldState.founding !== null ||
    oldState.contracts.length > 0 ||
    oldState.ledger.some((e) => ledgerKindProvesEngagement(e.kind)) ||
    oldState.theatricalRuns.some((r) => r.economyModelVersion >= 1);
  // NOTE: this literal is a FROZEN GameStateV6 — it must NOT carry the D-17B `publicity`
  // field. The V6→V7 step seeds that (convertV6ToV7).
  const newState: GameStateV6 = {
    ...oldState,
    economyEngagedEver: everEngaged,
    // rngState carried through by the spread, UNCHANGED — the resumed run replays identically.
  };
  return makeSaveV6(newState);
}

// ═══════════════════════════════════════════════════════════════════════════════
// D-17B / E4 — deterministic V6 → V7 conversion (the publicity mechanic's save state).
//   Adds the EMPTY publicity state: `lastUsedWeek: null` and every tier `null`. Nothing is
//   reconstructed and nothing is guessed — a V6 save predates the mechanic, so it has no
//   campaign history, and "never used" is the exact truth rather than an approximation
//   (contrast the V5→V6 step, which had to RECONSTRUCT a regime fact from evidence).
//   Consequence for the player: a migrated studio may buy its first campaign immediately,
//   which is correct — it has never bought one.
//   Deterministic, idempotent (byte-identical under stableStringify on repeat), `rngState`
//   carried through UNCHANGED, and the V6 input is never mutated.
// ═══════════════════════════════════════════════════════════════════════════════

/** The empty publicity state — no campaign ever bought. The ONE place it is spelled out. */
export function emptyPublicityState(): PublicityState {
  return {
    lastUsedWeek: null,
    byTier: { whisper: null, push: null, blitz: null },
  };
}

export function convertV6ToV7(v6: SaveFileV6): SaveFileV7 {
  const validated = validateSaveV6(v6); // defensive: never trust an unvalidated input
  const oldState = validated.state;
  const newState: GameStateV7 = {
    ...oldState,
    publicity: emptyPublicityState(),
    // rngState carried through by the spread, UNCHANGED — the resumed run replays identically.
  };
  return makeSaveV7(newState);
}

// ═══════════════════════════════════════════════════════════════════════════════
// Production Operations V1 — deterministic V7 → V8 conversion.
//   Adds the exact EMPTY legacy operations state. A V7 save predates authoritative
//   production workflows, so migration invents no facilities, reservations, tasks,
//   blockers, or phase history. The old eight-week countdown continues unchanged.
//   Deterministic, idempotent through migrateToV8, rngState unchanged, input untouched.
// ═══════════════════════════════════════════════════════════════════════════════

/** The exact migrated operations state. Fresh on every call; no shared mutable default. */
export function emptyLegacyOperations(): StudioOperations {
  return emptyStudioOperations();
}

function clonePlainJson<T>(value: T): T {
  // Save state is contractually plain JSON. The stable serializer gives a fresh,
  // deterministic tree without platform-specific structured-clone behavior.
  return JSON.parse(stableStringify(value)) as T;
}

function backfillLegacyForecastOpeningBands(state: GameStateV7): GameStateV7 {
  // SegmentForecast.opening was added as an additive read-model field while V1–V4
  // remained frozen/readable. A real save written before that addition can therefore
  // carry an active production whose locked forecast has only the original linear band.
  // Do not recompute history from today's mutable market/standing/talent: preserve the
  // persisted band as the deterministic legacy fallback and leave the authoritative
  // expectedOpening/expectedTotal untouched. Current forecasts that already carry the
  // opening band pass through byte-for-byte.
  let stateChanged = false;
  const activeProductions = state.studio.activeProductions.map((production) => {
    let productionChanged = false;
    const segments = production.forecastSnapshot.segments.map((segment) => {
      if (Object.prototype.hasOwnProperty.call(segment, "opening"))
        return segment;
      productionChanged = true;
      return {
        ...segment,
        opening: {
          center: segment.center,
          estimate: segment.estimate,
          low: segment.low,
          high: segment.high,
        },
      };
    });
    if (!productionChanged) return production;
    stateChanged = true;
    return {
      ...production,
      forecastSnapshot: { ...production.forecastSnapshot, segments },
    };
  });
  if (!stateChanged) return state;
  return {
    ...state,
    studio: { ...state.studio, activeProductions },
  };
}

export function convertV7ToV8(v7: SaveFileV7): SaveFileV8 {
  const validated = validateSaveV7(v7); // defensive; do not trust extra live-shape fields
  const oldState = backfillLegacyForecastOpeningBands(
    clonePlainJson(validated.state),
  );
  const newState: GameStateV8 = {
    ...oldState,
    // Override any hand-added field on the V7 envelope. Version 7 never owned this
    // fact, so migration must seed the exact legacy default rather than trust it.
    operations: emptyLegacyOperations(),
    // rngState carried through by the spread, UNCHANGED.
  };
  return makeSaveV8(newState);
}

// ═══════════════════════════════════════════════════════════════════════════════
// Script Projects V1 — deterministic V8 → V9 conversion.
//   Adds exactly the EMPTY legacy screenplay state. A V8 save predates managed
//   screenplay projects, so migration never infers projects from concepts,
//   operations workflows, active productions, or released films. The entire
//   validated V8 state is deep-cloned; rngState remains byte-identical and the
//   caller's envelope is never mutated.
// ═══════════════════════════════════════════════════════════════════════════════

/** The exact migrated screenplay state. Fresh on every call. */
export function emptyLegacyScriptDevelopment(): ScriptDevelopment {
  return emptyScriptDevelopment();
}

export function convertV8ToV9(v8: SaveFileV8): SaveFileV9 {
  const validated = validateSaveV8(v8);
  const oldState = clonePlainJson(validated.state);
  const newState: GameStateV9 = {
    ...oldState,
    // Override any hand-added field on a forged V8 value. Version 8 never owned
    // screenplay state and therefore always migrates to the exact legacy default.
    scriptDevelopment: emptyLegacyScriptDevelopment(),
  };
  return makeSaveV9(newState);
}

// ═══════════════════════════════════════════════════════════════════════════════
// Casting Sessions V1 — deterministic V9 → V10 conversion.
//   Adds exactly the EMPTY legacy casting state. V9 predates authoritative
//   sessions, so migration never infers audition history from projects, talent,
//   productions, contracts, or the freelancer market. Input is deep-cloned,
//   rngState is byte-identical, and the caller's envelope remains untouched.
// ═══════════════════════════════════════════════════════════════════════════════

export function convertV9ToV10(v9: SaveFileV9): SaveFileV10 {
  const validated = validateSaveV9(v9);
  const oldState = clonePlainJson(validated.state);
  const newState: GameStateV10 = {
    ...oldState,
    castingSessions: emptyCastingSessions(),
  };
  return makeSaveV10(newState);
}

// ═══════════════════════════════════════════════════════════════════════════════
// Development & Casting Annex V1 — deterministic V10 → V11 conversion.
//   A frozen V10 file owns no construction history. Legacy operations therefore
//   remain legacy-empty; managed operations receive exactly the vacant authored
//   parcel. No project, debit, facility, date, or reservation is inferred.
// ═══════════════════════════════════════════════════════════════════════════════

export function convertV10ToV11(v10: SaveFileV10): SaveFileV11 {
  const validated = validateSaveV10(v10);
  const oldState = clonePlainJson(validated.state);
  const construction =
    oldState.operations.mode === "managed"
      ? initialManagedStudioConstruction()
      : emptyStudioConstruction();
  const cashLedgerCheckpoint = historicalCashLedgerCheckpoint(
    oldState.studio.cash,
    oldState.ledger,
  );
  const newState: GameStateV11 = {
    ...oldState,
    construction,
    ...(cashLedgerCheckpoint === undefined ? {} : { cashLedgerCheckpoint }),
  };
  return makeSaveV11(newState);
}

// ═══════════════════════════════════════════════════════════════════════════════
// Placement Core V12 — deterministic V11 → V12 conversion.
//   The V11 fixed-parcel Annex lifecycle MOVES onto the parcel map; it is not
//   duplicated and it is not thrown away. A legacy (unmanaged) world receives the
//   empty placement root; a managed world with a vacant parcel receives the empty
//   managed root and its parcel stays free; a managed world with a building or
//   completed Annex becomes exactly ONE placed facility standing on the legacy
//   expansion parcel with the same weeks, the same status, the same facility id,
//   and the same construction-capex correlation — so every reservation and every
//   ledger row it already owns keeps pointing at the same thing. The retired V11
//   project root is emptied and its parcel link cleared. No week, price, debit, or
//   reservation is invented; rngState is byte-identical.
// ═══════════════════════════════════════════════════════════════════════════════

export function convertV11ToV12(v11: SaveFileV11): SaveFileV12 {
  const validated = validateSaveV11(v11);
  const oldState = clonePlainJson(validated.state);
  const project = oldState.construction.projects[0];

  let placement: StudioPlacement;
  let construction: StudioConstruction;
  if (oldState.construction.mode === "legacy") {
    placement = emptyStudioPlacement();
    construction = emptyStudioConstruction();
  } else if (project === undefined) {
    placement = initialManagedStudioPlacement();
    construction = initialManagedStudioConstruction();
  } else {
    // A V11 file's property was the initial authored one (V11 predates the
    // property root entirely), so its legacy parcel is looked up there.
    const parcel = parcelById(INITIAL_PROPERTY, LEGACY_EXPANSION_PARCEL_ID);
    if (parcel === null) {
      throw new Error(
        "convertV11ToV12: the legacy expansion parcel is missing from the authored lot",
      );
    }
    const origin = { gx: parcel.rect.x0, gy: parcel.rect.y0 };
    placement = {
      mode: "managed",
      nextPlacementId: 2,
      facilities: [
        {
          id: 1,
          blueprintId: DEVELOPMENT_CASTING_ANNEX_BLUEPRINT.id,
          parcelId: parcel.id,
          origin,
          cells: footprintCells(DEVELOPMENT_CASTING_ANNEX_BLUEPRINT, origin),
          facilityId: project.facilityId,
          projectId: project.id,
          status: project.status === "completed" ? "operational" : "underConstruction",
          placedWeek: project.startedWeek,
          completesWeek: project.dueWeek,
          // The FROZEN V12 record carries no P13B-S6 cancellation leaf: this
          // conversion writes a V12 root, and each later governed conversion adds
          // its own version's leaf (V25→V26 adds this one, as null).
        } as unknown as PlacedFacility,
      ],
    };
    construction = initialManagedStudioConstruction();
  }

  const newState: GameStateV12 = {
    ...oldState,
    construction,
    placement,
  };
  return makeSaveV12(newState);
}

// ═══════════════════════════════════════════════════════════════════════════════
// Property State V13 (C1-M1a) — deterministic V12 → V13 conversion.
//   V12 had a property; it just had no way to say so. Its bounds, roads, parcel
//   map, and buildings were module constants that every V12 file was written
//   against, which is why every V12 world in existence stands on exactly one
//   property: the initial authored one. `INITIAL_PROPERTY` IS those constants,
//   so synthesizing it here reconstructs a fact rather than inventing a default —
//   the same posture as V5→V6 reconstructing the engagement fact.
//   Nothing else moves: no cash, no week, no ledger row, no placement, no
//   reservation, and rngState is byte-identical. A migrated world plays on
//   exactly the ground it was already playing on.
// ═══════════════════════════════════════════════════════════════════════════════

export function convertV12ToV13(v12: SaveFileV12): SaveFileV13 {
  const validated = validateSaveV12(v12);
  const oldState = clonePlainJson(validated.state);
  const newState: GameStateV13 = {
    ...oldState,
    // A deep copy, never the frozen constant: a savegame's property is its own
    // mutable state and must not alias the authored source of truth.
    property: clonePropertyState(INITIAL_PROPERTY),
  };
  return makeSaveV13(newState);
}

// ══════════════════════════════════════════════════════════════════════════════
// C2a-M1 — deterministic V13 → V14 conversion (charter §8.3).
//
// EVERY derivation here is a FACT the V13 state already carries, or a compat
// device the charter names. Nothing is guessed:
//
//   bindings.stageFacilityId := the workflow's LIVE soundstage reservation when
//     one is held (rehearsal AND shooting — a rehearsal-phase save has no
//     shootingTask, so reading the task would silently miss half the cases),
//     else null.
//   bindings.lockedNovelty / lockedUplift := null. A migrated picture never bound
//     a set, so there is no snapshot to reconstruct and inventing one would put a
//     number on the film's strength that nothing earned.
//   bindings.heldSinceWeek := the migration week. A recorded migration fact: this
//     is the first week the engine can honestly say it has been watching.
//   bindings.requiresSetBinding := FALSE for every migrated workflow. THE
//     GRANDFATHER: an in-flight production keeps `facility-scenery-shop`
//     byte-for-byte and never acquires a set. A picture halfway through shooting
//     cannot retroactively be told it needed a standing set it was never offered.
//   writerIds := [writerId]. The project has exactly one writer and always did.
//   sets := the TWO endowed house sets for MANAGED-mode saves, empty for legacy;
//     nextSetId := 2 and 0 respectively. Founding capacity is therefore exactly
//     today's, so every sealed spec runs unmodified.
//   productionQueue := empty; originalScreenplays := empty (nextOrdinal 0);
//     studioEvents := empty. A migrated studio's history starts the week it
//     migrates, because inventing rows for events nobody observed would be
//     manufacturing history.
//
// ZERO RNG is consumed and `rngState` is byte-identical: a resumed run replays
// exactly as it would have.
// ══════════════════════════════════════════════════════════════════════════════

export function convertV13ToV14(v13: SaveFileV13): SaveFileV14 {
  const validated = validateSaveV13(v13);
  const oldState = clonePlainJson(validated.state);
  const migrationWeek = oldState.market.tick;
  const managed = oldState.operations.mode === "managed";

  const operations = {
    ...oldState.operations,
    workflows: oldState.operations.workflows.map((workflow) => {
      const stage = workflow.reservations.find(
        (reservation) => reservation.capability === "soundstage",
      );
      return {
        ...workflow,
        bindings: {
          requiresSetBinding: false,
          stageFacilityId: stage === undefined ? null : stage.facilityId,
          setId: null,
          lockedNovelty: null,
          lockedUplift: null,
          heldSinceWeek: migrationWeek,
        },
      };
    }),
  };

  const scriptDevelopment = {
    ...oldState.scriptDevelopment,
    projects: oldState.scriptDevelopment.projects.map((project) => ({
      ...project,
      writerIds: [project.writerId],
    })),
  };

  const newState: GameStateV14 = {
    ...oldState,
    operations,
    scriptDevelopment,
    sets: managed ? endowedHouseSets() : [],
    nextSetId: managed ? ENDOWED_NEXT_SET_ID : 0,
    productionQueue: [],
    originalScreenplays: { nextOrdinal: 0, blueprints: [] },
    studioEvents: emptyStudioEventLog(),
  };
  return makeSaveV14(newState);
}

// P04A convertV14ToV15 (§2.5) — the pure, deterministic V14→V15 upgrader. ZERO
// RNG consumed, `rngState` byte-identical, exactly like every upgrader above.
// V15 owns no new root, so there is nothing to synthesize except the one
// widened leaf: a real V14 file's `queueIntentExpired` rows never recorded a
// subject, so migration gives them the honest, un-guessed `subjectId: null` —
// never reconstructed from a row's title or reason text.
export function convertV14ToV15(v14: SaveFileV14): SaveFileV15 {
  const validated = validateSaveV14(v14);
  const oldState = clonePlainJson(validated.state);

  const newState: GameStateV15 = {
    ...oldState,
    studioEvents: {
      ...oldState.studioEvents,
      rows: oldState.studioEvents.rows.map((row) =>
        row.kind === "queueIntentExpired" ? { ...row, subjectId: null } : row,
      ),
    },
  };
  return makeSaveV15(newState);
}

// importLegacyV{3,2,1}ToV4 — parse a legacy JSON string and return a NEW SaveFileV4.
export function importLegacyV3ToV4(json: string): SaveFileV4 {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (e) {
    throw new Error(
      `importLegacyV3ToV4: not valid JSON — ${(e as Error).message}`,
    );
  }
  return convertV3ToV4(validateSaveV3(parsed));
}
export function importLegacyV2ToV4(json: string): SaveFileV4 {
  return convertV3ToV4(importLegacyV2(json));
}
export function importLegacyV1ToV4(json: string): SaveFileV4 {
  return convertV3ToV4(importLegacyV1ToV3(json));
}

// migrateToV4 — bring ANY known save version up to V4. V4 passes through; V1/V2/V3
// migrate deterministically. Idempotent. Retained as a historical boundary; the
// live load-to-play entry is migrateToV11.
export function migrateToV4(
  save: SaveFile,
): SaveFileV4 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV4(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV4(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV4(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV4(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV4(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV4(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV4(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV4(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV4(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV4(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV4(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV4(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV4(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV4(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV4(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion > 4) {
    throw new Error(
      `migrateToV4: cannot downgrade SaveFileV${String(save.saveVersion)} or discard newer authoritative state`,
    );
  }
  if (save.saveVersion === 4) return save;
  if (save.saveVersion === 3) return convertV3ToV4(save);
  if (save.saveVersion === 2) return convertV3ToV4(convertV2ToV3(save));
  if (save.saveVersion === 1) {
    return convertV3ToV4(convertV2ToV3(convertV1ToV2(save)));
  }
  throw new Error("migrateToV4: unreachable save version");
}

// migrateToV5 — bring ANY known pre-V6 save version up to V5. V5 passes through; V1–V4
// migrate deterministically. Idempotent. The V4→V5 step only adds an empty career ledger
// (fame + all talent state preserved exactly). Retained as a historical boundary;
// the live load-to-play entry is migrateToV11.
export function migrateToV5(
  save: SaveFile,
): SaveFileV5 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV5(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV5(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV5(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV5(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV5(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV5(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV5(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV5(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV5(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV5(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV5(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV5(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV5(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV5(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV5(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion > 5) {
    throw new Error(
      `migrateToV5: cannot downgrade SaveFileV${String(save.saveVersion)} or discard newer authoritative state`,
    );
  }
  if (save.saveVersion === 5) return save;
  return convertV4ToV5(migrateToV4(save));
}

// migrateToV6 — bring ANY known pre-V7 save version up to V6. V6 passes through; V1–V5
// migrate deterministically. Idempotent. The V5→V6 step reconstructs the persisted engagement
// fact (R2) — never-engaged saves get `false` and keep behaving byte-identically.
// Retained as a historical boundary; the live load-to-play entry is migrateToV11.
export function migrateToV6(
  save: SaveFile,
): SaveFileV6 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV6(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV6(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV6(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV6(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV6(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV6(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV6(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV6(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV6(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV6(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV6(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV6(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV6(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV6(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV6(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion > 6) {
    throw new Error(
      `migrateToV6: cannot downgrade SaveFileV${String(save.saveVersion)} or discard newer authoritative state`,
    );
  }
  if (save.saveVersion === 6) return save;
  return convertV5ToV6(migrateToV5(save));
}

// migrateToV7 — bring any pre-V8 save version up to the frozen V7 shape.
// V7 passes through; V1–V6 migrate deterministically. Idempotent. The V6→V7 step only seeds
// the empty publicity state, so a migrated save behaves exactly as before until the player
// buys a campaign. Retained as a historical boundary; the live load-to-play entry
// is migrateToV9.
export function migrateToV7(
  save: SaveFile,
): SaveFileV7 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV7(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV7(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV7(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV7(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV7(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV7(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV7(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV7(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV7(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV7(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV7(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV7(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV7(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV7(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV7(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion > 7) {
    throw new Error(
      `migrateToV7: cannot downgrade SaveFileV${String(save.saveVersion)} or discard newer authoritative state`,
    );
  }
  if (save.saveVersion === 7) return save;
  return convertV6ToV7(migrateToV6(save));
}

// migrateToV8 — retained historical PRE-V9 boundary. V8 passes through by identity;
// V1–V7 migrate deterministically. Newer files are rejected loudly: this function
// may never silently discard authoritative screenplay or casting state.
export function migrateToV8(save: SaveFile): SaveFileV8 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV8(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV8(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV8(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV8(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV8(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV8(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV8(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV8(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV8(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV8(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV8(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV8(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV8(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV8(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV8(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) throw new Error('migrateToV8: cannot downgrade SaveFileV36 or discard the retirement extension');
  if (save.saveVersion === 35) throw new Error('migrateToV8: cannot downgrade SaveFileV35 or discard the cohort receipts');
  if (save.saveVersion === 34) throw new Error('migrateToV8: cannot downgrade SaveFileV34 or discard the career lifecycle root');
  if (save.saveVersion === 33) throw new Error('migrateToV8: cannot downgrade SaveFileV33 or discard the talent provenance root');
  if (save.saveVersion === 32) throw new Error('migrateToV8: cannot downgrade SaveFileV32 or discard the waived-promise link');
  if (save.saveVersion === 31) throw new Error('migrateToV8: cannot downgrade SaveFileV31 or discard the relationship record');
  if (save.saveVersion === 30) throw new Error('migrateToV8: cannot downgrade SaveFileV30 or discard the promise predicate');
  if (
    save.saveVersion === 9 ||
    save.saveVersion === 10 ||
    save.saveVersion === 11 ||
    save.saveVersion === 12 ||
    save.saveVersion === 13 ||
    save.saveVersion === 14 ||
    save.saveVersion === 15 ||
    save.saveVersion === 16 ||
    save.saveVersion === 17 ||
    save.saveVersion === 18
  ) {
    throw new Error(
      `migrateToV8: cannot downgrade SaveFileV${String(save.saveVersion)} or discard newer authoritative state`,
    );
  }
  if (save.saveVersion === 8) return save;
  return convertV7ToV8(migrateToV7(save));
}

// migrateToV9 — retained historical PRE-V10 boundary. V9 passes through by
// identity; V1–V8 migrate forward. V10 is rejected rather than silently losing
// authoritative casting history.
export function migrateToV9(save: SaveFile): SaveFileV9 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV9(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV9(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV9(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV9(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV9(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV9(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV9(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV9(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV9(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV9(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV9(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV9(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV9(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV9(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV9(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) throw new Error('migrateToV9: cannot downgrade SaveFileV36 or discard the retirement extension');
  if (save.saveVersion === 35) throw new Error('migrateToV9: cannot downgrade SaveFileV35 or discard the cohort receipts');
  if (save.saveVersion === 34) throw new Error('migrateToV9: cannot downgrade SaveFileV34 or discard the career lifecycle root');
  if (save.saveVersion === 33) throw new Error('migrateToV9: cannot downgrade SaveFileV33 or discard the talent provenance root');
  if (save.saveVersion === 32) throw new Error('migrateToV9: cannot downgrade SaveFileV32 or discard the waived-promise link');
  if (save.saveVersion === 31) throw new Error('migrateToV9: cannot downgrade SaveFileV31 or discard the relationship record');
  if (save.saveVersion === 30) throw new Error('migrateToV9: cannot downgrade SaveFileV30 or discard the promise predicate');
  if (
    save.saveVersion === 10 ||
    save.saveVersion === 11 ||
    save.saveVersion === 12 ||
    save.saveVersion === 13 ||
    save.saveVersion === 14 ||
    save.saveVersion === 15 ||
    save.saveVersion === 16 ||
    save.saveVersion === 17 ||
    save.saveVersion === 18
  ) {
    throw new Error(
      `migrateToV9: cannot downgrade SaveFileV${String(save.saveVersion)} or discard newer authoritative state`,
    );
  }
  if (save.saveVersion === 9) return save;
  return convertV8ToV9(migrateToV8(save));
}

// migrateToV10 — retained historical PRE-V11 boundary. V10 passes through by
// identity; V1–V9 cross every frozen boundary and receive exactly legacy-empty
// casting state only at the final V9→V10 step. V11 is rejected, never downgraded.
export function migrateToV10(save: SaveFile): SaveFileV10 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV10(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV10(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV10(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV10(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV10(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV10(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV10(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV10(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV10(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV10(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV10(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV10(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV10(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV10(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV10(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) throw new Error('migrateToV10: cannot downgrade SaveFileV36 or discard the retirement extension');
  if (save.saveVersion === 35) throw new Error('migrateToV10: cannot downgrade SaveFileV35 or discard the cohort receipts');
  if (save.saveVersion === 34) throw new Error('migrateToV10: cannot downgrade SaveFileV34 or discard the career lifecycle root');
  if (save.saveVersion === 33) throw new Error('migrateToV10: cannot downgrade SaveFileV33 or discard the talent provenance root');
  if (save.saveVersion === 32) throw new Error('migrateToV10: cannot downgrade SaveFileV32 or discard the waived-promise link');
  if (save.saveVersion === 31) throw new Error('migrateToV10: cannot downgrade SaveFileV31 or discard the relationship record');
  if (save.saveVersion === 30) throw new Error('migrateToV10: cannot downgrade SaveFileV30 or discard the promise predicate');
  if (
    save.saveVersion === 11 ||
    save.saveVersion === 12 ||
    save.saveVersion === 13 ||
    save.saveVersion === 14 ||
    save.saveVersion === 15 ||
    save.saveVersion === 16 ||
    save.saveVersion === 17 ||
    save.saveVersion === 18
  ) {
    throw new Error(
      `migrateToV10: cannot downgrade SaveFileV${String(save.saveVersion)} or discard construction, placement, and property state`,
    );
  }
  if (save.saveVersion === 10) return save;
  return convertV9ToV10(migrateToV9(save));
}

// migrateToV11 — retained historical PRE-V12 boundary. V11 passes through by
// identity; V1–V10 cross every frozen boundary and receive only the truthful
// empty or vacant construction default selected by their validated operations
// mode. V12 is rejected, never downgraded: a placed facility, its land, its
// debit, and its operating history have no V11 home.
export function migrateToV11(save: SaveFile): SaveFileV11 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV11(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV11(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV11(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV11(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV11(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV11(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV11(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV11(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV11(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV11(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV11(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV11(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV11(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV11(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV11(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) throw new Error('migrateToV11: cannot downgrade SaveFileV36 or discard the retirement extension');
  if (save.saveVersion === 35) throw new Error('migrateToV11: cannot downgrade SaveFileV35 or discard the cohort receipts');
  if (save.saveVersion === 34) throw new Error('migrateToV11: cannot downgrade SaveFileV34 or discard the career lifecycle root');
  if (save.saveVersion === 33) throw new Error('migrateToV11: cannot downgrade SaveFileV33 or discard the talent provenance root');
  if (save.saveVersion === 32) throw new Error('migrateToV11: cannot downgrade SaveFileV32 or discard the waived-promise link');
  if (save.saveVersion === 31) throw new Error('migrateToV11: cannot downgrade SaveFileV31 or discard the relationship record');
  if (save.saveVersion === 30) throw new Error('migrateToV11: cannot downgrade SaveFileV30 or discard the promise predicate');
  if (
    save.saveVersion === 12 ||
    save.saveVersion === 13 ||
    save.saveVersion === 14 ||
    save.saveVersion === 15 ||
    save.saveVersion === 16 ||
    save.saveVersion === 17 ||
    save.saveVersion === 18
  ) {
    throw new Error(
      `migrateToV11: cannot downgrade SaveFileV${String(save.saveVersion)} or discard placement and property state`,
    );
  }
  if (save.saveVersion === 11) return save;
  return convertV10ToV11(migrateToV10(save));
}

// migrateToV12 — retained historical PRE-V13 boundary. V12 passes through by
// identity; V1–V11 cross every frozen boundary, then receive the placement root
// their own validated construction history implies at the final V11→V12 step.
// V13 is rejected, never downgraded: a property that has grown has no V12 home.
export function migrateToV12(save: SaveFile): SaveFileV12 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV12(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV12(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV12(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV12(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV12(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV12(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV12(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV12(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV12(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV12(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV12(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV12(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV12(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV12(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV12(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) throw new Error('migrateToV12: cannot downgrade SaveFileV36 or discard the retirement extension');
  if (save.saveVersion === 35) throw new Error('migrateToV12: cannot downgrade SaveFileV35 or discard the cohort receipts');
  if (save.saveVersion === 34) throw new Error('migrateToV12: cannot downgrade SaveFileV34 or discard the career lifecycle root');
  if (save.saveVersion === 33) throw new Error('migrateToV12: cannot downgrade SaveFileV33 or discard the talent provenance root');
  if (save.saveVersion === 32) throw new Error('migrateToV12: cannot downgrade SaveFileV32 or discard the waived-promise link');
  if (save.saveVersion === 31) throw new Error('migrateToV12: cannot downgrade SaveFileV31 or discard the relationship record');
  if (save.saveVersion === 30) throw new Error('migrateToV12: cannot downgrade SaveFileV30 or discard the promise predicate');
  if (save.saveVersion === 13 || save.saveVersion === 14 || save.saveVersion === 15 || save.saveVersion === 16 || save.saveVersion === 17 || save.saveVersion === 18) {
    throw new Error(
      `migrateToV12: cannot downgrade SaveFileV${String(save.saveVersion)} or discard property, set, queue, screenplay, and studio-history state`,
    );
  }
  if (save.saveVersion === 12) return save;
  return convertV11ToV12(migrateToV11(save));
}

// migrateToV13 — retained historical PRE-V14 boundary (C1-M1a). V13 passes
// through by identity; V1–V12 cross every frozen boundary, then receive the
// initial authored property at the final V12→V13 step — which is the property
// they were already implicitly played on. V14/V15 are rejected, never
// downgraded.
// migrateToV14 — retained historical PRE-V15 boundary (C2a-M1). V14 passes
// through by identity; V1–V13 cross every frozen boundary, then receive the
// four Campaign-2 roots at the final V13→V14 step — including the two endowed
// house sets, which are the compatibility device that keeps founding capacity
// exactly what it has always been. V15 is rejected, never downgraded: its
// widened `queueIntentExpired.subjectId` leaf has no V14 home.
// migrateToV15 — the LIVE load-to-play migration (P04A §2.5). V15 passes
// through by identity; V1–V14 cross every frozen boundary, then receive the
// one widened leaf — the honest, un-guessed `subjectId: null` on any
// pre-existing `queueIntentExpired` row — at the final V14→V15 step.
export function migrateToV15(save: SaveFile): SaveFileV15 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV15(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV15(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV15(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV15(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV15(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV15(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV15(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV15(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV15(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV15(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV15(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV15(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV15(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV15(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV15(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) throw new Error('migrateToV15: cannot downgrade SaveFileV36 or discard the retirement extension');
  if (save.saveVersion === 35) throw new Error('migrateToV15: cannot downgrade SaveFileV35 or discard the cohort receipts');
  if (save.saveVersion === 34) throw new Error('migrateToV15: cannot downgrade SaveFileV34 or discard the career lifecycle root');
  if (save.saveVersion === 33) throw new Error('migrateToV15: cannot downgrade SaveFileV33 or discard the talent provenance root');
  if (save.saveVersion === 32) throw new Error('migrateToV15: cannot downgrade SaveFileV32 or discard the waived-promise link');
  if (save.saveVersion === 31) throw new Error('migrateToV15: cannot downgrade SaveFileV31 or discard the relationship record');
  if (save.saveVersion === 30) throw new Error('migrateToV15: cannot downgrade SaveFileV30 or discard the promise predicate');
  if (save.saveVersion === 29) throw new Error('migrateToV15: cannot downgrade SaveFileV29 or discard the promise record');
  if (save.saveVersion === 28) throw new Error('migrateToV15: cannot downgrade SaveFileV28 or discard the talent market');
  if (save.saveVersion === 27) throw new Error("migrateToV15: cannot downgrade SaveFileV27 or discard rival research");
  if (save.saveVersion === 26) throw new Error("migrateToV15: cannot downgrade SaveFileV26 or discard installation cancellations");
  if (save.saveVersion === 25) throw new Error("migrateToV15: cannot downgrade SaveFileV25 or discard production setup plans");
  if (save.saveVersion === 24) throw new Error("migrateToV15: cannot downgrade SaveFileV24 or discard equipment assets");
  if (save.saveVersion === 23) throw new Error("migrateToV15: cannot downgrade SaveFileV23 or discard physical plans");
  if (save.saveVersion === 22) throw new Error("migrateToV15: cannot downgrade SaveFileV22 or discard per-Laboratory research receipts");
  if (save.saveVersion === 21) throw new Error("migrateToV15: cannot downgrade SaveFileV21 or discard research seats");
  if (save.saveVersion === 20) throw new Error("migrateToV15: cannot downgrade SaveFileV20 or discard technology");
  if (save.saveVersion >= 19) throw new Error("migrateToV15: cannot downgrade SaveFileV19 or discard Hollywood");
  if (save.saveVersion === 18) {
    throw new Error(
      "migrateToV15: cannot downgrade SaveFileV18 or discard the founding regime",
    );
  }
  if (save.saveVersion === 17) {
    throw new Error(
      "migrateToV15: cannot downgrade SaveFileV17 or discard recorded studio history",
    );
  }
  if (save.saveVersion === 16) {
    throw new Error(
      "migrateToV15: cannot downgrade SaveFileV16 or discard release-commitment authority",
    );
  }
  if (save.saveVersion === 15) return save;
  return convertV14ToV15(migrateToV14(save));
}

// P06A convertV15ToV16 (charter W1) — the pure, deterministic V15→V16 upgrader.
// The new root arrives EMPTY: every active production imported from a pre-P06
// envelope — including every Release Ready picture — is thereby EXPLICITLY
// uncommitted. No legacy save is interpreted as implicitly committed merely
// because the old engine would have auto-released it next week. Migration
// mints no event, receipt, week, RNG movement or dispatch cue.
export function convertV15ToV16(v15: SaveFileV15): SaveFileV16 {
  const validated = validateSaveV15(v15);
  const oldState = clonePlainJson(validated.state);
  const newState: GameStateV16 = {
    ...oldState,
    releaseAuthority: { commitments: [] },
  };
  return makeSaveV16(newState);
}

// P08A convertV16ToV17 — recording begins NOW. The migrated studio receives an
// EMPTY history whose boundary is the current week: no Standing change, film,
// founding, facility, or career row is reconstructed for anything before it
// (P08-REQ-006). Current Standing values are untouched.
export function convertV16ToV17(v16: SaveFileV16): SaveFileV17 {
  const validated = validateSaveV16(v16);
  const oldState = clonePlainJson(validated.state);
  const newState: GameStateV17 = {
    ...oldState,
    studioHistory: migratedStudioHistory(oldState.market.tick),
  };
  return makeSaveV17(newState);
}

// convertV17ToV18 — P09 §16: every pre-P09 save is an ENDOWED studio. The
// regime root is written and NOTHING else changes: property, facilities, sets,
// workflows, ids, money, events, RNG, and history are carried verbatim.
export function convertV17ToV18(v17: SaveFileV17): SaveFileV18 {
  const validated = validateSaveV17(v17);
  const oldState = clonePlainJson(validated.state);
  const newState: GameStateV18 = {
    ...oldState,
    foundingRegime: "endowed",
  };
  return makeSaveV18(newState);
}

// migrateToV18 — the LIVE load-to-play migration (P09). V18 passes through by
// identity (after validation at the call boundary); V1–V17 cross every frozen
// boundary, then receive `endowed` at the final V17→V18 step.
export function migrateToV18(save: SaveFile): SaveFileV18 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV18(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV18(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV18(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV18(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV18(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV18(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV18(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV18(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV18(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV18(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV18(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV18(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV18(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV18(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV18(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) throw new Error('migrateToV18: cannot downgrade SaveFileV36 or discard the retirement extension');
  if (save.saveVersion === 35) throw new Error('migrateToV18: cannot downgrade SaveFileV35 or discard the cohort receipts');
  if (save.saveVersion === 34) throw new Error('migrateToV18: cannot downgrade SaveFileV34 or discard the career lifecycle root');
  if (save.saveVersion === 33) throw new Error('migrateToV18: cannot downgrade SaveFileV33 or discard the talent provenance root');
  if (save.saveVersion === 32) throw new Error('migrateToV18: cannot downgrade SaveFileV32 or discard the waived-promise link');
  if (save.saveVersion === 31) throw new Error('migrateToV18: cannot downgrade SaveFileV31 or discard the relationship record');
  if (save.saveVersion === 30) throw new Error('migrateToV18: cannot downgrade SaveFileV30 or discard the promise predicate');
  if (save.saveVersion === 29) throw new Error('migrateToV18: cannot downgrade SaveFileV29 or discard the promise record');
  if (save.saveVersion === 28) throw new Error('migrateToV18: cannot downgrade SaveFileV28 or discard the talent market');
  if (save.saveVersion === 27) throw new Error("migrateToV18: cannot downgrade SaveFileV27 or discard rival research");
  if (save.saveVersion === 26) throw new Error("migrateToV18: cannot downgrade SaveFileV26 or discard installation cancellations");
  if (save.saveVersion === 25) throw new Error("migrateToV18: cannot downgrade SaveFileV25 or discard production setup plans");
  if (save.saveVersion === 24) throw new Error("migrateToV18: cannot downgrade SaveFileV24 or discard equipment assets");
  if (save.saveVersion === 23) throw new Error("migrateToV18: cannot downgrade SaveFileV23 or discard physical plans");
  if (save.saveVersion === 22) throw new Error("migrateToV18: cannot downgrade SaveFileV22 or discard per-Laboratory research receipts");
  if (save.saveVersion === 21) throw new Error("migrateToV18: cannot downgrade SaveFileV21 or discard research seats");
  if (save.saveVersion === 20) throw new Error("migrateToV18: cannot downgrade SaveFileV20 or discard technology");
  if (save.saveVersion >= 19) throw new Error("migrateToV18: cannot downgrade SaveFileV19 or discard Hollywood");
  if (save.saveVersion === 18) return save;
  return convertV17ToV18(migrateToV17(save));
}

// migrateToV17 — the frozen V17-target migration (P08A). A V18 save can never
// be downgraded: discarding the founding regime would erase exact history.
export function migrateToV17(save: SaveFile): SaveFileV17 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV17(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV17(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV17(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV17(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV17(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV17(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV17(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV17(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV17(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV17(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV17(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV17(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV17(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV17(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV17(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) throw new Error('migrateToV17: cannot downgrade SaveFileV36 or discard the retirement extension');
  if (save.saveVersion === 35) throw new Error('migrateToV17: cannot downgrade SaveFileV35 or discard the cohort receipts');
  if (save.saveVersion === 34) throw new Error('migrateToV17: cannot downgrade SaveFileV34 or discard the career lifecycle root');
  if (save.saveVersion === 33) throw new Error('migrateToV17: cannot downgrade SaveFileV33 or discard the talent provenance root');
  if (save.saveVersion === 32) throw new Error('migrateToV17: cannot downgrade SaveFileV32 or discard the waived-promise link');
  if (save.saveVersion === 31) throw new Error('migrateToV17: cannot downgrade SaveFileV31 or discard the relationship record');
  if (save.saveVersion === 30) throw new Error('migrateToV17: cannot downgrade SaveFileV30 or discard the promise predicate');
  if (save.saveVersion === 29) throw new Error('migrateToV17: cannot downgrade SaveFileV29 or discard the promise record');
  if (save.saveVersion === 28) throw new Error('migrateToV17: cannot downgrade SaveFileV28 or discard the talent market');
  if (save.saveVersion === 27) throw new Error("migrateToV17: cannot downgrade SaveFileV27 or discard rival research");
  if (save.saveVersion === 26) throw new Error("migrateToV17: cannot downgrade SaveFileV26 or discard installation cancellations");
  if (save.saveVersion === 25) throw new Error("migrateToV17: cannot downgrade SaveFileV25 or discard production setup plans");
  if (save.saveVersion === 24) throw new Error("migrateToV17: cannot downgrade SaveFileV24 or discard equipment assets");
  if (save.saveVersion === 23) throw new Error("migrateToV17: cannot downgrade SaveFileV23 or discard physical plans");
  if (save.saveVersion === 22) throw new Error("migrateToV17: cannot downgrade SaveFileV22 or discard per-Laboratory research receipts");
  if (save.saveVersion === 21) throw new Error("migrateToV17: cannot downgrade SaveFileV21 or discard research seats");
  if (save.saveVersion === 20) throw new Error("migrateToV17: cannot downgrade SaveFileV20 or discard technology");
  if (save.saveVersion >= 19) throw new Error("migrateToV17: cannot downgrade SaveFileV19 or discard Hollywood");
  if (save.saveVersion === 18) {
    throw new Error(
      "migrateToV17: cannot downgrade SaveFileV18 or discard the founding regime",
    );
  }
  if (save.saveVersion === 17) return save;
  return convertV16ToV17(migrateToV16(save));
}

// migrateToV16 — the frozen V16-target migration (P06A). A V17 save can never
// be downgraded: discarding the recorded history would silently erase provenance.
export function migrateToV16(save: SaveFile): SaveFileV16 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV16(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV16(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV16(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV16(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV16(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV16(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV16(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV16(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV16(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV16(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV16(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV16(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV16(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV16(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV16(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) throw new Error('migrateToV16: cannot downgrade SaveFileV36 or discard the retirement extension');
  if (save.saveVersion === 35) throw new Error('migrateToV16: cannot downgrade SaveFileV35 or discard the cohort receipts');
  if (save.saveVersion === 34) throw new Error('migrateToV16: cannot downgrade SaveFileV34 or discard the career lifecycle root');
  if (save.saveVersion === 33) throw new Error('migrateToV16: cannot downgrade SaveFileV33 or discard the talent provenance root');
  if (save.saveVersion === 32) throw new Error('migrateToV16: cannot downgrade SaveFileV32 or discard the waived-promise link');
  if (save.saveVersion === 31) throw new Error('migrateToV16: cannot downgrade SaveFileV31 or discard the relationship record');
  if (save.saveVersion === 30) throw new Error('migrateToV16: cannot downgrade SaveFileV30 or discard the promise predicate');
  if (save.saveVersion === 29) throw new Error('migrateToV16: cannot downgrade SaveFileV29 or discard the promise record');
  if (save.saveVersion === 28) throw new Error('migrateToV16: cannot downgrade SaveFileV28 or discard the talent market');
  if (save.saveVersion === 27) throw new Error("migrateToV16: cannot downgrade SaveFileV27 or discard rival research");
  if (save.saveVersion === 26) throw new Error("migrateToV16: cannot downgrade SaveFileV26 or discard installation cancellations");
  if (save.saveVersion === 25) throw new Error("migrateToV16: cannot downgrade SaveFileV25 or discard production setup plans");
  if (save.saveVersion === 24) throw new Error("migrateToV16: cannot downgrade SaveFileV24 or discard equipment assets");
  if (save.saveVersion === 23) throw new Error("migrateToV16: cannot downgrade SaveFileV23 or discard physical plans");
  if (save.saveVersion === 22) throw new Error("migrateToV16: cannot downgrade SaveFileV22 or discard per-Laboratory research receipts");
  if (save.saveVersion === 21) throw new Error("migrateToV16: cannot downgrade SaveFileV21 or discard research seats");
  if (save.saveVersion === 20) throw new Error("migrateToV16: cannot downgrade SaveFileV20 or discard technology");
  if (save.saveVersion >= 19) throw new Error("migrateToV16: cannot downgrade SaveFileV19 or discard Hollywood");
  if (save.saveVersion === 18) {
    throw new Error(
      "migrateToV16: cannot downgrade SaveFileV18 or discard the founding regime",
    );
  }
  if (save.saveVersion === 17) {
    throw new Error(
      "migrateToV16: cannot downgrade SaveFileV17 or discard recorded studio history",
    );
  }
  if (save.saveVersion === 16) return save;
  return convertV15ToV16(migrateToV15(save));
}

export function migrateToV14(save: SaveFile): SaveFileV14 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV14(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV14(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV14(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV14(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV14(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV14(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV14(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV14(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV14(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV14(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV14(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV14(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV14(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV14(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV14(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) throw new Error('migrateToV14: cannot downgrade SaveFileV36 or discard the retirement extension');
  if (save.saveVersion === 35) throw new Error('migrateToV14: cannot downgrade SaveFileV35 or discard the cohort receipts');
  if (save.saveVersion === 34) throw new Error('migrateToV14: cannot downgrade SaveFileV34 or discard the career lifecycle root');
  if (save.saveVersion === 33) throw new Error('migrateToV14: cannot downgrade SaveFileV33 or discard the talent provenance root');
  if (save.saveVersion === 32) throw new Error('migrateToV14: cannot downgrade SaveFileV32 or discard the waived-promise link');
  if (save.saveVersion === 31) throw new Error('migrateToV14: cannot downgrade SaveFileV31 or discard the relationship record');
  if (save.saveVersion === 30) throw new Error('migrateToV14: cannot downgrade SaveFileV30 or discard the promise predicate');
  if (save.saveVersion === 29) throw new Error('migrateToV14: cannot downgrade SaveFileV29 or discard the promise record');
  if (save.saveVersion === 28) throw new Error('migrateToV14: cannot downgrade SaveFileV28 or discard the talent market');
  if (save.saveVersion === 27) throw new Error("migrateToV14: cannot downgrade SaveFileV27 or discard rival research");
  if (save.saveVersion === 26) throw new Error("migrateToV14: cannot downgrade SaveFileV26 or discard installation cancellations");
  if (save.saveVersion === 25) throw new Error("migrateToV14: cannot downgrade SaveFileV25 or discard production setup plans");
  if (save.saveVersion === 24) throw new Error("migrateToV14: cannot downgrade SaveFileV24 or discard equipment assets");
  if (save.saveVersion === 23) throw new Error("migrateToV14: cannot downgrade SaveFileV23 or discard physical plans");
  if (save.saveVersion === 22) throw new Error("migrateToV14: cannot downgrade SaveFileV22 or discard per-Laboratory research receipts");
  if (save.saveVersion === 21) throw new Error("migrateToV14: cannot downgrade SaveFileV21 or discard research seats");
  if (save.saveVersion === 20) throw new Error("migrateToV14: cannot downgrade SaveFileV20 or discard technology");
  if (save.saveVersion >= 19) throw new Error("migrateToV14: cannot downgrade SaveFileV19 or discard Hollywood");
  if (save.saveVersion === 18) {
    throw new Error(
      "migrateToV14: cannot downgrade SaveFileV18 or discard the founding regime",
    );
  }
  if (save.saveVersion === 17) {
    throw new Error(
      "migrateToV14: cannot downgrade SaveFileV17 or discard recorded studio history",
    );
  }
  if (save.saveVersion === 16) {
    throw new Error(
      "migrateToV14: cannot downgrade SaveFileV16 or discard release-commitment authority",
    );
  }
  if (save.saveVersion === 15) {
    throw new Error(
      "migrateToV14: cannot downgrade SaveFileV15 or discard queue-intent-expiry subject identity",
    );
  }
  if (save.saveVersion === 14) return save;
  return convertV13ToV14(migrateToV13(save));
}

export function migrateToV13(save: SaveFile): SaveFileV13 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV13(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV13(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV13(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV13(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV13(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV13(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV13(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV13(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV13(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV13(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV13(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV13(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV13(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV13(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV13(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) throw new Error('migrateToV13: cannot downgrade SaveFileV36 or discard the retirement extension');
  if (save.saveVersion === 35) throw new Error('migrateToV13: cannot downgrade SaveFileV35 or discard the cohort receipts');
  if (save.saveVersion === 34) throw new Error('migrateToV13: cannot downgrade SaveFileV34 or discard the career lifecycle root');
  if (save.saveVersion === 33) throw new Error('migrateToV13: cannot downgrade SaveFileV33 or discard the talent provenance root');
  if (save.saveVersion === 32) throw new Error('migrateToV13: cannot downgrade SaveFileV32 or discard the waived-promise link');
  if (save.saveVersion === 31) throw new Error('migrateToV13: cannot downgrade SaveFileV31 or discard the relationship record');
  if (save.saveVersion === 30) throw new Error('migrateToV13: cannot downgrade SaveFileV30 or discard the promise predicate');
  if (save.saveVersion === 29) throw new Error('migrateToV13: cannot downgrade SaveFileV29 or discard the promise record');
  if (save.saveVersion === 28) throw new Error('migrateToV13: cannot downgrade SaveFileV28 or discard the talent market');
  if (save.saveVersion === 27) throw new Error("migrateToV13: cannot downgrade SaveFileV27 or discard rival research");
  if (save.saveVersion === 26) throw new Error("migrateToV13: cannot downgrade SaveFileV26 or discard installation cancellations");
  if (save.saveVersion === 25) throw new Error("migrateToV13: cannot downgrade SaveFileV25 or discard production setup plans");
  if (save.saveVersion === 24) throw new Error("migrateToV13: cannot downgrade SaveFileV24 or discard equipment assets");
  if (save.saveVersion === 23) throw new Error("migrateToV13: cannot downgrade SaveFileV23 or discard physical plans");
  if (save.saveVersion === 22) throw new Error("migrateToV13: cannot downgrade SaveFileV22 or discard per-Laboratory research receipts");
  if (save.saveVersion === 21) throw new Error("migrateToV13: cannot downgrade SaveFileV21 or discard research seats");
  if (save.saveVersion === 20) throw new Error("migrateToV13: cannot downgrade SaveFileV20 or discard technology");
  if (save.saveVersion >= 19) throw new Error("migrateToV13: cannot downgrade SaveFileV19 or discard Hollywood");
  if (save.saveVersion === 18) {
    throw new Error(
      "migrateToV13: cannot downgrade SaveFileV18 or discard the founding regime",
    );
  }
  if (save.saveVersion === 17) {
    throw new Error(
      "migrateToV13: cannot downgrade SaveFileV17 or discard recorded studio history",
    );
  }
  if (save.saveVersion === 16) {
    throw new Error(
      "migrateToV13: cannot downgrade SaveFileV16 or discard release-commitment authority",
    );
  }
  if (save.saveVersion === 14 || save.saveVersion === 15) {
    throw new Error(
      `migrateToV13: cannot downgrade SaveFileV${String(save.saveVersion)} or discard set, queue, screenplay, and studio-history state`,
    );
  }
  if (save.saveVersion === 13) return save;
  return convertV12ToV13(migrateToV12(save));
}

/** R05: frozen V18 delegates unchanged; the new root owns industry validation. */
export function validateSaveV19(save: unknown): SaveFileV19 {
  return validateSaveV19WithPolicy(save, "sets-v14");
}

function validateSaveV19WithPolicy(
  save: unknown,
  policy: "sets-v14" | "technology-v20" | "cancellation-v26" | "research-v27" | "loans-p15b" | "rights-p16" | "tv-p18",
  technology?: Pick<StudioTechnology, 'access' | 'adoptions'> | Pick<StudioTechnologyV3, 'access' | 'adoptions'>,
  // P13B-S8: the plan root the industry law reconciles `researchCapacity`
  // against. It is stripped from the frozen V19 state below, so it travels
  // beside it rather than being read off a state that no longer carries it.
  plans?: readonly PhysicalPlan[],
  // P14A.1/R4: the ERA's termination law, travelling beside the state for the
  // same reason `plans` does — the V28 root that names the legacy charges is
  // stripped before this chain ever sees the state.
  terminationLaw: TerminationLaw = PRE_V28_TERMINATION_LAW,
  retirementWriting?: RetirementWritingAuthority,
  professionContext?: ProfessionValidationContext,
  // R3: the Save41 era's rival termination law, threaded like `terminationLaw`.
  rivalTermination = false,
  // P14D.1: the Save43 era's rival screenplay shelving, threaded the same way.
  rivalShelving = false,
  rivalCostCutting = false,
  rivalFacilityDisposal = false,
  // 1364: the Save47 era's recruitment-fund context (foundingFunding.ts), threaded the same way.
  foundingFunding?: FoundingFundingContext,
  // P15B (V46): the loan and closure era, threaded the same way.
  era: P15BEra = NO_P15B_ERA,
): SaveFileV19 {
  if (!isRecord(save)) throw new Error('validateSaveV19: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 19) throw new Error('validateSaveV19: expected version 19');
  const raw = v14Record(checkEnvelope(save, 'validateSaveV19'), 'state');
  if (!Object.hasOwn(raw, 'hollywood')) throw new Error('validateSaveV19: Hollywood root missing');
  const { hollywood, ...legacy } = raw;
  const frozen = validateSaveV18WithPolicy({ saveVersion: 18, seed: save.seed, state: legacy, broadcastCache: save.broadcastCache }, policy, retirementWriting, professionContext, era.carriedProduction);
  const people = new Set(frozen.state.talent.map(t => t.id));
  // Only the actual current49 owner can transfer native workflow authority. Source
  // productions remain fully validated as paid historical/current projects below;
  // their buyer-owned workflow is proved against the combined buyer pool in V49.
  const continuedWorkIds = new Set(era.rights
    ? [...(era.absorptions?.values() ?? [])].flatMap(a => Array.isArray(a.continuedProductions)
      ? a.continuedProductions.filter(row => isRecord(row) && typeof row.productionId === 'string').map(row => row.productionId)
      : []) : []);
  validateHollywood(hollywood, frozen.state, {
    concept: v => { v8Concept(v, 'hollywood.concept') },
    contract: v => v8Contract(v, 'hollywood.contract', people),
    film: (v, concepts) => { v8FilmResult(v, 'hollywood.film', people, concepts) },
    production: (v, concepts) => { v8Production(v, 'hollywood.production', people, concepts) },
    run: (v, films, concepts) => v8TheatricalRun(v, 'hollywood.run', films, concepts),
    career: (v, films) => v8CareerEvent(v, 'hollywood.career', people, films),
    // P13B-S8: under the V27 policy the rival operations SHAPE pass admits one
    // more capability — `laboratory` — because a rival may now hold its own
    // Research Laboratory. Nothing else moves ('sets-v14' is already
    // placement-aware here), and the exact rival facility SET (the costed four,
    // then at most two receipt-backed Laboratories at four seats) is pinned by
    // `validateHollywood` immediately afterwards.
    operations: (v, productions) => checkOperationsContext({ operations: v, activeProductions: continuedWorkIds.size === 0 ? productions : productions.filter(p => !continuedWorkIds.has(p.id)), engaged: true, founding: null }, 'hollywood.operations', researchAwarePolicy(policy) ? 'research-v27' : 'sets-v14'),
    development: v => checkScriptDevelopmentShape(v, 'sets-v14'),
  }, technology, researchAwarePolicy(policy), plans ?? [], terminationLaw, retirementWriting, professionContext, rivalTermination, rivalShelving, rivalCostCutting, rivalFacilityDisposal, foundingFunding, era);
  return save as SaveFileV19;
}

/** Frozen industry migration: never calls the later current-save writer. */
export function convertV18ToV19(save: SaveFileV18): SaveFileV19 {
  validateSaveV18(save);
  const initialized = initializeHollywood(save.state, 'migration');
  const { technology: initialResearch, ...historical } = initialized;
  if (!deepEqual(initialResearch, initialTechnology(save.state.market.tick))) throw new Error('V18 to V19 cannot discard technology authority');
  const state = { ...historical, talent: initialized.talent.map(projectTalentPreV20) };
  // The shared P12 initializer now knows the later zero movement. This FROZEN
  // intermediate still emits only V19's keys, before V20 adds zero explicitly.
  for (const business of state.hollywood?.businesses ?? []) {
    for (const period of business.account.periods) {
      if (period.movements.technologyAdoption !== 0) throw new Error('V18 to V19 cannot discard technology expenditure');
      Reflect.deleteProperty(period.movements, 'technologyAdoption');
      // P13B-S8: the shared initializer now mints the four research kinds too.
      // This FROZEN intermediate emits only V19's own keys, exactly as it does for
      // `technologyAdoption`, and never discards a real movement.
      for (const kind of RIVAL_RESEARCH_MONEY_KINDS) {
        if (period.movements[kind] !== 0) throw new Error('V18 to V19 cannot discard rival research expenditure');
        Reflect.deleteProperty(period.movements, kind);
      }
      // R3 (Save41): the shared initializer now mints the zero `termination` movement too.
      if (period.movements.termination !== 0) throw new Error('V18 to V19 cannot discard a rival termination');
      Reflect.deleteProperty(period.movements, 'termination');
      // Save46: the shared fresh initializer adds only a zero refund. A frozen
      // V19 intermediate must not carry that later key or discard a real refund.
      if (period.movements.facilityDemolitionRefund !== 0) throw new Error('V18 to V19 cannot discard a rival facility refund');
      Reflect.deleteProperty(period.movements, 'facilityDemolitionRefund');
      // P15B (1370-ar): the shared initializer now mints the three zero loan movements too; the P15B step adds them back.
      for (const kind of RIVAL_LOAN_KINDS) {
        if ((period.movements as Record<string, number>)[kind] !== 0) throw new Error(`V18 to V19 cannot discard a rival ${kind} movement`);
        Reflect.deleteProperty(period.movements, kind);
      }
      // Save49: the shared initializer also emits four zero P16 movements.
      // Keep this frozen V19 boundary exact; the public49 cutover adds them later.
      for (const kind of P16_RIVAL_MONEY_KINDS) {
        if (period.movements[kind] !== 0) throw new Error(`V18 to V19 cannot discard a rival ${kind} movement`);
        Reflect.deleteProperty(period.movements, kind);
      }
    }
    if (business.costCutting.since !== null) throw new Error('V18 to V19 cannot discard rival cost cutting');
    Reflect.deleteProperty(business, 'costCutting');
    // P14D.1 (Save43): the shared entry now mints the empty screenplay shelving state too.
    const shelving = business.screenplayShelving;
    if (shelving.rejections.length > 0 || shelving.shelved.length > 0 || shelving.commissionHoldUntilWeek !== 0) {
      throw new Error('V18 to V19 cannot discard rival screenplay shelving');
    }
    Reflect.deleteProperty(business, 'screenplayShelving');
  }
  return validateSaveV19({ saveVersion: 19, seed: save.seed, state, broadcastCache: state.broadcastItems });
}
export function migrateToV19(save: SaveFile): SaveFileV19 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV19(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV19(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV19(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV19(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV19(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV19(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV19(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV19(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV19(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV19(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV19(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV19(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV19(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV19(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV19(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) throw new Error('migrateToV19: cannot downgrade SaveFileV36 or discard the retirement extension');
  if (save.saveVersion === 35) throw new Error('migrateToV19: cannot downgrade SaveFileV35 or discard the cohort receipts');
  if (save.saveVersion === 34) throw new Error('migrateToV19: cannot downgrade SaveFileV34 or discard the career lifecycle root');
  if (save.saveVersion === 33) throw new Error('migrateToV19: cannot downgrade SaveFileV33 or discard the talent provenance root');
  if (save.saveVersion === 32) throw new Error('migrateToV19: cannot downgrade SaveFileV32 or discard the waived-promise link');
  if (save.saveVersion === 31) throw new Error('migrateToV19: cannot downgrade SaveFileV31 or discard the relationship record');
  if (save.saveVersion === 30) throw new Error('migrateToV19: cannot downgrade SaveFileV30 or discard the promise predicate');
  if (save.saveVersion === 29) throw new Error('migrateToV19: cannot downgrade SaveFileV29 or discard the promise record');
  if (save.saveVersion === 28) throw new Error('migrateToV19: cannot downgrade SaveFileV28 or discard the talent market');
  if (save.saveVersion === 27) throw new Error('migrateToV19: cannot downgrade SaveFileV27 or discard rival research');
  if (save.saveVersion === 26) throw new Error('migrateToV19: cannot downgrade SaveFileV26 or discard installation cancellations');
  if (save.saveVersion === 25) throw new Error('migrateToV19: cannot downgrade SaveFileV25 or discard production setup plans');
  if (save.saveVersion === 24) throw new Error('migrateToV19: cannot downgrade SaveFileV24 or discard equipment assets');
  if (save.saveVersion === 23) throw new Error('migrateToV19: cannot downgrade SaveFileV23 or discard physical plans');
  if (save.saveVersion === 22) throw new Error('migrateToV19: cannot downgrade SaveFileV22 or discard per-Laboratory research receipts');
  if (save.saveVersion === 21) throw new Error('migrateToV19: cannot downgrade SaveFileV21 or discard research seats');
  if (save.saveVersion === 20) throw new Error('migrateToV19: cannot downgrade SaveFileV20 or discard technology');
  if (save.saveVersion === 19) return validateSaveV19(save);
  return convertV18ToV19(migrateToV18(save));
}

/** V20 validates original people, money and physical records under its governed policy. */
export function validateSaveV20(save: unknown): SaveFileV20 {
  if (!isRecord(save)) throw new Error('validateSaveV20: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 20) throw new Error('validateSaveV20: expected version 20');
  const raw = v14Record(checkEnvelope(save, 'validateSaveV20'), 'state');
  if (!Object.hasOwn(raw, 'technology')) throw new Error('validateSaveV20: technology root missing');
  // Validate the complete root before the delegated Hollywood finance proof reads
  // it. This validates, rather than sanitizes, the exact caller-supplied object.
  const typed = save as SaveFileV20;
  validateTechnologyV1(typed.state);
  const { technology, ...legacy } = raw;
  validateSaveV19WithPolicy({ saveVersion: 19, seed: save.seed, state: legacy, broadcastCache: save.broadcastCache }, 'technology-v20', technology as StudioTechnologyV1);
  // Occupancy reads seats; a genuine V20 root is lifted read-only for that one check.
  assertNoDoubleBookedResourceSlots({ ...typed.state, technology: liftTechnologyV3(liftTechnologyV2(liftTechnologyV1(typed.state.technology, typed.state.market.tick), typed.state.market.tick), typed.state) });
  return typed;
}

/** V21 validates the frozen v2 technology root, then the frozen V20 people/money/physical law. */
export function validateSaveV21(save: unknown): SaveFileV21 {
  if (!isRecord(save)) throw new Error('validateSaveV21: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 21) throw new Error('validateSaveV21: expected version 21');
  const raw = v14Record(checkEnvelope(save, 'validateSaveV21'), 'state');
  if (!Object.hasOwn(raw, 'technology')) throw new Error('validateSaveV21: technology root missing');
  const typed = save as SaveFileV21;
  validateTechnologyV2(typed.state);
  const { technology, ...legacy } = raw;
  validateSaveV19WithPolicy({ saveVersion: 19, seed: save.seed, state: legacy, broadcastCache: save.broadcastCache }, 'technology-v20', technology as StudioTechnologyV2);
  // Occupancy reads the live root; a genuine V21 root is lifted read-only for that one check.
  assertNoDoubleBookedResourceSlots({ ...typed.state, technology: liftTechnologyV3(liftTechnologyV2(typed.state.technology, typed.state.market.tick), typed.state) });
  return typed;
}

/** V22 validates the frozen v3 technology root, then the frozen V20 people/money/physical law. */
export function validateSaveV22(save: unknown): SaveFileV22 {
  if (!isRecord(save)) throw new Error('validateSaveV22: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 22) throw new Error('validateSaveV22: expected version 22');
  const raw = v14Record(checkEnvelope(save, 'validateSaveV22'), 'state');
  if (!Object.hasOwn(raw, 'technology')) throw new Error('validateSaveV22: technology root missing');
  const typed = save as SaveFileV22;
  // The technology law reads a state type; a genuine V22 state carries no
  // physical-plan root, so it is lifted with the EMPTY one for this one read-only
  // check (the same idiom validateSaveV21 uses to reach the occupancy checker).
  const lifted = { ...typed.state, physicalPlans: initialPhysicalPlans() };
  validateTechnologyV3(lifted);
  const { technology, ...legacy } = raw;
  validateSaveV19WithPolicy({ saveVersion: 19, seed: save.seed, state: legacy, broadcastCache: save.broadcastCache }, 'technology-v20', technology as StudioTechnologyV3);
  assertNoDoubleBookedResourceSlots({ ...typed.state, technology: liftTechnologyV3(typed.state.technology, lifted) });
  return typed;
}

/**
 * Governed V20→V21: the validated V20 root is lifted exactly (one Scientist → one seat
 * opened at the migration week; started work → an immutable legacy prefix; receipts
 * empty). Every other root is byte-identical. No person, charge or date is invented.
 */
export function convertV20ToV21(save: SaveFileV20): SaveFileV21 {
  const validated = validateSaveV20(save);
  const oldState = JSON.parse(JSON.stringify(validated.state)) as GameStateV20;
  const state: GameStateV21 = { ...oldState, technology: liftTechnologyV1(oldState.technology, oldState.market.tick) };
  return validateSaveV21({ saveVersion: 21, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

export function migrateToV21(save: SaveFile): SaveFileV21 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV21(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV21(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV21(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV21(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV21(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV21(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV21(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV21(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV21(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV21(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV21(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV21(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV21(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV21(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV21(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) throw new Error('migrateToV21: cannot downgrade SaveFileV36 or discard the retirement extension');
  if (save.saveVersion === 35) throw new Error('migrateToV21: cannot downgrade SaveFileV35 or discard the cohort receipts');
  if (save.saveVersion === 34) throw new Error('migrateToV21: cannot downgrade SaveFileV34 or discard the career lifecycle root');
  if (save.saveVersion === 33) throw new Error('migrateToV21: cannot downgrade SaveFileV33 or discard the talent provenance root');
  if (save.saveVersion === 32) throw new Error('migrateToV21: cannot downgrade SaveFileV32 or discard the waived-promise link');
  if (save.saveVersion === 31) throw new Error('migrateToV21: cannot downgrade SaveFileV31 or discard the relationship record');
  if (save.saveVersion === 30) throw new Error('migrateToV21: cannot downgrade SaveFileV30 or discard the promise predicate');
  if (save.saveVersion === 29) throw new Error('migrateToV21: cannot downgrade SaveFileV29 or discard the promise record');
  if (save.saveVersion === 28) throw new Error('migrateToV21: cannot downgrade SaveFileV28 or discard the talent market');
  if (save.saveVersion === 27) throw new Error('migrateToV21: cannot downgrade SaveFileV27 or discard rival research');
  if (save.saveVersion === 26) throw new Error('migrateToV21: cannot downgrade SaveFileV26 or discard installation cancellations');
  if (save.saveVersion === 25) throw new Error('migrateToV21: cannot downgrade SaveFileV25 or discard production setup plans');
  if (save.saveVersion === 24) throw new Error('migrateToV21: cannot downgrade SaveFileV24 or discard equipment assets');
  if (save.saveVersion === 23) throw new Error('migrateToV21: cannot downgrade SaveFileV23 or discard physical plans');
  if (save.saveVersion === 22) throw new Error('migrateToV21: cannot downgrade SaveFileV22 or discard per-Laboratory research receipts');
  if (save.saveVersion === 21) return validateSaveV21(save);
  return convertV20ToV21(migrateToV20(save));
}

/**
 * Governed V21→V22: cooperation begins at the migration week, so every stored
 * receipt keeps the law it was written under; the project-credit numerators are
 * rebased ×8 and each receipt gains the one Laboratory row its own seats prove.
 * Every other root is byte-identical. No split, charge or date is invented.
 */
export function convertV21ToV22(save: SaveFileV21): SaveFileV22 {
  const validated = validateSaveV21(save);
  const oldState = JSON.parse(JSON.stringify(validated.state)) as GameStateV21;
  const state: GameStateV22 = { ...oldState, technology: liftTechnologyV2(oldState.technology, oldState.market.tick) };
  return validateSaveV22({ saveVersion: 22, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

export function migrateToV22(save: SaveFile): SaveFileV22 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV22(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV22(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV22(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV22(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV22(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV22(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV22(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV22(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV22(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV22(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV22(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV22(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV22(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV22(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV22(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) throw new Error('migrateToV22: cannot downgrade SaveFileV36 or discard the retirement extension');
  if (save.saveVersion === 35) throw new Error('migrateToV22: cannot downgrade SaveFileV35 or discard the cohort receipts');
  if (save.saveVersion === 34) throw new Error('migrateToV22: cannot downgrade SaveFileV34 or discard the career lifecycle root');
  if (save.saveVersion === 33) throw new Error('migrateToV22: cannot downgrade SaveFileV33 or discard the talent provenance root');
  if (save.saveVersion === 32) throw new Error('migrateToV22: cannot downgrade SaveFileV32 or discard the waived-promise link');
  if (save.saveVersion === 31) throw new Error('migrateToV22: cannot downgrade SaveFileV31 or discard the relationship record');
  if (save.saveVersion === 30) throw new Error('migrateToV22: cannot downgrade SaveFileV30 or discard the promise predicate');
  if (save.saveVersion === 29) throw new Error('migrateToV22: cannot downgrade SaveFileV29 or discard the promise record');
  if (save.saveVersion === 28) throw new Error('migrateToV22: cannot downgrade SaveFileV28 or discard the talent market');
  if (save.saveVersion === 27) throw new Error('migrateToV22: cannot downgrade SaveFileV27 or discard rival research');
  if (save.saveVersion === 26) throw new Error('migrateToV22: cannot downgrade SaveFileV26 or discard installation cancellations');
  if (save.saveVersion === 25) throw new Error('migrateToV22: cannot downgrade SaveFileV25 or discard production setup plans');
  if (save.saveVersion === 24) throw new Error('migrateToV22: cannot downgrade SaveFileV24 or discard equipment assets');
  if (save.saveVersion === 23) throw new Error('migrateToV22: cannot downgrade SaveFileV23 or discard physical plans');
  if (save.saveVersion === 22) return validateSaveV22(save);
  return convertV21ToV22(migrateToV21(save));
}

/**
 * V23 validates the live physical-plan root, then the live v3 technology root,
 * then the frozen V20 people/money/physical law. The plan root is STRIPPED before
 * the frozen chain sees the state, exactly as the technology root is: an older
 * validator is never taught a newer root, and never silently tolerates one.
 */
export function validateSaveV23(save: unknown): SaveFileV23 {
  if (!isRecord(save)) throw new Error('validateSaveV23: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 23) throw new Error('validateSaveV23: expected version 23');
  const raw = v14Record(checkEnvelope(save, 'validateSaveV23'), 'state');
  if (!Object.hasOwn(raw, 'technology')) throw new Error('validateSaveV23: technology root missing');
  if (!Object.hasOwn(raw, 'physicalPlans')) throw new Error('validateSaveV23: physicalPlans root missing');
  const typed = save as SaveFileV23;
  validateTechnologyV3(typed.state);
  validatePhysicalPlans(typed.state as unknown as GameState);
  const { technology, physicalPlans: _physicalPlans, ...legacy } = raw;
  validateSaveV19WithPolicy({ saveVersion: 19, seed: save.seed, state: legacy, broadcastCache: save.broadcastCache }, 'technology-v20', technology as StudioTechnologyV3);
  assertNoDoubleBookedResourceSlots({ ...typed.state, technology: liftTechnologyV3(typed.state.technology, typed.state) });
  return typed;
}

/**
 * Governed V22→V23: the new root opens EMPTY. A save that predates persistent
 * physical plans planned nothing, so nothing is reconstructed from its buildings
 * and no plan id is minted. Every other root is byte-identical.
 */
export function convertV22ToV23(save: SaveFileV22): SaveFileV23 {
  const validated = validateSaveV22(save);
  const oldState = JSON.parse(JSON.stringify(validated.state)) as GameStateV22;
  const state: GameStateV23 = { ...oldState, physicalPlans: initialPhysicalPlans() };
  return validateSaveV23({ saveVersion: 23, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

/**
 * The entry point accepts a PARSED envelope as well as a narrowed `SaveFile`:
 * every path below validates the whole envelope structurally before returning,
 * so nothing here is trusted on the strength of its declared type alone.
 */
export function migrateToV23(save: SaveFile | { saveVersion: number }): SaveFileV23 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV23(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV23(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV23(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV23(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV23(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV23(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV23(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV23(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV23(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV23(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV23(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV23(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV23(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV23(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV23(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) throw new Error('migrateToV23: cannot downgrade SaveFileV36 or discard the retirement extension');
  if (save.saveVersion === 35) throw new Error('migrateToV23: cannot downgrade SaveFileV35 or discard the cohort receipts');
  if (save.saveVersion === 34) throw new Error('migrateToV23: cannot downgrade SaveFileV34 or discard the career lifecycle root');
  if (save.saveVersion === 33) throw new Error('migrateToV23: cannot downgrade SaveFileV33 or discard the talent provenance root');
  if (save.saveVersion === 32) throw new Error('migrateToV23: cannot downgrade SaveFileV32 or discard the waived-promise link');
  if (save.saveVersion === 31) throw new Error('migrateToV23: cannot downgrade SaveFileV31 or discard the relationship record');
  if (save.saveVersion === 30) throw new Error('migrateToV23: cannot downgrade SaveFileV30 or discard the promise predicate');
  if (save.saveVersion === 29) throw new Error('migrateToV23: cannot downgrade SaveFileV29 or discard the promise record');
  if (save.saveVersion === 28) throw new Error('migrateToV23: cannot downgrade SaveFileV28 or discard the talent market');
  if (save.saveVersion === 27) throw new Error('migrateToV23: cannot downgrade SaveFileV27 or discard rival research');
  if (save.saveVersion === 26) throw new Error('migrateToV23: cannot downgrade SaveFileV26 or discard installation cancellations');
  if (save.saveVersion === 25) throw new Error('migrateToV23: cannot downgrade SaveFileV25 or discard production setup plans');
  if (save.saveVersion === 24) throw new Error('migrateToV23: cannot downgrade SaveFileV24 or discard equipment assets');
  if (save.saveVersion === 23) return validateSaveV23(save);
  return convertV22ToV23(migrateToV22(save as SaveFile));
}

/**
 * V24 validates the live v4 technology root (adoption component rows and durable
 * equipment assets), then the live physical-plan root, then the frozen V20
 * people/money/physical law. Both newer roots are STRIPPED before the frozen
 * chain sees the state, exactly as V23 stripped its own.
 */
export function validateSaveV24(save: unknown): SaveFileV24 {
  return validateSaveV24WithPolicy(save, 'technology-v20');
}

/**
 * P13B-S6 threads the LIVE policy down, exactly as C1-M3a threaded it through the
 * frozen V12 projection: a V26 envelope's own chain admits its cancelled records
 * and refund rows, while a genuine V24 or V25 file is still validated under
 * 'technology-v20' and still refuses both.
 */
function validateSaveV24WithPolicy(save: unknown, policy: 'technology-v20' | 'cancellation-v26' | 'research-v27' | 'loans-p15b' | 'rights-p16' | 'tv-p18', terminationLaw: TerminationLaw = PRE_V28_TERMINATION_LAW, retirementWriting?: RetirementWritingAuthority, professionContext?: ProfessionValidationContext, rivalTermination = false, rivalShelving = false, rivalCostCutting = false, rivalFacilityDisposal = false, foundingFunding?: FoundingFundingContext, era: P15BEra = NO_P15B_ERA): SaveFileV24 {
  if (!isRecord(save)) throw new Error('validateSaveV24: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 24) throw new Error('validateSaveV24: expected version 24');
  const raw = v14Record(checkEnvelope(save, 'validateSaveV24'), 'state');
  if (!Object.hasOwn(raw, 'technology')) throw new Error('validateSaveV24: technology root missing');
  if (!Object.hasOwn(raw, 'physicalPlans')) throw new Error('validateSaveV24: physicalPlans root missing');
  const typed = save as SaveFileV24;
  validateTechnology(typed.state as unknown as GameState, cancellationAwarePolicy(policy), era.rights ? era.absorptions : undefined, policy === "tv-p18");
  validatePhysicalPlans(typed.state as unknown as GameState, era.rights ? era.absorptions : undefined);
  const { technology, physicalPlans: _physicalPlans, ...legacy } = raw;
  validateSaveV19WithPolicy({ saveVersion: 19, seed: save.seed, state: legacy, broadcastCache: save.broadcastCache }, policy, technology as StudioTechnology, typed.state.physicalPlans.plans, terminationLaw, retirementWriting, professionContext, rivalTermination, rivalShelving, rivalCostCutting, rivalFacilityDisposal, foundingFunding, era);
  assertNoDoubleBookedResourceSlots(typed.state as unknown as GameState);
  return typed;
}

/**
 * Governed V23→V24: each retained adoption gains its component rows and exactly
 * one held equipment asset, derived from the facts the save already carries (its
 * route, its prototype project, its own placements' capex). Nothing is invented,
 * no charge moves, and every other root is byte-identical.
 */
export function convertV23ToV24(save: SaveFileV23): SaveFileV24 {
  const validated = validateSaveV23(save);
  const oldState = JSON.parse(JSON.stringify(validated.state)) as GameStateV23;
  const state: GameStateV24 = { ...oldState, technology: liftTechnologyV3(oldState.technology, oldState) };
  return validateSaveV24({ saveVersion: 24, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

/**
 * The entry point accepts a PARSED envelope as well as a narrowed `SaveFile`:
 * every path below validates the whole envelope structurally before returning,
 * so nothing here is trusted on the strength of its declared type alone.
 */
export function migrateToV24(save: SaveFile | { saveVersion: number }): SaveFileV24 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV24(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV24(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV24(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV24(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV24(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV24(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV24(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV24(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV24(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV24(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV24(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV24(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV24(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV24(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV24(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) throw new Error('migrateToV24: cannot downgrade SaveFileV36 or discard the retirement extension');
  if (save.saveVersion === 35) throw new Error('migrateToV24: cannot downgrade SaveFileV35 or discard the cohort receipts');
  if (save.saveVersion === 34) throw new Error('migrateToV24: cannot downgrade SaveFileV34 or discard the career lifecycle root');
  if (save.saveVersion === 33) throw new Error('migrateToV24: cannot downgrade SaveFileV33 or discard the talent provenance root');
  if (save.saveVersion === 32) throw new Error('migrateToV24: cannot downgrade SaveFileV32 or discard the waived-promise link');
  if (save.saveVersion === 31) throw new Error('migrateToV24: cannot downgrade SaveFileV31 or discard the relationship record');
  if (save.saveVersion === 30) throw new Error('migrateToV24: cannot downgrade SaveFileV30 or discard the promise predicate');
  if (save.saveVersion === 29) throw new Error('migrateToV24: cannot downgrade SaveFileV29 or discard the promise record');
  if (save.saveVersion === 28) throw new Error('migrateToV24: cannot downgrade SaveFileV28 or discard the talent market');
  if (save.saveVersion === 27) throw new Error('migrateToV24: cannot downgrade SaveFileV27 or discard rival research');
  if (save.saveVersion === 26) throw new Error('migrateToV24: cannot downgrade SaveFileV26 or discard installation cancellations');
  if (save.saveVersion === 25) throw new Error('migrateToV24: cannot downgrade SaveFileV25 or discard production setup plans');
  if (save.saveVersion === 24) return validateSaveV24(save);
  return convertV23ToV24(migrateToV23(save as SaveFile));
}

/** The four P13B-S5-R07 history kinds. The frozen V24 log has no schema for them. */
const SETUP_EVENT_KINDS = ["setupAdmitted", "setupUnitCredited", "setupCompleted", "setupRebound"] as const;

const SETUP_RECORD_KEYS = [
  "recipeId", "planRevision", "admittedWeek", "route", "adoptionId", "equipmentAssetId",
  "stageFacilityId", "setId", "requiredUnits", "creditedUnits", "lastCreditedWeek", "completedWeek", "priorWork",
] as const;

function v25Integer(value: unknown, label: string): number {
  if (!Number.isInteger(value) || (value as number) < 0) {
    throw new Error(`validateSaveV25: ${label} must be a non-negative integer`);
  }
  return value as number;
}

function v25NullableInteger(value: unknown, label: string): number | null {
  if (value === null) return null;
  return v25Integer(value, label);
}

function v25NonEmptyString(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`validateSaveV25: ${label} must be a non-empty string`);
  }
  return value;
}

function v25NullableString(value: unknown, label: string): string | null {
  if (value === null) return null;
  return v25NonEmptyString(value, label);
}

/** The setup record's SHAPE. Its meaning is `validateProductionSetup`'s, below. */
function v25SetupRecord(value: unknown, label: string): void {
  if (!isRecord(value)) throw new Error(`validateSaveV25: ${label} is not a plain object`);
  v12ExactKeys(value, [...SETUP_RECORD_KEYS], label);
  v25NonEmptyString(value.recipeId, `${label}.recipeId`);
  v25Integer(value.planRevision, `${label}.planRevision`);
  v25NullableInteger(value.admittedWeek, `${label}.admittedWeek`);
  if (value.route !== "conventional" && value.route !== "lighting") {
    throw new Error(`validateSaveV25: ${label}.route is not a known setup route`);
  }
  v25NullableString(value.adoptionId, `${label}.adoptionId`);
  v25NullableString(value.equipmentAssetId, `${label}.equipmentAssetId`);
  v25NonEmptyString(value.stageFacilityId, `${label}.stageFacilityId`);
  v25NonEmptyString(value.setId, `${label}.setId`);
  v25Integer(value.requiredUnits, `${label}.requiredUnits`);
  v25Integer(value.creditedUnits, `${label}.creditedUnits`);
  v25NullableInteger(value.lastCreditedWeek, `${label}.lastCreditedWeek`);
  v25NullableInteger(value.completedWeek, `${label}.completedWeek`);
  if (!Array.isArray(value.priorWork)) {
    throw new Error(`validateSaveV25: ${label}.priorWork must be an array`);
  }
  for (let i = 0; i < value.priorWork.length; i++) {
    v25SetupRecord(value.priorWork[i], `${label}.priorWork[${String(i)}]`);
  }
}

function v25SetupEventRow(row: Record<string, unknown>, label: string): void {
  const payload = row.kind === "setupAdmitted"
    ? ["productionId", "recipeId", "planRevision", "route", "stageFacilityId", "setId", "adoptionId", "requiredUnits"]
    : row.kind === "setupUnitCredited"
      ? ["productionId", "creditedUnits", "requiredUnits"]
      : row.kind === "setupCompleted"
        ? ["productionId", "recipeId", "creditedUnits"]
        : ["productionId", "recipeId", "planRevision", "stageFacilityId", "setId"];
  v12ExactKeys(row, ["seq", "week", "kind", ...payload], label);
  v25Integer(row.seq, `${label}.seq`);
  v25Integer(row.week, `${label}.week`);
  for (const key of payload) {
    if (key === "adoptionId") v25NullableString(row[key], `${label}.${key}`);
    else if (key === "planRevision" || key === "requiredUnits" || key === "creditedUnits") {
      v25Integer(row[key], `${label}.${key}`);
    } else v25NonEmptyString(row[key], `${label}.${key}`);
  }
}

/**
 * One managed operations root's workflows, with the two V25 leaves validated and
 * removed. `ownSetupAllowed` is false for a rival business: no engine path
 * writes a rival setup plan (S8 owns rival symmetry), so a file carrying one is
 * a file this build could not have written.
 */
function v25StrippedWorkflows(
  operations: Record<string, unknown>,
  label: string,
  ownSetupAllowed: boolean,
): Record<string, unknown>[] {
  const workflows = operations.workflows;
  if (!Array.isArray(workflows)) throw new Error(`validateSaveV25: ${label}.workflows is not an array`);
  return workflows.map((workflow, index) => {
    const rowLabel = `${label}.workflows[${String(index)}]`;
    if (!isRecord(workflow)) throw new Error(`validateSaveV25: ${rowLabel} is not a plain object`);
    // REQUIRED at this version, exactly as `bindings` is at V14: a V25 file
    // without them is a file the migrator never wrote.
    if (!Object.hasOwn(workflow, 'setup')) throw new Error(`validateSaveV25: ${rowLabel}.setup is missing`);
    if (!Object.hasOwn(workflow, 'planRevision')) throw new Error(`validateSaveV25: ${rowLabel}.planRevision is missing`);
    const { setup, planRevision, ...frozen } = workflow;
    v25Integer(planRevision, `${rowLabel}.planRevision`);
    if (setup !== null) {
      if (!ownSetupAllowed) throw new Error(`validateSaveV25: ${rowLabel}.setup is a setup plan no rival producer can write`);
      v25SetupRecord(setup, `${rowLabel}.setup`);
    }
    return frozen;
  });
}

/**
 * V25 validates its OWN two widened leaves and then hands the frozen V24 shape
 * exactly what V24 knows: the workflow without `setup`/`planRevision` and the
 * log without the four setup rows. The strip-then-delegate discipline is V16's
 * (`releaseCommitted`), for the same reason — the frozen key lists below stay
 * exactly what they were, so a V24 file carrying a setup plan is still refused.
 */
export function validateSaveV25(save: unknown): SaveFileV25 {
  return validateSaveV25WithPolicy(save, 'technology-v20');
}

/** See `validateSaveV24WithPolicy`: the V26 chain threads its own policy down. */
function validateSaveV25WithPolicy(save: unknown, policy: 'technology-v20' | 'cancellation-v26' | 'research-v27' | 'loans-p15b' | 'rights-p16' | 'tv-p18', terminationLaw: TerminationLaw = PRE_V28_TERMINATION_LAW, retirementWriting?: RetirementWritingAuthority, professionContext?: ProfessionValidationContext, rivalTermination = false, rivalShelving = false, rivalCostCutting = false, rivalFacilityDisposal = false, foundingFunding?: FoundingFundingContext, era: P15BEra = NO_P15B_ERA): SaveFileV25 {
  if (!isRecord(save)) throw new Error('validateSaveV25: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 25) throw new Error('validateSaveV25: expected version 25');
  const raw = v14Record(checkEnvelope(save, 'validateSaveV25'), 'state');
  const operationsRaw = raw.operations;
  if (!isRecord(operationsRaw)) throw new Error('validateSaveV25: operations root missing');
  const strippedWorkflows = v25StrippedWorkflows(operationsRaw, 'state.operations', true);
  // EVERY managed operations root, not just the player's: a rival business runs
  // the same workflow shape through the same shared allocator, so the V25 lift
  // wrote both leaves there too and the frozen V24 chain must not see either.
  const hollywoodRaw = raw.hollywood;
  let strippedHollywood = hollywoodRaw;
  if (isRecord(hollywoodRaw) && Array.isArray(hollywoodRaw.businesses)) {
    strippedHollywood = {
      ...hollywoodRaw,
      businesses: hollywoodRaw.businesses.map((business, index) => {
        if (!isRecord(business) || !isRecord(business.operations)) return business;
        const label = `state.hollywood.businesses[${String(index)}].operations`;
        return { ...business, operations: { ...business.operations, workflows: v25StrippedWorkflows(business.operations, label, false) } };
      }),
    };
  }
  const eventsRaw = raw.studioEvents;
  let strippedEvents = eventsRaw;
  if (isRecord(eventsRaw) && Array.isArray(eventsRaw.rows)) {
    const keptRows: unknown[] = [];
    for (let i = 0; i < eventsRaw.rows.length; i++) {
      const row = eventsRaw.rows[i];
      if (isRecord(row) && (SETUP_EVENT_KINDS as readonly unknown[]).includes(row.kind)) {
        v25SetupEventRow(row, `state.studioEvents.rows[${String(i)}]`);
        continue;
      }
      keptRows.push(row);
    }
    strippedEvents = { ...eventsRaw, rows: keptRows };
  }
  try {
    validateSaveV24WithPolicy({
      saveVersion: 24,
      seed: save.seed,
      state: {
        ...raw,
        operations: { ...operationsRaw, workflows: strippedWorkflows },
        hollywood: strippedHollywood,
        studioEvents: strippedEvents,
      },
      broadcastCache: save.broadcastCache,
    }, policy, terminationLaw, retirementWriting, professionContext, rivalTermination, rivalShelving, rivalCostCutting, rivalFacilityDisposal, foundingFunding, era);
  } catch (error) {
    throw new Error(`validateSaveV25: frozen V24 state is invalid — ${(error as Error).message}`);
  }
  const typed = save as SaveFileV25;
  // The MEANING of a setup plan — its bindings, bounds, week order, re-derivable
  // route provenance and un-recycled prior work — has ONE owner, and a file gets
  // the same law a live state does.
  const violations = validateProductionSetup(typed.state as unknown as GameState);
  if (violations.length > 0) throw new Error(`validateSaveV25: ${violations[0]}`);
  return typed;
}

/**
 * Governed V24→V25: every legacy workflow is lifted with NO setup plan and
 * revision zero. Nothing is invented — a production that never reviewed a recipe
 * never had one — and every other root is byte-identical.
 */
export function convertV24ToV25(save: SaveFileV24): SaveFileV25 {
  const validated = validateSaveV24(save);
  const oldState = JSON.parse(JSON.stringify(validated.state)) as GameStateV24;
  const lift = (operations: GameStateV24['operations']): GameStateV24['operations'] => ({
    ...operations,
    workflows: operations.workflows.map((workflow) => ({
      ...workflow,
      setup: null as ProductionSetupRecord | null,
      planRevision: 0,
    })),
  });
  const state: GameStateV25 = {
    ...oldState,
    operations: lift(oldState.operations),
    hollywood: oldState.hollywood === null ? null : {
      ...oldState.hollywood,
      businesses: oldState.hollywood.businesses.map((business) => ({ ...business, operations: lift(business.operations) })),
    },
  };
  return validateSaveV25({ saveVersion: 25, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

/**
 * The entry point accepts a PARSED envelope as well as a narrowed `SaveFile`:
 * every path below validates the whole envelope structurally before returning,
 * so nothing here is trusted on the strength of its declared type alone.
 */
export function migrateToV25(save: SaveFile | { saveVersion: number }): SaveFileV25 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV25(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV25(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV25(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV25(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV25(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV25(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV25(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV25(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV25(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV25(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV25(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV25(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV25(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV25(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV25(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) throw new Error('migrateToV25: cannot downgrade SaveFileV36 or discard the retirement extension');
  if (save.saveVersion === 35) throw new Error('migrateToV25: cannot downgrade SaveFileV35 or discard the cohort receipts');
  if (save.saveVersion === 34) throw new Error('migrateToV25: cannot downgrade SaveFileV34 or discard the career lifecycle root');
  if (save.saveVersion === 33) throw new Error('migrateToV25: cannot downgrade SaveFileV33 or discard the talent provenance root');
  if (save.saveVersion === 32) throw new Error('migrateToV25: cannot downgrade SaveFileV32 or discard the waived-promise link');
  if (save.saveVersion === 31) throw new Error('migrateToV25: cannot downgrade SaveFileV31 or discard the relationship record');
  if (save.saveVersion === 30) throw new Error('migrateToV25: cannot downgrade SaveFileV30 or discard the promise predicate');
  if (save.saveVersion === 29) throw new Error('migrateToV25: cannot downgrade SaveFileV29 or discard the promise record');
  if (save.saveVersion === 28) throw new Error('migrateToV25: cannot downgrade SaveFileV28 or discard the talent market');
  if (save.saveVersion === 27) throw new Error('migrateToV25: cannot downgrade SaveFileV27 or discard rival research');
  if (save.saveVersion === 26) throw new Error('migrateToV25: cannot downgrade SaveFileV26 or discard installation cancellations');
  if (save.saveVersion === 25) return validateSaveV25(save);
  return convertV24ToV25(migrateToV24(save as SaveFile));
}

// ── Installation cancellation — SaveFileV26 (P13B-S6) ────────────────────────

const CANCELLATION_RECEIPT_KEYS = ["projectId", "week", "components", "refund", "restorationProjectId"] as const;
const CANCELLATION_COMPONENT_KEYS = ["label", "cost", "weeks", "status", "paid", "refunded"] as const;
const CANCELLATION_COMPONENT_STATUSES = ["completed", "inProgress", "unstarted"] as const;

/**
 * The receipt's SHAPE. Its MEANING — that it reconciles with the capital row it
 * refunds, with the single refund row it wrote and with the restoration its own
 * site work made necessary — has ONE owner, `validateInstallationCancellation`,
 * and a file gets exactly the law a live state does.
 */
function v26Receipt(value: unknown, label: string): void {
  if (!isRecord(value)) throw new Error(`validateSaveV26: ${label} is not a plain object`);
  v12ExactKeys(value, [...CANCELLATION_RECEIPT_KEYS], label);
  v25NonEmptyString(value.projectId, `${label}.projectId`);
  v25Integer(value.week, `${label}.week`);
  v25Integer(value.refund, `${label}.refund`);
  v25NullableString(value.restorationProjectId, `${label}.restorationProjectId`);
  if (!Array.isArray(value.components) || value.components.length === 0) {
    throw new Error(`validateSaveV26: ${label}.components must be a non-empty array`);
  }
  for (let i = 0; i < value.components.length; i++) {
    const rowLabel = `${label}.components[${String(i)}]`;
    const row = value.components[i];
    if (!isRecord(row)) throw new Error(`validateSaveV26: ${rowLabel} is not a plain object`);
    v12ExactKeys(row, [...CANCELLATION_COMPONENT_KEYS], rowLabel);
    v25NonEmptyString(row.label, `${rowLabel}.label`);
    v25Integer(row.cost, `${rowLabel}.cost`);
    v25Integer(row.weeks, `${rowLabel}.weeks`);
    v25Integer(row.paid, `${rowLabel}.paid`);
    v25Integer(row.refunded, `${rowLabel}.refunded`);
    if (!(CANCELLATION_COMPONENT_STATUSES as readonly unknown[]).includes(row.status)) {
      throw new Error(`validateSaveV26: ${rowLabel}.status is not a known component status`);
    }
  }
}

/**
 * The placement root's facilities with the V26 leaf validated and removed. The
 * leaf is REQUIRED at this version, exactly as `bindings` is at V14 and `setup` is
 * at V25: a V26 file without it is a file the migrator never wrote.
 */
function v26StrippedFacilities(placement: Record<string, unknown>, label: string): Record<string, unknown>[] {
  const facilities = placement.facilities;
  if (!Array.isArray(facilities)) throw new Error(`validateSaveV26: ${label}.facilities is not an array`);
  return facilities.map((facility, index) => {
    const rowLabel = `${label}.facilities[${String(index)}]`;
    if (!isRecord(facility)) throw new Error(`validateSaveV26: ${rowLabel} is not a plain object`);
    if (!Object.hasOwn(facility, "cancellation")) throw new Error(`validateSaveV26: ${rowLabel}.cancellation is missing`);
    const { cancellation, ...frozen } = facility;
    // The shared V25 primitives carry their own prefix; a V26-only leaf must not
    // report itself as a V25 failure.
    if (cancellation !== null) {
      try {
        v26Receipt(cancellation, `${rowLabel}.cancellation`);
      } catch (error) {
        throw new Error((error as Error).message.replace(/^validateSaveV25: /, 'validateSaveV26: '));
      }
    }
    return frozen;
  });
}

/** The technology root's adoptions with the V26 leaf validated and removed. */
function v26StrippedAdoptions(technology: Record<string, unknown>, label: string): Record<string, unknown>[] {
  const adoptions = technology.adoptions;
  if (!Array.isArray(adoptions)) throw new Error(`validateSaveV26: ${label}.adoptions is not an array`);
  return adoptions.map((adoption, index) => {
    const rowLabel = `${label}.adoptions[${String(index)}]`;
    if (!isRecord(adoption)) throw new Error(`validateSaveV26: ${rowLabel} is not a plain object`);
    if (!Object.hasOwn(adoption, "cancelledWeek")) throw new Error(`validateSaveV26: ${rowLabel}.cancelledWeek is missing`);
    const { cancelledWeek, ...frozen } = adoption;
    try {
      v25NullableInteger(cancelledWeek, `${rowLabel}.cancelledWeek`);
    } catch (error) {
      throw new Error((error as Error).message.replace(/^validateSaveV25: /, 'validateSaveV26: '));
    }
    return frozen;
  });
}

/**
 * V26 validates its OWN two widened leaves, then hands the frozen V25 shape exactly
 * what V25 knows: the placement record without `cancellation` and the adoption row
 * without `cancelledWeek`. The two facts a strip CANNOT remove — the third
 * `PlacementStatus` value and the `constructionRefund` ledger row — travel down the
 * chain under the V26 policy instead, so the frozen laws judge the real records
 * while every frozen POLICY keeps the two-value placement law it shipped with.
 */
export function validateSaveV26(save: unknown): SaveFileV26 {
  return validateSaveV26WithPolicy(save, 'cancellation-v26');
}

/** See `validateSaveV25WithPolicy`: the V27 chain threads its own policy down. */
function validateSaveV26WithPolicy(save: unknown, policy: 'cancellation-v26' | 'research-v27' | 'loans-p15b' | 'rights-p16' | 'tv-p18', terminationLaw: TerminationLaw = PRE_V28_TERMINATION_LAW, retirementWriting?: RetirementWritingAuthority, professionContext?: ProfessionValidationContext, rivalTermination = false, rivalShelving = false, rivalCostCutting = false, rivalFacilityDisposal = false, foundingFunding?: FoundingFundingContext, era: P15BEra = NO_P15B_ERA): SaveFileV26 {
  if (!isRecord(save)) throw new Error('validateSaveV26: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 26) throw new Error('validateSaveV26: expected version 26');
  const raw = v14Record(checkEnvelope(save, 'validateSaveV26'), 'state');
  const placementRaw = raw.placement;
  if (!isRecord(placementRaw)) throw new Error('validateSaveV26: placement root missing');
  const technologyRaw = raw.technology;
  if (!isRecord(technologyRaw)) throw new Error('validateSaveV26: technology root missing');
  const strippedFacilities = v26StrippedFacilities(placementRaw, 'state.placement');
  const strippedAdoptions = v26StrippedAdoptions(technologyRaw, 'state.technology');
  try {
    validateSaveV25WithPolicy({
      saveVersion: 25,
      seed: save.seed,
      state: {
        ...raw,
        placement: { ...placementRaw, facilities: strippedFacilities },
        technology: { ...technologyRaw, adoptions: strippedAdoptions },
      },
      broadcastCache: save.broadcastCache,
    }, policy, terminationLaw, retirementWriting, professionContext, rivalTermination, rivalShelving, rivalCostCutting, rivalFacilityDisposal, foundingFunding, era);
  } catch (error) {
    throw new Error(`validateSaveV26: frozen V25 state is invalid — ${(error as Error).message}`);
  }
  const typed = save as SaveFileV26;
  const violations = validateInstallationCancellation(typed.state as unknown as GameState);
  if (violations.length > 0) throw new Error(`validateSaveV26: ${violations[0]}`);
  return typed;
}

/**
 * Governed V25→V26: every placement is lifted with NO cancellation receipt and
 * every adoption with NO cancelled week. Nothing is invented — a campaign written
 * before cancellation existed cancelled nothing, and no refund row is reconstructed
 * from its history — and every other root is byte-identical.
 */
export function convertV25ToV26(save: SaveFileV25): SaveFileV26 {
  const validated = validateSaveV25(save);
  const oldState = JSON.parse(JSON.stringify(validated.state)) as GameStateV25;
  const state: GameStateV26 = {
    ...oldState,
    placement: {
      ...oldState.placement,
      facilities: oldState.placement.facilities.map((facility) => ({ ...facility, cancellation: null as CancellationReceipt | null })),
    },
    technology: {
      ...oldState.technology,
      adoptions: oldState.technology.adoptions.map((adoption) => ({ ...adoption, cancelledWeek: null as number | null })),
    },
  };
  return validateSaveV26({ saveVersion: 26, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

/**
 * The entry point accepts a PARSED envelope as well as a narrowed `SaveFile`:
 * every path below validates the whole envelope structurally before returning,
 * so nothing here is trusted on the strength of its declared type alone.
 */
export function migrateToV26(save: SaveFile | { saveVersion: number }): SaveFileV26 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV26(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV26(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV26(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV26(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV26(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV26(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV26(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV26(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV26(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV26(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV26(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV26(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV26(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV26(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV26(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) return migrateToV26(convertV35ToV34(convertV36ToV35(save as SaveFileV36)));
  if (save.saveVersion === 35) return migrateToV26(convertV35ToV34(save as SaveFileV35));
  if (save.saveVersion === 34) return migrateToV26(convertV34ToV33(save as SaveFileV34));
  if (save.saveVersion === 33) return migrateToV26(convertV33ToV32(save as SaveFileV33));
  if (save.saveVersion === 32) return migrateToV26(convertV32ToV31(save as SaveFileV32));
  if (save.saveVersion === 31) return migrateToV26(convertV31ToV30(save as SaveFileV31));
  if (save.saveVersion === 30) return migrateToV26(convertV30ToV29(save as SaveFileV30));
  if (save.saveVersion === 29) return convertV27ToV26(convertV28ToV27(convertV29ToV28(save as SaveFileV29)));
  if (save.saveVersion === 28) return convertV27ToV26(convertV28ToV27(save as SaveFileV28));
  if (save.saveVersion === 27) return convertV27ToV26(save as SaveFileV27);
  if (save.saveVersion === 26) return validateSaveV26(save);
  return convertV25ToV26(migrateToV25(save as SaveFile));
}

// ── Rival research — SaveFileV27 (P13B-S8) ───────────────────────────────────

/**
 * The industry root as every version BEFORE V27 knows it: ten movement kinds per
 * rival finance period and six receipt kinds. A root that actually carries V27
 * authority — a non-zero research movement in any period, or any one of the five
 * rival research receipts — is REFUSED rather than flattened, exactly as
 * `projectPlacementPreV26` refuses a cancelled placement: an envelope that
 * quietly dropped a rival's Laboratory, its seats or its research spending would
 * misreport a studio that researched as one that never did.
 */
export function projectHollywoodPreV27(hollywood: HollywoodState | null): HollywoodState | null {
  if (hollywood === null) return null;
  for (const receipt of hollywood.receipts) {
    if ((RIVAL_RESEARCH_RECEIPT_KINDS as readonly string[]).includes(receipt.kind)) {
      throw new Error(`frozen save projection cannot discard authoritative V27 rival research state on receipt ${receipt.eventId}`);
    }
    if (receipt.kind === 'screenplayShelved') {
      throw new Error(`frozen save projection cannot discard authoritative V43 screenplay shelving on receipt ${receipt.eventId}`);
    }
  }
  return {
    ...hollywood,
    businesses: hollywood.businesses.map((business) => ({
      ...business,
      account: {
        ...business.account,
        periods: business.account.periods.map((period) => {
          const { researchSpend, researchCapacity, technologyRestoration, technologyRefund, ...frozen } = period.movements;
          if (researchSpend !== 0 || researchCapacity !== 0 || technologyRestoration !== 0 || technologyRefund !== 0) {
            throw new Error(`frozen save projection cannot discard authoritative V27 research finance for ${business.studioId}`);
          }
          return { ...period, movements: frozen as RivalFinancePeriod['movements'] };
        }),
      },
    })),
  };
}

/** Every rival finance period carries all four V27 movement keys — REQUIRED at this version. */
function v27Movements(raw: Record<string, unknown>): void {
  const hollywood = raw.hollywood;
  if (hollywood === null || hollywood === undefined) return;
  if (!isRecord(hollywood)) throw new Error('validateSaveV27: state.hollywood is not a plain object');
  const businesses = hollywood.businesses;
  if (!Array.isArray(businesses)) throw new Error('validateSaveV27: state.hollywood.businesses is not an array');
  for (let i = 0; i < businesses.length; i++) {
    const business = businesses[i];
    if (!isRecord(business)) throw new Error(`validateSaveV27: state.hollywood.businesses[${String(i)}] is not a plain object`);
    const account = business.account;
    if (!isRecord(account) || !Array.isArray(account.periods)) throw new Error(`validateSaveV27: state.hollywood.businesses[${String(i)}].account.periods is not an array`);
    for (let j = 0; j < account.periods.length; j++) {
      const label = `state.hollywood.businesses[${String(i)}].account.periods[${String(j)}]`;
      const period = account.periods[j];
      if (!isRecord(period) || !isRecord(period.movements)) throw new Error(`validateSaveV27: ${label}.movements is not a plain object`);
      for (const kind of RIVAL_RESEARCH_MONEY_KINDS) {
        if (!Object.hasOwn(period.movements, kind)) throw new Error(`validateSaveV27: ${label}.movements.${kind} is missing`);
        const value = (period.movements as Record<string, unknown>)[kind];
        if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`validateSaveV27: ${label}.movements.${kind} must be a finite number`);
      }
    }
  }
}

/**
 * V27 validates its OWN widened leaf — the four research movement keys on every
 * rival finance period — and then hands the WHOLE state down under the V27
 * policy. The two V27 facts cannot be stripped: a research movement removed from
 * a period would unbalance the very opening/closing reconciliation the shared law
 * checks, and a removed receipt would orphan the Laboratory it proves. They
 * travel down under the policy instead — exactly the device V26 used for the
 * third placement status and the refund ledger row — so the frozen laws judge the
 * real records while every frozen POLICY keeps the ten-kind record it shipped with.
 */
export function validateSaveV27(save: unknown): SaveFileV27 {
  return validateSaveV27WithLaw(save, PRE_V28_TERMINATION_LAW);
}

/** P14A.1/R4: V28 reads the same frozen V27 state under ITS OWN era's
 * termination law. Everything else about the chain is unchanged. */
function validateSaveV27WithLaw(save: unknown, terminationLaw: TerminationLaw, retirementWriting?: RetirementWritingAuthority, professionContext?: ProfessionValidationContext, rivalTermination = false, rivalShelving = false, rivalCostCutting = false, rivalFacilityDisposal = false, foundingFunding?: FoundingFundingContext, era: P15BEra = NO_P15B_ERA): SaveFileV27 {
  if (!isRecord(save)) throw new Error('validateSaveV27: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 27) throw new Error('validateSaveV27: expected version 27');
  const raw = v14Record(checkEnvelope(save, 'validateSaveV27'), 'state');
  v27Movements(raw);
  try {
    validateSaveV26WithPolicy({ saveVersion: 26, seed: save.seed, state: raw, broadcastCache: save.broadcastCache }, era.television === true ? 'tv-p18' : era.rights ? 'rights-p16' : era.studioLoans ? 'loans-p15b' : 'research-v27', terminationLaw, retirementWriting, professionContext, rivalTermination, rivalShelving, rivalCostCutting, rivalFacilityDisposal, foundingFunding, era);
  } catch (error) {
    throw new Error(`validateSaveV27: frozen V26 state is invalid — ${(error as Error).message}`);
  }
  return save as SaveFileV27;
}

/**
 * Governed V26→V27: every rival finance period is lifted with the four research
 * movement kinds at zero. Nothing is invented — a campaign written before rival
 * research existed researched nothing, built no Laboratory and hired no Scientist
 * — and every other root is byte-identical.
 */
export function convertV26ToV27(save: SaveFileV26): SaveFileV27 {
  const validated = validateSaveV26(save);
  const oldState = JSON.parse(JSON.stringify(validated.state)) as GameStateV26;
  const state: GameStateV27 = {
    ...oldState,
    hollywood: oldState.hollywood === null ? null : {
      ...oldState.hollywood,
      businesses: oldState.hollywood.businesses.map((business) => ({
        ...business,
        account: {
          ...business.account,
          periods: business.account.periods.map((period) => ({
            ...period,
            movements: { ...period.movements, researchSpend: 0, researchCapacity: 0, technologyRestoration: 0, technologyRefund: 0 },
          })),
        },
      })),
    },
  };
  return validateSaveV27({ saveVersion: 27, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

/**
 * Governed V27→V26, and the ONE downgrade this version allows: lossless exactly
 * when the campaign holds no rival research fact at all. `projectHollywoodPreV27`
 * refuses anything else.
 */
export function convertV27ToV26(save: SaveFileV27): SaveFileV26 {
  const validated = validateSaveV27(save);
  const oldState = JSON.parse(JSON.stringify(validated.state)) as GameStateV27;
  let hollywood: HollywoodState | null;
  try {
    hollywood = projectHollywoodPreV27(oldState.hollywood);
  } catch (error) {
    throw new Error(`migrateToV26: cannot downgrade SaveFileV27 or discard rival research — ${(error as Error).message}`);
  }
  const state: GameStateV26 = { ...oldState, hollywood };
  return validateSaveV26({ saveVersion: 26, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

/**
 * The entry point accepts a PARSED envelope as well as a narrowed `SaveFile`:
 * every path below validates the whole envelope structurally before returning,
 * so nothing here is trusted on the strength of its declared type alone.
 */
export function migrateToV27(save: SaveFile | { saveVersion: number }): SaveFileV27 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV27(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV27(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV27(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV27(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV27(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV27(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV27(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV27(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV27(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV27(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV27(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV27(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV27(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV27(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV27(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) return migrateToV27(convertV35ToV34(convertV36ToV35(save as SaveFileV36)));
  if (save.saveVersion === 35) return migrateToV27(convertV35ToV34(save as SaveFileV35));
  if (save.saveVersion === 34) return migrateToV27(convertV34ToV33(save as SaveFileV34));
  if (save.saveVersion === 33) return migrateToV27(convertV33ToV32(save as SaveFileV33));
  if (save.saveVersion === 32) return migrateToV27(convertV32ToV31(save as SaveFileV32));
  if (save.saveVersion === 31) return migrateToV27(convertV31ToV30(save as SaveFileV31));
  if (save.saveVersion === 30) return migrateToV27(convertV30ToV29(save as SaveFileV30));
  if (save.saveVersion === 29) return convertV28ToV27(convertV29ToV28(save as SaveFileV29));
  if (save.saveVersion === 28) return convertV28ToV27(save as SaveFileV28);
  if (save.saveVersion === 27) return validateSaveV27(save);
  return convertV26ToV27(migrateToV26(save as SaveFile));
}

// ── The contested talent market — SaveFileV28 (P14A.1) ───────────────────────

/**
 * V28 validates its OWN new root and then hands the frozen V27 chain exactly what
 * V27 knows: the state with `talentMarket` STRIPPED. An older validator is never
 * taught a newer root and never silently tolerates one — the same device V23 used
 * for the physical-plan root.
 */
export function validateSaveV28(save: unknown): SaveFileV28 {
  return validateSaveV28WithWriting(save);
}

function validateSaveV28WithWriting(save: unknown, retirementWriting?: RetirementWritingAuthority, professionContext?: ProfessionValidationContext, rivalTermination = false, rivalShelving = false, rivalCostCutting = false, rivalFacilityDisposal = false, foundingFunding?: FoundingFundingContext, era: P15BEra = NO_P15B_ERA): SaveFileV28 {
  if (!isRecord(save)) throw new Error('validateSaveV28: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 28) throw new Error('validateSaveV28: expected version 28');
  const raw = v14Record(checkEnvelope(save, 'validateSaveV28'), 'state');
  if (!Object.hasOwn(raw, 'talentMarket')) throw new Error('validateSaveV28: talentMarket root missing');
  validateTalentMarketRoot(raw.talentMarket, raw);
  const { talentMarket: _talentMarket, ...legacy } = raw;
  try {
    validateSaveV27WithLaw({ saveVersion: 27, seed: save.seed, state: legacy, broadcastCache: save.broadcastCache }, talentMarketTerminationLaw(raw.talentMarket), retirementWriting, professionContext, rivalTermination, rivalShelving, rivalCostCutting, rivalFacilityDisposal, foundingFunding, era);
  } catch (error) {
    throw new Error(`validateSaveV28: frozen V27 state is invalid — ${(error as Error).message}`);
  }
  return save as SaveFileV28;
}

/**
 * Governed V27→V28: the market itself opens EMPTY. A save written before the
 * market existed held no contested expiry, so NO case is fabricated — not even for a
 * subject that is already inside its renewal window at the migration week. That
 * subject is DISCOVERED by the next live tick's discovery step, one week after
 * load, because discovery is a tick-time mechanism and R22 forbids fabricated
 * pre-P14 facts. Every other root is byte-identical.
 *
 * R4 is the ONE thing this lift records: the terminations this campaign already
 * paid for under the older era's 50% law, with the amount ACTUALLY charged, so
 * the V28 reader reconciles them against what was paid instead of back-charging
 * today's cap law. No money moves.
 */
export function convertV27ToV28(save: SaveFileV27): SaveFileV28 {
  const validated = validateSaveV27(save);
  const oldState = JSON.parse(JSON.stringify(validated.state)) as GameStateV27;
  const state: GameStateV28 = {
    ...oldState,
    // FROZEN (P14C.2b): the V28 literal, never the live opener.
    talentMarket: { cases: [], proposals: [], receipts: [], legacyTerminations: projectLegacyTerminations(oldState), representation: null },
  };
  return validateSaveV28({ saveVersion: 28, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

/**
 * Governed V28→V27, and the ONE downgrade this version allows: lossless exactly
 * when the campaign holds no market fact at all. `projectTalentMarketPreV28`
 * refuses anything else — and it is asked BEFORE the envelope is validated, so a
 * root that really carries a case is refused as a DOWNGRADE, never as a shape
 * complaint about a record the older version has no schema for.
 */
export function convertV28ToV27(save: SaveFileV28): SaveFileV27 {
  const rawState = isRecord(save) ? (save as Record<string, unknown>).state : undefined;
  try {
    projectTalentMarketPreV28(isRecord(rawState) ? rawState.talentMarket : undefined);
  } catch (error) {
    throw new Error(`migrateToV27: cannot downgrade SaveFileV28 or discard the talent market — ${(error as Error).message}`);
  }
  const validated = validateSaveV28(save);
  const oldState = JSON.parse(JSON.stringify(validated.state)) as GameStateV28;
  const { talentMarket: _talentMarket, ...frozen } = oldState;
  const state = frozen as GameStateV27;
  return validateSaveV27({ saveVersion: 27, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

/**
 * The entry point accepts a PARSED envelope as well as a narrowed `SaveFile`:
 * every path below validates the whole envelope structurally before returning,
 * so nothing here is trusted on the strength of its declared type alone.
 */
export function migrateToV28(save: SaveFile | { saveVersion: number }): SaveFileV28 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV28(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV28(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV28(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV28(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV28(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV28(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV28(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV28(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV28(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV28(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV28(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV28(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV28(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV28(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV28(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) return migrateToV28(convertV35ToV34(convertV36ToV35(save as SaveFileV36)));
  if (save.saveVersion === 35) return migrateToV28(convertV35ToV34(save as SaveFileV35));
  if (save.saveVersion === 34) return migrateToV28(convertV34ToV33(save as SaveFileV34));
  if (save.saveVersion === 33) return migrateToV28(convertV33ToV32(save as SaveFileV33));
  if (save.saveVersion === 32) return migrateToV28(convertV32ToV31(save as SaveFileV32));
  if (save.saveVersion === 31) return migrateToV28(convertV31ToV30(save as SaveFileV31));
  if (save.saveVersion === 30) return migrateToV28(convertV30ToV29(save as SaveFileV30));
  if (save.saveVersion === 29) return convertV29ToV28(save as SaveFileV29);
  if (save.saveVersion === 28) return validateSaveV28(save);
  return convertV27ToV28(migrateToV27(save as SaveFile));
}

// ── The first kept promise — SaveFileV29 (P14B.1) ────────────────────────────

/** The V29 state with its two new roots and the widened proposal leaf REMOVED —
 * exactly what V28 knows. An older validator is never taught a newer root and
 * never silently tolerates one, the device V23 and V28 both used. */
function stripV29Roots(raw: Record<string, unknown>): Record<string, unknown> {
  const { firstTakes: _firstTakes, promises: _promises, ...legacy } = raw;
  const market = legacy.talentMarket;
  if (!isRecord(market) || !Array.isArray(market.proposals)) return legacy;
  return {
    ...legacy,
    talentMarket: {
      ...market,
      proposals: market.proposals.map((row) => {
        if (!isRecord(row)) return row;
        const { promises: _attached, ...rest } = row;
        return rest;
      }),
    },
  };
}

/**
 * V29 validates its OWN two roots and the widened proposal leaf, then hands the
 * frozen V28 chain exactly what V28 knows.
 */
export function validateSaveV29(save: unknown): SaveFileV29 {
  if (!isRecord(save)) throw new Error('validateSaveV29: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 29) throw new Error('validateSaveV29: expected version 29');
  const raw = v14Record(checkEnvelope(save, 'validateSaveV29'), 'state');
  if (!Object.hasOwn(raw, 'firstTakes')) throw new Error('validateSaveV29: firstTakes root missing');
  if (!Object.hasOwn(raw, 'promises')) throw new Error('validateSaveV29: promises root missing');
  validatePromiseRoots(raw);
  try {
    validateSaveV28({ saveVersion: 28, seed: save.seed, state: stripV29Roots(raw), broadcastCache: save.broadcastCache });
  } catch (error) {
    throw new Error(`validateSaveV29: frozen V28 state is invalid — ${(error as Error).message}`);
  }
  return save as SaveFileV29;
}

/**
 * Governed V28→V29: BOTH new roots open EMPTY and every stored proposal gains
 * `promises: []`. Nothing is invented and NOTHING IS RECOMPUTED — a campaign
 * written before promises existed made none and filmed no recorded first take,
 * and a proposal's existing `digest` is carried UNCHANGED (the widened six-tuple
 * applies only to proposals drawn after B.1 lands, which is exactly what the
 * no-promise digest preserves byte-for-byte). Q3: count-only, no behavioral
 * backfill — no pre-boundary trust history is reconstructed.
 */
export function convertV28ToV29(save: SaveFileV28): SaveFileV29 {
  const validated = validateSaveV28(save);
  const oldState = JSON.parse(JSON.stringify(validated.state)) as GameStateV28;
  const state: GameStateV29 = {
    ...oldState,
    talentMarket: {
      ...oldState.talentMarket,
      proposals: oldState.talentMarket.proposals.map((proposal) => ({ ...proposal, promises: [] })),
    },
    firstTakes: [],
    promises: [],
  };
  return validateSaveV29({ saveVersion: 29, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

/**
 * Governed V29→V28, and the ONE downgrade this version allows: lossless exactly
 * when the campaign holds no first take, no promise and no promised proposal.
 * `projectPromisesPreV29` refuses anything else — asked BEFORE the envelope is
 * validated, so a world that really filmed a promised picture is refused as a
 * DOWNGRADE, never as a shape complaint about a record V28 has no schema for.
 */
export function convertV29ToV28(save: SaveFileV29): SaveFileV28 {
  const rawState = isRecord(save) ? (save as Record<string, unknown>).state : undefined;
  try {
    projectPromisesPreV29(rawState);
  } catch (error) {
    throw new Error(`migrateToV28: cannot downgrade SaveFileV29 or discard the promise record — ${(error as Error).message}`);
  }
  const validated = validateSaveV29(save);
  const oldState = JSON.parse(JSON.stringify(validated.state)) as Record<string, unknown>;
  const state = stripV29Roots(oldState) as unknown as GameStateV28;
  return validateSaveV28({ saveVersion: 28, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

/**
 * The entry point accepts a PARSED envelope as well as a narrowed `SaveFile`:
 * every path below validates the whole envelope structurally before returning,
 * so nothing here is trusted on the strength of its declared type alone.
 */
export function migrateToV29(save: SaveFile | { saveVersion: number }): SaveFileV29 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV29(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV29(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV29(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV29(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV29(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV29(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV29(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV29(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV29(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV29(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV29(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV29(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV29(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV29(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV29(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) return migrateToV29(convertV35ToV34(convertV36ToV35(save as SaveFileV36)));
  if (save.saveVersion === 35) return migrateToV29(convertV35ToV34(save as SaveFileV35));
  if (save.saveVersion === 34) return migrateToV29(convertV34ToV33(save as SaveFileV34));
  if (save.saveVersion === 33) return migrateToV29(convertV33ToV32(save as SaveFileV33));
  if (save.saveVersion === 32) return migrateToV29(convertV32ToV31(save as SaveFileV32));
  if (save.saveVersion === 31) return convertV30ToV29(convertV31ToV30(save as SaveFileV31));
  if (save.saveVersion === 30) return convertV30ToV29(save as SaveFileV30);
  if (save.saveVersion === 29) return validateSaveV29(save);
  return convertV28ToV29(migrateToV28(save as SaveFile));
}

// ── Explicit seat-class predicates — additive SaveFileV30 (P14B.4) ──────────

/** Validate the actual V30 roots, then the genuine shared frozen lower state.
 * Never erase a tag to make a new promise masquerade as a V29 record. */
export function validateSaveV30(save: unknown): SaveFileV30 {
  return validateSaveV30WithWriting(save);
}

function validateSaveV30WithWriting(save: unknown, retirementWriting?: RetirementWritingAuthority, professionContext?: ProfessionValidationContext, directingPromises: false | 39 | 40 = false, rivalTermination = false, rivalShelving = false, rivalCostCutting = false, rivalFacilityDisposal = false, foundingFunding?: FoundingFundingContext, era: P15BEra = NO_P15B_ERA): SaveFileV30 {
  if (!isRecord(save)) throw new Error('validateSaveV30: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 30) throw new Error('validateSaveV30: expected version 30');
  const raw = v14Record(checkEnvelope(save, 'validateSaveV30'), 'state');
  if (!Object.hasOwn(raw, 'firstTakes')) throw new Error('validateSaveV30: firstTakes root missing');
  if (!Object.hasOwn(raw, 'promises')) throw new Error('validateSaveV30: promises root missing');
  if (directingPromises === 40) validatePromiseRootsV40(raw, era.rights ? era.absorptions : undefined, era.carriedProduction, era.absorbedPromises);
  else if (directingPromises === 39) validatePromiseRootsV39(raw);
  else validatePromiseRootsV30(raw);
  try {
    validateSaveV28WithWriting({ saveVersion: 28, seed: save.seed, state: directingPromises === 40
      ? stripFirstTakeSubjects(stripV29Roots(raw)) : stripV29Roots(raw), broadcastCache: save.broadcastCache }, retirementWriting, professionContext, rivalTermination, rivalShelving, rivalCostCutting, rivalFacilityDisposal, foundingFunding, era);
  } catch (error) {
    throw new Error(`validateSaveV30: frozen V28 state is invalid — ${(error as Error).message}`);
  }
  return save as SaveFileV30;
}

/** No historical promise changes shape or meaning at this boundary. Validate
 * the frozen source BEFORE cloning; carry every root and receipt unchanged. */
export function convertV29ToV30(save: SaveFileV29): SaveFileV30 {
  const validated = validateSaveV29(save);
  return validateSaveV30({ ...clonePlainJson(validated), saveVersion: 30 });
}

/** Lossless only: a tagged predicate has no V29 representation. Legacy records
 * keep their exact shape, versions, evidence and material digests on return. */
export function convertV30ToV29(save: SaveFileV30): SaveFileV29 {
  const validated = validateSaveV30(save);
  if (validated.state.promises.some((promise) => Object.hasOwn(promise.predicate, 'kind'))) {
    throw new Error('migrateToV29: cannot downgrade SaveFileV30 or discard a tagged promise predicate');
  }
  return validateSaveV29({ ...clonePlainJson(validated), saveVersion: 29 });
}

/** The V30 boundary (P14B.4, record 600); since P14B.5 a frozen prior shape
 * reached from the live V31 by the ONE lossless-when-empty downgrade. */
export function migrateToV30(save: SaveFile | { saveVersion: number }): SaveFileV30 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV30(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV30(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV30(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV30(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV30(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV30(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV30(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV30(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV30(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV30(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV30(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV30(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV30(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV30(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV30(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) return migrateToV30(convertV35ToV34(convertV36ToV35(save as SaveFileV36)));
  if (save.saveVersion === 35) return migrateToV30(convertV35ToV34(save as SaveFileV35));
  if (save.saveVersion === 34) return migrateToV30(convertV34ToV33(save as SaveFileV34));
  if (save.saveVersion === 33) return migrateToV30(convertV33ToV32(save as SaveFileV33));
  if (save.saveVersion === 32) return migrateToV30(convertV32ToV31(save as SaveFileV32));
  if (save.saveVersion === 31) return convertV31ToV30(save as SaveFileV31);
  if (save.saveVersion === 30) return validateSaveV30(save);
  return convertV29ToV30(migrateToV29(save));
}

// ── The first shared-work bond — SaveFileV31 (P14B.5) ────────────────────────

/** The V31 state with its one new root REMOVED — exactly what V30 knows. An
 * older validator is never taught a newer root and never silently tolerates
 * one, the device V23, V28 and V29 all used. */
function stripV31Root(raw: Record<string, unknown>): Record<string, unknown> {
  const { relationships: _relationships, ...legacy } = raw;
  return legacy;
}

/**
 * V31 validates its OWN root (`validateRelationshipsRoot`: ordinal ids, the
 * canonical pair, people of this world, the recording interval, the counters,
 * the catalogues, the cap), then hands the frozen V30 chain exactly what V30
 * knows.
 */
export function validateSaveV31(save: unknown): SaveFileV31 {
  return validateSaveV31WithWriting(save);
}

function validateSaveV31WithWriting(save: unknown, retirementWriting?: RetirementWritingAuthority, professionContext?: ProfessionValidationContext, directingPromises: false | 39 | 40 = false, rivalTermination = false, rivalShelving = false, rivalCostCutting = false, rivalFacilityDisposal = false, foundingFunding?: FoundingFundingContext, era: P15BEra = NO_P15B_ERA): SaveFileV31 {
  if (!isRecord(save)) throw new Error('validateSaveV31: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 31) throw new Error('validateSaveV31: expected version 31');
  const raw = v14Record(checkEnvelope(save, 'validateSaveV31'), 'state');
  if (!Object.hasOwn(raw, 'relationships')) throw new Error('validateSaveV31: relationships root missing');
  validateRelationshipsRoot(raw);
  try {
    validateSaveV30WithWriting({ saveVersion: 30, seed: save.seed, state: stripV31Root(raw), broadcastCache: save.broadcastCache }, retirementWriting, professionContext, directingPromises, rivalTermination, rivalShelving, rivalCostCutting, rivalFacilityDisposal, foundingFunding, era);
  } catch (error) {
    throw new Error(`validateSaveV31: frozen V30 state is invalid — ${(error as Error).message}`);
  }
  return save as SaveFileV31;
}

/**
 * Governed V30→V31: the root opens EMPTY and NOTHING IS RECOMPUTED — a campaign
 * written before edges existed formed none (Q3, no behavioral backfill; OPEN 2
 * stays open: a later labelled reconstruction is its own migration step with
 * its own receipt, never a change here). Every other root is carried
 * byte-for-byte. Spread-preserving: the existing keys keep their order.
 */
export function convertV30ToV31(save: SaveFileV30): SaveFileV31 {
  const validated = validateSaveV30(save);
  // Insertion-order clone (the `convertV28ToV29` device), never the sorted one:
  // key order is the caller's and only the final serialization sorts it.
  const oldState = JSON.parse(JSON.stringify(validated.state)) as GameStateV30;
  const state: GameStateV31 = { ...oldState, relationships: [] };
  return validateSaveV31({ saveVersion: 31, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

/**
 * Governed V31→V30, and the ONE downgrade this version allows: lossless exactly
 * when the campaign holds no edge. `projectRelationshipsPreV31` refuses anything
 * else — asked BEFORE the envelope is validated, so a world that really formed a
 * bond is refused as a DOWNGRADE, never as a shape complaint about a record V30
 * has no schema for.
 */
export function convertV31ToV30(save: SaveFileV31): SaveFileV30 {
  const rawState = isRecord(save) ? (save as Record<string, unknown>).state : undefined;
  try {
    projectRelationshipsPreV31(rawState);
  } catch (error) {
    throw new Error(`migrateToV30: cannot downgrade SaveFileV31 or discard the relationship record — ${(error as Error).message}`);
  }
  const validated = validateSaveV31(save);
  const oldState = JSON.parse(JSON.stringify(validated.state)) as Record<string, unknown>;
  const state = stripV31Root(oldState) as unknown as GameStateV30;
  return validateSaveV30({ saveVersion: 30, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

/** The live load-to-play route (P14B.5): every prior envelope migrates to the
 * V31 boundary the live writer stamps. */
export function migrateToV31(save: SaveFile | { saveVersion: number }): SaveFileV31 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV31(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV31(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV31(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV31(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV31(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV31(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV31(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV31(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV31(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV31(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV31(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV31(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV31(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV31(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV31(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) return migrateToV31(convertV35ToV34(convertV36ToV35(save as SaveFileV36)));
  if (save.saveVersion === 35) return migrateToV31(convertV35ToV34(save as SaveFileV35));
  if (save.saveVersion === 34) return migrateToV31(convertV34ToV33(save as SaveFileV34));
  if (save.saveVersion === 33) return migrateToV31(convertV33ToV32(save as SaveFileV33));
  if (save.saveVersion === 32) return convertV32ToV31(save as SaveFileV32);
  if (save.saveVersion === 31) return validateSaveV31(save);
  return convertV30ToV31(migrateToV30(save));
}

// ── The waived-promise link — SaveFileV32 (P14B.7) ───────────────────────────
//
// The live boundary: `LIVE_SAVE_VERSION` is 32, `makeSave` stamps it, and
// `waivePromise` writes `supersededByPromiseId` onto the promise it waives.

/** The V32 promise row with its one new field REMOVED — exactly what V31 knows.
 * An older validator is never taught a newer field and never silently tolerates
 * one, the device `stripV31Root` uses for the root above. Spread-preserving, so
 * `promises` keeps its key position and each row its original key order. */
function stripV32Field(raw: Record<string, unknown>): Record<string, unknown> {
  const rows = Array.isArray(raw.promises) ? raw.promises : [];
  return {
    ...raw,
    promises: rows.map((row) => {
      if (!isRecord(row)) return row;
      const { supersededByPromiseId: _superseded, ...legacy } = row;
      return legacy;
    }),
  };
}

/**
 * V32 validates its OWN field (`validateWaivedPromiseLinks`: present on every row,
 * a promise id or null, naming another promise of this world on a row that really
 * settled WAIVED), then hands the frozen V31 chain exactly what V31 knows — the
 * `stripV31Root` device, one level down at the row instead of the root.
 */
export function validateSaveV32(save: unknown): SaveFileV32 {
  return validateSaveV32WithWriting(save);
}

function validateSaveV32WithWriting(save: unknown, retirementWriting?: RetirementWritingAuthority, professionContext?: ProfessionValidationContext, directingPromises: false | 39 | 40 = false, rivalTermination = false, rivalShelving = false, rivalCostCutting = false, rivalFacilityDisposal = false, foundingFunding?: FoundingFundingContext, era: P15BEra = NO_P15B_ERA): SaveFileV32 {
  if (!isRecord(save)) throw new Error('validateSaveV32: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 32) throw new Error('validateSaveV32: expected version 32');
  const raw = v14Record(checkEnvelope(save, 'validateSaveV32'), 'state');
  validateWaivedPromiseLinks(raw);
  try {
    validateSaveV31WithWriting({ saveVersion: 31, seed: save.seed, state: stripV32Field(raw), broadcastCache: save.broadcastCache }, retirementWriting, professionContext, directingPromises, rivalTermination, rivalShelving, rivalCostCutting, rivalFacilityDisposal, foundingFunding, era);
  } catch (error) {
    throw new Error(`validateSaveV32: frozen V31 state is invalid — ${(error as Error).message}`);
  }
  return save as SaveFileV32;
}

/**
 * Governed V31→V32: the field opens `null` on EVERY existing record and NOTHING
 * IS RECOMPUTED — a campaign written before waivers existed waived nothing (Q3,
 * no behavioral backfill; the V25→V26 `cancellation` precedent). Every other root
 * is carried byte-for-byte.
 */
export function convertV31ToV32(save: SaveFileV31): SaveFileV32 {
  const validated = validateSaveV31(save);
  // Insertion-order clone (the `convertV28ToV29` device), never the sorted one.
  const oldState = JSON.parse(JSON.stringify(validated.state)) as GameStateV31;
  const state: GameStateV32 = {
    ...oldState,
    promises: oldState.promises.map((promise) => ({ ...promise, supersededByPromiseId: null })),
  };
  return validateSaveV32({ saveVersion: 32, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

/**
 * Governed V32→V31, and the ONE downgrade this version allows: lossless exactly
 * when no promise names a substitute. `projectPromisesPreV32` REFUSES anything
 * else — asked BEFORE the envelope is validated, so a world that really waived a
 * promise is refused as a DOWNGRADE, never as a shape complaint about a field V31
 * has no schema for.
 */
export function convertV32ToV31(save: SaveFileV32): SaveFileV31 {
  const rawState = isRecord(save) ? (save as Record<string, unknown>).state : undefined;
  try {
    projectPromisesPreV32(rawState);
  } catch (error) {
    throw new Error(`migrateToV31: cannot downgrade SaveFileV32 or discard the waived-promise link — ${(error as Error).message}`);
  }
  if (!isRecord(rawState)) throw new Error('migrateToV31: SaveFileV32 carries no state');
  const oldState = JSON.parse(JSON.stringify(rawState)) as Record<string, unknown>;
  const state = stripV32Field(oldState) as unknown as GameStateV31;
  return validateSaveV31({ saveVersion: 31, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

/** The live load-to-play route (P14B.7): every prior envelope migrates to the
 * V32 boundary the live writer stamps. */
export function migrateToV32(save: SaveFile | { saveVersion: number }): SaveFileV32 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV32(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV32(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV32(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV32(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV32(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV32(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV32(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV32(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV32(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV32(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV32(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV32(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV32(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV32(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV32(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) return convertV33ToV32(convertV34ToV33(convertV35ToV34(convertV36ToV35(save as SaveFileV36))));
  if (save.saveVersion === 35) return convertV33ToV32(convertV34ToV33(convertV35ToV34(save as SaveFileV35)));
  if (save.saveVersion === 34) return convertV33ToV32(convertV34ToV33(save as SaveFileV34));
  if (save.saveVersion === 33) return convertV33ToV32(save as SaveFileV33);
  if (save.saveVersion === 32) return validateSaveV32(save);
  return convertV31ToV32(migrateToV31(save));
}

// ── The talent provenance root — SaveFileV33 (P14C.1) ────────────────────────
//
// The live boundary: `LIVE_SAVE_VERSION` is 33, `makeSave` stamps it, and every
// stored `Talent.age` is a CACHE of `ageAt(row, market.tick)` over this root. The
// validator below is what keeps that cache honest — record 762 §2's requirement
// that a cache in a save file be reconciled by something, which is the truth-loss
// class 759-C amendment 8 closed.

/** The V33 state with its one new root REMOVED — exactly what V32 knows. An older
 * validator is never taught a newer root and never silently tolerates one, the
 * device V23, V28, V29 and `stripV31Root` all used. Record 762 §11: the state
 * object is EXACT-KEYED at the V14 level (`v12ExactKeys(state, V14_STATE_KEYS, …)`
 * at `:4827` and `:4952`), so a V32 validator meeting `talentProvenance` refuses it
 * as an unknown key. That is what makes C.1 a save step. */
function stripV33Root(raw: Record<string, unknown>): Record<string, unknown> {
  const { talentProvenance: _talentProvenance, ...legacy } = raw;
  return legacy;
}

function v33Error(message: string): never {
  throw new Error(`validateSaveV33: ${message}`);
}

function v33Week(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    return v33Error(`${label} must be a whole week`);
  }
  return value;
}

function v33Age(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) v33Error(`${label} must be a finite age`);
  return value as number;
}

/** One provenance row, shape-checked and narrowed to the union. A row carries EXACTLY
 * the keys of its own kind: an `authored_exact_week` row holding `ageAtMigration` is a
 * row whose anchor could be read two ways, and `anchorOf` would silently prefer one. */
function v33Row(value: unknown, index: number): TalentProvenanceRow {
  if (!isRecord(value)) return v33Error(`talentProvenance.rows[${index}] must be an object`);
  const personId = value.personId;
  if (typeof personId !== 'string' || personId.length === 0) {
    return v33Error(`talentProvenance.rows[${index}].personId must be a non-empty string`);
  }
  const keys = Object.keys(value).sort().join(',');
  if (value.kind === 'legacy_age_anchor') {
    if (keys !== 'ageAtMigration,kind,migrationWeek,personId') {
      return v33Error(`talentProvenance row for ${personId} is not the exact legacy_age_anchor shape`);
    }
    return {
      personId, kind: 'legacy_age_anchor',
      ageAtMigration: v33Age(value.ageAtMigration, `talentProvenance row for ${personId}: ageAtMigration`),
      migrationWeek: v33Week(value.migrationWeek, `talentProvenance row for ${personId}: migrationWeek`),
    };
  }
  if (value.kind === 'authored_exact_week') {
    if (keys !== 'ageAtEntry,entryWeek,kind,personId') {
      return v33Error(`talentProvenance row for ${personId} is not the exact authored_exact_week shape`);
    }
    return {
      personId, kind: 'authored_exact_week',
      ageAtEntry: v33Age(value.ageAtEntry, `talentProvenance row for ${personId}: ageAtEntry`),
      entryWeek: v33Week(value.entryWeek, `talentProvenance row for ${personId}: entryWeek`),
    };
  }
  return v33Error(`talentProvenance row for ${personId} has unrecognized kind ${JSON.stringify(value.kind)}`);
}

/**
 * The FIVE checks of record 762 §6, in the order that makes each refusal attributable
 * to its own cause rather than to whichever check happens to notice first:
 *
 * 1. exactly one row per `state.talent` id, and no row naming a person who is not there
 * 2. `talent[i].age === ageAt(row_i, market.tick)` for every person — what keeps the
 *    materialized age honest against its provenance
 * 3. `due` equals the recomputation from `rows` and the stored ages, exactly, order
 *    included
 * 4. `boundaryWeek <= market.tick`, and every anchor week `<= market.tick`
 * 5. no anchor week earlier than `boundaryWeek` for a `legacy_age_anchor` row
 *
 * Checks 4 and 5 run before check 2 deliberately: an anchor in the future makes the
 * derived age meaningless, and reporting the age as the defect would misattribute it.
 */
export function validateTalentProvenanceRoot(raw: Record<string, unknown>): void {
  const root = raw.talentProvenance;
  if (!isRecord(root)) v33Error('talentProvenance root missing');
  const rootKeys = Object.keys(root).sort().join(',');
  if (rootKeys !== 'boundaryWeek,due,rows') v33Error('talentProvenance must carry exactly boundaryWeek, rows and due');
  const boundaryWeek = v33Week(root.boundaryWeek, 'talentProvenance.boundaryWeek');
  if (!Array.isArray(root.rows)) v33Error('talentProvenance.rows must be an array');
  // Record 762 §2 / 759-C amendment 14: `due` is an ARRAY and never an object keyed by
  // week, because `stableStringify` sorts object keys lexicographically (`:588`) and
  // "100" would precede "11".
  if (!Array.isArray(root.due)) v33Error('talentProvenance.due must be an array, never an object keyed by week');
  if (!isRecord(raw.market)) v33Error('state.market is required to check talent provenance');
  const tick = v33Week((raw.market as Record<string, unknown>).tick, 'state.market.tick');
  if (!Array.isArray(raw.talent)) v33Error('state.talent must be an array');

  const rows = (root.rows as readonly unknown[]).map((row, index) => v33Row(row, index));

  // (1) exactly one row per person, in both directions, each direction its own message.
  const rowByPerson = new Map<string, TalentProvenanceRow>();
  for (const row of rows) {
    if (rowByPerson.has(row.personId)) v33Error(`talentProvenance carries more than one row for ${row.personId}`);
    rowByPerson.set(row.personId, row);
  }
  const ageByPerson = new Map<string, number>();
  (raw.talent as readonly unknown[]).forEach((person, index) => {
    if (!isRecord(person)) v33Error(`state.talent[${index}] must be an object`);
    const id = (person as Record<string, unknown>).id;
    if (typeof id !== 'string' || id.length === 0) v33Error(`state.talent[${index}].id must be a non-empty string`);
    ageByPerson.set(id as string, v33Age((person as Record<string, unknown>).age, `state.talent[${index}].age`));
    if (!rowByPerson.has(id as string)) v33Error(`no talent provenance row for ${String(id)}`);
  });
  for (const row of rows) {
    if (!ageByPerson.has(row.personId)) v33Error(`talent provenance row names ${row.personId}, who is not a person of this world`);
  }

  // (4) and (5) the anchor weeks, before any age is derived from them.
  if (boundaryWeek > tick) v33Error(`talentProvenance.boundaryWeek ${boundaryWeek} is after the campaign week ${tick}`);
  for (const row of rows) {
    const anchor = anchorOf(row);
    if (anchor.week > tick) v33Error(`talent provenance for ${row.personId} anchors at week ${anchor.week}, after the campaign week ${tick}`);
    if (row.kind === 'legacy_age_anchor' && anchor.week < boundaryWeek) {
      v33Error(`legacy talent provenance for ${row.personId} anchors at week ${anchor.week}, before the migration boundary ${boundaryWeek}`);
    }
  }

  // (2) the stored age is the derived age, on every person, at this week.
  for (const row of rows) {
    const stored = ageByPerson.get(row.personId) as number;
    const derived = ageAt(row, tick);
    if (stored !== derived) {
      v33Error(`stored age ${stored} for ${row.personId} disagrees with its provenance, which derives ${derived} at week ${tick}`);
    }
  }

  // (3) `due` is the recomputation and nothing else — the reconciliation that makes
  // this cache lawful to carry in a save at all.
  const expected = recomputeDue(rows, (personId) => ageByPerson.get(personId));
  if (stableStringify(root.due) !== stableStringify(expected)) {
    v33Error('talentProvenance.due is stale: it is not the recomputation from rows and the stored ages');
  }
}

/**
 * V33 validates its OWN root (`validateTalentProvenanceRoot`: one row per person, the
 * stored age against the formula, the reconciled visit list, the anchor weeks), then
 * hands the frozen V32 chain exactly what V32 knows — the `stripV31Root` device.
 */
export function validateSaveV33(save: unknown): SaveFileV33 {
  return validateSaveV33WithWriting(save);
}

function validateSaveV33WithWriting(save: unknown, retirementWriting?: RetirementWritingAuthority, professionContext?: ProfessionValidationContext, directingPromises: false | 39 | 40 = false, rivalTermination = false, rivalShelving = false, rivalCostCutting = false, rivalFacilityDisposal = false, foundingFunding?: FoundingFundingContext, era: P15BEra = NO_P15B_ERA): SaveFileV33 {
  if (!isRecord(save)) throw new Error('validateSaveV33: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 33) throw new Error('validateSaveV33: expected version 33');
  const raw = v14Record(checkEnvelope(save, 'validateSaveV33'), 'state');
  if (!Object.hasOwn(raw, 'talentProvenance')) throw new Error('validateSaveV33: talentProvenance root missing');
  validateTalentProvenanceRoot(raw);
  try {
    validateSaveV32WithWriting({ saveVersion: 32, seed: save.seed, state: stripV33Root(raw), broadcastCache: save.broadcastCache }, retirementWriting, professionContext, directingPromises, rivalTermination, rivalShelving, rivalCostCutting, rivalFacilityDisposal, foundingFunding, era);
  } catch (error) {
    throw new Error(`validateSaveV33: frozen V32 state is invalid — ${(error as Error).message}`);
  }
  return save as SaveFileV33;
}

/**
 * Governed V32→V33. The root is the ONE place in this series that RECOMPUTES rather
 * than opening empty, and it does so from information the world already holds: every
 * person becomes a `legacy_age_anchor` whose `ageAtMigration` is the ORIGINAL FLOAT,
 * unrounded, recorded at `market.tick` — never `hollywood.originWeek`, which is
 * nullable (759-C amendment 11). Each `talent[i].age` is then FLOORED, and that first
 * flooring is Trap 1's value-shape change and the migration's visible cost.
 *
 * 83 of 84 stored ages in the held fixture are fractional, because `truncatedNormal`
 * returns the raw gaussian, so keeping the float is what spreads legacy birthdays
 * deterministically across the year instead of standing the whole population on one
 * annual tick.
 */
export function convertV32ToV33(save: SaveFileV32): SaveFileV33 {
  const validated = validateSaveV32(save);
  // Insertion-order clone (the `convertV28ToV29` device), never the sorted one:
  // key order is the caller's and only the final serialization sorts it.
  const oldState = JSON.parse(JSON.stringify(validated.state)) as GameStateV32;
  const talentProvenance = buildTalentProvenance(oldState.talent, oldState.market.tick, 'legacy_age_anchor');
  const state: GameStateV33 = {
    ...oldState,
    talent: oldState.talent.map((person) => ({ ...person, age: Math.floor(person.age) })),
    talentProvenance,
  };
  return validateSaveV33({ saveVersion: 33, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

/**
 * Governed V33→V32, and the ONE downgrade this version allows: lossless exactly while
 * NO AGE HAS MATERIALIZED — `market.tick === boundaryWeek` and every row is a
 * `legacy_age_anchor`. Under that predicate each `ageAtMigration` goes back into
 * `talent[i].age` and the root is stripped, which recovers the exact original V32
 * bytes, fractional ages included.
 *
 * Refused otherwise, and refused as a DOWNGRADE rather than as a shape complaint about
 * a root V32 has no schema for: stripping the root after materialization would yield a
 * V32 save whose ages advanced with no provenance, which every frozen validator accepts
 * because `v8Number` takes any finite number. That is the truth loss 759-C amendment 8
 * closed, and it is why the predicate is asked BEFORE the envelope is validated.
 *
 * A fresh V33 campaign is therefore NOT downgradable (record 762 §12 F3): its rows are
 * `authored_exact_week`, and correctly so — a V33-native campaign has no V32 ancestor
 * bytes to be lossless about.
 */
export function convertV33ToV32(save: SaveFileV33): SaveFileV32 {
  const rawState = isRecord(save) ? (save as unknown as Record<string, unknown>).state : undefined;
  if (!isRecord(rawState)) throw new Error('migrateToV32: SaveFileV33 carries no state');
  const root = rawState.talentProvenance;
  if (!isRecord(root) || !Array.isArray(root.rows)) {
    throw new Error('migrateToV32: cannot downgrade SaveFileV33 — it carries no talent provenance root to reconcile');
  }
  const tick = isRecord(rawState.market) ? (rawState.market as Record<string, unknown>).tick : undefined;
  if (tick !== root.boundaryWeek) {
    throw new Error(
      `migrateToV32: cannot downgrade SaveFileV33 — an age has materialized since week ${String(root.boundaryWeek)} ` +
      `(the campaign is at week ${String(tick)}), and V32 has nowhere to record the provenance that produced it`,
    );
  }
  const rows = (root.rows as readonly unknown[]).map((row, index) => v33Row(row, index));
  const anchored = new Map<string, number>();
  for (const row of rows) {
    if (row.kind !== 'legacy_age_anchor') {
      throw new Error(
        `migrateToV32: cannot downgrade SaveFileV33 — ${row.personId} entered at a known week under V33 and has no V32 ancestor age to restore`,
      );
    }
    anchored.set(row.personId, row.ageAtMigration);
  }
  const validated = validateSaveV33(save);
  const oldState = JSON.parse(JSON.stringify(validated.state)) as Record<string, unknown>;
  const stripped = stripV33Root(oldState);
  const people = Array.isArray(stripped.talent) ? (stripped.talent as readonly Record<string, unknown>[]) : [];
  const state = {
    ...stripped,
    talent: people.map((person) => ({ ...person, age: anchored.get(person.id as string) as number })),
  } as unknown as GameStateV32;
  return validateSaveV32({ saveVersion: 32, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

/** The live load-to-play route (P14C.1): every prior envelope migrates to the
 * V33 boundary the live writer stamps. */
export function migrateToV33(save: SaveFile | { saveVersion: number }): SaveFileV33 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV33(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV33(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV33(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV33(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV33(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV33(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV33(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV33(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV33(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV33(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV33(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV33(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV33(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV33(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV33(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) return convertV34ToV33(convertV35ToV34(convertV36ToV35(save as SaveFileV36)));
  if (save.saveVersion === 35) return convertV34ToV33(convertV35ToV34(save as SaveFileV35));
  if (save.saveVersion === 34) return convertV34ToV33(save as SaveFileV34);
  if (save.saveVersion === 33) return validateSaveV33(save);
  return convertV32ToV33(migrateToV32(save));
}

// ── The career lifecycle root — SaveFileV34 (P14C.2a) ────────────────────────
//
// The live boundary from P14C.2a until P14C.4 (V35 now). The root holds one
// retirement record per announcing person (records 773 §3 and 777 §6); nothing about
// a retirement is deleted anywhere else.

/** The V34 state with its one new root REMOVED — exactly what V33 knows (the
 * `stripV33Root` device: an older validator is never taught a newer root). */
function stripV34Root(raw: Record<string, unknown>): Record<string, unknown> {
  const { careerLifecycle: _careerLifecycle, ...legacy } = raw;
  return legacy;
}

function v34Error(message: string): never {
  throw new Error(`validateSaveV34: ${message}`);
}

function v34Week(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) return v34Error(`${label} must be a whole week`);
  return value;
}

const RETIREMENT_RECORD_KEYS = 'ageAtAnnouncement,announcedWeek,cause,effectiveWeek,finishingFromWeek,intentRulesVersion,personId,profession,retiredWeek,status';

// V34–V36 public readers retain the law their writers emitted, independently
// of live tuning. Record 840's V37 reader alone selects the amended policy.
const V34_INTENT_RULES_VERSION = 1 as const;
type LifecycleWindowPolicy = (profession: RetirementRecord['profession']) => { readonly start: number; readonly hard: number } | null;
const V34_RETIREMENT_WINDOWS: Readonly<Record<RetirementRecord['profession'], { readonly start: number; readonly hard: number } | null>> = {
  actor: { start: 60, hard: 70 },
  director: { start: 65, hard: 75 },
  writer: { start: 65, hard: 75 },
  craft: { start: 62, hard: 72 },
  scientist: null,
};
const frozenLifecycleWindow: LifecycleWindowPolicy = (profession) => V34_RETIREMENT_WINDOWS[profession];

/** One record, shape-checked and narrowed. Every field is exact: a record carrying a
 * key its version does not define is a record a later reader could read two ways. */
function v34Record(value: unknown, index: number): RetirementRecord {
  const label = `careerLifecycle.records[${index}]`;
  if (!isRecord(value)) return v34Error(`${label} must be an object`);
  if (Object.keys(value).sort().join(',') !== RETIREMENT_RECORD_KEYS) return v34Error(`${label} must carry exactly ${RETIREMENT_RECORD_KEYS}`);
  const { personId, profession, intentRulesVersion, cause, status, ageAtAnnouncement, finishingFromWeek, retiredWeek } = value;
  if (typeof personId !== 'string' || personId.length === 0) return v34Error(`${label}.personId must be a non-empty string`);
  if (!['writer', 'director', 'actor', 'craft', 'scientist'].includes(profession as string)) return v34Error(`${label}.profession ${JSON.stringify(profession)} is not a profession`);
  if (intentRulesVersion !== V34_INTENT_RULES_VERSION) return v34Error(`${label}.intentRulesVersion must be ${V34_INTENT_RULES_VERSION}`);
  if (cause !== 'hardBoundary' && cause !== 'idleInWindow') return v34Error(`${label}.cause ${JSON.stringify(cause)} is not a retirement cause`);
  if (status !== 'announced' && status !== 'finishing_commitments' && status !== 'retired') return v34Error(`${label}.status ${JSON.stringify(status)} is not a lifecycle status`);
  if (typeof ageAtAnnouncement !== 'number' || !Number.isInteger(ageAtAnnouncement)) return v34Error(`${label}.ageAtAnnouncement must be a whole age`);
  return {
    personId, profession: profession as RetirementRecord['profession'], intentRulesVersion: V34_INTENT_RULES_VERSION, cause,
    announcedWeek: v34Week(value.announcedWeek, `${label}.announcedWeek`), ageAtAnnouncement,
    effectiveWeek: v34Week(value.effectiveWeek, `${label}.effectiveWeek`), status,
    finishingFromWeek: finishingFromWeek === null ? null : v34Week(finishingFromWeek, `${label}.finishingFromWeek`),
    retiredWeek: retiredWeek === null ? null : v34Week(retiredWeek, `${label}.retiredWeek`),
  };
}

/**
 * Record 777 §6, each check its own attributable refusal, in the order that names the
 * real cause: shape, then who the record is about, then order and the boundary, then
 * the age and the cause against provenance and the window, then the notice, then the
 * status against its weeks, and last the term cap against every binding the world holds.
 */
export function validateCareerLifecycleRoot(raw: Record<string, unknown>): void {
  validateCareerLifecycleRootWithPolicy(raw, frozenLifecycleWindow);
}

/** Internal delegation only: callers of the public frozen reader cannot select
 * a later law by adding state fields or supplying an optional flag. */
function validateCareerLifecycleRootWithPolicy(raw: Record<string, unknown>, windowOf: LifecycleWindowPolicy, professionContext?: ProfessionValidationContext): void {
  const root = raw.careerLifecycle;
  if (!isRecord(root)) v34Error('careerLifecycle root missing');
  if (Object.keys(root).sort().join(',') !== 'boundaryWeek,records') v34Error('careerLifecycle must carry exactly boundaryWeek and records');
  const boundaryWeek = v34Week(root.boundaryWeek, 'careerLifecycle.boundaryWeek');
  if (!Array.isArray(root.records)) v34Error('careerLifecycle.records must be an array');
  if (!isRecord(raw.market)) v34Error('state.market is required to check the career lifecycle');
  const tick = v34Week((raw.market as Record<string, unknown>).tick, 'state.market.tick');
  if (boundaryWeek > tick) v34Error(`careerLifecycle.boundaryWeek ${boundaryWeek} is after the campaign week ${tick}`);
  if (!Array.isArray(raw.talent)) v34Error('state.talent must be an array');
  const roleOf = new Map<string, unknown>();
  for (const person of raw.talent as readonly unknown[]) {
    if (isRecord(person) && typeof person.id === 'string') roleOf.set(person.id, person.role);
  }
  const records = (root.records as readonly unknown[]).map((record, index) => v34Record(record, index));
  // One pass over each binding source, keyed to the people who hold a record, so the
  // cap check stays linear in the world rather than records × history.
  const recorded = new Set(records.map((record) => record.personId));
  const rowOf = new Map<string, { value: unknown; index: number }>();
  const provenance = isRecord(raw.talentProvenance) && Array.isArray(raw.talentProvenance.rows) ? raw.talentProvenance.rows as readonly unknown[] : [];
  provenance.forEach((value, index) => {
    if (isRecord(value) && typeof value.personId === 'string' && recorded.has(value.personId) && !rowOf.has(value.personId)) rowOf.set(value.personId, { value, index });
  });
  const bindingsOf = new Map<string, { start: unknown; end: unknown; label: string }[]>();
  const bind = (personId: unknown, binding: { start: unknown; end: unknown; label: string }): void => {
    if (typeof personId !== 'string' || !recorded.has(personId)) return;
    const list = bindingsOf.get(personId);
    if (list === undefined) bindingsOf.set(personId, [binding]);
    else list.push(binding);
  };
  for (const contract of Array.isArray(raw.contracts) ? raw.contracts as readonly unknown[] : []) {
    if (isRecord(contract)) bind(contract.talentId, { start: contract.startWeek, end: contract.endWeekExclusive, label: 'player contract' });
  }
  const employment = isRecord(raw.hollywood) && Array.isArray(raw.hollywood.employment) ? raw.hollywood.employment as readonly unknown[] : [];
  for (const row of employment) {
    if (!isRecord(row) || !isRecord(row.terms)) continue;
    bind(row.terms.talentId, { start: row.terms.startWeek, end: row.endedWeek ?? row.terms.endWeekExclusive, label: `employment interval ${String(row.contractId)}` });
  }
  const seen = new Set<string>();
  let previousWeek = -1;
  for (const record of records) {
    const who = `retirement record for ${record.personId}`;
    if (!roleOf.has(record.personId)) v34Error(`${who} names a person who is not in this world`);
    const key = professionContext ? JSON.stringify([record.personId, record.profession]) : record.personId;
    if (seen.has(key)) v34Error(`careerLifecycle carries more than one record for ${record.personId}'s profession episode`);
    seen.add(key);
    const recordedRole = professionContext ? professionContext.professionAtWeek(record.personId, record.announcedWeek) : roleOf.get(record.personId);
    if (professionContext && (professionContext.entrantWeek(record.personId) ?? 0) > record.announcedWeek) {
      v34Error(`${who} precedes this person's actual creation`);
    }
    if (record.profession !== recordedRole) {
      v34Error(`${who} names profession ${record.profession}, but the person's role is ${String(roleOf.get(record.personId))}`);
    }
    if (record.announcedWeek < previousWeek) v34Error(`${who} is out of announcement order (week ${record.announcedWeek} after week ${previousWeek})`);
    previousWeek = record.announcedWeek;
    if (record.announcedWeek < boundaryWeek) v34Error(`${who} is announced at week ${record.announcedWeek}, before the recording boundary ${boundaryWeek}`);
    if (record.announcedWeek > tick) v34Error(`${who} is announced at week ${record.announcedWeek}, after the campaign week ${tick}`);
    const window = windowOf(record.profession);
    if (window === null) v34Error(`${who} is a Scientist record, and no Scientist retirement window exists`);
    const row = rowOf.get(record.personId);
    if (row === undefined) return v34Error(`${who} has no talent provenance row to derive its age from`);
    const derived = ageAt(v33Row(row.value, row.index), record.announcedWeek);
    if (record.ageAtAnnouncement !== derived) {
      v34Error(`${who} records age ${record.ageAtAnnouncement} at week ${record.announcedWeek}, but its provenance derives ${derived}`);
    }
    const causeHolds = record.cause === 'hardBoundary'
      ? record.ageAtAnnouncement >= window.hard
      : record.ageAtAnnouncement >= window.start && record.ageAtAnnouncement < window.hard;
    if (!causeHolds) {
      v34Error(`${who} gives cause ${record.cause} at age ${record.ageAtAnnouncement}, which the ${record.profession} window [${window.start}, ${window.hard}) does not support`);
    }
    if (record.effectiveWeek < record.announcedWeek + TUNING.RETIREMENT_NOTICE_WEEKS) {
      v34Error(`${who} takes effect at week ${record.effectiveWeek}, less than ${TUNING.RETIREMENT_NOTICE_WEEKS} weeks after its announcement at week ${record.announcedWeek}`);
    }
    if (record.status === 'announced') {
      if (record.effectiveWeek <= tick) v34Error(`${who} is still announced at week ${tick}, at or after its effective week ${record.effectiveWeek}`);
      if (record.finishingFromWeek !== null || record.retiredWeek !== null) v34Error(`${who} is announced but carries a finishing or retirement week`);
    } else if (record.status === 'finishing_commitments') {
      if (record.finishingFromWeek !== record.effectiveWeek || record.effectiveWeek > tick) {
        v34Error(`${who} is finishing commitments from week ${String(record.finishingFromWeek)}, which is not its effective week ${record.effectiveWeek} at or before week ${tick}`);
      }
      if (record.retiredWeek !== null) v34Error(`${who} is finishing commitments but carries a retirement week`);
    } else {
      if (record.retiredWeek === null || record.retiredWeek < record.effectiveWeek || record.retiredWeek > tick) {
        v34Error(`${who} retired at week ${String(record.retiredWeek)}, outside its effective week ${record.effectiveWeek} through week ${tick}`);
      }
      if (record.finishingFromWeek !== null && record.finishingFromWeek !== record.effectiveWeek) {
        v34Error(`${who} finished commitments from week ${record.finishingFromWeek}, which is not its effective week ${record.effectiveWeek}`);
      }
    }
    // The term cap (773 D7): nothing that binds the person at or after the announcement
    // ends after the effective week. `[start, end)` is active at some week >= A iff
    // `end > max(start, A)`.
    for (const binding of bindingsOf.get(record.personId) ?? []) {
      if (typeof binding.start !== 'number' || typeof binding.end !== 'number') continue;
      if (professionContext && professionContext.professionAtWeek(record.personId, binding.start) !== record.profession) continue;
      if (binding.end > Math.max(binding.start, record.announcedWeek) && binding.end > record.effectiveWeek) {
        v34Error(`${who}: a ${binding.label} active after the announcement ends at week ${binding.end}, past the effective week ${record.effectiveWeek}`);
      }
    }
  }
}

/**
 * V34 validates its OWN root (`validateCareerLifecycleRoot`), then hands the frozen
 * V33 chain exactly what V33 knows — the `stripV33Root` device.
 */
export function validateSaveV34(save: unknown): SaveFileV34 {
  return validateSaveV34WithPolicy(save, frozenLifecycleWindow);
}

function validateSaveV34WithPolicy(save: unknown, windowOf: LifecycleWindowPolicy, retirementWriting?: RetirementWritingAuthority, professionContext?: ProfessionValidationContext, directingPromises: false | 39 | 40 = false, rivalTermination = false, rivalShelving = false, rivalCostCutting = false, rivalFacilityDisposal = false, foundingFunding?: FoundingFundingContext, era: P15BEra = NO_P15B_ERA): SaveFileV34 {
  if (!isRecord(save)) throw new Error('validateSaveV34: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 34) throw new Error('validateSaveV34: expected version 34');
  const raw = v14Record(checkEnvelope(save, 'validateSaveV34'), 'state');
  if (!Object.hasOwn(raw, 'careerLifecycle')) throw new Error('validateSaveV34: careerLifecycle root missing');
  validateCareerLifecycleRootWithPolicy(raw, windowOf, professionContext);
  try {
    validateSaveV33WithWriting({ saveVersion: 33, seed: save.seed, state: stripV34Root(raw), broadcastCache: save.broadcastCache }, retirementWriting, professionContext, directingPromises, rivalTermination, rivalShelving, rivalCostCutting, rivalFacilityDisposal, foundingFunding, era);
  } catch (error) {
    throw new Error(`validateSaveV34: frozen V33 state is invalid — ${(error as Error).message}`);
  }
  return save as SaveFileV34;
}

/** Governed V33→V34 (773 D13): the root opens EMPTY at `boundaryWeek = market.tick`.
 * No record is written at migration and none is dated before the boundary; a person
 * already past a hard boundary announces at their next birthday, so `E >= migration + 52`.
 * FROZEN (794 S7): it writes its own V34 literal and never calls the live opener. */
export function convertV33ToV34(save: SaveFileV33): SaveFileV34 {
  const validated = validateSaveV33(save);
  const oldState = JSON.parse(JSON.stringify(validated.state)) as GameStateV33;
  const state: GameStateV34 = { ...oldState, careerLifecycle: { boundaryWeek: oldState.market.tick, records: [] } };
  return validateSaveV34({ saveVersion: 34, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

/**
 * Governed V34→V33 (773 D14): lossless exactly while the root holds NO record — the
 * root is then stripped and nothing else changes. Refused otherwise, and refused as a
 * DOWNGRADE, asked BEFORE the envelope is validated, never as a shape complaint about
 * a root V33 has no schema for: stripping an announcement would hand V33 a person
 * whose contracts stop at an effective week nothing records.
 */
export function convertV34ToV33(save: SaveFileV34): SaveFileV33 {
  const rawState = isRecord(save) ? (save as unknown as Record<string, unknown>).state : undefined;
  if (!isRecord(rawState)) throw new Error('migrateToV33: SaveFileV34 carries no state');
  const root = rawState.careerLifecycle;
  if (!isRecord(root) || !Array.isArray(root.records)) {
    throw new Error('migrateToV33: cannot downgrade SaveFileV34 — it carries no career lifecycle root to reconcile');
  }
  if (root.records.length > 0) {
    const first = root.records[0] as unknown;
    throw new Error(
      `migrateToV33: cannot downgrade SaveFileV34 or discard the career lifecycle root — it holds ${root.records.length} retirement record(s) ` +
      `(first: ${isRecord(first) ? String(first.personId) : 'unreadable'}), and V33 has nowhere to record an announcement`,
    );
  }
  const validated = validateSaveV34(save);
  const state = stripV34Root(JSON.parse(JSON.stringify(validated.state)) as Record<string, unknown>) as unknown as GameStateV33;
  return validateSaveV33({ saveVersion: 33, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

/** Every prior envelope migrates to the V34 boundary; a V35 one downgrades losslessly
 * only while it holds no cohort receipt. */
export function migrateToV34(save: SaveFile | { saveVersion: number }): SaveFileV34 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV34(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV34(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV34(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV34(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV34(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV34(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV34(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV34(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV34(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV34(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV34(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV34(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV34(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV34(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV34(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) return convertV35ToV34(convertV36ToV35(save as SaveFileV36));
  if (save.saveVersion === 35) return convertV35ToV34(save as SaveFileV35);
  if (save.saveVersion === 34) return validateSaveV34(save);
  return convertV33ToV34(migrateToV33(save));
}

// ── The cohort receipts — SaveFileV35 (P14C.4, records 782 §7 and 793 §5) ─────
//
// The live boundary from P14C.4 until P14C.2b (V36 now). The receipts
// live INSIDE the V34 lifecycle root, so V35 validates them, removes that one key from
// inside the root, and hands V34 the rest.

/** The V35 state with `cohorts` REMOVED from inside the lifecycle root — exactly what
 * V34 knows (an older validator is never taught a newer key). */
function stripV35Cohorts(raw: Record<string, unknown>): Record<string, unknown> {
  const { cohorts: _cohorts, ...root } = raw.careerLifecycle as Record<string, unknown>;
  return { ...raw, careerLifecycle: root };
}

function v35Error(message: string): never {
  throw new Error(`validateSaveV35: ${message}`);
}

function v35Count(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) return v35Error(`${label} must be a whole number`);
  return value;
}

const COHORT_RECEIPT_KEYS = 'clipped,personIds,requested,talentCountBefore,week';
const COHORT_REQUESTED_KEYS = 'actor,craft,director,writer';

/** One receipt, shape-checked and narrowed; every key exact. */
function v35Receipt(value: unknown, index: number): CohortReceipt {
  const label = `careerLifecycle.cohorts[${index}]`;
  if (!isRecord(value)) return v35Error(`${label} must be an object`);
  if (Object.keys(value).sort().join(',') !== COHORT_RECEIPT_KEYS) return v35Error(`${label} must carry exactly ${COHORT_RECEIPT_KEYS}`);
  const { requested, personIds } = value;
  if (!isRecord(requested) || Object.keys(requested).sort().join(',') !== COHORT_REQUESTED_KEYS) {
    return v35Error(`${label}.requested must carry exactly ${COHORT_REQUESTED_KEYS}`);
  }
  if (!Array.isArray(personIds) || !personIds.every((id) => typeof id === 'string' && id.length > 0)) {
    return v35Error(`${label}.personIds must be an array of person ids`);
  }
  return {
    week: v35Count(value.week, `${label}.week`),
    talentCountBefore: v35Count(value.talentCountBefore, `${label}.talentCountBefore`),
    requested: Object.fromEntries(COHORT_PROFESSIONS.map((role) => [role, v35Count(requested[role], `${label}.requested.${role}`)])) as Record<FilmCreativeRole, number>,
    clipped: v35Count(value.clipped, `${label}.clipped`),
    personIds: personIds as string[],
  };
}

/**
 * Record 782 §7.4: every receipt is RE-DERIVED, never trusted. Per receipt, in the order
 * that names the real cause: its week (a cohort week, strictly after the previous one,
 * not after the campaign week), its block (after the previous block, inside `talent`,
 * as long as its request), each entrant (the id at its index, the profession of its
 * block position, an `authored_exact_week` row at the receipt week with an entry age in
 * the entrant range), and last the request and the clip, recomputed from
 * `talent.slice(0, talentCountBefore)`, the records and provenance by the same function
 * the live step uses. Completeness (a receipt at every request week) is deliberately
 * NOT validated (782 §7.4).
 */
function validateCohortReceipts(raw: Record<string, unknown>, professionContext?: ProfessionValidationContext): void {
  const root = raw.careerLifecycle;
  if (!isRecord(root)) return v35Error('careerLifecycle root missing');
  if (Object.keys(root).sort().join(',') !== 'boundaryWeek,cohorts,records') v35Error('careerLifecycle must carry exactly boundaryWeek, cohorts and records');
  if (!Array.isArray(root.cohorts)) v35Error('careerLifecycle.cohorts must be an array');
  const receipts = (root.cohorts as readonly unknown[]).map((receipt, index) => v35Receipt(receipt, index));
  if (receipts.length === 0) return;
  if (!isRecord(raw.market)) v35Error('state.market is required to check the cohort receipts');
  const tick = v35Count((raw.market as Record<string, unknown>).tick, 'state.market.tick');
  if (!Array.isArray(raw.talent)) v35Error('state.talent must be an array');
  const people = (raw.talent as readonly unknown[]).map((person, index) => {
    if (!isRecord(person) || typeof person.id !== 'string' || !['writer', 'director', 'actor', 'craft', 'scientist'].includes(person.role as string)) {
      return v35Error(`state.talent[${index}] must be a person with an id and a profession`);
    }
    return { id: person.id, role: person.role as CreativeRole };
  });
  if (!Array.isArray(root.records)) v35Error('careerLifecycle.records must be an array');
  const records = (root.records as readonly unknown[]).map((record, index) => v34Record(record, index));
  const provenance = isRecord(raw.talentProvenance) ? raw.talentProvenance.rows : undefined;
  if (!Array.isArray(provenance)) return v35Error('talentProvenance.rows is required to re-derive the cohort receipts');
  const rows = provenance.map((row, index) => v33Row(row, index));
  const rowOf = new Map(rows.map((row) => [row.personId, row]));
  const { lo, hi } = TUNING.COHORT_ENTRANT_AGE;
  let previousWeek = 0;
  let previousEnd = 0;
  receipts.forEach((receipt, index) => {
    const who = `cohort receipt ${index} (week ${receipt.week})`;
    if (!isCohortWeek(receipt.week)) v35Error(`${who} is not at a cohort week (a positive multiple of ${TUNING.COHORT_REQUEST_WEEKS})`);
    if (receipt.week <= previousWeek) v35Error(`${who} is out of order: cohort weeks must strictly increase (previous week ${previousWeek})`);
    if (receipt.week > tick) v35Error(`${who} is after the campaign week ${tick}`);
    previousWeek = receipt.week;
    const count = COHORT_PROFESSIONS.reduce((sum, role) => sum + receipt.requested[role], 0);
    if (count !== receipt.personIds.length) v35Error(`${who} requests ${count} people but names ${receipt.personIds.length}`);
    if (receipt.talentCountBefore < previousEnd) v35Error(`${who} starts at talent index ${receipt.talentCountBefore}, inside the previous cohort's block ending at ${previousEnd}`);
    const end = receipt.talentCountBefore + count;
    if (end > people.length) v35Error(`${who} names entrants through talent index ${end}, past the ${people.length} people of this world`);
    previousEnd = end;
    let at = receipt.talentCountBefore;
    for (const role of COHORT_PROFESSIONS) {
      for (let n = 0; n < receipt.requested[role]; n++, at++) {
        const id = receipt.personIds[at - receipt.talentCountBefore]!;
        const person = people[at]!;
        if (person.id !== id) v35Error(`${who} names ${id} at talent index ${at}, which holds ${person.id}`);
        if ((professionContext?.originalProfession(id) ?? person.role) !== role) v35Error(`${who} names ${id} as a ${role} entrant, but the person's original profession disagrees`);
        const row = rowOf.get(id);
        if (row?.kind !== 'authored_exact_week' || row.entryWeek !== receipt.week) {
          v35Error(`${who}: entrant ${id} has no authored_exact_week provenance row at week ${receipt.week}`);
        }
        if (row.ageAtEntry < lo || row.ageAtEntry > hi) v35Error(`${who}: entrant ${id} entered at age ${row.ageAtEntry}, outside [${lo}, ${hi}]`);
      }
    }
    let derived: ReturnType<typeof deriveCohortRequest>;
    try {
      const prefix = people.slice(0, receipt.talentCountBefore);
      if (professionContext && prefix.some(person => (professionContext.entrantWeek(person.id) ?? 0) > receipt.week)) {
        v35Error(`${who} includes a future entrant in its recorded talent prefix`);
      }
      const datedPrefix = professionContext ? prefix.map(person => ({ ...person,
        role: professionContext.professionAtWeek(person.id, receipt.week)! })) : prefix;
      const datedRecords = professionContext ? records.filter(record =>
        record.profession === professionContext.professionAtWeek(record.personId, receipt.week)) : records;
      derived = deriveCohortRequest(datedPrefix, datedRecords, rows, receipt.week);
    } catch (error) {
      return v35Error(`${who}: ${(error as Error).message}`);
    }
    for (const role of COHORT_PROFESSIONS) {
      if (receipt.requested[role] !== derived.requested[role]) {
        v35Error(`${who} records ${receipt.requested[role]} ${role} entrant(s), but the world re-derives ${derived.requested[role]}`);
      }
    }
    if (receipt.clipped !== derived.clipped) v35Error(`${who} records ${receipt.clipped} clipped, but the world re-derives ${derived.clipped}`);
  });
}

/**
 * V35 validates its OWN receipts (`validateCohortReceipts`), then hands the frozen V34
 * chain the state with `cohorts` removed from inside the root.
 */
export function validateSaveV35(save: unknown): SaveFileV35 {
  return validateSaveV35WithPolicy(save, frozenLifecycleWindow);
}

function validateSaveV35WithPolicy(save: unknown, windowOf: LifecycleWindowPolicy, retirementWriting?: RetirementWritingAuthority, professionContext?: ProfessionValidationContext, directingPromises: false | 39 | 40 = false, rivalTermination = false, rivalShelving = false, rivalCostCutting = false, rivalFacilityDisposal = false, foundingFunding?: FoundingFundingContext, era: P15BEra = NO_P15B_ERA): SaveFileV35 {
  if (!isRecord(save)) throw new Error('validateSaveV35: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 35) throw new Error('validateSaveV35: expected version 35');
  const raw = v14Record(checkEnvelope(save, 'validateSaveV35'), 'state');
  if (!Object.hasOwn(raw, 'careerLifecycle')) throw new Error('validateSaveV35: careerLifecycle root missing');
  validateCohortReceipts(raw, professionContext);
  try {
    validateSaveV34WithPolicy({ saveVersion: 34, seed: save.seed, state: stripV35Cohorts(raw), broadcastCache: save.broadcastCache }, windowOf, retirementWriting, professionContext, directingPromises, rivalTermination, rivalShelving, rivalCostCutting, rivalFacilityDisposal, foundingFunding, era);
  } catch (error) {
    throw new Error(`validateSaveV35: frozen V34 state is invalid — ${(error as Error).message}`);
  }
  return save as SaveFileV35;
}

/** Governed V34→V35: the receipts open EMPTY. Nothing is minted at migration; the
 * first request is the next cohort week the campaign reaches. */
export function convertV34ToV35(save: SaveFileV34): SaveFileV35 {
  const validated = validateSaveV34(save);
  const oldState = JSON.parse(JSON.stringify(validated.state)) as GameStateV34;
  const state: GameStateV35 = { ...oldState, careerLifecycle: { ...oldState.careerLifecycle, cohorts: [] } };
  return validateSaveV35({ saveVersion: 35, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

/**
 * Governed V35→V34: lossless exactly while the root holds NO receipt — the key is then
 * stripped and nothing else changes. Refused otherwise, as a DOWNGRADE asked BEFORE the
 * envelope is validated, naming the first receipt's week: stripping a receipt would
 * leave its entrants in `talent` with nothing recording why they exist.
 */
export function convertV35ToV34(save: SaveFileV35): SaveFileV34 {
  const rawState = isRecord(save) ? (save as unknown as Record<string, unknown>).state : undefined;
  if (!isRecord(rawState)) throw new Error('migrateToV34: SaveFileV35 carries no state');
  const root = rawState.careerLifecycle;
  if (!isRecord(root) || !Array.isArray(root.cohorts)) {
    throw new Error('migrateToV34: cannot downgrade SaveFileV35 — it carries no cohort receipts to reconcile');
  }
  if (root.cohorts.length > 0) {
    const first = root.cohorts[0] as unknown;
    throw new Error(
      `migrateToV34: cannot downgrade SaveFileV35 or discard the cohort receipts — it holds ${root.cohorts.length} cohort receipt(s) ` +
      `(first: week ${isRecord(first) ? String(first.week) : 'unreadable'}), and V34 has nowhere to record an entrant cohort`,
    );
  }
  const validated = validateSaveV35(save);
  const state = stripV35Cohorts(JSON.parse(JSON.stringify(validated.state)) as Record<string, unknown>) as unknown as GameStateV34;
  return validateSaveV34({ saveVersion: 34, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

/** Every prior envelope migrates to the V35 boundary; a V36 one downgrades losslessly
 * only while it holds no retirement extension. */
export function migrateToV35(save: SaveFile | { saveVersion: number }): SaveFileV35 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV35(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV35(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV35(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV35(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV35(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV35(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV35(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV35(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV35(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV35(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV35(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV35(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV35(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV35(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV35(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) return convertV36ToV35(save as SaveFileV36);
  if (save.saveVersion === 35) return validateSaveV35(save);
  return convertV34ToV35(migrateToV34(save));
}

/** The live load-to-play route (record 776): lift ANY envelope to what `makeSave`
 * stamps. Callers whose meaning is "the live state" call this, never a numbered
 * step, so the next save bump moves this one definition. */
export function migrateToLive(save: SaveFile | { saveVersion: number }): LiveSaveFile {
  const live = migrateToP18(save);
  if (!live.state.hollywood || !live.state.founding) return live;
  const state = refreshLateFoundingApplicants(live.state);
  return state === live.state ? live : { ...live, state };
}

export function convertV19ToV20(save: SaveFileV19): SaveFileV20 {
  const validated = validateSaveV19(save);
  const oldState = JSON.parse(JSON.stringify(validated.state)) as GameStateV19;
  const state: GameStateV20 = {
    ...oldState,
    // D4: the pre-P13 flag was inert; migration must preserve the lawful silent
    // opening instead of converting it into a new mandatory-sound rule.
    era: { ...oldState.era, soundRequired: false },
    talent: oldState.talent.map(withResearchFoundation),
    technology: initialTechnologyV1(oldState.market.tick),
  };
  for (const business of state.hollywood?.businesses ?? []) {
    for (const period of business.account.periods) period.movements.technologyAdoption = 0;
  }
  return validateSaveV20({ saveVersion: 20, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

export function migrateToV20(save: SaveFile): SaveFileV20 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV20(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV20(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV20(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV20(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV20(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV20(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV20(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV20(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV20(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV20(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV20(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV20(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV20(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV20(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return migrateToV20(convertV37ToV36(save as SaveFileV37));
  if (save.saveVersion === 36) throw new Error('migrateToV20: cannot downgrade SaveFileV36 or discard the retirement extension');
  if (save.saveVersion === 35) throw new Error('migrateToV20: cannot downgrade SaveFileV35 or discard the cohort receipts');
  if (save.saveVersion === 34) throw new Error('migrateToV20: cannot downgrade SaveFileV34 or discard the career lifecycle root');
  if (save.saveVersion === 33) throw new Error('migrateToV20: cannot downgrade SaveFileV33 or discard the talent provenance root');
  if (save.saveVersion === 32) throw new Error('migrateToV20: cannot downgrade SaveFileV32 or discard the waived-promise link');
  if (save.saveVersion === 31) throw new Error('migrateToV20: cannot downgrade SaveFileV31 or discard the relationship record');
  if (save.saveVersion === 30) throw new Error('migrateToV20: cannot downgrade SaveFileV30 or discard the promise predicate');
  if (save.saveVersion === 29) throw new Error('migrateToV20: cannot downgrade SaveFileV29 or discard the promise record');
  if (save.saveVersion === 28) throw new Error('migrateToV20: cannot downgrade SaveFileV28 or discard the talent market');
  if (save.saveVersion === 27) throw new Error('migrateToV20: cannot downgrade SaveFileV27 or discard rival research');
  if (save.saveVersion === 26) throw new Error('migrateToV20: cannot downgrade SaveFileV26 or discard installation cancellations');
  if (save.saveVersion === 25) throw new Error('migrateToV20: cannot downgrade SaveFileV25 or discard production setup plans');
  if (save.saveVersion === 24) throw new Error('migrateToV20: cannot downgrade SaveFileV24 or discard equipment assets');
  if (save.saveVersion === 23) throw new Error('migrateToV20: cannot downgrade SaveFileV23 or discard physical plans');
  if (save.saveVersion === 22) throw new Error('migrateToV20: cannot downgrade SaveFileV22 or discard per-Laboratory research receipts');
  if (save.saveVersion === 21) throw new Error('migrateToV20: cannot downgrade SaveFileV21 or discard research seats');
  if (save.saveVersion === 20) return validateSaveV20(save);
  return convertV19ToV20(migrateToV19(save));
}

// ── The single final extension — SaveFileV36 (P14C.2b, records 780 X10 and 806 §2) ──
//
// The boundary introduced at V36 (now frozen). Every retirement
// record carries `extensionUsed` / `extendedFromWeek` and every market case its `variant`.
// V36 validates those keys and their invariants, removes them, and hands V35 the rest, so
// the frozen chain never learns them (in particular the V28 market validator never sees
// `variant`). C.4's receipt re-derivation runs unchanged: an extension moves
// `effectiveWeek`, never `retiredWeek`.

function v36Error(message: string): never {
  throw new Error(`validateSaveV36: ${message}`);
}

const MARKET_CASE_V36_KEYS = 'closedWeek,contractId,openedWeek,outcome,reason,subjectStudioId,talentId,variant';

/** The V36 state with the three V36 keys REMOVED — exactly what V35 knows. */
function stripV36Extension(raw: Record<string, unknown>): Record<string, unknown> {
  const root = raw.careerLifecycle as Record<string, unknown>;
  const market = raw.talentMarket as Record<string, unknown>;
  return {
    ...raw,
    careerLifecycle: {
      ...root,
      records: (root.records as readonly Record<string, unknown>[]).map(({ extensionUsed: _used, extendedFromWeek: _from, ...record }) => record),
    },
    talentMarket: {
      ...market,
      cases: (market.cases as readonly Record<string, unknown>[]).map(({ variant: _variant, ...kase }) => kase),
    },
  };
}

/**
 * Record 806 §2 as amended by §8.2, each check its own refusal: the V36 keys on every
 * record and case (the rest of each is V34's and V28's to check); every extension case's
 * subject holds a record that was announced at its opening week; at most one extension
 * case per person, ever; `extensionUsed` iff that case SETTLED; and a used extension moved
 * the effective week by exactly 52 onto exactly one employment row the settlement wrote,
 * from the case's closing week to the new effective week.
 */
function validateRetirementExtensions(raw: Record<string, unknown>, professionContext?: ProfessionValidationContext): void {
  const root = raw.careerLifecycle;
  if (!isRecord(root) || !Array.isArray(root.records)) return v36Error('careerLifecycle.records must be an array');
  const market = raw.talentMarket;
  if (!isRecord(market) || !Array.isArray(market.cases)) return v36Error('talentMarket.cases must be an array');
  const records = (root.records as readonly unknown[]).map((record, index) => {
    const label = `careerLifecycle.records[${index}]`;
    if (!isRecord(record)) return v36Error(`${label} must be an object`);
    if (!Object.hasOwn(record, 'extensionUsed') || typeof record.extensionUsed !== 'boolean') return v36Error(`${label}.extensionUsed must be a boolean`);
    if (!Object.hasOwn(record, 'extendedFromWeek')) return v36Error(`${label}.extendedFromWeek is missing`);
    const from = record.extendedFromWeek;
    if (record.extensionUsed ? typeof from !== 'number' || !Number.isInteger(from) || from < 0 : from !== null) {
      return v36Error(`${label}.extendedFromWeek must be a whole week exactly when extensionUsed, else null`);
    }
    return record;
  });
  const extensionOf = new Map<string, Record<string, unknown>>();
  (market.cases as readonly unknown[]).forEach((kase, index) => {
    const label = `talentMarket.cases[${index}]`;
    if (!isRecord(kase)) return v36Error(`${label} must be an object`);
    if (Object.keys(kase).sort().join(',') !== MARKET_CASE_V36_KEYS) return v36Error(`${label} must carry exactly ${MARKET_CASE_V36_KEYS}`);
    if (kase.variant !== 'expiry' && kase.variant !== 'retirementExtension') return v36Error(`${label}.variant ${JSON.stringify(kase.variant)} is not a case variant`);
    if (kase.variant !== 'retirementExtension') return;
    const personId = String(kase.talentId);
    const role = professionContext?.professionAtWeek(personId, Number(kase.openedWeek));
    const key = professionContext ? JSON.stringify([personId, role]) : personId;
    if (extensionOf.has(key)) v36Error(`${label} is a second retirementExtension case for ${personId}'s profession episode`);
    extensionOf.set(key, kase);
    const record = records.find(candidate => candidate.personId === personId && (!professionContext || candidate.profession === role));
    if (record === undefined) return v36Error(`${label} is a retirementExtension case for ${personId}, who holds no retirement record`);
    const originalWeek = record.extensionUsed ? record.extendedFromWeek : record.effectiveWeek;
    if (typeof record.announcedWeek !== 'number' || typeof originalWeek !== 'number' || typeof kase.openedWeek !== 'number' ||
      kase.openedWeek < record.announcedWeek || kase.openedWeek >= originalWeek) {
      v36Error(`${label} opened at week ${String(kase.openedWeek)}, when ${personId}'s retirement was not announced (announced week ${String(record.announcedWeek)}, effective week ${String(originalWeek)})`);
    }
  });
  const hollywood = raw.hollywood;
  const employment = isRecord(hollywood) && Array.isArray(hollywood.employment) ? hollywood.employment as readonly unknown[] : [];
  for (const record of records) {
    const personId = String(record.personId);
    const kase = extensionOf.get(professionContext ? JSON.stringify([personId, record.profession]) : personId);
    const settled = kase?.outcome === 'settled';
    if (record.extensionUsed !== settled) {
      v36Error(`retirement record for ${personId} says extensionUsed ${String(record.extensionUsed)}, but it holds ${settled ? 'a' : 'no'} settled retirementExtension case`);
    }
    if (!record.extensionUsed) continue;
    if (record.extendedFromWeek !== (record.effectiveWeek as number) - TUNING.RETIREMENT_NOTICE_WEEKS) {
      v36Error(`retirement record for ${personId} was extended from week ${String(record.extendedFromWeek)}, not ${TUNING.RETIREMENT_NOTICE_WEEKS} weeks before its effective week ${String(record.effectiveWeek)}`);
    }
    const contracts = employment.filter((row) => isRecord(row) && isRecord(row.terms) && row.terms.talentId === personId &&
      row.terms.startWeek === kase!.closedWeek && row.terms.endWeekExclusive === record.effectiveWeek);
    if (contracts.length !== 1) {
      v36Error(`retirement record for ${personId} is extended, but ${contracts.length} employment row(s) run from the settlement week ${String(kase!.closedWeek)} to exactly the effective week ${String(record.effectiveWeek)}; exactly one must`);
    }
  }
}

/**
 * V36 validates its OWN keys and invariants (`validateRetirementExtensions`), then hands
 * the frozen V35 chain the state with those keys removed.
 */
export function validateSaveV36(save: unknown): SaveFileV36 {
  return validateSaveV36WithPolicy(save, frozenLifecycleWindow);
}

function validateSaveV36WithPolicy(save: unknown, windowOf: LifecycleWindowPolicy, retirementWriting?: RetirementWritingAuthority, professionContext?: ProfessionValidationContext, directingPromises: false | 39 | 40 = false, rivalTermination = false, rivalShelving = false, rivalCostCutting = false, rivalFacilityDisposal = false, foundingFunding?: FoundingFundingContext, era: P15BEra = NO_P15B_ERA): SaveFileV36 {
  if (!isRecord(save)) throw new Error('validateSaveV36: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 36) throw new Error('validateSaveV36: expected version 36');
  const raw = v14Record(checkEnvelope(save, 'validateSaveV36'), 'state');
  if (!Object.hasOwn(raw, 'careerLifecycle')) throw new Error('validateSaveV36: careerLifecycle root missing');
  if (!Object.hasOwn(raw, 'talentMarket')) throw new Error('validateSaveV36: talentMarket root missing');
  validateRetirementExtensions(raw, professionContext);
  try {
    validateSaveV35WithPolicy({ saveVersion: 35, seed: save.seed, state: stripV36Extension(raw), broadcastCache: save.broadcastCache }, windowOf, retirementWriting, professionContext, directingPromises, rivalTermination, rivalShelving, rivalCostCutting, rivalFacilityDisposal, foundingFunding, era);
  } catch (error) {
    throw new Error(`validateSaveV36: frozen V35 state is invalid — ${(error as Error).message}`);
  }
  return save as SaveFileV36;
}

/** Governed V35→V36: every record opens with its extension unused and every case is an
 * ordinary expiry. Nothing is minted at migration. */
export function convertV35ToV36(save: SaveFileV35): SaveFileV36 {
  const validated = validateSaveV35(save);
  const oldState = JSON.parse(JSON.stringify(validated.state)) as GameStateV35;
  const state: GameStateV36 = {
    ...oldState,
    careerLifecycle: {
      ...oldState.careerLifecycle,
      records: oldState.careerLifecycle.records.map((record) => ({ ...record, extensionUsed: false, extendedFromWeek: null })),
    },
    talentMarket: {
      ...oldState.talentMarket,
      cases: oldState.talentMarket.cases.map((kase) => ({ ...kase, variant: 'expiry' as const })),
    },
  };
  return validateSaveV36({ saveVersion: 36, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

/**
 * Governed V36→V35: lossless exactly while no record has used its extension and no case
 * is a `retirementExtension` — the keys are then stripped and nothing else changes.
 * Refused otherwise, as a DOWNGRADE asked BEFORE the envelope is validated: V35 has
 * nowhere to record that the one final extension was offered or taken.
 */
export function convertV36ToV35(save: SaveFileV36): SaveFileV35 {
  const rawState = isRecord(save) ? (save as unknown as Record<string, unknown>).state : undefined;
  if (!isRecord(rawState)) throw new Error('migrateToV35: SaveFileV36 carries no state');
  const root = rawState.careerLifecycle;
  const market = rawState.talentMarket;
  if (!isRecord(root) || !Array.isArray(root.records) || !isRecord(market) || !Array.isArray(market.cases)) {
    throw new Error('migrateToV35: cannot downgrade SaveFileV36 — it carries no retirement records or market cases to reconcile');
  }
  const used = (root.records as readonly unknown[]).filter((record) => isRecord(record) && record.extensionUsed === true);
  const cases = (market.cases as readonly unknown[]).filter((kase) => isRecord(kase) && kase.variant === 'retirementExtension');
  if (used.length > 0 || cases.length > 0) {
    const first = (cases[0] ?? used[0]) as Record<string, unknown>;
    throw new Error(
      `migrateToV35: cannot downgrade SaveFileV36 or discard the retirement extension — it holds ${cases.length} retirementExtension case(s) ` +
      `and ${used.length} used extension(s) (first: ${String(first.talentId ?? first.personId)}), and V35 has nowhere to record the one final extension`,
    );
  }
  const validated = validateSaveV36(save);
  const state = stripV36Extension(JSON.parse(JSON.stringify(validated.state)) as Record<string, unknown>) as unknown as GameStateV35;
  return validateSaveV35({ saveVersion: 35, seed: state.seed, state, broadcastCache: state.broadcastItems });
}

/** Every prior envelope migrates to the V36 boundary. */
export function migrateToV36(save: SaveFile | { saveVersion: number }): SaveFileV36 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV36(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV36(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV36(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV36(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV36(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV36(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV36(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV36(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV36(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV36(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV36(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV36(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV36(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return migrateToV36(convertV38ToV37(save as SaveFileV38));
  if (save.saveVersion === 37) return convertV37ToV36(save as SaveFileV37);
  if (save.saveVersion === 36) return validateSaveV36(save);
  return convertV35ToV36(migrateToV35(save));
}

// ── Scientist retirement — SaveFileV37 (773 §10 and record 840) ────────────
// No new field: this envelope selects the amended five-profession window law.
// The private policy follows V36's extension and V35's cohort validation into
// V34's complete lifecycle validation. Public V34–V36 readers stay frozen.
export function validateSaveV37(save: unknown): SaveFileV37 {
  return validateSaveV37WithProfession(save);
}

function validateSaveV37WithProfession(save: unknown, professionContext?: ProfessionValidationContext,
  writing?: RetirementWritingAuthority, directingPromises: false | 39 | 40 = false, rivalTermination = false, rivalShelving = false, rivalCostCutting = false, rivalFacilityDisposal = false, foundingFunding?: FoundingFundingContext, era: P15BEra = NO_P15B_ERA): SaveFileV37 {
  if (!isRecord(save)) throw new Error('validateSaveV37: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 37) throw new Error('validateSaveV37: expected version 37');
  // Existing obligations, evidenced by this invocation's original live roots.
  // They travel beside stripped fragments; public historical entry points omit them.
  const retirementWriting = writing ?? retirementWritingAuthority(save.state);
  try {
    validateSaveV36WithPolicy({ ...save, saveVersion: 36 }, retirementWindow, retirementWriting, professionContext, directingPromises, rivalTermination, rivalShelving, rivalCostCutting, rivalFacilityDisposal, foundingFunding, era);
  } catch (error) {
    throw new Error(`validateSaveV37: state is invalid — ${(error as Error).message}`);
  }
  return save as SaveFileV37;
}

/** Conversion changes no state fact, date, RNG value or history. Scientists
 * announce only when the ordinary live tick reaches a qualifying birthday. */
export function convertV36ToV37(save: SaveFileV36): SaveFileV37 {
  const validated = validateSaveV36(save);
  const detached = JSON.parse(JSON.stringify(validated)) as SaveFileV36;
  return validateSaveV37({ ...detached, saveVersion: 37 });
}

/** A semantic downgrade may preserve this shape only while no Scientist
 * retirement is recorded. Check loss BEFORE historical validation; never strip
 * the record, its obligations or extension to manufacture a valid older world. */
export function convertV37ToV36(save: SaveFileV37): SaveFileV36 {
  const rawState = isRecord(save) ? (save as unknown as Record<string, unknown>).state : undefined;
  const root = isRecord(rawState) ? rawState.careerLifecycle : undefined;
  if (!isRecord(root) || !Array.isArray(root.records)) {
    throw new Error('migrateToV36: cannot downgrade SaveFileV37 — it carries no retirement records to reconcile');
  }
  const scientist = (root.records as readonly unknown[]).find((record) => isRecord(record) && record.profession === 'scientist');
  if (isRecord(scientist)) {
    throw new Error(
      `migrateToV36: cannot downgrade SaveFileV37 or discard Scientist retirement — ${String(scientist.personId)} holds a record that V36 does not support`,
    );
  }
  const validated = validateSaveV37(save);
  const detached = JSON.parse(JSON.stringify(validated)) as SaveFileV37;
  return validateSaveV36({ ...detached, saveVersion: 36 });
}

/** Every prior envelope migrates to the explicit amended-law boundary. */
export function migrateToV37(save: SaveFile | { saveVersion: number }): SaveFileV37 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV37(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV37(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV37(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV37(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV37(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV37(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV37(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV37(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV37(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV37(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV37(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV37(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV37(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return convertV38ToV37(save as SaveFileV38);
  if (save.saveVersion === 37) return validateSaveV37(save);
  return convertV36ToV37(migrateToV36(save));
}


// ── P14C.3 — prospective profession history, Save38 ────────────────────────
type ValidatedWritingObserver = (writing: RetirementWritingAuthority | undefined) => void;

function proveProfessionSave(save: unknown, version: 38 | 39 | 40 | 41, rivalShelving = false, rivalCostCutting = false, rivalFacilityDisposal = false, foundingFunding?: FoundingFundingContext, era: P15BEra = NO_P15B_ERA, onValidatedWriting?: ValidatedWritingObserver): { save: SaveFileV38 | SaveFileV39 | SaveFileV40 | SaveFileV41; professionContext: ProfessionValidationContext } {
  if (!isRecord(save)) throw new Error(`validateSaveV${version}: object required`);
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== version) throw new Error(`validateSaveV${version}: expected version ${version}`);
  const raw = v14Record(checkEnvelope(save, `validateSaveV${version}`), 'state');
  validateTalentProvenanceRoot(raw);
  const professionContext = validateProfessionHistory(raw, era.rights ? era.absorptions : undefined);
  const writing = retirementWritingAuthority(raw, professionContext);
  // Save41 moves no promise law: its promise roots validate as Save40's.
  validateSaveV37WithProfession({ ...save, saveVersion: 37, state: stripProfessionHistory(raw) }, professionContext, writing,
    version === 38 ? false : version === 41 ? 40 : version, version === 41, rivalShelving, rivalCostCutting, rivalFacilityDisposal, foundingFunding, era);
  if (version >= 39) validateDirectorWaiverLinks((save as SaveFileV39 | SaveFileV40 | SaveFileV41).state.promises);
  if (version >= 40) validateOpportunityWaiverLinks((save as SaveFileV40 | SaveFileV41).state, era.absorbedPromises);
  onValidatedWriting?.(writing);
  return { save: save as SaveFileV38 | SaveFileV39 | SaveFileV40 | SaveFileV41, professionContext };
}

export function validateSaveV38(save: unknown): SaveFileV38 {
  return proveProfessionSave(save, 38).save as SaveFileV38;
}

/** Internal live-entry proof. Context escapes only after the complete current
 * save chain succeeds; no serialization or historical projection repairs input. */
export function validatedLiveProfessionContext(state: GameState): ProfessionValidationContext {
  validateRivalFacilityDisposalAuthority(state);
  // The internal profession view omits only the current cutting flag. It retains every
  // refund, disposal receipt and absent body, proved under the explicit disposal era.
  const hollywood = state.hollywood === null ? null : { ...state.hollywood,
    businesses: state.hollywood.businesses.map(({ costCutting: _cutting, ...business }) => business) };
  return proveProfessionSave({ saveVersion: 41, seed: state.seed,
    // 1364: without the Save47 funding root, with its validated context (the live chain's own proof).
    // P17: the franchise root carries no profession law; it strips with the other later roots.
    // P18 (review P18-04): so does the television root, or the frozen exact-key walk would refuse it and the
    // retirement-writing authority read through this proof would silently disappear.
    state: { ...stripP18Roots(stripP17Roots(stripP16Root(stripP15Roots(stripFoundingFunding(state))))), hollywood, relationships: relationshipsAtV31(state.relationships) },
    // P15B (1370-ar): the live state is a P15B-era state, so the chain proves its rival money under that era.
    broadcastCache: state.broadcastItems }, 41, true, false, true, validateFoundingFunding(state as unknown as Record<string, unknown>, 'validatedLiveProfessionContext'),
    // P18 (review blocking 1; FIX-3 review note 8): the television money rows stay in the ledger, so the proof runs
    // under the Save51 era exactly as validateSaveP18 does ({ television: true }, ledger policy "tv-p18"). Without the
    // flag the "rights-p16" policy refused those rows and liveRetirementWriting turned the failure into 'rejected'.
    p15bEraOf(state as unknown as Record<string, unknown>, true, undefined, true)).professionContext;
}

export function convertV37ToV38(save: SaveFileV37): SaveFileV38 {
  const validated = validateSaveV37(save);
  const old = JSON.parse(JSON.stringify(validated.state)) as GameStateV37;
  const opened = initialCareerLifecycle(old.market.tick, old.talent);
  const state: GameStateV38 = {
    ...old, careerLifecycle: {
      // Preserve the older root's own insertion order as well as its values.
      // A lossless downgrade must not reorder its retained historical fields.
      ...old.careerLifecycle,
      transitionBoundaryWeek: opened.transitionBoundaryWeek,
      professionAnchors: opened.professionAnchors,
      transitionEvaluations: opened.transitionEvaluations,
      professionChanges: opened.professionChanges,
      industryRetirements: opened.industryRetirements,
      transitionDue: opened.transitionDue,
    },
  };
  const reconciled = scheduleProfessionReconciliation(state);
  return validateSaveV38({ saveVersion: 38, seed: reconciled.seed, state: reconciled, broadcastCache: reconciled.broadcastItems });
}

export function convertV38ToV37(save: SaveFileV38): SaveFileV37 {
  if (!isRecord(save) || !isRecord(save.state)) throw new Error('migrateToV37: cannot downgrade a missing Save38 state');
  assertProfessionHistoryDowngrade(save.state, 'migrateToV37');
  const validated = validateSaveV38(save);
  const state = stripProfessionHistory(JSON.parse(JSON.stringify(validated.state)) as Record<string, unknown>);
  return validateSaveV37({ saveVersion: 37, seed: validated.seed, state, broadcastCache: state.broadcastItems });
}

export function migrateToV38(save: SaveFile | { saveVersion: number }): SaveFileV38 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV38(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV38(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV38(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV38(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV38(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV38(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV38(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV38(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV38(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV38(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV38(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV38(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return migrateToV38(convertV39ToV38(save as SaveFileV39));
  if (save.saveVersion === 38) return validateSaveV38(save);
  return convertV37ToV38(migrateToV37(save));
}


// ── P14 P3 — explicit Director promises, Save39 ──────────────────────────
export function validateSaveV39(save: unknown): SaveFileV39 {
  return proveProfessionSave(save, 39).save as SaveFileV39;
}

export function convertV38ToV39(save: SaveFileV38): SaveFileV39 {
  const validated = validateSaveV38(save);
  return validateSaveV39({ ...JSON.parse(JSON.stringify(validated)), saveVersion: 39 });
}

function assertNoDirectorPromises(save: SaveFileV39, caller: string): void {
  if (save.state.promises.some(promise => 'kind' in promise.predicate && promise.predicate.kind === 'directorCount')) {
    throw new Error(`${caller}: cannot downgrade or discard an explicit Director promise predicate`);
  }
}

/** Admit all current authority before testing representability. Numeric receipt
 * or root revision6 alone is not a predicate and is preserved without restamping. */
export function convertV39ToV38(save: SaveFileV39): SaveFileV38 {
  const validated = validateSaveV39(save);
  assertNoDirectorPromises(validated, 'migrateToV38');
  return validateSaveV38({ ...JSON.parse(JSON.stringify(validated)), saveVersion: 38 });
}

export function migrateToV39(save: SaveFile | { saveVersion: number }): SaveFileV39 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV39(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV39(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV39(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV39(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV39(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV39(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV39(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV39(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV39(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV39(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return migrateToV39(convertV41ToV40(save as SaveFileV41));
  if (save.saveVersion === 40) return migrateToV39(convertV40ToV39(save as SaveFileV40));
  if (save.saveVersion === 39) return validateSaveV39(save);
  return convertV38ToV39(migrateToV38(save));
}


// P14 P4/P5: explicit opportunity terms and prospective immutable take subjects.
function stripFirstTakeSubjects(raw: Record<string, unknown>): Record<string, unknown> {
  const { firstTakeSubjects: _subjects, ...legacy } = raw;
  return legacy;
}

export function validateSaveV40(save: unknown): SaveFileV40 {
  return proveProfessionSave(save, 40).save as SaveFileV40;
}

export function convertV39ToV40(save: SaveFileV39): SaveFileV40 {
  const validated = validateSaveV39(save);
  const old = JSON.parse(JSON.stringify(validated)) as SaveFileV39;
  return validateSaveV40({ ...old, saveVersion: 40, state: { ...old.state,
    firstTakeSubjects: { version: 1, cutoverOrdinal: old.state.firstTakes.length, facts: [] } } });
}

export function convertV40ToV39(save: SaveFileV40): SaveFileV39 {
  const validated = validateSaveV40(save);
  if (validated.state.firstTakeSubjects.facts.length > 0 || validated.state.promises.some(promise =>
    'kind' in promise.predicate && (promise.predicate.kind === 'genreOpportunity' || promise.predicate.kind === 'projectOpportunity'))) {
    throw new Error('migrateToV39: cannot downgrade or discard an opportunity predicate or recorded first-take subject');
  }
  const detached = JSON.parse(JSON.stringify(validated)) as SaveFileV40;
  return validateSaveV39({ ...detached, saveVersion: 39,
    state: stripFirstTakeSubjects(detached.state as unknown as Record<string, unknown>) });
}

export function migrateToV40(save: SaveFile | { saveVersion: number }): SaveFileV40 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV40(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV40(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV40(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV40(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV40(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV40(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV40(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV40(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV40(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return migrateToV40(convertV42ToV41(save as SaveFileV42));
  if (save.saveVersion === 41) return convertV41ToV40(save as SaveFileV41);
  if (save.saveVersion === 40) return validateSaveV40(save);
  return convertV39ToV40(migrateToV39(save));
}


// R2/R3: a rival's early release of its own employee under the player's law, Save41.
// No new root: every rival finance period gains the `termination` movement, and a
// rival's own termination end receipt becomes lawful; promise law stays Save40's.
export function validateSaveV41(save: unknown): SaveFileV41 {
  return proveProfessionSave(save, 41).save as SaveFileV41;
}

/** Adds a zero `termination` movement to every rival period; nothing else moves. */
export function convertV40ToV41(save: SaveFileV40): SaveFileV41 {
  const validated = validateSaveV40(save);
  const old = JSON.parse(JSON.stringify(validated)) as SaveFileV40;
  for (const business of old.state.hollywood?.businesses ?? []) {
    for (const period of business.account.periods) period.movements.termination = 0;
  }
  return validateSaveV41({ ...old, saveVersion: 41 });
}

/** Lossless only while no rival has released anyone: a zero `termination` movement is
 * dropped; a real one, or a rival termination receipt, refuses by name. */
export function convertV41ToV40(save: SaveFileV41): SaveFileV40 {
  const validated = validateSaveV41(save);
  const detached = JSON.parse(JSON.stringify(validated)) as SaveFileV41;
  const hollywood = detached.state.hollywood;
  if (hollywood?.receipts.some(r => r.kind === 'employment' && r.reason === 'termination' && r.studioId !== hollywood.playerStudioId)) {
    throw new Error('migrateToV40: cannot downgrade or discard a rival termination receipt');
  }
  for (const business of hollywood?.businesses ?? []) {
    for (const period of business.account.periods) {
      if (period.movements.termination !== 0) throw new Error('migrateToV40: cannot downgrade or discard a rival termination movement');
      Reflect.deleteProperty(period.movements, 'termination');
    }
  }
  return validateSaveV40({ ...detached, saveVersion: 40 });
}

export function migrateToV41(save: SaveFile | { saveVersion: number }): SaveFileV41 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV41(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV41(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV41(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV41(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV41(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV41(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV41(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV41(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return migrateToV41(convertV43ToV42(save as SaveFileV43));
  if (save.saveVersion === 42) return convertV42ToV41(save as SaveFileV42);
  if (save.saveVersion === 41) return validateSaveV41(save);
  return convertV40ToV41(migrateToV40(save));
}


// Casting competition (1313-A/F), Save42. No new root: every relationship edge gains the
// exact `sharedCompetitions` counter and `recent` admits the two casting kinds. The V42
// validator checks its own root at era 42, then hands the frozen V41 chain the root
// projected to era 31; no flag is threaded below V42.
export function validateSaveV42(save: unknown): SaveFileV42 {
  return validateSaveV42Era(save);
}

function validateSaveV42Era(save: unknown, rivalShelving = false, rivalCostCutting = false, rivalFacilityDisposal = false, foundingFunding?: FoundingFundingContext, era: P15BEra = NO_P15B_ERA, onValidatedWriting?: ValidatedWritingObserver): SaveFileV42 {
  if (!isRecord(save)) throw new Error('validateSaveV42: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 42) throw new Error('validateSaveV42: expected version 42');
  const raw = v14Record(checkEnvelope(save, 'validateSaveV42'), 'state');
  validateRelationshipsRoot(raw, 42);
  proveProfessionSave({ ...save, saveVersion: 41,
    state: { ...raw, relationships: relationshipsAtV31(raw.relationships as readonly RelationshipEdge[]) } }, 41, rivalShelving, rivalCostCutting, rivalFacilityDisposal, foundingFunding, era, onValidatedWriting);
  return save as SaveFileV42;
}

/** Adds a zero `sharedCompetitions` to every edge; nothing else moves, and no
 * competition is recomputed from an earlier greenlight (Q3, no behavioral backfill). */
export function convertV41ToV42(save: SaveFileV41): SaveFileV42 {
  const validated = validateSaveV41(save);
  const old = JSON.parse(JSON.stringify(validated)) as SaveFileV41;
  const relationships = old.state.relationships.map((edge) => ({ ...edge, sharedCompetitions: 0 }));
  return validateSaveV42({ ...old, saveVersion: 42, state: { ...old.state, relationships } });
}

/** Lossless only while no pair has competed: a zero counter is dropped; a real
 * competition, or a casting driver in `recent`, refuses by name. */
export function convertV42ToV41(save: SaveFileV42): SaveFileV41 {
  const validated = validateSaveV42(save);
  const detached = JSON.parse(JSON.stringify(validated)) as SaveFileV42;
  assertRelationshipsAtV31(detached.state.relationships, 'migrateToV41');
  return validateSaveV41({ ...detached, saveVersion: 41,
    state: { ...detached.state, relationships: relationshipsAtV31(detached.state.relationships) as unknown as RelationshipEdge[] } });
}

export function migrateToV42(save: SaveFile | { saveVersion: number }): SaveFileV42 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV42(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV42(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV42(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV42(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV42(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV42(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV42(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return migrateToV42(convertV44ToV43(save as SaveFileV44));
  if (save.saveVersion === 43) return convertV43ToV42(save as SaveFileV43);
  if (save.saveVersion === 42) return validateSaveV42(save);
  return convertV41ToV42(migrateToV41(save));
}


// Rival screenplay shelving (D-1329-1, 1344-A/F), Save43. No new root: every rival business
// gains `screenplayShelving` and a rival's `screenplayShelved` receipt becomes lawful. A
// shelved screenplay is unproduced and outside the active index, which no projection to the
// frozen "unproduced ⇔ active" law can carry, so the `rivalShelving` era flag is threaded down
// the frozen chain to `validateHollywood` (the Save41 pattern).
export function validateSaveV43(save: unknown): SaveFileV43 {
  return validateSaveV43Era(save);
}

function validateSaveV43Era(save: unknown, rivalCostCutting = false, rivalFacilityDisposal = false, foundingFunding?: FoundingFundingContext, era: P15BEra = NO_P15B_ERA, onValidatedWriting?: ValidatedWritingObserver): SaveFileV43 {
  if (!isRecord(save)) throw new Error('validateSaveV43: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 43) throw new Error('validateSaveV43: expected version 43');
  validateSaveV42Era({ ...save, saveVersion: 42 }, true, rivalCostCutting, rivalFacilityDisposal, foundingFunding, era, onValidatedWriting);
  return save as SaveFileV43;
}

/** Adds the empty shelving state to every rival business; nothing else moves, and no
 * rejection is counted from earlier decisions: the law applies from the next tick. */
export function convertV42ToV43(save: SaveFileV42): SaveFileV43 {
  const validated = validateSaveV42(save);
  const old = JSON.parse(JSON.stringify(validated)) as SaveFileV42;
  for (const business of old.state.hollywood?.businesses ?? []) {
    business.screenplayShelving = { version: 1, rejections: [], shelved: [], commissionHoldUntilWeek: 0 };
  }
  return validateSaveV43({ ...old, saveVersion: 43 });
}

/** Lossless only while nothing is counted or shelved: the empty state is dropped; a
 * rejection count, a shelved screenplay, a commission hold or a shelving receipt refuses by name. */
export function convertV43ToV42(save: SaveFileV43): SaveFileV42 {
  const validated = validateSaveV43(save);
  const detached = JSON.parse(JSON.stringify(validated)) as SaveFileV43;
  const hollywood = detached.state.hollywood;
  if (hollywood?.receipts.some(r => r.kind === 'screenplayShelved')) {
    throw new Error('migrateToV42: cannot downgrade or discard a screenplayShelved receipt');
  }
  for (const business of hollywood?.businesses ?? []) {
    const { rejections, shelved, commissionHoldUntilWeek } = business.screenplayShelving;
    if (rejections.length > 0) throw new Error(`migrateToV42: cannot downgrade or discard a screenplay shelving rejection count of ${business.studioId}`);
    if (shelved.length > 0) throw new Error(`migrateToV42: cannot downgrade or discard a shelved screenplay of ${business.studioId}`);
    if (commissionHoldUntilWeek !== 0) throw new Error(`migrateToV42: cannot downgrade or discard a screenplay shelving commission hold of ${business.studioId}`);
    Reflect.deleteProperty(business, 'screenplayShelving');
  }
  return validateSaveV42({ ...detached, saveVersion: 42 });
}

export function migrateToV43(save: SaveFile | { saveVersion: number }): SaveFileV43 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV43(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV43(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV43(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV43(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV43(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV43(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return migrateToV43(convertV45ToV44(save as SaveFileV45));
  if (save.saveVersion === 44) return convertV44ToV43(save as SaveFileV44);
  if (save.saveVersion === 43) return validateSaveV43(save);
  return convertV42ToV43(migrateToV42(save));
}


// The competitions log and romance (1347-A §4, as adopted by 1347-F), Save44. No new root:
// every relationship edge gains `competitions` and `romance`. The V44 validator checks its
// own root at era 44, then hands the frozen V43 chain the edges projected to era 42 (the
// Save42 pattern); no relationship flag is threaded below V44.
export function validateSaveV44(save: unknown): SaveFileV44 {
  return validateSaveV44Era(save);
}

function validateSaveV44Era(save: unknown, rivalCostCutting = false, rivalFacilityDisposal = false, foundingFunding?: FoundingFundingContext, era: P15BEra = NO_P15B_ERA, onValidatedWriting?: ValidatedWritingObserver): SaveFileV44 {
  if (!isRecord(save)) throw new Error('validateSaveV44: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 44) throw new Error('validateSaveV44: expected version 44');
  const raw = v14Record(checkEnvelope(save, 'validateSaveV44'), 'state');
  validateRelationshipsRoot(raw, 44);
  validateSaveV43Era({ ...save, saveVersion: 43,
    state: { ...raw, relationships: relationshipsAtV42(raw.relationships as readonly RelationshipEdge[]) } }, rivalCostCutting, rivalFacilityDisposal, foundingFunding, era, onValidatedWriting);
  return save as SaveFileV44;
}

/** Adds an empty log and a null romance to every edge; nothing else moves. No competition
 * row is reconstructed from the recorded counter and no romance from old credits (Q3). */
export function convertV43ToV44(save: SaveFileV43): SaveFileV44 {
  const validated = validateSaveV43(save);
  const old = JSON.parse(JSON.stringify(validated)) as SaveFileV43;
  const relationships = old.state.relationships.map((edge) => ({ ...edge, competitions: [], romance: null }));
  return validateSaveV44({ ...old, saveVersion: 44, state: { ...old.state, relationships } });
}

/** Lossless only while every log is empty and every romance null: the empty fields are
 * dropped; a log row or a romance refuses by name. */
export function convertV44ToV43(save: SaveFileV44): SaveFileV43 {
  const validated = validateSaveV44(save);
  const detached = JSON.parse(JSON.stringify(validated)) as SaveFileV44;
  for (const edge of detached.state.relationships) {
    if (edge.competitions.length > 0) throw new Error(`migrateToV43: cannot downgrade or discard the competitions log of ${edge.edgeId}`);
    if (edge.romance !== null) throw new Error(`migrateToV43: cannot downgrade or discard the romance of ${edge.edgeId}`);
  }
  return validateSaveV43({ ...detached, saveVersion: 43,
    state: { ...detached.state, relationships: relationshipsAtV42(detached.state.relationships) as unknown as RelationshipEdge[] } });
}

export function migrateToV44(save: SaveFile | { saveVersion: number }): SaveFileV44 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV44(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV44(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV44(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV44(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV44(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV44(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return convertV45ToV44(save as SaveFileV45);
  if (save.saveVersion === 44) return validateSaveV44(save);
  return convertV43ToV44(migrateToV43(save));
}


// The shared P15 save step, Save45 (1360-F ruling 1; 1361-F rulings 3 to 5). Slice 2a creates it
// with two top-level roots: the quarterly Power Ranking archive `powerRanking` (1356-A §5) and the
// one P15 allocator `p15Sequence` (1355-F2 item 1). P15A.1 Wave 2 adds the shared-market root
// `sharedMarket` (1355-A §3.3), and P15C Wave 2 the Campaign Legacy root `campaignLegacy` (1359-A
// §5). Each root keeps its validator and migration; non-empty roots join one ordered downgrade
// refusal (1361-F ruling 4). Every root has an entry
// in P15StepRoots (types.ts), P15_ROOT_KEYS, P15_SEQUENCED_ROOTS, P15_DOWNGRADE_REFUSALS,
// initialP15Roots and validateSaveV45.

/** The step's own top-level roots, a subset of the four keys `tests/helpers/p15-roots.ts` lists for
 * every P15 RED. The `satisfies` clause ties the literal to P15StepRoots: a root missing here, or a
 * key the type lacks, fails the type gate, so no root can miss the strips (1361-F3 R1). */
const P15_ROOT_KEYS: readonly string[] = Object.keys({ p15Sequence: true, powerRanking: true, sharedMarket: true, campaignLegacy: true } satisfies Record<keyof P15StepRoots, true>);

/** The state without the step's roots, every other key kept in its order. */
function stripP15Roots(raw: object): Record<string, unknown> {
  // P15B (1370-ar): the frozen chain below Save45 carries no P15 root of either step, so the P15B roots
  // leave here too; `validateSaveV45Era` keeps its own strictness by refusing them outside the P15B era.
  return Object.fromEntries(Object.entries(raw).filter(([key]) => !P15_ROOT_KEYS.includes(key) && !P15B_ROOT_KEYS.includes(key)));
}

/** The step's roots as a fresh world, a migration and a historical control's lift write them:
 * nothing recorded, recording from `week`, the allocator at 1 (1355-F2 item 6), and the Legacy
 * unfrozen, since no freeze runs at migration (1359-A §5.2). */
export function initialP15Roots(week: number): P15StepRoots {
  return { powerRanking: { version: 1, recordedFromWeek: week, snapshots: [] }, p15Sequence: initialP15Sequence(),
    sharedMarket: initialSharedMarket(week), campaignLegacy: initialCampaignLegacy(week) };
}

/** Root predicates for the one downgrade refusal, in the ruled order sharedMarket, powerRanking,
 * campaignLegacy (1361-F ruling 4). Frozen builders also ask these shape-safe predicates; absence
 * returns null. The actual downgrade validates the state before collecting refusal reasons. */
const P15_DOWNGRADE_REFUSALS: readonly ((state: Record<string, unknown>) => string | null)[] = [
  (state) => isRecord(state.sharedMarket) && Array.isArray(state.sharedMarket.assessments) && state.sharedMarket.assessments.length > 0
    ? `cannot downgrade or discard a recorded shared-market assessment (${state.sharedMarket.assessments.length} recorded)` : null,
  (state) => isRecord(state.powerRanking) && Array.isArray(state.powerRanking.snapshots) && state.powerRanking.snapshots.length > 0
    ? 'cannot downgrade or discard a recorded Power Ranking quarter' : null,
  (state) => isRecord(state.campaignLegacy) && (state.campaignLegacy.official !== null || state.campaignLegacy.endOfRun !== null)
    ? 'cannot downgrade or discard the frozen 2040 Legacy' : null,
];

/** The one refusal: every non-empty root of the step, named in one message; null when all are empty. */
function p15DowngradeRefusal(state: object): string | null {
  const raw = state as Record<string, unknown>;
  const reasons = P15_DOWNGRADE_REFUSALS.map((refusal) => refusal(raw)).filter((reason) => reason !== null);
  return reasons.length === 0 ? null : reasons.join('; ');
}

/**
 * Every Save45 root whose rows draw from the allocator (1361-F ruling 5); the Legacy's one row is its
 * official manifest. P15B's `corporateCondition` never joins this list or P15_ROOT_KEYS (1361-F3
 * ruling 2): P15B's later step keeps its root out of both, has its frozen `validateSaveV45` call skip
 * this check by an era flag (the Save43 pattern at validateSaveV42Era) or a roots parameter, and runs
 * the one check itself over every root, its own included.
 */
const P15_SEQUENCED_ROOTS: readonly string[] = ['sharedMarket', 'powerRanking', 'campaignLegacy'];

/** Every value stored under `p15DomainSequence` inside `node`, at any depth. A lawful P15 native row
 * carries a number there, the reading `tests/helpers/p15-roots.ts` uses; any other value is
 * collected too, so the one check below refuses it (1361-F3 R3). */
function p15Sequences(node: unknown, found: unknown[] = []): unknown[] {
  if (Array.isArray(node)) {
    for (const item of node) p15Sequences(item, found);
  } else if (isRecord(node)) {
    if (Object.hasOwn(node, 'p15DomainSequence')) found.push(node.p15DomainSequence);
    for (const value of Object.values(node)) p15Sequences(value, found);
  }
  return found;
}

/**
 * The one allocator check (1355-F2 item 4; 1361-F ruling 5), run once by the step after every
 * root's own validator: `p15Sequence` is exactly {version: 1, next}; every p15DomainSequence across
 * the sequenced roots is a whole number of at least 1, distinct, and below `next`; and `next` is one
 * more than the largest, 1 when there is none. No root validator keeps a copy of this rule.
 */
export function validateP15Allocator(raw: Record<string, unknown>, label: string, roots: readonly string[] = P15_SEQUENCED_ROOTS): void {
  const sequence = raw.p15Sequence;
  if (!isRecord(sequence) || Object.keys(sequence).sort().join() !== 'next,version' || sequence.version !== 1 ||
    typeof sequence.next !== 'number' || !Number.isSafeInteger(sequence.next) || sequence.next < 1) {
    throw new Error(`${label}: p15Sequence must be exactly {version: 1, next} with a whole next of at least 1`);
  }
  const next = sequence.next;
  const seen = new Set<number>();
  let largest = 0;
  for (const root of roots) {
    for (const n of p15Sequences(raw[root])) {
      if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < 1) {
        throw new Error(`${label}: ${root} p15DomainSequence ${String(n)} is not a whole number of at least 1`);
      }
      if (seen.has(n)) throw new Error(`${label}: p15DomainSequence ${n} is held by two P15 rows (duplicate)`);
      if (n >= next) throw new Error(`${label}: ${root} p15DomainSequence ${n} is at or above p15Sequence.next ${next}`);
      seen.add(n);
      largest = Math.max(largest, n);
    }
  }
  if (next !== largest + 1) {
    throw new Error(`${label}: p15Sequence.next ${next} must be one more than the largest p15DomainSequence (${largest})`);
  }
}

/** Every root of the step is present; the frozen V44 chain proves the state without them; then each
 * root's own validator runs, and the one allocator check last (1356-A §5 "after the frozen chain"). */
export function validateSaveV45(save: unknown): SaveFileV45 {
  return validateSaveV45Era(save);
}

/** P15B (1361-F3 ruling 2): the P15B step hands the frozen V45 chain its era and runs the one allocator
 * check itself over every root, its own included, so `allocator` is false exactly on that call. */
function validateSaveV45Era(save: unknown, rivalCostCutting = false, rivalFacilityDisposal = false, foundingFunding?: FoundingFundingContext, era: P15BEra = NO_P15B_ERA, allocator = true, onValidatedWriting?: ValidatedWritingObserver): SaveFileV45 {
  if (!isRecord(save)) throw new Error('validateSaveV45: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 45) throw new Error('validateSaveV45: expected version 45');
  const raw = v14Record(checkEnvelope(save, 'validateSaveV45'), 'state');
  for (const key of P15_ROOT_KEYS) {
    if (!Object.hasOwn(raw, key)) throw new Error(`validateSaveV45: the ${key} root is missing`);
  }
  // P15B (1370-ar): only the P15B step hands this chain a state carrying the P15B roots (its Legacy and
  // watermark checks below must see the sibling roots); a genuine Save45 never carries them.
  if (!era.studioLoans) {
    for (const key of P15B_ROOT_KEYS) {
      if (Object.hasOwn(raw, key)) throw new Error(`validateSaveV45: state has unknown field "${key}"`);
    }
  }
  validateSaveV44Era({ ...save, saveVersion: 44, state: stripP15Roots(raw) }, rivalCostCutting, rivalFacilityDisposal, foundingFunding, era, onValidatedWriting);
  validatePowerRankingArchive(raw, era.closure, era.rights, new Map([...(era.absorptions?.values() ?? [])].map(a => [a.targetId, a.week])));
  validateSharedMarketRoot(raw, 'validateSaveV45', era.rights, era.rights ? era.absorptions : undefined, era.carriedProduction);
  validateCampaignLegacy(raw, 'validateSaveV45', era.studioLoans, era.rights, era.carriedProduction);
  if (allocator) validateP15Allocator(raw, 'validateSaveV45');
  return save as SaveFileV45;
}

/** Adds the step's empty roots at the save's own week. No past quarter is recorded (annex G.2),
 * nothing is back-filled, and a second migration is a no-op. */
export function convertV44ToV45(save: SaveFileV44): SaveFileV45 {
  const validated = validateSaveV44(save);
  const old = JSON.parse(JSON.stringify(validated)) as SaveFileV44;
  return validateSaveV45({ ...old, saveVersion: 45, state: { ...old.state, ...initialP15Roots(old.state.market.tick) } });
}

/** Lossless only while every root of the step is empty: the empty roots drop. A recorded row
 * refuses once, after validation, naming every non-empty root. A round trip can only claim less
 * history, never more. */
export function convertV45ToV44(save: SaveFileV45): SaveFileV44 {
  const validated = validateSaveV45(save);
  const refusal = p15DowngradeRefusal(validated.state);
  if (refusal !== null) throw new Error(`migrateToV44: ${refusal}`);
  const detached = JSON.parse(JSON.stringify(validated)) as SaveFileV45;
  return validateSaveV44({ ...detached, saveVersion: 44, state: stripP15Roots(detached.state) });
}

export function migrateToV45(save: SaveFile | { saveVersion: number }): SaveFileV45 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV45(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV45(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV45(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV45(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return migrateToV45(convertV47ToV46(save as SaveFileV47));
  if (save.saveVersion === 46) return migrateToV45(convertV46ToV45(save as SaveFileV46));
  if (save.saveVersion === 45) return validateSaveV45(save);
  return convertV44ToV45(migrateToV44(save));
}


// Rival recovery B+C share Save46. Public older readers retain false recovery flags;
// the current reader carries both flags through every private Hollywood proof edge.
export function validateSaveV46(save: unknown): SaveFileV46 {
  return validateSaveV46Era(save);
}
/** 1364: the V46 law with the Save47 recruitment-fund context threaded below (the Save43 pattern). The
 * public reader above threads none and keeps refusing the historical late signatures. */
function validateSaveV46Era(save: unknown, foundingFunding?: FoundingFundingContext, era: P15BEra = NO_P15B_ERA, allocator = true, onValidatedWriting?: ValidatedWritingObserver): SaveFileV46 {
  if (!isRecord(save)) throw new Error('validateSaveV46: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== 46) throw new Error('validateSaveV46: expected version 46');
  const raw = v14Record(checkEnvelope(save, 'validateSaveV46'), 'state');
  validateRivalFacilityDisposalAuthority(raw);
  // P15B (1370-ar): the P15B era and its allocator switch travel below (the Save43 pattern).
  validateSaveV45Era({ ...save, saveVersion: 45, state: raw }, true, true, foundingFunding, era, allocator, onValidatedWriting);
  // The frozen V28 descent strips talentMarket. Inspect current proposals only
  // after complete admission, on the retained original state.
  const current = save as SaveFileV46;
  for (const business of current.state.hollywood?.businesses ?? []) {
    const since = business.costCutting.since;
    if (since !== null && current.state.talentMarket.proposals.some(p =>
      p.issuerStudioId === business.studioId && p.submittedWeek > since)) {
      throw new Error('Hollywood save: cost cutting has a later talent-market proposal');
    }
  }
  return current;
}

/** Used only to route unversioned frozen-builder input into strict V46 validation. */
function hasRecoveryShape(state: Record<string, unknown>): boolean {
  const h = state.hollywood;
  if (!isRecord(h)) return false;
  return (Array.isArray(h.businesses) && h.businesses.some((b) => isRecord(b) &&
    (Object.hasOwn(b, 'costCutting') || (isRecord(b.account) && Array.isArray(b.account.periods) &&
      b.account.periods.some((p) => isRecord(p) && isRecord(p.movements) && Object.hasOwn(p.movements, 'facilityDemolitionRefund')))))) ||
    (Array.isArray(h.receipts) && h.receipts.some((r) => isRecord(r) && r.kind === 'facilityDisposed'));
}

/** Called after full V46 admission. Report all present authority, in adopted order. */
function recoveryDowngradeRefusal(state: Pick<GameStateV46, 'hollywood'>): string | null {
  const h = state.hollywood;
  if (h === null) return null;
  const reasons: string[] = [];
  if (h.businesses.some((b) => b.costCutting.since !== null)) reasons.push('costCutting.since');
  if (h.businesses.some((b) => b.account.periods.some((p) => p.movements.facilityDemolitionRefund !== 0))) reasons.push('facilityDemolitionRefund');
  if (h.receipts.some((r) => r.kind === 'facilityDisposed')) reasons.push('facilityDisposed');
  return reasons.length === 0 ? null : `cannot downgrade or discard recovery authority: ${reasons.join(', ')}`;
}

/** Caller has admitted V46 and refused every nonempty recovery fact. Preserve key order. */
function stripEmptyRecovery(state: GameStateV46): GameStateV45 {
  const detached = JSON.parse(JSON.stringify(state)) as GameStateV46;
  for (const b of detached.hollywood?.businesses ?? []) {
    Reflect.deleteProperty(b, 'costCutting');
    for (const p of b.account.periods) Reflect.deleteProperty(p.movements, 'facilityDemolitionRefund');
  }
  return detached;
}

/** Zero initialization only, including every historical period; no retrospective episode. */
export function convertV45ToV46(save: SaveFileV45): SaveFileV46 {
  const validated = validateSaveV45(save);
  const detached = JSON.parse(JSON.stringify(validated)) as SaveFileV45;
  for (const b of detached.state.hollywood?.businesses ?? []) {
    b.costCutting = { version: 1, since: null };
    for (const p of b.account.periods) p.movements.facilityDemolitionRefund = 0;
  }
  return validateSaveV46({ ...detached, saveVersion: 46 });
}

export function convertV46ToV45(save: SaveFileV46): SaveFileV45 {
  const validated = validateSaveV46(save);
  const refusal = recoveryDowngradeRefusal(validated.state);
  if (refusal !== null) throw new Error(`migrateToV45: ${refusal}`);
  return validateSaveV45({ ...validated, saveVersion: 45, state: stripEmptyRecovery(validated.state) });
}

export function migrateToV46(save: SaveFile | { saveVersion: number }): SaveFileV46 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV46(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV46(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV46(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return migrateToV46(convertFromP15BSave(save as SaveFileP15B));
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return convertV47ToV46(save as SaveFileV47);
  if (save.saveVersion === 46) return validateSaveV46(save);
  return convertV45ToV46(migrateToV45(save));
}


// ── 1364: the recruitment-fund era, Save47 (1364-A §3; 1362-O third response) ─────────────────
// One top-level root, `foundingFunding` (foundingFunding.ts). It is not a P15 root: it never joins
// P15_ROOT_KEYS, P15_SEQUENCED_ROOTS or the P15 downgrade refusal (1364-A §3 "Save-era discipline"),
// and it is additive over R8's Save46 recovery era: the step validates the root first, then hands the
// V46 chain (`validateSaveV46Era`, every recovery gate kept) the state without it, with the validated
// funding context threaded down to `validateHollywood` (the Save43 pattern), so no frozen public
// reader learns a new historical exception.
//
// STEP NUMBER: `FOUNDING_FUNDING_SAVE_VERSION` (declared beside `LIVE_SAVE_VERSION`) is the ONE
// constant this block stamps and checks. A renumber is that constant, the V47 suffix of the five names
// below (validateSaveV47, convertV46ToV47, convertV47ToV46, migrateToV47, SaveFileV47/GameStateV47),
// the dispatch rows that compare against the constant, and the predecessor Era call
// (`validateSaveV46Era`).
//
// DOWNGRADE REFUSAL, composed (1364-A §3 "append this era's own precise refusal consistently without
// masking unrelated fixture purposes"): a recorded fund refuses as
//   `migrateToV46: <this era's fund reason>[; <Save46 recovery reason>][; <Save45 P15 reason>]`
// This era's reason comes first; each predecessor step's own refusal follows exactly as that step words
// it (`recoveryDowngradeRefusal`, then `p15DowngradeRefusal`, whose own order is its contract's), and
// none is dropped. A null fund strips and the predecessor steps then refuse alone, unchanged.
const FOUNDING_FUNDING_KEY = 'foundingFunding';

/** The state without the Save47 root, every other key kept in its order. */
function stripFoundingFunding(raw: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(raw).filter(([key]) => key !== FOUNDING_FUNDING_KEY));
}

export function validateSaveV47(save: unknown): SaveFileV47 {
  return validateSaveV47Era(save);
}
/** P15B (1370-ar): the V47 law with the P15B era and allocator switch threaded below (the Save43 pattern);
 * only the P15B step passes them. The public reader above threads none. */
function validateSaveV47Era(save: unknown, era: P15BEra = NO_P15B_ERA, allocator = true, onValidatedWriting?: ValidatedWritingObserver): SaveFileV47 {
  if (!isRecord(save)) throw new Error('validateSaveV47: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== FOUNDING_FUNDING_SAVE_VERSION) throw new Error(`validateSaveV47: expected version ${FOUNDING_FUNDING_SAVE_VERSION}`);
  const raw = v14Record(checkEnvelope(save, 'validateSaveV47'), 'state');
  if (!Object.hasOwn(raw, FOUNDING_FUNDING_KEY)) throw new Error(`validateSaveV47: the ${FOUNDING_FUNDING_KEY} root is missing`);
  const funding = validateFoundingFunding(raw, 'validateSaveV47');
  validateSaveV46Era({ ...save, saveVersion: 46, state: stripFoundingFunding(raw) }, funding, era, allocator, onValidatedWriting);
  return save as SaveFileV47;
}

/** The explicit observation (1364-A §3): an open draft after week 0 over a living industry receives
 * an `observed-open-draft` fund holding its present balance and no allocation; every other state
 * receives the null fund at its own week. Nothing is back-filled; a second migration is a no-op. The
 * predecessor's own reader (every Save46 recovery gate) admits the input first. A Save46 campaign that
 * already founded and holds a second draft (no supported route wrote one) is refused by the Save47
 * reader by name (parent ruling 2026-10-11 R-B). */
export function convertV46ToV47(save: SaveFileV46): SaveFileV47 {
  const validated = validateSaveV46(save);
  const old = JSON.parse(JSON.stringify(validated)) as SaveFileV46;
  const state = old.state;
  const foundingFunding = recordsFoundingFund(state) ? recordFoundingFund(state, 'observed-open-draft') : initialFoundingFunding(state.market.tick);
  return validateSaveV47({ ...old, saveVersion: FOUNDING_FUNDING_SAVE_VERSION, state: { ...state, foundingFunding } });
}

/** Lossless only while no fund is recorded: the null root drops. A recorded fund, open or closed,
 * refuses by name (its payment boundary and one-shot provenance cannot be recreated by a round
 * trip), with the predecessor steps' own refusals (Save46 recovery, Save45 P15) appended rather
 * than masked. */
export function convertV47ToV46(save: SaveFileV47): SaveFileV46 {
  const validated = validateSaveV47(save);
  const fund = validated.state.foundingFunding.fund;
  if (fund !== null) {
    const recovery = recoveryDowngradeRefusal(validated.state);
    const p15 = p15DowngradeRefusal(validated.state);
    const reasons = [`cannot downgrade or discard the recorded founding fund (${fund.provenance}, ${fund.allocations.length} allocation${fund.allocations.length === 1 ? '' : 's'})`,
      ...(recovery === null ? [] : [recovery]), ...(p15 === null ? [] : [p15])];
    throw new Error(`migrateToV46: ${reasons.join('; ')}`);
  }
  const detached = JSON.parse(JSON.stringify(validated)) as SaveFileV47;
  return validateSaveV46({ ...detached, saveVersion: 46, state: stripFoundingFunding(detached.state) });
}

export function migrateToV47(save: SaveFile | { saveVersion: number }): SaveFileV47 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV47(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToV47(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToV47(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return convertFromP15BSave(save as SaveFileP15B);
  if (save.saveVersion === FOUNDING_FUNDING_SAVE_VERSION) return validateSaveV47(save);
  return convertV46ToV47(migrateToV46(save));
}
// ── end of the Save47 block ───────────────────────────────────────────────────────────────────

// ── P15B Waves 2–4 (record 1370-ar), the P15B save era (Save48): the condition root and the closure root ──
// ONE delimited block. The version and the predecessor are named once at `P15B_SAVE_VERSION` above.
// Stacked on founding's Save47 over R8's Save46: the step hands founding's reader (`validateSaveV47Era`,
// every recovery and funding gate kept) the state with the P15B roots, under the P15B era, with the one
// allocator check deferred to this step; the downgrade appends the predecessor steps' own refusals.
// 1357-A §4.2 with 1357-F Amendment 1; 1361-F3 ruling 2 (this step keeps its roots out of P15_ROOT_KEYS,
// hands the frozen V45 chain its era, and runs the one allocator check over every root, its own
// included); the Wave-4 contract §5 (era-gated roots, empty observational migration, no lossy
// downgrade). The step adds `corporateCondition` and `studioClosure` at the save's own week, the three
// loan/closure money kinds at zero on every rival period, and backfills nothing.

// The predecessor's three entry points, bound once (renumber with the header above).
const validateP15BPredecessor: (save: unknown) => P15BPredecessorSave = validateSaveV47;
const validateP15BPredecessorEra: (save: unknown, era: P15BEra, allocator: boolean, onValidatedWriting?: ValidatedWritingObserver) => P15BPredecessorSave = validateSaveV47Era;
const migrateToP15BPredecessor: (save: SaveFile | { saveVersion: number }) => P15BPredecessorSave = migrateToV47;

const P15B_ROOT_KEYS: readonly string[] = Object.keys({ corporateCondition: true, studioClosure: true } satisfies Record<keyof P15BStepRoots, true>);
/** The sequenced roots of the one allocator check at this step: the V45 four plus this step's two. */
const P15B_SEQUENCED_ROOTS: readonly string[] = [...P15_SEQUENCED_ROOTS, ...P15B_ROOT_KEYS];

function stripP15BRoots(raw: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(raw).filter(([key]) => !P15B_ROOT_KEYS.includes(key)));
}

/** Whether any rival finance period carries one of the three loan money kinds (a P15B-era industry). */
function hasP15BMoney(raw: Record<string, unknown>): boolean {
  const hollywood = raw.hollywood;
  if (!isRecord(hollywood) || !Array.isArray(hollywood.businesses)) return false;
  return (hollywood.businesses as { account?: { periods?: { movements?: unknown }[] } }[]).some((b) =>
    (b.account?.periods ?? []).some((p) => isRecord(p.movements) && RIVAL_LOAN_KINDS.some((kind) => Object.hasOwn(p.movements as object, kind))));
}

/** The three rival loan money kinds removed from every finance period: lossless only when each is zero,
 * which `p15bDowngradeRefusal` has already required. Returns a detached copy of the industry. */
function stripP15BMoney(raw: Record<string, unknown>): Record<string, unknown> {
  const hollywood = raw.hollywood;
  if (!isRecord(hollywood) || !Array.isArray(hollywood.businesses)) return raw;
  const businesses = (hollywood.businesses as { account: { periods: { movements: Record<string, number> }[] } }[]).map((b) => ({
    ...b,
    account: { ...b.account, periods: b.account.periods.map((p) => {
      const movements = { ...p.movements };
      for (const kind of RIVAL_LOAN_KINDS) Reflect.deleteProperty(movements, kind);
      return { ...p, movements };
    }) },
  }));
  return { ...raw, hollywood: { ...hollywood, businesses } };
}

/** The step's roots as a fresh world and a migration write them: nothing evaluated, nothing closed, recording from `week`. */
export function initialP15BRoots(week: number): P15BStepRoots {
  return { corporateCondition: initialCorporateCondition(week), studioClosure: initialStudioClosure(week) };
}

const RIVAL_LOAN_KINDS = ['loanPrincipal', 'loanInstallment', 'claimPayment'] as const;

/** The one refusal of this step's roots, in the order condition, closure; null when both are empty. */
function p15bDowngradeRefusal(state: Record<string, unknown>): string | null {
  const reasons = [corporateConditionDowngradeRefusal(state), studioClosureDowngradeRefusal(state)].filter((reason) => reason !== null);
  const legacy = state.campaignLegacy;
  if (isRecord(legacy)) {
    if (isRecord(legacy.official) && legacy.official.definition === 'campaign-legacy/v3') reasons.push('cannot downgrade or discard modern Legacy v3 official authority');
    if (legacy.endOfRun !== null) reasons.push('cannot downgrade or discard the ended Legacy manifest');
  }
  const hollywood = state.hollywood;
  if (isRecord(hollywood) && Array.isArray(hollywood.businesses)) {
    for (const business of hollywood.businesses as { studioId: string; account: { periods: { movements: Record<string, number> }[] } }[]) {
      for (const period of business.account.periods) {
        for (const kind of RIVAL_LOAN_KINDS) if ((period.movements[kind] ?? 0) !== 0) reasons.push(`cannot downgrade or discard the ${kind} movement of ${business.studioId}`);
      }
    }
  }
  if (Array.isArray(state.ledger) && (state.ledger as { kind: string }[]).some((row) => (RIVAL_LOAN_KINDS as readonly string[]).includes(row.kind))) {
    reasons.push('cannot downgrade or discard a loan or claim ledger row');
  }
  return reasons.length === 0 ? null : reasons.join('; ');
}

/** The P15B era of a P15B-era state: loans are lawful, and each actual closure stops its studio's charges. */
function p15bEraOf(raw: Record<string, unknown>, rights = false, titleState?: GameState, television = false): P15BEra {
  const current = titleState ?? (raw as unknown as GameState);
  const rows = rights && Array.isArray(current.rights?.absorptions) ? current.rights.absorptions : [];
  // P16 rebase round 5 (review O6): only records enter the era map, so a malformed (null) absorption claims nothing in
  // the predecessor proof and validateContinuedWorkShapes refuses it by name after it, never a TypeError here.
  return { studioLoans: true, closure: closureStops(raw), rights, ...(television ? { television: true } : {}), carriedProduction:rights?carriedProductionAuthority(current):undefined, absorbedPromises:rights?absorbedPromiseAuthority(current):undefined, absorptions: new Map(rows.filter((a) => isRecord(a)).map(a => [a.targetId, a])) };
}

/**
 * The message tail for the first non-finite number in a value tree (stabilization 2026-10-22,
 * SAVE-07), or null when every number is finite. The path is built only on the way back out of a
 * failure, so the lawful walk allocates nothing (the validator runs on every accepted state, L-20).
 */
function nonFiniteNumberTail(value: unknown): string | null {
  if (typeof value === 'number') return Number.isFinite(value) ? null : ` contains a non-finite number (${String(value)})`;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const tail = nonFiniteNumberTail(value[i]);
      if (tail !== null) return `[${String(i)}]${tail}`;
    }
    return null;
  }
  if (value !== null && typeof value === 'object') {
    for (const key in value as Record<string, unknown>) {
      if (!Object.hasOwn(value, key)) continue;
      const tail = nonFiniteNumberTail((value as Record<string, unknown>)[key]);
      if (tail !== null) return `.${key}${tail}`;
    }
  }
  return null;
}

/**
 * The studio-event laws over the UNSTRIPPED log (stabilization 2026-10-22, L-19). Every frozen era
 * strips the kinds it introduced before delegating (V16 `releaseCommitted`, V25 the setup kinds)
 * and re-checks only their shape, so a stripped row escaped the four laws the V14 validator applies
 * to the rest: seq strictly ascending, seq below nextSeq, week not in the future, and a windowed
 * (Tier W) row inside the retention window the tick's compaction enforces. The engine cannot
 * produce such a row; an import can, and the Bridge relies on seq uniqueness. Malformed shapes,
 * and a negative seq or week, are left to the frozen chain, which refuses them by name.
 */
function assertStudioEventSequenceLaw(raw: Record<string, unknown>, context: string): void {
  const events = raw.studioEvents;
  const market = raw.market;
  if (!isRecord(events) || !Array.isArray(events.rows) || !isRecord(market)) return;
  const nextSeq = events.nextSeq;
  const currentWeek = market.tick;
  if (!Number.isInteger(nextSeq) || !Number.isInteger(currentWeek)) return;
  const oldestKeptWeek = (currentWeek as number) - (TUNING.STUDIO_EVENT_WINDOW_WEEKS - 1);
  let previousSeq = -1;
  for (let i = 0; i < events.rows.length; i++) {
    const row = events.rows[i];
    if (!isRecord(row) || !Number.isInteger(row.seq) || !Number.isInteger(row.week)) continue;
    const seq = row.seq as number;
    const week = row.week as number;
    if (seq < 0 || week < 0) continue;
    const label = `state.studioEvents.rows[${String(i)}]`;
    if (seq <= previousSeq) throw new Error(`${context}: ${label}.seq must be strictly ascending`);
    if (seq >= (nextSeq as number)) throw new Error(`${context}: ${label}.seq is at or above nextSeq — the sequence never rewinds`);
    if (week > (currentWeek as number)) throw new Error(`${context}: ${label}.week is in the future`);
    if (typeof row.kind === 'string' && !isTierDStudioEventKind(row.kind as never) && week < oldestKeptWeek) {
      throw new Error(`${context}: ${label}.week is outside the ${String(TUNING.STUDIO_EVENT_WINDOW_WEEKS)}-week retention window and should have been compacted`);
    }
    previousSeq = seq;
  }
}

/** Both roots present; the predecessor chain proves the state without them under the P15B era; then each
 * root's own validator, and the one allocator check over all six roots last. */
export function validateSaveP15B(save: unknown): SaveFileP15B {
  return validateSaveP15BEra(save, false);
}

/** Save49 enters the actual Save48 proof with rights money enabled, never a frozen default. */
function validateSaveP15BEra(save: unknown, rights: boolean, titleState?: GameState, onValidatedWriting?: ValidatedWritingObserver, television = false): SaveFileP15B {
  if (!isRecord(save)) throw new Error('validateSaveP15B: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== P15B_SAVE_VERSION) throw new Error(`validateSaveP15B: expected version ${P15B_SAVE_VERSION}`);
  const raw = v14Record(checkEnvelope(save, 'validateSaveP15B'), 'state');
  // Every number in the live state is finite. The V8 plain-JSON walker only ever saw the V8 roots
  // after the frozen chain stripped the newer ones, so a NaN in a later root passed validation and
  // became `null` on reload (stabilization 2026-10-22, SAVE-07). Only non-finite numbers are
  // refused here: the rest of the plain-JSON law (undefined, holes, non-objects) stays with the
  // named validators, whose refusals must keep firing first (1361-F6 ruling 4).
  // P16 rebase (ledger merge rule for save.ts): both laws are era-independent and run first in whichever
  // validator is live. Under the Save49 era (`rights`) `validateSaveV49` has already run them over its
  // unstripped state, rights root included, so this predecessor proof does not walk the state twice.
  if (!rights) {
    const nonFinite = nonFiniteNumberTail(raw);
    if (nonFinite !== null) throw new Error(`validateSaveP15B: state${nonFinite}`);
    assertStudioEventSequenceLaw(raw, 'validateSaveP15B');
  }
  for (const key of P15B_ROOT_KEYS) {
    if (!Object.hasOwn(raw, key)) throw new Error(`validateSaveP15B: the ${key} root is missing`);
  }
  const era = p15bEraOf(raw, rights, titleState, television);
  // The full state: the predecessor's Legacy validator re-derives each sibling root's recording week and
  // watermark, so it must see the P15B roots; the frozen chain below it strips them (`stripP15Roots`).
  validateP15BPredecessorEra({ ...save, saveVersion: P15B_PREDECESSOR_VERSION, state: raw }, era, false, onValidatedWriting);
  validateCorporateConditionRoot(raw, 'validateSaveP15B', era.closure ?? new Map(), era.rights, new Map([...(era.absorptions?.values() ?? [])].map(a => [a.targetId, a.week])));
  validateStudioClosureRoot(raw, 'validateSaveP15B', { rightsEstate: era.rights, television, ...(titleState === undefined ? {} : { titleState }), ...(era.absorbedPromises === undefined ? {} : { absorptionWithdrawals: era.absorbedPromises.withdrawalEvents }) });
  validateP15Allocator(raw, 'validateSaveP15B', P15B_SEQUENCED_ROOTS);
  return save as SaveFileP15B;
}

/** Adds the two empty roots at the save's own week and the three money kinds at zero on every rival
 * period. No past week is evaluated, no closure or claim is reconstructed, and a second migration is a no-op. */
export function convertToP15BSave(save: P15BPredecessorSave): SaveFileP15B {
  const validated = validateP15BPredecessor(save);
  const old = JSON.parse(JSON.stringify(validated)) as P15BPredecessorSave;
  for (const business of old.state.hollywood?.businesses ?? []) {
    for (const period of business.account.periods) {
      for (const kind of RIVAL_LOAN_KINDS) (period.movements as Record<string, number>)[kind] = 0;
    }
  }
  return validateSaveP15B({ ...old, saveVersion: P15B_SAVE_VERSION, state: { ...old.state, ...initialP15BRoots(old.state.market.tick) } });
}

/** The predecessor steps' own refusals (Save47 fund, Save46 recovery, Save45 P15), appended after this
 * step's rather than masked (founding's convertV47ToV46 pattern). */
function predecessorDowngradeRefusals(state: GameStateP15B): string[] {
  // A frozen builder hands an unversioned state: each predecessor reason is read only where its shape is present.
  const fund = (state as Partial<GameStateP15B>).foundingFunding?.fund ?? null;
  const raw = state as unknown as Record<string, unknown>;
  return [
    ...(fund === null ? [] : [`cannot downgrade or discard the recorded founding fund (${fund.provenance}, ${fund.allocations.length} allocation${fund.allocations.length === 1 ? '' : 's'})`]),
    ...[hasRecoveryShape(raw) ? recoveryDowngradeRefusal(state) : null, p15DowngradeRefusal(state)].filter((reason): reason is string => reason !== null),
  ];
}

/** Lossless only while both roots are empty, every loan movement zero and no loan row written: the roots
 * and the zero movements drop. Anything else refuses once, after validation, naming every reason, this
 * step's first and the predecessor steps' own after it. */
export function convertFromP15BSave(save: SaveFileP15B): P15BPredecessorSave {
  const validated = validateSaveP15B(save);
  const refusal = p15bDowngradeRefusal(validated.state as unknown as Record<string, unknown>);
  if (refusal !== null) throw new Error(`migrateToV${P15B_PREDECESSOR_VERSION}: ${[refusal, ...predecessorDowngradeRefusals(validated.state)].join('; ')}`);
  const detached = JSON.parse(JSON.stringify(validated)) as SaveFileP15B;
  return validateP15BPredecessor({ ...detached, saveVersion: P15B_PREDECESSOR_VERSION, state: stripP15BMoney(stripP15BRoots(detached.state)) });
}

export function migrateToP15BSave(save: SaveFile | { saveVersion: number }): SaveFileP15B {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToP15BSave(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return migrateToP15BSave(convertP17ToPredecessor(save as SaveFileP17));
  if (save.saveVersion === P16_SAVE_VERSION) return migrateToP15BSave(convertV49ToV48(save as SaveFileV49));
  if (save.saveVersion === P15B_SAVE_VERSION) return validateSaveP15B(save);
  return convertToP15BSave(migrateToP15BPredecessor(save));
}
// ── end of the P15B (Save48) block ────────────────────────────────────────────────────────────
// ── P16 (Save49): the rights root and the three rights money kinds ─────────────────────────
// Authority: P16A r3 charter ("At the future actual predecessor's next free save era, add one
// P16-owned versioned root ... migration itself writes only the empty root and invents no past
// transaction"); P16 integration contract §7 group S. At base 6510c971 the next free era is 46;
// the two constants below are the ONLY era numbers P16 code spells, so the parent can renumber at
// landing if another lane's era lands first (see the P16 package REPORT).

// (P16_SAVE_VERSION and P16_PREDECESSOR_SAVE_VERSION are declared beside LIVE_SAVE_VERSION above: the live
// constant is derived from the P16 one, and a module-level derivation must follow its declaration.)
/** The three P16 ledger kinds, admitted only under the "rights-p16" policy. */
export const P16_LEDGER_KINDS = ['rightsConsideration', 'dueDiligenceFee', 'acquisitionOutlay'] as const;


/** The state without the rights root, every other key kept in its order. */
function stripP16Root(raw: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(raw).filter(([key]) => key !== 'rights'));
}

/** The state with the (zero) P16 money kinds dropped from every rival period. Callers refuse non-zero first. */
function stripP16MoneyKinds(raw: Record<string, unknown>): Record<string, unknown> {
  const detached = JSON.parse(JSON.stringify(raw)) as Record<string, unknown>;
  const hollywood = detached.hollywood as HollywoodState | null | undefined;
  for (const business of hollywood?.businesses ?? []) {
    for (const period of business.account.periods) {
      for (const kind of P16_RIVAL_MONEY_KINDS) Reflect.deleteProperty(period.movements, kind);
    }
  }
  return detached;
}

/** The first P15 or P15B root, in allocator order, holding a row stamped with a phase table above the predecessor
 * era's. Every Save48 reader admits phase table 2 at most, so such a row has no Save48 form. */
function currentPhaseHistoryRoot(state: Record<string, unknown>): string | null {
  const current = (value: unknown): boolean => Array.isArray(value) ? value.some(current)
    : isRecord(value) && ((typeof value.phaseOrderVersion === 'number' && value.phaseOrderVersion > 2) || Object.values(value).some(current));
  return P15B_SEQUENCED_ROOTS.find((key) => current(state[key])) ?? null;
}

/** The one P16 downgrade refusal: a recorded rights record, a non-zero rights movement or a rights ledger row. */
function p16DowngradeRefusal(state: Record<string, unknown>): string | null {
  const root = state.rights as RightsRoot | undefined;
  if (root !== undefined) {
    const observationRefusal = observedEstateDowngradeRefusal(state as unknown as GameState);
    if (observationRefusal !== null) return observationRefusal;
    if (!rightsRootIsEmpty({ ...root, estates: [] })) return 'cannot downgrade or discard a recorded rights root';
  }
  if (root !== undefined) { const frontierRefusal = cutoverDowngradeRefusal(state as unknown as GameState); if (frontierRefusal !== null) return frontierRefusal; }
  const hollywood = state.hollywood as HollywoodState | null | undefined;
  for (const business of hollywood?.businesses ?? []) {
    for (const period of business.account.periods) {
      for (const kind of P16_RIVAL_MONEY_KINDS) {
        if ((period.movements[kind] ?? 0) !== 0) return `cannot downgrade or discard a rights money movement (${kind}) of ${business.studioId}`;
      }
    }
  }
  const ledger = state.ledger as readonly { kind: string }[] | undefined;
  if (ledger?.some((row) => (P16_LEDGER_KINDS as readonly string[]).includes(row.kind))) return 'cannot downgrade or discard a rights ledger row';
  return null;
}

/** Current-only structural proof for the real continued-work owner. The same
 * combined selector feeds the native tick; no fabricated own production or old
 * reader authority is introduced. Original paid snapshots use the existing leaf
 * validators, including V25's required setup/plan revision before its projection. */
function validateContinuedWorkShapes(state: GameState): void {
  const rows = state.rights.absorptions;
  if (rows.length === 0) return;
  const people = new Set(state.talent.map(t => t.id));
  const concepts = new Set(state.hollywood?.concepts.map(c => c.id) ?? []);
  let hasContinuedWork = false;
  for (const absorption of rows) {
    const record = v8Record(absorption, 'validateSaveV49.continuedWork');
    for (const key of ['continuedProductions', 'buyerWorkflows', 'workSteps', 'workReleases', 'workCancellations'])
      requiredArray(record, key, 'validateSaveV49.continuedWork');
    const source = state.hollywood?.businesses.find(b => b.studioId === absorption.targetId);
    if (!source) throw new Error('validateSaveV49: continued work source is missing');
    for (const row of absorption.continuedProductions) {
      hasContinuedWork = true;
      const link = v8Record(row, 'validateSaveV49.continuedProduction');
      v8Production(link.originalProduction, 'validateSaveV49.originalContinuedProduction', people, concepts);
      const operations = { ...source.operations, workflows: [link.originalWorkflow] };
      checkOperationsContext({ operations: { ...operations,
        workflows: v25StrippedWorkflows(operations, 'continuedWork.originalOperations', false) },
        activeProductions: [link.originalProduction], engaged: true, founding: null },
        'validateSaveV49.originalContinuedWorkflow', 'rights-p16');
    }
    if (absorption.buyerWorkflows.length > 0) hasContinuedWork = true;
  }
  if (!hasContinuedWork) return;
  const buyers=new Set(rows.filter(a=>a.continuedProductions.length>0 || a.buyerWorkflows.length>0).map(a=>a.buyerId));
  for(const buyer of buyers) {
    const player=buyer===state.hollywood?.playerStudioId;
    const business=player?undefined:state.hollywood?.businesses.find(b=>b.studioId===buyer);
    if(!player && !business)throw new Error('validateSaveV49: continued work actual buyer is missing');
    const operations=buyerOperationsForAllWork(state,buyer),productions=buyerOperatedProductions(state,buyer);
    checkOperationsContext({operations:{...operations,workflows:v25StrippedWorkflows({...operations},'continuedWork.buyerOperations',true)},
      activeProductions:productions,engaged:player?state.economyEngagedEver:true,founding:player?state.founding:null},
      'validateSaveV49.combinedBuyerWork','rights-p16');
    if(player) {
      assertStudioOperationsInvariants(operations,productions,{facilityPolicy:'configured',
        offlineFacilityIds:new Set(operations.facilities.filter(f=>facilityOffline(state,f.id)).map(f=>f.id)),
        sharedOccupancy:{placement:state.placement,technology:state.technology,
          scriptDevelopment:buyerScriptDevelopment(state),castingSessions:state.castingSessions,construction:state.construction,sets:state.sets}});
    } else {
      assertStudioOperationsInvariants(operations,productions,{facilityPolicy:'configured',sharedOccupancy:{scriptDevelopment:business!.development}});
      const installing=new Set(rivalInstallationSlots(state.technology,business!));
      for(const workflow of operations.workflows)for(const held of workflow.reservations)
        if(installing.has(`${held.facilityId}:${held.slot}`))throw new Error('validateSaveV49: rival continued work collides with actual installation');
      if(productions.length>1)throw new Error('validateSaveV49: rival continued work violates native one-production operation');
    }
  }
}

/** The rights root is present and validates at era 49; the actual Save48 chain proves the state without
 * it under the Save49 era flag (its rights money kinds admitted); the rights root validator runs last.
 * P18: `era.television` is passed only by the Save51 proof (through validateSaveP17); it admits the television money
 * kinds and the counterparty licence law, and nothing else. Read as `=== true`, so a stray second argument is inert. */
export function validateSaveV49(save: unknown, era?: { television?: boolean }): SaveFileV49 {
  const television = era?.television === true;
  if (!isRecord(save)) throw new Error('validateSaveV49: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== P16_SAVE_VERSION) throw new Error(`validateSaveV49: expected version ${P16_SAVE_VERSION}`);
  const raw = v14Record(checkEnvelope(save, 'validateSaveV49'), 'state');
  // The era-independent laws first, over the whole live state (stabilization 2026-10-22, SAVE-07 and
  // L-19): the predecessor proof below sees the state without the rights root, so a non-finite number
  // there would otherwise pass and become `null` on reload. The frozen P15B validator keeps both.
  const nonFinite = nonFiniteNumberTail(raw);
  if (nonFinite !== null) throw new Error(`validateSaveV49: state${nonFinite}`);
  assertStudioEventSequenceLaw(raw, 'validateSaveV49');
  if (!Object.hasOwn(raw, 'rights')) throw new Error('validateSaveV49: the rights root is missing');
  // Keep the native writing grant proved by the actual predecessor chain at this
  // save's week. Never re-prove an arriving-week intermediate state or cache it.
  let retirementWriting: RetirementWritingAuthority | undefined;
  validateSaveP15BEra({ ...save, saveVersion: P16_PREDECESSOR_SAVE_VERSION, state: stripP16Root(raw) }, true, raw as unknown as GameState, writing => { retirementWriting = writing; }, television);
  validateRightsRoot(raw, 'validateSaveV49', television
    ? { r4ConsumerLive: false, televisionCounterparty: true, counterpartyConsideration: TUNING.TV_COMMISSIONER_LICENCE_CONSIDERATION }
    : undefined);
  validateEstateJoins(raw as unknown as GameState, 'validateSaveV49');
  validateContinuedWorkShapes(raw as unknown as GameState);
  validateAbsorptionRoot(raw as unknown as GameState, 'validateSaveV49', retirementWriting);
  return save as SaveFileV49;
}

/** Adds observational rights cutover at the genuine predecessor boundary and zero current money kinds.
 * Authentic old closures become typed observations without invented historical title/event transactions. */
export function convertV48ToV49(save: SaveFileV48): SaveFileV49 {
  const validated = validateSaveV48(save);
  const old = JSON.parse(JSON.stringify(validated)) as SaveFileV48;
  for (const business of old.state.hollywood?.businesses ?? []) {
    for (const period of business.account.periods) {
      for (const kind of P16_RIVAL_MONEY_KINDS) period.movements[kind] = 0;
    }
  }
  const current = { ...old.state, rights: cutoverRightsRoot(old.state as unknown as GameState) };
  return validateSaveV49({ ...old, saveVersion: P16_SAVE_VERSION, state: observePredecessorEstates(current) });
}

/** Lossless only while the rights root is empty, every rights movement is zero, no rights ledger row exists
 * and no P15 or P15B row carries the current phase table: the empty root and the zero kinds drop. Otherwise
 * refuses once, by name. */
export function convertV49ToV48(save: SaveFileV49): SaveFileV48 {
  const validated = validateSaveV49(save);
  const state = validated.state as unknown as Record<string, unknown>;
  // P16 rebase round 4 (review O1): this step names table-3 history itself instead of converting and letting the
  // Save48 reader inside it refuse the first table-3 row. Round 5 (O2): here only, so the frozen builders, which share
  // p16DowngradeRefusal, still reach the P15B step's composed reasons on a title-free ticked world.
  const phaseRoot = currentPhaseHistoryRoot(state);
  const refusal = p16DowngradeRefusal(state) ?? (phaseRoot === null ? null : `cannot downgrade or discard current phase history (${phaseRoot})`);
  if (refusal !== null) throw new Error(`migrateToV${P16_PREDECESSOR_SAVE_VERSION}: ${refusal}`);
  const detached = JSON.parse(JSON.stringify(validated)) as SaveFileV49;
  return validateSaveV48({ ...detached, saveVersion: P16_PREDECESSOR_SAVE_VERSION, state: stripP16MoneyKinds(stripP16Root(detached.state)) });
}

export function migrateToV49(save: SaveFile | { saveVersion: number }): SaveFileV49 {
  if (save.saveVersion === P18_SAVE_VERSION) return migrateToV49(convertP18ToPredecessor(save as SaveFileP18));
  if (save.saveVersion === P17_SAVE_VERSION) return convertP17ToPredecessor(save as SaveFileP17);
  if (save.saveVersion === P16_SAVE_VERSION) return validateSaveV49(save);
  return convertV48ToV49(migrateToV48(save));
}

// ── P17 (Save50): the `franchises` root (continuationSave.ts) ─────────────────────────────────
// Rev02 §10 / charter r2 §save: forward-only and root-additive. The root is present only once a franchise property
// exists (it never empties again), so migration from Save49 writes nothing but the version — no franchise, edge or
// meter is inferred from old films — and a downgrade is lossless exactly while the root is absent.

/** The predecessor chain proves the state without the root; then the root's own validator, joined to the rest. */
export function validateSaveP17(save: unknown, era?: { television?: boolean }): SaveFileP17 {
  if (!isRecord(save)) throw new Error('validateSaveP17: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== P17_SAVE_VERSION) throw new Error(`validateSaveP17: expected version ${P17_SAVE_VERSION}`);
  const raw = v14Record(checkEnvelope(save, 'validateSaveP17'), 'state');
  // The era-independent laws over the WHOLE live state first, under the live label (as validateSaveV49 does for its
  // own root): the predecessor proof below sees the state without the franchise root.
  const nonFinite = nonFiniteNumberTail(raw);
  if (nonFinite !== null) throw new Error(`validateSaveP17: state${nonFinite}`);
  assertStudioEventSequenceLaw(raw, 'validateSaveP17');
  validateSaveV49({ ...save, saveVersion: P17_PREDECESSOR_SAVE_VERSION, state: stripP17Roots(raw) }, era?.television === true ? { television: true } : undefined);
  // P17 Shape A: a cameo career credit is a frozen-V8-shaped record, proved by the same leaf against the same people
  // and the player's released films.
  const talentIds = new Set((raw.talent as { id: string }[]).map((t) => t.id));
  const releasedIds = new Set((raw.studio as { releasedFilms: { productionId: string }[] }).releasedFilms.map((f) => f.productionId));
  validateP17Roots(raw, 'validateSaveP17', (value, label) => v8CareerEvent(value, label, talentIds, releasedIds));
  return save as SaveFileP17;
}

/** Save49 → Save50: the version only (an absent root is the empty franchise authority). A second migration is a no-op. */
export function convertPredecessorToP17(save: SaveFileV49): SaveFileP17 {
  const detached = JSON.parse(JSON.stringify(validateSaveV49(save))) as SaveFileV49;
  return validateSaveP17({ ...detached, saveVersion: P17_SAVE_VERSION });
}

/** Lossless only while no franchise exists; a recorded root refuses once, by name, after validation. */
export function convertP17ToPredecessor(save: SaveFileP17): SaveFileV49 {
  const validated = validateSaveP17(save);
  const refusal = p17DowngradeRefusal(validated.state as unknown as Record<string, unknown>);
  if (refusal !== null) throw new Error(`migrateToV${P17_PREDECESSOR_SAVE_VERSION}: ${refusal}`);
  const detached = JSON.parse(JSON.stringify(validated)) as SaveFileP17;
  return validateSaveV49({ ...detached, saveVersion: P17_PREDECESSOR_SAVE_VERSION });
}

export function migrateToP17(save: SaveFile | { saveVersion: number }): SaveFileP17 {
  if (save.saveVersion === P18_SAVE_VERSION) return convertP18ToPredecessor(save as SaveFileP18);
  if (save.saveVersion === P17_SAVE_VERSION) return validateSaveP17(save);
  return convertPredecessorToP17(migrateToV49(save));
}

// ── P18 (Save51): the `television` root (tvSave.ts) ─────────────────────────────────────────────────
// The Save50 guard pattern one step up: forward-only and root-additive. The root exists only once a season has been
// commissioned (it never empties), so migration from Save50 writes nothing but the version and a downgrade is
// lossless exactly while no root, television row or counterparty licence exists.

/** The predecessor chain proves the state without the root under the Save51 era; then the root's own validator. */
export function validateSaveP18(save: unknown): SaveFileP18 {
  if (!isRecord(save)) throw new Error('validateSaveP18: object required');
  v12ExactKeys(save, ['saveVersion', 'seed', 'state', 'broadcastCache'], 'save');
  if (save.saveVersion !== P18_SAVE_VERSION) throw new Error(`validateSaveP18: expected version ${P18_SAVE_VERSION}`);
  const raw = v14Record(checkEnvelope(save, 'validateSaveP18'), 'state');
  // The era-independent laws over the WHOLE live state first, under the live label: the proof below sees the state
  // without the television root.
  const nonFinite = nonFiniteNumberTail(raw);
  if (nonFinite !== null) throw new Error(`validateSaveP18: state${nonFinite}`);
  assertStudioEventSequenceLaw(raw, 'validateSaveP18');
  const prior = stripP18Roots(raw)
  if (Object.hasOwn(raw, 'lotRoadwork')) {
    // The historical placement law must see the frontage the studio built before it can validate a later facility.
    const property = checkPropertyShape(raw.property, true)
    validateLotRoadwork(raw as unknown as GameState)
    prior.property = effectiveRoutes(raw as unknown as GameState, property).property
  }
  validateSaveP17({ ...save, saveVersion: P18_PREDECESSOR_SAVE_VERSION, state: prior }, { television: true });
  validateLandPurchases(raw as unknown as GameState)
  if (!Object.hasOwn(raw, 'lotRoadwork')) validateLotRoadwork(raw as unknown as GameState)
  validateP18Roots(raw, 'validateSaveP18');
  validateStaffPositions(raw as unknown as GameState);
  validateNamedParts(raw as unknown as GameState);
  validateActorTraining(raw as unknown as GameState);
  validateStarTrailers(raw as unknown as GameState);
  validateCastingOutreach(raw as unknown as GameState);
  validateTalentSubmissions(raw as unknown as GameState);
  validateBackgroundCalls(raw as unknown as GameState);
  validateConstructionBuilderEmployment(raw as unknown as GameState);
  return save as SaveFileP18;
}

/** Save50 → Save51: the version only (an absent root is the empty television authority). */
export function convertPredecessorToP18(save: SaveFileP17): SaveFileP18 {
  const detached = JSON.parse(JSON.stringify(validateSaveP17(save))) as SaveFileP17;
  return validateSaveP18({ ...detached, saveVersion: P18_SAVE_VERSION });
}

/** Lossless only while nothing television was recorded; otherwise refuses once, by name, after validation. */
export function convertP18ToPredecessor(save: SaveFileP18): SaveFileP17 {
  const validated = validateSaveP18(save);
  if (validated.state.placement.builderBookings) throw new Error('Cannot downgrade construction Builder bookings');
  const refusal = p18DowngradeRefusal(validated.state as unknown as Record<string, unknown>);
  if (refusal !== null) throw new Error(`migrateToV${P18_PREDECESSOR_SAVE_VERSION}: ${refusal}`);
  const detached = JSON.parse(JSON.stringify(validated)) as SaveFileP18;
  return validateSaveP17({ ...detached, saveVersion: P18_PREDECESSOR_SAVE_VERSION });
}

export function migrateToP18(save: SaveFile | { saveVersion: number }): SaveFileP18 {
  if (save.saveVersion === P18_SAVE_VERSION) return validateSaveP18(save);
  return convertPredecessorToP18(migrateToP17(save));
}
