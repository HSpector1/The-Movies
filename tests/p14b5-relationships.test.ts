import { rightsStripped } from './helpers/p16-era.js'
import { convertV49ToV48, convertV50ToV49, convertV51ToV50 } from '../src/core/save.js'
// 654-T (record 653 NEXT653; plan T1 "independent test-author RED against accepted predecessor").
// P14B.5 First Shared-Work Bond Core — the SYNTHETIC/ENGINE RED: families 1–8 and 10 of the inserted
// expansion (docs/engineering/playability-launch-review/plans/P14-HEADLESS-PLAN.md, "## P14B.5 — First
// Shared-Work Bond Core — task expansion (… audit applied)", the Tests paragraph) plus the family-9
// one-edge `migrateToV30` refusal (record 653 parent ruling (4): every reader-admitted synthetic variant
// lives in this file, B4 plan :391-393). Authored at HEAD 74bd325b on a clean tree; no production,
// helper, fixture or timeout is touched.
//
// RED MECHANISM (memory rule: vite binds a MISSING named export to `undefined`, so a missing symbol
// alone can pass spuriously): every case imports VALUE bindings from the ABSENT `src/core/relationships.ts`,
// so this whole file fails at module resolution (0 collected) until T2 creates the module; the first
// case of every `describe` then asserts each binding it calls is a function/defined, so a partial
// module can never turn a family green by accident.
//
// EXPECTATIONS ARE DERIVED FROM THE LAW, never from current output:
//   scope (1)   the root `relationships: RelationshipEdge[]` at the top level, the edge fields as
//               proposed ("the T1 RED pins the fields it reads, T2 may rename with the ruling recorded");
//   scope (2)   ONE seam `advanceRelationshipsWeek(state, { takes, releases }, week)` at the tick tail
//               between `appendFirstTakes` and `advancePromisesWeek`, minting FROM THE DELTA; guard
//               order copied from `appendFirstTakes` :125-127; every tail driver stamped
//               `week = state.market.tick` (647-B R1); (2a) six pairs in the receipt's seat order with
//               proximity weights and the repeat accelerator; (2b) success/failure at release by
//               `criticScore`; (2c) `recordCancelledAfterFirstTake` at the player cancel, the
//               complement of `breakPromisesOnCancel` :788;
//   scope (3)   integer 0–100, `RELATIONSHIP_BASELINE` 50 (647-B ruling (i) on OPEN 4), tier edges as
//               NAMED constants, drift-on-read with `GRACE`/`RETURN`, tier under `RELATIONSHIP_RULES_VERSION`
//               = 1 with the §5.3 evidence condition (no conflict record ⇒ Strained);
//   scope (4)   `RELATIONSHIP_FAILURE_DELTA > RELATIONSHIP_PROXIMITY_LOW` BY NAME (647-B ruling (ii) on
//               OPEN 5); Enemies/Nemeses unreachable BY RULE;
//   scope (5)   D5 in the chooser with the D1 roster predicate `startWeek < W && (endedWeek === null ||
//               W < endedWeek)`, subject excluded, strict at both ends (647-B D1);
//   scope (6)   `nemesisOnRoster` enumerated, never emitted;  (7) `pairChemistry` read-only, no consumer;
//   scope (8)   no RNG, no order dependence, copy-on-write;   (9) fold-by-count at `RELATIONSHIP_RECENT_CAP`;
//   scope (10)  the V31 root validator and the one-edge downgrade refusal.
//
// INTERPRETATIONS NAMED (the parent rules; none is a refusal):
//   I1. The seven tier edges are read as ONE exported record `RELATIONSHIP_TIER_FLOOR` keyed by tier
//       (`Nemeses` at 0, the other seven the named lower edges); the ladder and the driver kinds are read
//       as the runtime catalogues `RELATIONSHIP_TIERS` / `RELATIONSHIP_DRIVER_KINDS` the validator needs.
//       These NAMES are the RED's; T2 may rename with the ruling recorded (plan scope (1)).
//   I2. A release whose take predates the recording of any edge (a pre-migration take: Q3, no backfill,
//       "edges are minted only by live events") mints NOTHING — the validator's
//       `sharedSuccesses + sharedFailures ≤ sharedProductions` admits no other reading.
//   I3. The "live flop" of family 4 is exercised on the REAL first take and the REAL release fact with
//       ONE field varied (`criticScore` one below the failure edge) fed to the seam directly, labelled
//       IN-MEMORY RELEASE-RESULT VARIANT, because the natural score of the one genuine player picture is
//       not the test's to choose; the natural release is ALSO asserted on whichever branch its real
//       score selects.
//   I4. The D5 sentence is identified as the ONE settled-receipt reason outside the eight frozen
//       sentences of `talentMarket.ts` (six `DESCRIPTOR_REASON` strings and the two fallbacks); its
//       wording is a copy hypothesis, its CLASS (ordering-only, no person, tier or number) is pinned.
//
// PREMISES MEASURED on unchanged source (654-T ledger, scratchpad/654-T-ledger.md): the family-6 base
// (the B.2 T3 controlled staging on `p13-public-commercial-adoption`, subject r04-3, two survivors
// player + r01, three bidders dropped by IMPOSSIBLE attachments, standing equalised) DECLINES at 208
// with "this person could not separate 2 equally ranked proposals." — every landed band ties; the
// player's D1 roster at 208 is exactly the actor signed at 60 for 156 weeks; r01's and r04's are empty.
// The family-1 world (`genuine-v30-first-take-at-five` + assign + schedule + one tick) mints
// `first-take-event-24` at 61 and leaves `rngState` at "2598418427,508725886,1318803286,3129010527";
// the release commits at 64 (Release Ready) and lands at 65 with `releaseTick` 64.

import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it, vi } from 'vitest'
import { applyActions } from '../src/core/actions.js'
import { hiringMarketIds } from '../src/core/employment.js'
import { tick } from '../src/core/tick.js'
import { openLotStaffPool } from '../src/core/lotStaff.js'
import { openTalentIntake } from '../src/core/talentIntake.js'
import * as marketModule from '../src/core/talentMarket.js'
import { publicPreferredTerm, publicPriorityOrder, submitProposal, type FreezeDrop } from '../src/core/talentMarket.js'
import { attachPromise } from '../src/core/promises.js'
import { validateFirstTakeSubjects } from '../src/core/firstTakeSubjects.js'
import { LIVE_SAVE_VERSION, makeSave, migrateToLive, migrateToV25, migrateToV26, migrateToV27, migrateToV28, migrateToV29, migrateToV30, migrateToV31, validateSaveV30, validateSaveV31, validateSaveV33 } from '../src/core/save.js'
import { TUNING } from '../src/core/tuning.js'
import { careerIdentity } from '../src/core/talentSummary.js'
import { advanceTo, fund, p13aGeneratedStudio, player } from './helpers/p14b2-fixtures.js'
import { p15Rows, stripP15 } from './helpers/p15-roots.js'
import { validateSharedMarketRoot } from '../src/core/marketIntegration.js'
import { historicalSave45Comparison } from './helpers/historical-save45-comparison.js'
import type { GameStateV45, CastSlot, FilmResult, GameState, Production, RelationshipEdge, TalentMarketCaseV36, TalentMarketReceipt } from '../src/core/types.js'
import { advanceCorporateConditionWeek } from '../src/core/corporateConditionLive.js'
import { advanceStudioClosureWeek } from '../src/core/studioClosure.js'
// RED-by-design: src/core/relationships.ts does not exist. Every binding below is CALLED.
import {
  RELATIONSHIP_BASELINE, RELATIONSHIP_CANCEL_DELTA, RELATIONSHIP_DRIFT_GRACE_WEEKS, RELATIONSHIP_DRIFT_RETURN_WEEKS,
  RELATIONSHIP_DRIVER_KINDS_V31, RELATIONSHIP_FAILURE_CRITIC_SCORE, RELATIONSHIP_FAILURE_DELTA, RELATIONSHIP_PROXIMITY_HIGH,
  RELATIONSHIP_PROXIMITY_LOW, RELATIONSHIP_PROXIMITY_MID, RELATIONSHIP_RECENT_CAP, RELATIONSHIP_REPEAT_CAP,
  RELATIONSHIP_RULES_VERSION, RELATIONSHIP_SUCCESS_CRITIC_SCORE, RELATIONSHIP_SUCCESS_DELTA, RELATIONSHIP_TIERS,
  RELATIONSHIP_TIER_FLOOR, advanceRelationshipsWeek, currentCloseness, currentTier, driverGain, pairChemistry,
  projectRelationshipsPreV31, recordCancelledAfterFirstTake, requireRelationshipsRoot, validateRelationshipsRoot,
} from '../src/core/relationships.js'
import { validateLiveSave } from './helpers/live-era.js'

// ── shapes read by this RED (plan scope (1) PROPOSED SHAPE; field names pinned here) ────────────────
type Tier = 'Nemeses' | 'Enemies' | 'Strained' | 'Acquaintances' | 'Colleagues' | 'Friends' | 'CloseFriends' | 'Inseparable'
type DriverKind = 'sharedProduction' | 'repeatedCollaboration' | 'sharedSuccess' | 'sharedFailure' | 'cancelledAfterFirstTake'
type Driver = { kind: DriverKind; week: number; ref: string; delta: number }
type Edge = {
  edgeId: string; a: string; b: string; closeness: number; firstSharedWeek: number; lastEventWeek: number
  sharedProductions: number; sharedSuccesses: number; sharedFailures: number; sharedCancellations: number
  // 1320-A S6: Save42 adds this exact counter to every edge at the live validator (era 42).
  sharedCompetitions: number
  peakTier: Tier; peakTierWeek: number; recent: readonly Driver[]
  // 1358-N S6: Save44 adds the competitions log and the romance track to every edge (era 44).
  competitions: RelationshipEdge['competitions']; romance: RelationshipEdge['romance']
}
type Chemistry = { tier: Tier | null; sign: -1 | 0 | 1; reasons: readonly string[] }
type TakeEntry = { studioId: string; production: Production }
const LADDER: readonly Tier[] = ['Nemeses', 'Enemies', 'Strained', 'Acquaintances', 'Colleagues', 'Friends', 'CloseFriends', 'Inseparable']
const KINDS: readonly DriverKind[] = ['sharedProduction', 'repeatedCollaboration', 'sharedSuccess', 'sharedFailure', 'cancelledAfterFirstTake']
// The eight FROZEN settlement sentences of talentMarket.ts (:671-678 DESCRIPTOR_REASON; :877, :885 fallbacks).
const FROZEN_REASONS: ReadonlySet<string> = new Set([
  'their compensation band ranked above the others', 'their term matched what this person prefers', 'they offered an opportunity',
  'their record with this person ranked above the others', 'their studio standing ranked higher', 'they are the current employer',
  'theirs was the only proposal on the table', 'their proposal ranked above the others overall',
])
const TIE_SENTENCE = 'this person could not separate 2 equally ranked proposals.'
// Companion §2.1.7 :120 — the SEVEN-member public orders (asserted against the companion, never the landed array).
const UNPROVEN_ORDER = ['opportunity', 'compensation', 'relationships', 'term', 'trust', 'standing', 'incumbency'] as const
const PROVEN_ORDER = ['compensation', 'term', 'trust', 'relationships', 'incumbency', 'standing', 'opportunity'] as const

// ── T0 corpus (tests/fixtures/p14/genuine-v30-pre-b5/MANIFEST.json; pins read from the MANIFEST at HEAD) ──
const V30_PINS = {
  'first-take-at-five': { raw: '3eab4f7af55917d3a011776850f129dc5dc135da8215d8ebec6845dfb8db620d', gz: '62df3d07eee0a01da767203f51b0ce89edfdb281177511f848a740293ca4ceb7', week: 60 },
  'rival-current-p1-and-p2': { raw: 'c155f636a8758f33e6ee002f124e5da2f51ffb5f37404cbbcf9d7cea736a52a1', gz: 'e2e8ac939875a1b23bd898c10773f707f8c64d77d476802499a591961d2316c1', week: 196 },
  'current-p1': { raw: 'b7a32680df6f002c10829e7edd644a394b9b0cdac1427a7af0aef5395501aebe', gz: 'a13704632d58909b9edc330f2f6d946f3e3fe7bfc1d9d2adb3ab2a430fd540fd', week: 45 },
} as const
type CorpusName = keyof typeof V30_PINS
const corpus = (file: string) => new URL('./fixtures/p14/genuine-v30-pre-b5/' + file, import.meta.url)
const legacyV28 = new URL('./fixtures/p14/legacy-v28-shooting-5.json.gz', import.meta.url)
const sha = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex')
const clone = <T>(value: T): T => structuredClone(value)
// Measured on unchanged source at HEAD 74bd325b (scratchpad/654-T-ledger.md §F1); frozen controls, CANNOT-MOVE class.
const FROZEN = {
  takeEventId: 'first-take-event-24', takeWeek: 61, productionId: 'prod-0052', directorId: 't-dir-01',
  cast: { lead: 't-act-09', antagonist: 't-act-12', support: 't-act-11' } as Record<CastSlot, string>,
  rngAfterTake: '2598418427,508725886,1318803286,3129010527',
  rngAfterRelease: '3273107727,1382938971,2227203681,3129010529',
  releaseCommitWeek: 64, releaseWeek: 65,
  // sha256 of JSON.stringify(post-tick state with the `relationships` key removed) after the family-1 tick.
  // P14C.1 (record 771, approved_behavioral_change): convertV32ToV33 floors
  // 83 of 84 people at the migration boundary (week 60; max |delta| ~0.94, a
  // pure floor — nobody crosses a birthday in this one tick) and adds the
  // `talentProvenance` root, both inside `bytes()`'s digest (it strips only
  // `relationships` and `supersededByPromiseId`). DECISIVE COUNTERFACTUAL
  // (record 771): deleting `talentProvenance` and restoring every
  // talent[].age to its pre-migration float reproduces this OLD digest
  // exactly; stripping the root alone does not — both halves are needed and
  // nothing else in the state moved. Contract 762 §6 authorises the flooring
  // and §11 makes the new root unavoidable.
  // 1332-A row 5 / 1332-F Amendment 2 (repair R3): `firstTakeSubjects` (V40)
  // and every rival period's `termination` movement (V41) join the strip
  // below. This constant itself is UNCHANGED — the record's own counterfactual
  // (1332-measure/probes/mk-cf.py, run [cf-58c89932.json], re-measured in this
  // tree: PROBE after.firstTakeSubjects {"version":1,"cutoverOrdinal":24,
  // "facts":[{"eventId":"first-take-event-24","conceptId":"c-00","genre":
  // "comedy","scriptProjectId":null}]}, PROBE termination movements all 0)
  // shows the wider strip reproduces this exact digest.
  // 1344-F4 ruling 2 (S7): every rival business's Save43 `screenplayShelving`
  // joins the strip below, behind its guard in `bytes()`. This constant is
  // UNCHANGED. Unstripped, x2 (a318722) received 696e3db5... here. The
  // counterfactual is the S10 row 5 probe (1344-stage/s10/probes-r2/
  // s10-row5-take-digest.test.ts.txt, RUNBOOK step 1): the stripped digest must
  // equal this value, and any other value refutes the attribution
  // (declarations-r2.md row 5 f).
  postTakeDigestStripped: '9702aa6869cf80f82d5133f68137427a0ed44c07ce987e8fe2be66bbb60f3d78',
  // The rival chain from `rival-current-p1-and-p2` (196): first post-migration take, its release, the repeat take.
  rival: { studioId: 'studio-aca408ec-r01', firstTake: 'studio-aca408ec-r01:film:11', firstTakeWeek: 213, firstReleaseWeek: 217,
    repeatTake: 'studio-aca408ec-r01:film:6', repeatTakeWeek: 222 },
} as const

// In the current campaign economy the same rival's first repeat is film 12 in week 229.
// Three of film 11's participants return. A second independent rival also starts that week.
// Keep the original V30 capture and historical week-222 witness above intact.
const LIVE_RIVAL_REPEAT = {
  week: 229, filmId: 'studio-aca408ec-r01:film:12', concurrentFilm: 'studio-aca408ec-r02:film:14',
} as const

function fixture(name: CorpusName) {
  const file = `genuine-v30-${name}.json.gz`
  assert.ok(existsSync(corpus(file)), 'T0 NOT COMPLETE: genuine V30 artifact missing: ' + file)
  const compressed = readFileSync(corpus(file))
  const raw = gunzipSync(compressed).toString('utf8')
  expect(sha(compressed)).toBe(V30_PINS[name].gz)
  expect(sha(raw)).toBe(V30_PINS[name].raw)
  const save = validateSaveV30(JSON.parse(raw)) // the genuine frozen validator FIRST
  expect(save.state.market.tick).toBe(V30_PINS[name].week)
  return save
}
/** The lifted V31 world: EMPTY root, everything else the V30 bytes (family 9 proves it byte-for-byte). */
function lifted(name: CorpusName): GameState {
  const state = migrateToLive(fixture(name)).state as GameState
  expect(edges(state)).toEqual([])
  return state
}
const edges = (state: GameState): readonly Edge[] => (state as unknown as { relationships: readonly Edge[] }).relationships
const withEdges = (state: GameState, relationships: readonly Edge[]): GameState => ({ ...state, relationships } as unknown as GameState)
/** The governed strict entry (no manual version stamp): admitted iff the live validator admits it. */
function live(state: GameState): GameState {
  const validated = makeSave(state)
  expect(validated.saveVersion).toBe(LIVE_SAVE_VERSION)
  return validated.state as GameState
}
const canon = (x: string, y: string): [string, string] => (x < y ? [x, y] : [y, x]) // §5.7 :486, code-unit order
const findEdge = (state: GameState, x: string, y: string): Edge | undefined => {
  const [a, b] = canon(x, y)
  return edges(state).find((e) => e.a === a && e.b === b)
}
const weightOf = { HIGH: () => RELATIONSHIP_PROXIMITY_HIGH, MID: () => RELATIONSHIP_PROXIMITY_MID, LOW: () => RELATIONSHIP_PROXIMITY_LOW }
/** The six pairs in the RECEIPT'S OWN SEAT ORDER with the §5.4 :439 proximity class (scope (2a)). */
function seatPairs(take: { directorId: string; cast: Record<CastSlot, string> }): { x: string; y: string; weight: keyof typeof weightOf }[] {
  return [
    { x: take.directorId, y: take.cast.lead, weight: 'HIGH' }, { x: take.directorId, y: take.cast.antagonist, weight: 'MID' },
    { x: take.directorId, y: take.cast.support, weight: 'LOW' }, { x: take.cast.lead, y: take.cast.antagonist, weight: 'HIGH' },
    { x: take.cast.lead, y: take.cast.support, weight: 'MID' }, { x: take.cast.antagonist, y: take.cast.support, weight: 'LOW' },
  ]
}
const clamp = (v: number) => Math.max(0, Math.min(100, v))
/** Independent drift oracle — plan scope (3), the formula as written; never `currentCloseness` as its own oracle. */
function driftOracle(closeness: number, dormant: number): number {
  if (dormant <= RELATIONSHIP_DRIFT_GRACE_WEEKS) return closeness
  const span = Math.min(dormant - RELATIONSHIP_DRIFT_GRACE_WEEKS, RELATIONSHIP_DRIFT_RETURN_WEEKS)
  return closeness + Math.trunc((RELATIONSHIP_BASELINE - closeness) * span / RELATIONSHIP_DRIFT_RETURN_WEEKS)
}
const floor = (tier: Tier): number => (RELATIONSHIP_TIER_FLOOR as Record<Tier, number>)[tier]
function bandOracle(closeness: number): Tier {
  let band: Tier = 'Nemeses'
  for (const tier of LADDER) if (closeness >= floor(tier)) band = tier
  return band
}
/** §5.3 :423-425 under RULES 1: Nemeses/Enemies need a conflict record; B.5 mints none ⇒ those bands READ Strained. */
const tierOracle = (closeness: number): Tier => { const band = bandOracle(closeness); return band === 'Nemeses' || band === 'Enemies' ? 'Strained' : band }
const rank = (tier: Tier) => LADDER.indexOf(tier)
function mintedEdge(index: number, x: string, y: string, weight: number, week: number, ref: string): Edge {
  const [a, b] = canon(x, y)
  const closeness = clamp(RELATIONSHIP_BASELINE + weight)
  return { edgeId: `relationship-edge-${String(index)}`, a, b, closeness, firstSharedWeek: week, lastEventWeek: week,
    sharedProductions: 1, sharedSuccesses: 0, sharedFailures: 0, sharedCancellations: 0, sharedCompetitions: 0, peakTier: tierOracle(closeness), peakTierWeek: week,
    recent: [{ kind: 'sharedProduction', week, ref, delta: weight }], competitions: [], romance: null }
}
/** A STAGED (reader-admitted, validator-checked) edge — never a claim that the engine minted it. */
function stagedEdge(state: GameState, x: string, y: string, closeness: number, lastEventWeek: number, extra: Partial<Edge> = {}): Edge {
  const [a, b] = canon(x, y)
  const tier = tierOracle(closeness)
  return { edgeId: `relationship-edge-${String(edges(state).length)}`, a, b, closeness, firstSharedWeek: lastEventWeek, lastEventWeek,
    sharedProductions: 1, sharedSuccesses: 0, sharedFailures: 0, sharedCancellations: 0, sharedCompetitions: 0, peakTier: tier, peakTierWeek: lastEventWeek,
    recent: [{ kind: 'sharedProduction', week: lastEventWeek, ref: 'staged-production', delta: RELATIONSHIP_PROXIMITY_HIGH }], competitions: [], romance: null, ...extra }
}
const stage = (state: GameState, edge: Edge): GameState => live(withEdges(state, [...edges(state), edge]))
// 735-T (P14B.7): strips `relationships` (this file's own root under test) AND
// the governed `supersededByPromiseId: null` every promise now carries after
// the V31->V32 lift -- an unrelated, universally-additive field that would
// otherwise move the FROZEN postTakeDigestStripped pin below for a reason
// that has nothing to do with relationship-edge minting. Verified (scratch
// probe, archived): stripping both reproduces the ORIGINAL frozen digest
// byte-for-byte, so the pin itself is UNCHANGED -- this is an extension of
// what the control ignores, never a re-measurement of what it asserts.
// P14C.2a: `careerLifecycle` joins the strip for the same reason as
// `supersededByPromiseId` above -- a new, universally-additive root (every
// live state now carries it) that nobody retires across this test's 60-65
// week window, so it is empty on both sides and unrelated to relationship-edge
// minting; excluded here rather than re-pinning the frozen digest.
// P14C.4: the strip is structural (the whole root, key `careerLifecycle`), so
// it excludes `cohorts` too without any change here -- this window (60-65)
// is past the week-52 cohort floor, so `cohorts` may now be non-empty on both
// sides in an eligible hollywood world, but that no longer matters: the root
// is dropped wholesale before comparison either way.
// 1332-A row 5 / 1332-F Amendment 2 (repair R3): `firstTakeSubjects` (V40,
// whole root) and every rival period's `termination` movement (V41, one
// scalar key) join the strip for the same reason `relationships` does -- both
// are additive schema, not facts this CANNOT-MOVE control is about. Unlike
// `supersededByPromiseId`/`variant` above, `firstTakeSubjects` carries real
// per-take content (conceptId/genre/scriptProjectId), so a bare
// existence-strip would leave that content outside every assertion once it
// leaves the digest (1332-B blocking item 2); the guard below asserts it in
// full, by the LAW's own validator, before the strip runs.
// 1344-F4 ruling 2 (S7, the 1332-A :84-90 guard-before-strip form): Save43
// gives every rival business `screenplayShelving`, empty at the lift
// (src/core/save.ts:10676-10685), and this window's ONE tick can add at most a
// rejection count of 1 (src/core/hollywoodTick.ts:268-274). The guard below
// throws unless every business holds version 1, nothing shelved, no commission
// hold and only count-1 rejections on active ready ordinals, and no
// `screenplayShelved` receipt exists; only then does the strip drop the key.
// 1361-N S10 (1361-F7 ruling 4, the same 1332-A :84-90 guard-before-strip form): Save45 gives
// every live state the four P15 roots. convertV44ToV45 writes them empty at takeWorld's migration
// (src/core/save.ts:10980-10984) and the one tick moves `sharedMarket.recordedFromWeek`
// (src/core/tick.ts:1131), so the unstripped digest moved: 1361-M2 received 80fe2347... here
// (m2-core.txt:330595). This window (weeks 60 to 61) reaches no quarter week (13 divides
// neither), so every root holds no row. The guard below throws unless `p15Rows` finds none and
// `p15Sequence.next` is still 1; only then does the strip drop the four roots. The RED helper's
// one list names them (tests/helpers/p15-roots.ts, read only), so a later P15 root joins this
// guard. `postTakeDigestStripped` stays UNCHANGED: the guarded strip must reproduce it, and any
// other value refutes the attribution.
// 1365 (1370-AR r3): the activated market law writes its first batch inside this very window (one rival
// release at week 60), so the "no row" premise moved while the digest did not: the zero-pressure first batch
// is admitted by the guard below and stripped, and `postTakeDigestStripped` is reproduced byte for byte
// (evidence/r3/p14b5-witness-r3tree.json against -r8head.json). The constant stays UNCHANGED.
const bytes = (state: GameState | GameStateV45): string => {
  // P14C.2b: before the structural strip below silently drops the whole root,
  // confirm it is dropping no retirement-extension authority — this window
  // (60-65) never reaches a settled extension either.
  if (state.careerLifecycle.records.some((record) => (record as unknown as { extensionUsed?: boolean }).extensionUsed === true)) {
    throw new Error('bytes: a settled retirement extension would be silently dropped by this strip')
  }
  // 1332-F Amendment 2: assert `firstTakeSubjects`'s full content (version,
  // cutoverOrdinal, and every fact's eventId/conceptId/genre/scriptProjectId
  // agreement with its owning concept/production/released film) BEFORE the
  // strip below drops the whole root -- by calling the LAW's own validator
  // (src/core/firstTakeSubjects.ts:36-89, the exact function `promises.ts:1633`
  // invokes at saveVersion 40), never a reimplementation and never the probe
  // output. Any drift in any field throws loudly here instead of silently
  // leaving the digest.
  validateFirstTakeSubjects(state as unknown as Record<string, unknown>)
  // 1332-A rule 3: the widened `termination` movement (V41) is a bare scalar
  // per rival period with no sub-structure -- throw if a real (non-zero) one
  // would be silently dropped by the strip below, the same guard-before-strip
  // convention as `extensionUsed` above.
  for (const business of state.hollywood?.businesses ?? []) {
    for (const period of business.account.periods) {
      if (period.movements.termination !== 0) {
        throw new Error('bytes: a real rival termination movement would be silently dropped by this strip')
      }
      // P15B (1370-ar): the three loan money kinds (added at the P15B step) under the same guard-before-strip rule.
      for (const kind of ['loanPrincipal', 'loanInstallment', 'claimPayment'] as const) {
        // r2: a predecessor-era comparison state (historicalSave45Comparison) carries no such key; absence is zero, not money.
        if ((period.movements[kind] ?? 0) !== 0) throw new Error(`bytes: a real rival ${kind} movement would be silently dropped by this strip`)
      }
    }
  }
  // 1344-F4 ruling 2: the shelving guard, before the strip below drops the key.
  for (const business of state.hollywood?.businesses ?? []) {
    const { version, rejections, shelved, commissionHoldUntilWeek } = business.screenplayShelving
    if (version !== 1 || shelved.length !== 0 || commissionHoldUntilWeek !== 0 || rejections.some((r) => r.count !== 1
      || !business.activeScriptOrdinals.includes(r.ordinal) || business.development.projects[r.ordinal]?.status !== 'ready')) {
      throw new Error(`bytes: ${business.studioId} screenplayShelving holds more than one tick's lawful count and would be silently dropped by this strip`)
    }
  }
  if (state.hollywood?.receipts.some((r) => r.kind === 'screenplayShelved')) {
    throw new Error('bytes: a screenplayShelved receipt exists, so the screenplayShelving strip would hide a real shelving')
  }
  // 1361-N S10: the P15 guard, before the strip below drops the four roots. Pre-1365 it read
  // `p15Rows(state).length > 0 || state.p15Sequence.next !== 1` and threw on any row at all.
  // 1365 (1370-AR r3, the 1361-N S9 first-guard-moved form): with P15A.1(c) active the same tick writes the
  // week's market batch (one row per rival picture at remainingTicks 1, src/core/tick.ts:537 and :1142).
  // Over the root the migration wrote empty there is no active exposure, so every row carries pressure 0 and
  // factor exactly 1 (src/core/sharedMarket.ts pressureFactor: 1 - 0.15 * (1 - e^0)), which moves no revenue;
  // everything outside the four roots stays byte-identical and the guarded strip still reproduces
  // `postTakeDigestStripped` (measured: evidence/r3/p14b5-witness-r3tree.json, ONE row, studio-aca408ec-r04:film:6
  // at week 60, P=0, f=1, p15DomainSequence 1, p15Sequence.next 2; the same digest at R8 HEAD with no row). The
  // guard admits exactly that class, through the law's own root validator, and refuses every other P15 fact.
  const marketRows = p15Rows(state, ['sharedMarket']) as unknown as { pressure: number; factor: number }[]
  const lawfulZeroPressureBatch = marketRows.length === p15Rows(state).length && state.p15Sequence.next === 1 + marketRows.length
    && marketRows.every((row) => row.pressure === 0 && row.factor === 1)
  if (!lawfulZeroPressureBatch) {
    throw new Error('bytes: a P15 row with effect (pressure, a factor below 1, a Power Ranking or Legacy row) or an unaccounted allocation exists, so the P15 strip would hide real authority')
  }
  if ('rights' in state && state.rights.licences.length + state.rights.offers.length + state.rights.transactions.length + state.rights.diligence.length + state.rights.estates.length + state.rights.absorptions.length > 0) {
    throw new Error('bytes: a rights instrument exists, so the P16 strip would hide real authority')
  }
  if (state.ledger.some(row => ['rightsConsideration', 'dueDiligenceFee', 'acquisitionOutlay', 'estateSaleProceeds'].includes(row.kind))) {
    throw new Error('bytes: a rights ledger row cannot be projected away')
  }
  for (const business of state.hollywood?.businesses ?? []) for (const period of business.account.periods) {
    for (const kind of ['rightsConsideration', 'dueDiligenceFee', 'acquisitionOutlay', 'estateSaleProceeds'] as const) {
      if ((period.movements[kind] ?? 0) !== 0) throw new Error('bytes: a real rights money movement cannot be projected away')
    }
  }
  if (marketRows.length > 0) validateSharedMarketRoot(state as unknown as Record<string, unknown>, 'bytes', 'rights' in state)
  const strippedHollywood = state.hollywood === null ? null : { ...state.hollywood,
    businesses: state.hollywood.businesses.map(({ screenplayShelving: _shelving, ...business }) => ({ ...business,
      account: { ...business.account, periods: business.account.periods.map((period) => {
        const { termination: _t, loanPrincipal: _lp, loanInstallment: _li, claimPayment: _cp, rightsConsideration: _rc, dueDiligenceFee: _dd, acquisitionOutlay: _ao, estateSaleProceeds: _esp, ...movements } = period.movements
        return { ...period, movements }
      }) } })) }
  const { relationships: _r, careerLifecycle: _cl, firstTakeSubjects: _fts, rights: _rights, ...rest } = stripP15(state) as Record<string, unknown> & {
    promises: Record<string, unknown>[]
    talentMarket: { cases: Record<string, unknown>[] } & Record<string, unknown>
  }
  const promises = rest.promises.map((p) => { const { supersededByPromiseId: _s, ...legacy } = p; return legacy })
  // P14C.2b: every case now carries `variant` (V36's own additive default,
  // `'expiry'` here since this window never settles an extension) -- stripped
  // for the same reason `supersededByPromiseId` is: a pure schema addition,
  // not a fact this CANNOT-MOVE control is about.
  const talentMarket = { ...rest.talentMarket, cases: rest.talentMarket.cases.map((c) => { const { variant: _v, ...legacy } = c; return legacy }) }
  return JSON.stringify({ ...rest, promises, talentMarket, hollywood: strippedHollywood })
}
// P14C.2a: `stripRoot` builds a pre-V31 view for the relationships-root-presence
// fault test above (family 1's first `it`) -- it strips only the one root that
// test is about. The state it receives already carries a genuine `careerLifecycle`
// root from the lift/tick chain; nothing in that test inspects or depends on it,
// so it stays, undecided-by-omission on purpose, not by oversight.
function stripRoot(state: GameState): GameState { const { relationships: _r, ...rest } = state as unknown as Record<string, unknown>; return rest as unknown as GameState }

// The first live tick of this week-60 historical save admits these nine named entrants.
// Reconstruct their full profiles and all indexes before comparing the earlier population
// with its original digest. Changes to the other 84 people remain visible to the control.
function beforeFirstIntake(state: GameState): GameState {
  const entrantIds = new Set(['lot-cleaner-01', 'lot-cleaner-02', 'lot-builder-01', 'lot-builder-02',
    'intake-1-comedy', 'intake-1-drama', 'intake-1-writer', 'intake-1-director', 'intake-1-wrestling'])
  const historicalId = (id: string) => !entrantIds.has(id)
  expect(state.talent.filter(p => entrantIds.has(p.id)).map(p => p.id)).toEqual([...entrantIds])
  const prior = {
    ...state,
    talent: state.talent.filter(p => historicalId(p.id)),
    freeAgents: state.freeAgents.filter(historicalId),
    talentProvenance: { ...state.talentProvenance,
      rows: state.talentProvenance.rows.filter(row => historicalId(row.personId)),
      due: state.talentProvenance.due.map(bucket => ({ ...bucket, personIds: bucket.personIds.filter(historicalId) }))
        .filter(bucket => bucket.personIds.length > 0) },
    careerLifecycle: { ...state.careerLifecycle,
      professionAnchors: state.careerLifecycle.professionAnchors.filter(row => historicalId(row.personId)) },
  }
  expect(openTalentIntake(openLotStaffPool(prior))).toEqual(state)
  return prior
}

// ── the family-1 world: the genuine player picture at remainingTicks 5, the take scheduled, ONE tick ──
let takeCache: { pre: GameState; after: GameState; production: Production } | undefined
function takeWorld() {
  if (takeCache === undefined) {
    const state = lifted('first-take-at-five')
    const production = state.studio.activeProductions.find((p) => p.id === FROZEN.productionId)
    assert.ok(production, 'T0 premise: prod-0052 missing on genuine-v30-first-take-at-five')
    expect(production.remainingTicks).toBe(5)
    expect(production.directorId).toBe(FROZEN.directorId)
    expect(production.cast).toEqual(FROZEN.cast)
    expect(state.firstTakes.some((t) => t.productionId === production.id)).toBe(false)
    const pre = applyActions(state, [{ kind: 'assignShootingDirector', productionId: production.id, directorId: production.directorId },
      { kind: 'scheduleShootingTake', productionId: production.id }])
    expect(edges(pre)).toEqual([]) // an action mints nothing (S20: the take is the event)
    const after = tick(pre)
    takeCache = { pre, after, production: clone(production) }
  }
  return { pre: clone(takeCache.pre), after: clone(takeCache.after), production: clone(takeCache.production) }
}
/** The real release: Release Ready at 64, the ONE explicit commitment, landed at 65 (releaseTick 64). */
let releaseCache: { before: GameState; after: GameState; film: FilmResult } | undefined
function releaseWorld() {
  if (releaseCache === undefined) {
    let state = takeWorld().after
    for (let guard = 0; state.operations.workflows.find((w) => w.productionId === FROZEN.productionId)?.phase !== 'releaseReady'; guard++) {
      if (guard > 6) throw new Error('UNEXECUTED premise: the genuine picture never reached Release Ready within 6 ticks of its take')
      state = tick(state)
    }
    expect(state.market.tick).toBe(FROZEN.releaseCommitWeek)
    const before = applyActions(state, [{ kind: 'commitPictureToRelease', productionId: FROZEN.productionId }])
    const after = tick(before)
    const film = after.studio.releasedFilms.find((f) => f.productionId === FROZEN.productionId)
    assert.ok(film, 'UNEXECUTED premise: the committed picture did not release on the next tick')
    expect(after.market.tick).toBe(FROZEN.releaseWeek)
    expect(film.releaseTick).toBe(FROZEN.releaseWeek - 1) // tick.ts :623/:642 — the pre-increment week
    releaseCache = { before, after, film: clone(film) }
  }
  return { before: clone(releaseCache.before), after: clone(releaseCache.after), film: clone(releaseCache.film) }
}
/** The rival chain on `rival-current-p1-and-p2` (196): states after the first post-migration rival take, its release
 * and the same studio's repeat take. Weeks are FROZEN premises (the 208 churn on this campaign is not D5-exposed:
 * ledger §C), asserted, never searched for. */
type RivalWorlds = { atFirstTake: GameState; beforeFirstTake: GameState; atRelease: GameState; beforeRelease: GameState; atRepeat: GameState; beforeRepeat: GameState }
let rivalCache: RivalWorlds | undefined
function rivalWorld(): RivalWorlds {
  if (rivalCache === undefined) {
    let state = lifted('rival-current-p1-and-p2')
    const takesBefore = state.firstTakes.length
    const out: Partial<RivalWorlds> = {}
    for (let guard = 0; state.market.tick < LIVE_RIVAL_REPEAT.week; guard++) {
      if (guard > 40) throw new Error('UNEXECUTED premise: the rival chain did not reach the repeat take')
      const before = state
      state = tick(state)
      const week = state.market.tick
      const newTakes = state.firstTakes.slice(before.firstTakes.length)
      const newFilms = state.hollywood!.films.slice(before.hollywood!.films.length)
      if (week === FROZEN.rival.firstTakeWeek) {
        expect(newTakes.map((t) => t.productionId)).toEqual([FROZEN.rival.firstTake]) // moved premise ⇒ loud
        expect(state.firstTakes.length).toBe(takesBefore + 1)
        out.beforeFirstTake = before; out.atFirstTake = state
      } else if (week === FROZEN.rival.firstReleaseWeek) {
        expect(newFilms.map((f) => f.filmId)).toEqual([FROZEN.rival.firstTake])
        out.beforeRelease = before; out.atRelease = state
      } else if (week === LIVE_RIVAL_REPEAT.week) {
        expect(newTakes.map((t) => t.productionId)).toEqual([LIVE_RIVAL_REPEAT.filmId, LIVE_RIVAL_REPEAT.concurrentFilm])
        out.beforeRepeat = before; out.atRepeat = state
      } else {
        expect(newTakes).toEqual([]) // no other take before the measured repeat on this chain (measured)
      }
    }
    for (const key of ['atFirstTake', 'beforeFirstTake', 'atRelease', 'beforeRelease', 'atRepeat', 'beforeRepeat'] as const) {
      assert.ok(out[key], `chain premise: ${key} was not reached on the rival chain (moved chain, not a pass)`)
    }
    rivalCache = out as RivalWorlds
  }
  return clone(rivalCache)
}

// ── the family-6 base: the B.2 T3 controlled staging (plan :573) under the D1 predicate (647-B R7) ──
// Two survivors (player + r01), every landed band equal, three bidders dropped by IMPOSSIBLE attachments;
// the player's roster at 208 holds ONE off-cycle `player-contract` row (signed at 60 for 156 weeks), one row
// closed AT 208 (signed at 0 for 208 weeks) and nothing else. Measured on unchanged source: DECLINE by the tie order.
const F6 = { seed: 'p13-public-commercial-adoption', subject: 'person-studio-5a47d054-r04-3', incumbent: 'studio-5a47d054-r04', W: 208 } as const
function signActor(state: GameState, termWeeks: number, exclude: readonly string[] = []) {
  const id = hiringMarketIds(state, state.market.tick).map((i) => state.talent.find((t) => t.id === i))
    .find((t) => t?.role === 'actor' && !exclude.includes(t.id))?.id
  if (id === undefined) throw new Error('fixture premise failed: no signable actor')
  return { state: applyActions(state, [{ kind: 'signContract', talentId: id, termWeeks }]), id }
}
/** The D1 predicate (plan scope (5)): strict at W on both ends, subject excluded. */
function rosterAt(state: GameState, issuer: string, subject: string, week: number): string[] {
  return state.hollywood!.employment
    .filter((e) => e.studioId === issuer && e.terms.talentId !== subject && e.terms.startWeek < week && (e.endedWeek === null || week < e.endedWeek))
    .map((e) => e.terms.talentId)
}
type F6Base = { at207: GameState; playerId: string; r01: string; reliable: string; closedAtW: string; offCycle: string; free: string }
let f6Cache: F6Base | undefined
function f6Base(): F6Base {
  if (f6Cache === undefined) {
    let state = fund(p13aGeneratedStudio(F6.seed))
    const reliable = signActor(state, 52); state = reliable.state // ranToEnd at 52: the player's Reliable studio fallback
    const closedAtW = signActor(state, 208, [reliable.id]); state = closedAtW.state // 0 → 208: closed AT W by finishHollywoodWeek
    state = advanceTo(state, 60)
    const offCycle = signActor(state, 156, [reliable.id, closedAtW.id]); state = offCycle.state // 60 → 216: ON the roster at 208
    state = advanceTo(state, 195)
    let preMarket196: GameState | undefined
    const real = marketModule.advanceTalentMarketWeek
    const capture = vi.spyOn(marketModule, 'advanceTalentMarketWeek').mockImplementation((input) => {
      if (input.market.tick === 196) preMarket196 = clone(input)
      return real(input)
    })
    try { tick(state) } finally { capture.mockRestore() }
    if (preMarket196 === undefined) throw new Error('F6 premise: no real week-196 market input captured')
    state = preMarket196
    // P15B (1370-ar): the captured input predates the tick's end-of-tick P15 steps for week 196, so the condition
    // step and the closure phase run on it here (the weekly evaluation the next tick requires), from its own cash.
    state = advanceStudioClosureWeek(advanceCorporateConditionWeek(state))
    const playerId = player(state)
    const row = state.hollywood!.employment.find((e) => e.studioId === F6.incumbent && e.terms.talentId === F6.subject && e.endedWeek === null)
    assert.ok(row, 'F6 premise: the subject holds no live r04 row at 196')
    expect(row.terms.endWeekExclusive).toBe(F6.W)
    expect(state.talentMarket.cases.some((c) => c.talentId === F6.subject)).toBe(false)
    const counter = state.talentMarket.receipts.length
    const kase: TalentMarketCaseV36 = { talentId: F6.subject, subjectStudioId: F6.incumbent, contractId: row.contractId, openedWeek: 196, outcome: null, closedWeek: null, reason: null, variant: 'expiry' }
    const discovery: TalentMarketReceipt = { eventId: `talent-market-event-${String(counter)}`, kind: 'discovered', week: 196, talentId: F6.subject, studioId: F6.incumbent, reasons: [], dropped: [] }
    state = { ...state, talentMarket: { ...state.talentMarket, cases: [...state.talentMarket.cases, kase], receipts: [...state.talentMarket.receipts, discovery] } }
    const entered = state.hollywood!.identities.filter((s) => s.enteredWeek !== null)
    expect(entered).toHaveLength(5)
    for (const issuer of entered) state = submitProposal(state, { talentId: F6.subject, issuerStudioId: issuer.studioId, termWeeks: 208, premiumTier: 1 })
    state = advanceTo(marketModule.advanceTalentMarketWeek(state), 207)
    expect(marketModule.currentProposals(state, F6.subject)).toHaveLength(5)
    const r01 = entered.find((s) => s.studioId.endsWith('-r01'))!.studioId
    for (const issuer of entered.filter((s) => ![playerId, r01].includes(s.studioId))) {
      // The B.2 T3 device: a staged IMPOSSIBLE draft is refused at freeze (promiseNotFeasible); no drop is forged.
      state = attachPromise(state, F6.subject, issuer.studioId, { family: 'APPEARANCE_COUNT', predicate: { count: 999 }, windowStartWeek: 415, dueWeekExclusive: 416 })
    }
    // Explicit synthetic Standing INPUT (identical in every branch), never a claimed standing event.
    const standing = state.hollywood!.businesses.find((b) => b.studioId === r01)!.standing
    state = { ...state, studio: { ...state.studio, standing: { ...standing } } }
    // 662-T2b amendment (RED-side premise, no law decided): the hiring market rotates every
    // HIRING_MARKET_ROTATION_WEEKS (13) and 208 = 16 x 13 opens a new epoch, so the week-207 listing is
    // resampled at 208. The committed-at-W probe signs the SAME actor at 207 (branch ii) and inside the 208
    // pass (branch i), so the actor must be listed in BOTH weeks; the :851 guard still measures the 208 listing
    // on the real pre-market input, never a forged row.
    // 809 repair (approved_behavioral_change, record 788): C.2a's idle retirements thin the week-207/208
    // rotation to exactly one both-weeks actor, and on this seed it is always whoever plays `reliable`
    // (measured: reserving a different actor for `reliable` just moves the same coupling to the new
    // choice — record 809 tried it). `reliable`'s own contract ends at week 52, well before W, so by W it
    // is itself a free agent satisfying the D1 predicate; it is never asserted by identity anywhere else
    // in family 6 (grepped), so it is not "reserved" in any sense the assertions depend on — only
    // `closedAtW`/`offCycle` are genuinely spoken for (their own sub-tests need them on-roster at W).
    // Excluding only those from the search lets `free` resolve to `reliable`, the actual lawful
    // both-weeks/not-on-roster actor at the current engine, with no assertion weakened.
    const listedAt208 = new Set(hiringMarketIds(state, F6.W))
    const free = hiringMarketIds(state, 207).map((i) => state.talent.find((t) => t.id === i))
      .find((t) => t?.role === 'actor' && listedAt208.has(t.id) && ![closedAtW.id, offCycle.id].includes(t.id))?.id
    if (free === undefined) throw new Error('F6 premise: no actor listed at both 207 and 208 for the committed-at-W probe')
    expect(state.market.tick).toBe(207)
    // 662-T2 amendment (658-W item 1; plan (2a) is symmetric across studios — family 2 asserts a RIVAL take mints
    // six edges, so the root is NOT empty on this campaign at 207). The premise family 6 needs: the player filmed
    // nothing (no player take), so no edge touches anyone on the player's roster at W — the staged edge is the
    // ONLY D5 signal the player can hold, and the base is a pure tie.
    expect(state.firstTakes.filter((t) => t.studioId === playerId)).toEqual([])
    const playerRosterAtW = new Set(rosterAt(state, playerId, F6.subject, F6.W))
    expect(playerRosterAtW.has(offCycle.id)).toBe(true)
    expect(edges(state).filter((e) => playerRosterAtW.has(e.a) || playerRosterAtW.has(e.b))).toEqual([])
    expect(findEdge(state, F6.subject, offCycle.id)).toBeUndefined()
    f6Cache = { at207: state, playerId, r01, reliable: reliable.id, closedAtW: closedAtW.id, offCycle: offCycle.id, free }
  }
  return clone(f6Cache)
}
function settlementAt208(state: GameState) {
  const receipt = state.talentMarket.receipts.find((r) => r.talentId === F6.subject && r.week === F6.W && (r.kind === 'settled' || r.kind === 'declined'))
  assert.ok(receipt, 'F6: no settlement receipt at 208')
  return receipt
}
const newSentences = (reasons: readonly string[]) => reasons.filter((s) => !FROZEN_REASONS.has(s))

// ─────────────────────────────────────────────────────────────────────────────────────────────────────
describe('P14B.5 T1 — the module and its named exports exist (RED at import; never a spurious pass)', () => {
  it('every binding this file calls is a function or a defined constant', () => {
    for (const fn of [advanceRelationshipsWeek, recordCancelledAfterFirstTake, currentCloseness, currentTier, pairChemistry,
      validateRelationshipsRoot, projectRelationshipsPreV31, driverGain, requireRelationshipsRoot, migrateToV31, validateSaveV31]) {
      expect(typeof fn).toBe('function')
    }
    for (const constant of [RELATIONSHIP_BASELINE, RELATIONSHIP_PROXIMITY_HIGH, RELATIONSHIP_PROXIMITY_MID, RELATIONSHIP_PROXIMITY_LOW,
      RELATIONSHIP_REPEAT_CAP, RELATIONSHIP_SUCCESS_DELTA, RELATIONSHIP_FAILURE_DELTA, RELATIONSHIP_CANCEL_DELTA,
      RELATIONSHIP_SUCCESS_CRITIC_SCORE, RELATIONSHIP_FAILURE_CRITIC_SCORE, RELATIONSHIP_DRIFT_GRACE_WEEKS,
      RELATIONSHIP_DRIFT_RETURN_WEEKS, RELATIONSHIP_RECENT_CAP, RELATIONSHIP_RULES_VERSION]) {
      expect(Number.isInteger(constant)).toBe(true)
    }
    expect(RELATIONSHIP_TIER_FLOOR).toBeDefined()
    expect([...RELATIONSHIP_TIERS]).toEqual(LADDER)
    expect([...RELATIONSHIP_DRIVER_KINDS_V31].sort()).toEqual([...KINDS].sort())
  })

  it('the hypothesis constants carry the companion values named in the expansion and the ONE pinned relation', () => {
    // 647-B ruling (i) on OPEN 4: integer 0–100, baseline 50 fixed (§5.1 :401's random 45–55 replaced by one constant).
    expect(RELATIONSHIP_BASELINE).toBe(50)
    expect(RELATIONSHIP_DRIFT_GRACE_WEEKS).toBe(52) // §5.5 :467
    expect(RELATIONSHIP_DRIFT_RETURN_WEEKS).toBe(260) // §5.5 :467
    expect(RELATIONSHIP_RECENT_CAP).toBe(8) // OPEN 16 as folded
    // 1348-C: moves by ruling (1347-F Amendment 2, "RELATIONSHIP_RULES_VERSION moves to 2";
    // 1347-A §3:86) — the conflict-evidence gate (D-1312-1) is rules version 2, not a routine
    // implementation detail. Was `.toBe(1)`.
    expect(RELATIONSHIP_RULES_VERSION).toBe(2)
    // 647-B ruling (ii) on OPEN 5: pinned BY NAME — a relation between two hypotheses, not a value.
    expect(RELATIONSHIP_FAILURE_DELTA).toBeGreaterThan(RELATIONSHIP_PROXIMITY_LOW)
    // §5.4 :439 proximity classes: director–lead / co-leads highest, supporting lowest.
    expect(RELATIONSHIP_PROXIMITY_HIGH).toBeGreaterThanOrEqual(RELATIONSHIP_PROXIMITY_MID)
    expect(RELATIONSHIP_PROXIMITY_MID).toBeGreaterThanOrEqual(RELATIONSHIP_PROXIMITY_LOW)
    for (const delta of [RELATIONSHIP_PROXIMITY_LOW, RELATIONSHIP_REPEAT_CAP, RELATIONSHIP_SUCCESS_DELTA, RELATIONSHIP_FAILURE_DELTA, RELATIONSHIP_CANCEL_DELTA]) {
      expect(delta).toBeGreaterThan(0) // every driver has a sign (§5.4); a zero delta would be a driver with no effect
    }
    expect(RELATIONSHIP_SUCCESS_CRITIC_SCORE).toBeGreaterThanOrEqual(RELATIONSHIP_FAILURE_CRITIC_SCORE) // "above a threshold" / below one; a gap may be empty, never inverted
    // The seven tier edges (I1): strictly ascending, Nemeses at 0, the baseline INSIDE Acquaintances (§5.3 :426 "neutral baseline").
    expect(floor('Nemeses')).toBe(0)
    for (let i = 1; i < LADDER.length; i++) expect(floor(LADDER[i]!)).toBeGreaterThan(floor(LADDER[i - 1]!))
    expect(floor('Inseparable')).toBeLessThanOrEqual(100)
    expect(RELATIONSHIP_BASELINE).toBeGreaterThanOrEqual(floor('Acquaintances'))
    expect(RELATIONSHIP_BASELINE).toBeLessThan(floor('Colleagues'))
    // OPEN 1 (Q2, stays OPEN): the reversible mechanism is a pure pass-through today.
    const world = takeWorld().after
    expect(driverGain(world, FROZEN.cast.lead, FROZEN.directorId, RELATIONSHIP_PROXIMITY_HIGH)).toBe(RELATIONSHIP_PROXIMITY_HIGH)
    expect(driverGain(world, FROZEN.cast.lead, FROZEN.directorId, -RELATIONSHIP_FAILURE_DELTA)).toBe(-RELATIONSHIP_FAILURE_DELTA)
  })
})

// ─────────────────────────────────────────────────────────────────────────────────────────────────────
describe('family 1 — EDGE MINTING at the tick tail from the advance\'s delta (scope (2), (2a))', () => {
  it('the seam exists and refuses in the copied guard order: empty delta before the root guard, then the LOUD root guard, then hollywood null', () => {
    expect(typeof advanceRelationshipsWeek).toBe('function')
    const world = takeWorld().pre
    const rootless = stripRoot(world)
    // appendFirstTakes :125-127 order (647-B record-only): an EMPTY delta returns the state unchanged BEFORE the root guard.
    expect(advanceRelationshipsWeek(rootless, { takes: [], releases: [] }, world.market.tick)).toBe(rootless)
    // A non-empty delta on a state without the root is a migration fault, refused loudly (the requirePromiseRoots model :88-92).
    const production = world.studio.activeProductions.find((p) => p.id === FROZEN.productionId)!
    const entry: TakeEntry = { studioId: player(world), production }
    expect(() => advanceRelationshipsWeek(rootless, { takes: [entry], releases: [] }, world.market.tick)).toThrow(/relationships|V31|migrate/i)
    expect(() => requireRelationshipsRoot(rootless)).toThrow(/relationships|V31|migrate/i)
    expect(requireRelationshipsRoot(world)).toBeUndefined()
  })

  it('advancing the genuine player picture through its first take mints EXACTLY six edges in the receipt\'s seat order, each with the proximity delta and every week = the tail week', () => {
    const { after, production } = takeWorld()
    const week = after.market.tick
    expect(week).toBe(FROZEN.takeWeek)
    const take = after.firstTakes.find((t) => t.productionId === production.id)
    assert.ok(take)
    expect(take).toMatchObject({ eventId: FROZEN.takeEventId, week, studioId: player(after), directorId: FROZEN.directorId, cast: FROZEN.cast })
    // Q3 by construction: the 24 pre-migration rival takes on this world mint NOTHING; only this advance's delta does.
    const expected = seatPairs(take).map((p, i) => mintedEdge(i, p.x, p.y, weightOf[p.weight](), week, production.id))
    expect(edges(after)).toEqual(expected)
    expect(edges(after).map((e) => e.edgeId)).toEqual(expected.map((_, i) => `relationship-edge-${String(i)}`))
    for (const edge of edges(after)) {
      expect(edge.a < edge.b).toBe(true)
      expect(Number.isInteger(edge.closeness) && edge.closeness >= 0 && edge.closeness <= 100).toBe(true)
      expect(edge.firstSharedWeek).toBe(week); expect(edge.lastEventWeek).toBe(week)
      expect(edge.recent.every((d) => d.week === week && d.ref === production.id)).toBe(true)
      expect(currentTier(edge, week)).toBe(edge.peakTier)
    }
  })

  it('a second advance from the same pre-take state mints byte-identical edges (replay); re-ticking the post-take state leaves the six untouched (idempotent) and mints only from THAT week\'s delta', () => {
    const { pre, after } = takeWorld()
    const again = tick(clone(pre))
    expect(JSON.stringify(edges(again))).toBe(JSON.stringify(edges(after)))
    expect(JSON.stringify(again)).toBe(JSON.stringify(after)) // scope (8): deterministic, copy-on-write, no cache
    const six = edges(after)
    const next = tick(after)
    for (const edge of six) expect(findEdge(next, edge.a, edge.b)).toEqual(edge)
    // Anything new was minted from THIS week's takes only (never a scan of a root).
    const newTakes = next.firstTakes.slice(after.firstTakes.length)
    for (const extra of edges(next).filter((e) => !six.some((s) => s.edgeId === e.edgeId))) {
      expect(extra.firstSharedWeek).toBe(next.market.tick)
      expect(newTakes.some((t) => seatPairs(t).some((p) => canon(p.x, p.y)[0] === extra.a && canon(p.x, p.y)[1] === extra.b))).toBe(true)
    }
    // The seam replayed on the SAME delta mints nothing twice: idempotent by (edgeId, kind, ref).
    const production = pre.studio.activeProductions.find((p) => p.id === FROZEN.productionId)!
    const replayed = advanceRelationshipsWeek(after, { takes: [{ studioId: player(after), production }], releases: [] }, after.market.tick)
    expect(JSON.stringify(edges(replayed))).toBe(JSON.stringify(six))
  })

  it('no RNG reaches the seam: rngState is byte-equal before/after the seam and the tick\'s rngState equals the frozen control; the historical population matches the frozen post-tick state', () => {
    const { pre, after } = takeWorld()
    expect(JSON.stringify(after.rngState)).toBe(JSON.stringify(pre.rngState)) // the take week consumes no sim RNG (measured)
    expect(after.rngState).toBe(FROZEN.rngAfterTake)
    // 1332-F Amendment 2: `cutoverOrdinal` is the ordinal the Save39->Save40
    // lift wrote once (src/core/save.ts:10497); this tick only appends to
    // `facts`, so the ordinal itself is unchanged -- checked here, across the
    // tick, since `bytes()` receives one state at a time and cannot compare.
    expect(after.firstTakeSubjects.version).toBe(1)
    expect(after.firstTakeSubjects.cutoverOrdinal).toBe(pre.firstTakeSubjects.cutoverOrdinal)
    live(after) // validate the complete contemporary outcome before projecting the historical view
    expect(sha(bytes(historicalSave45Comparison(beforeFirstIntake(after))))).toBe(FROZEN.postTakeDigestStripped) // CANNOT-MOVE class: the pre-settlement chain
    const production = pre.studio.activeProductions.find((p) => p.id === FROZEN.productionId)!
    const direct = advanceRelationshipsWeek(withEdges(pre, []), { takes: [{ studioId: player(pre), production }], releases: [] }, pre.market.tick + 1)
    expect(JSON.stringify(direct.rngState)).toBe(JSON.stringify(pre.rngState))
    expect(edges(direct)).toHaveLength(6)
  })

  it('a person seated twice on one take is refused loudly, never skipped', () => {
    const { pre } = takeWorld()
    const production = pre.studio.activeProductions.find((p) => p.id === FROZEN.productionId)!
    const twice: Production = { ...production, cast: { ...production.cast, support: production.cast.lead } } // explicitly malformed seam input
    expect(() => advanceRelationshipsWeek(pre, { takes: [{ studioId: player(pre), production: twice }], releases: [] }, pre.market.tick + 1)).toThrow()
  })

  it('a headless world (legacy-v28-shooting-5: hollywood null) lifted through migrateToV32 keeps relationships empty across a tick', () => {
    assert.ok(existsSync(legacyV28), 'frozen fixture missing: legacy-v28-shooting-5.json.gz (plan :523)')
    const raw = JSON.parse(gunzipSync(readFileSync(legacyV28)).toString('utf8')) as { saveVersion: number }
    expect(raw.saveVersion).toBe(28)
    const state = migrateToLive(raw).state as GameState
    expect(state.hollywood).toBeNull()
    expect(state.market.tick).toBe(16)
    expect(edges(state)).toEqual([])
    const next = tick(state)
    expect(edges(next)).toEqual([])
    expect(next.firstTakes).toEqual([])
  })
})

// ─────────────────────────────────────────────────────────────────────────────────────────────────────
describe('family 2 — CANONICAL KEY and REPETITION on the rival chain (scope (2a); S25 symmetry)', () => {
  it('the first post-migration RIVAL take mints six edges under the same law; the 45 pre-migration takes mint none (Q3)', () => {
    expect(typeof advanceRelationshipsWeek).toBe('function')
    const { beforeFirstTake, atFirstTake } = rivalWorld()
    expect(edges(beforeFirstTake)).toEqual([])
    const take = atFirstTake.firstTakes.find((t) => t.productionId === FROZEN.rival.firstTake)!
    expect(take.studioId).toBe(FROZEN.rival.studioId)
    const expected = seatPairs(take).map((p, i) => mintedEdge(i, p.x, p.y, weightOf[p.weight](), atFirstTake.market.tick, take.productionId))
    expect(edges(atFirstTake)).toEqual(expected)
  }, 60_000)

  it('the same pair on a second production is ONE edge with sharedProductions 2 and a repeatedCollaboration driver of the capped accelerator; a < b regardless of seat order', () => {
    const { beforeRepeat, atRepeat } = rivalWorld()
    const week = atRepeat.market.tick
    const repeat = atRepeat.firstTakes.find((t) => t.productionId === LIVE_RIVAL_REPEAT.filmId)!
    const first = atRepeat.firstTakes.find((t) => t.productionId === FROZEN.rival.firstTake)!
    const repeated = seatPairs(repeat).filter((p) => seatPairs(first).some((q) => canon(q.x, q.y).join('|') === canon(p.x, p.y).join('|')))
    assert.ok(repeated.length > 0, 'chain premise: the repeat take shares no pair with the first take (moved chain, not a pass)')
    for (const p of seatPairs(repeat)) {
      const before = findEdge(beforeRepeat, p.x, p.y)
      const edge = findEdge(atRepeat, p.x, p.y)
      assert.ok(edge)
      expect([edge.a, edge.b]).toEqual(canon(p.x, p.y))
      expect(edges(atRepeat).filter((e) => e.a === edge.a && e.b === edge.b)).toHaveLength(1)
      const weight = weightOf[p.weight]()
      if (before === undefined) {
        expect(edge).toMatchObject({ sharedProductions: 1, firstSharedWeek: week, lastEventWeek: week, recent: [{ kind: 'sharedProduction', week, ref: repeat.productionId, delta: weight }] })
        continue
      }
      const accelerator = Math.min(before.sharedProductions + 1 - 1, RELATIONSHIP_REPEAT_CAP) // :442 "increasing, capped"
      expect(edge.sharedProductions).toBe(before.sharedProductions + 1)
      expect(edge.firstSharedWeek).toBe(before.firstSharedWeek)
      expect(edge.lastEventWeek).toBe(week)
      expect(edge.recent.slice(-2)).toEqual([
        { kind: 'sharedProduction', week, ref: repeat.productionId, delta: weight },
        { kind: 'repeatedCollaboration', week, ref: repeat.productionId, delta: accelerator },
      ])
      expect(edge.closeness).toBe(clamp(driftOracle(before.closeness, week - before.lastEventWeek) + weight + accelerator))
      expect(edge.sharedSuccesses).toBe(before.sharedSuccesses); expect(edge.sharedFailures).toBe(before.sharedFailures)
      expect(rank(edge.peakTier)).toBeGreaterThanOrEqual(rank(before.peakTier))
    }
  }, 60_000)
})

// ─────────────────────────────────────────────────────────────────────────────────────────────────────
describe('family 3 — DRIFT ON READ and FOLD-BY-COUNT (scope (3), (9); §5.5 :467-468)', () => {
  const staged = (closeness: number, lastEventWeek: number): Edge => {
    const world = takeWorld().after
    return stagedEdge(world, FROZEN.cast.lead, FROZEN.cast.support, closeness, lastEventWeek)
  }

  it('currentCloseness/currentTier are functions; inside the grace window the stored value and tier read unchanged', () => {
    expect(typeof currentCloseness).toBe('function'); expect(typeof currentTier).toBe('function')
    const w = 61
    const edge = staged(floor('CloseFriends'), w)
    for (const at of [w, w + 1, w + RELATIONSHIP_DRIFT_GRACE_WEEKS]) {
      expect(currentCloseness(edge, at)).toBe(edge.closeness)
      expect(currentTier(edge, at)).toBe('CloseFriends')
    }
  })

  it('past the grace window the value drifts toward the baseline by the plan formula (independent oracle), from either side, never past it, and is fully returned at GRACE + RETURN', () => {
    const w = 61
    for (const start of [floor('Inseparable'), floor('CloseFriends'), floor('Friends'), floor('Colleagues'), floor('Strained'), floor('Enemies'), 0, 100]) {
      const edge = staged(start, w)
      let previous = start
      for (let dormant = RELATIONSHIP_DRIFT_GRACE_WEEKS + 1; dormant <= RELATIONSHIP_DRIFT_GRACE_WEEKS + RELATIONSHIP_DRIFT_RETURN_WEEKS + 5; dormant += 7) {
        const value = currentCloseness(edge, w + dormant)
        expect(value).toBe(driftOracle(start, dormant))
        expect(Number.isInteger(value)).toBe(true)
        // toward the baseline, monotone, never past it
        if (start >= RELATIONSHIP_BASELINE) { expect(value).toBeLessThanOrEqual(previous); expect(value).toBeGreaterThanOrEqual(RELATIONSHIP_BASELINE) }
        else { expect(value).toBeGreaterThanOrEqual(previous); expect(value).toBeLessThanOrEqual(RELATIONSHIP_BASELINE) }
        expect(currentTier(edge, w + dormant)).toBe(tierOracle(value))
        previous = value
      }
      expect(currentCloseness(edge, w + RELATIONSHIP_DRIFT_GRACE_WEEKS + RELATIONSHIP_DRIFT_RETURN_WEEKS)).toBe(RELATIONSHIP_BASELINE)
      expect(currentTier(edge, w + RELATIONSHIP_DRIFT_GRACE_WEEKS + RELATIONSHIP_DRIFT_RETURN_WEEKS)).toBe('Acquaintances')
    }
  })

  it('drift never moves a tier AWAY from Acquaintances and touches no counter, milestone or peak (a read is pure)', () => {
    const w = 61
    for (const start of [floor('Inseparable'), floor('Strained'), 5]) {
      const edge = staged(start, w)
      const frozen = JSON.stringify(edge)
      const startRank = rank(tierOracle(start))
      for (let dormant = 0; dormant <= RELATIONSHIP_DRIFT_GRACE_WEEKS + RELATIONSHIP_DRIFT_RETURN_WEEKS; dormant += 13) {
        const tier = currentTier(edge, w + dormant)
        // the distance from Acquaintances never grows
        expect(Math.abs(rank(tier) - rank('Acquaintances'))).toBeLessThanOrEqual(Math.abs(startRank - rank('Acquaintances')))
        expect(JSON.stringify(edge)).toBe(frozen)
      }
    }
  })

  it('a WRITE after dormancy materialises the drifted value first, then applies the delta; counters, firstSharedWeek and the peak survive; recent folds by count at the cap', () => {
    const { after: world, production } = takeWorld()
    const { film } = releaseWorld()
    const w = world.market.tick
    const dormantWeek = w + RELATIONSHIP_DRIFT_GRACE_WEEKS + Math.trunc(RELATIONSHIP_DRIFT_RETURN_WEEKS / 2)
    // Staged variant of ONE genuinely minted edge (director–support): a full `recent` window and a raised value.
    const base = findEdge(world, FROZEN.directorId, FROZEN.cast.support)!
    const full: Driver[] = Array.from({ length: RELATIONSHIP_RECENT_CAP }, (_, i) => ({ kind: 'sharedProduction', week: w, ref: `staged-${String(i)}`, delta: RELATIONSHIP_PROXIMITY_LOW }))
    const variant: Edge = { ...base, closeness: floor('Inseparable'), peakTier: 'Inseparable', peakTierWeek: w, sharedProductions: RELATIONSHIP_RECENT_CAP, recent: full }
    const stagedWorld = live(withEdges(world, edges(world).map((e) => (e.edgeId === base.edgeId ? variant : e))))
    // A dormant world at `dormantWeek`: only the clock moves (pure-read input), the release fact is the real one.
    const dormant: GameState = { ...stagedWorld, market: { ...stagedWorld.market, tick: dormantWeek } }
    const success: FilmResult = { ...film, criticScore: RELATIONSHIP_SUCCESS_CRITIC_SCORE } // IN-MEMORY RELEASE-RESULT VARIANT (I3)
    const written = advanceRelationshipsWeek(dormant, { takes: [], releases: [success] }, dormantWeek)
    const edge = findEdge(written, FROZEN.directorId, FROZEN.cast.support)!
    const drifted = driftOracle(variant.closeness, dormantWeek - variant.lastEventWeek)
    expect(drifted).toBeLessThan(variant.closeness) // the dormancy really moved it (premise of the materialisation check)
    expect(edge.closeness).toBe(clamp(drifted + RELATIONSHIP_SUCCESS_DELTA))
    expect(edge.lastEventWeek).toBe(dormantWeek)
    expect(edge.firstSharedWeek).toBe(variant.firstSharedWeek)
    expect(edge).toMatchObject({ sharedProductions: RELATIONSHIP_RECENT_CAP, sharedSuccesses: 1, sharedFailures: 0, sharedCancellations: 0, peakTier: 'Inseparable', peakTierWeek: w })
    expect(edge.recent).toHaveLength(RELATIONSHIP_RECENT_CAP) // fold-by-count: the oldest folds OUT at write, the counters keep the count
    expect(edge.recent[0]).toEqual(full[1])
    expect(edge.recent.at(-1)).toEqual({ kind: 'sharedSuccess', week: dormantWeek, ref: production.id, delta: RELATIONSHIP_SUCCESS_DELTA })
    expect(edges(written).every((e) => e.recent.length <= RELATIONSHIP_RECENT_CAP)).toBe(true)
  })
})

// ─────────────────────────────────────────────────────────────────────────────────────────────────────
// 1358-C (parent ruling 1348-F5 item 3, slice A implementation review 1348-J KEEP): this describe
// title pinned "RELATIONSHIP_RULES_VERSION 1" in its own text after r5 moved the leaf's own
// asserted value to 2 (:760 below) -- a stale label, not a behavior change. Title-only rename;
// every assertion under this describe is byte-identical to r5. See
// 1358-rel-sliceB-red-classification.json for the old/new full-identity rename record (redStatus
// unchanged: all three leaves under this describe already pass with slice A's production applied).
describe('family 4 — TIER RULE under RELATIONSHIP_RULES_VERSION 2 and the D2 reachability (scope (3)-(4))', () => {
  it('eight members, byte-equal output for byte-equal input, and a value in the Enemies/Nemeses bands WITHOUT a conflict record reads Strained', () => {
    expect(typeof currentTier).toBe('function')
    // 1348-C: moves by ruling (1347-F Amendment 2). Was `.toBe(1)`. The rest of this test builds
    // every edge through `stagedEdge`, which hardcodes `sharedCompetitions: 0` (no conflict
    // evidence) — so under rules v2 the SAME "WITHOUT a conflict record reads Strained" premise
    // this test's own title states still holds for every tier in the ladder, unchanged.
    expect(RELATIONSHIP_RULES_VERSION).toBe(2)
    expect(new Set(RELATIONSHIP_TIERS).size).toBe(8)
    const world = takeWorld().after
    for (const tier of LADDER) {
      const edge = stagedEdge(world, FROZEN.cast.lead, FROZEN.cast.support, floor(tier), world.market.tick)
      const read = currentTier(edge, world.market.tick)
      expect(read).toBe(tierOracle(floor(tier)))
      expect(currentTier(clone(edge), world.market.tick)).toBe(read)
      if (tier === 'Nemeses' || tier === 'Enemies') expect(read).toBe('Strained') // §5.3 :423-425 evidence condition; B.5 mints no conflict record
    }
    expect(currentTier(stagedEdge(world, FROZEN.cast.lead, FROZEN.cast.support, 0, world.market.tick), world.market.tick)).toBe('Strained')
    expect(currentTier(stagedEdge(world, FROZEN.cast.lead, FROZEN.cast.support, 100, world.market.tick), world.market.tick)).toBe('Inseparable')
  })

  it('a released flop nets a LOW-proximity pair below where it stood before the take (FAILURE > PROXIMITY_LOW by name)', () => {
    const { after: world } = takeWorld()
    const { film } = releaseWorld()
    const week = world.market.tick + 4
    const flop: FilmResult = { ...film, criticScore: RELATIONSHIP_FAILURE_CRITIC_SCORE - 1 } // IN-MEMORY RELEASE-RESULT VARIANT (I3)
    const written = advanceRelationshipsWeek({ ...world, market: { ...world.market, tick: week } }, { takes: [], releases: [flop] }, week)
    for (const pair of [[FROZEN.directorId, FROZEN.cast.support], [FROZEN.cast.antagonist, FROZEN.cast.support]] as const) {
      const edge = findEdge(written, pair[0], pair[1])!
      expect(edge.closeness).toBe(clamp(RELATIONSHIP_BASELINE + RELATIONSHIP_PROXIMITY_LOW - RELATIONSHIP_FAILURE_DELTA))
      expect(edge.closeness).toBeLessThan(RELATIONSHIP_BASELINE)
      expect(edge.recent.at(-1)).toEqual({ kind: 'sharedFailure', week, ref: FROZEN.productionId, delta: -RELATIONSHIP_FAILURE_DELTA })
      expect(edge.sharedFailures).toBe(1)
    }
  })

  it('a staged pair at the Acquaintances floor reads Strained after one flop and pairChemistry reads sign −1; Enemies/Nemeses never read on any B.5-minted edge', () => {
    const { after: world } = takeWorld()
    const { film } = releaseWorld()
    const base = findEdge(world, FROZEN.directorId, FROZEN.cast.support)!
    const variant: Edge = { ...base, closeness: floor('Acquaintances'), peakTier: 'Acquaintances' } // staged value on a genuinely minted edge
    const stagedWorld = live(withEdges(world, edges(world).map((e) => (e.edgeId === base.edgeId ? variant : e))))
    const week = world.market.tick + 4
    const flop: FilmResult = { ...film, criticScore: RELATIONSHIP_FAILURE_CRITIC_SCORE - 1 }
    const written = advanceRelationshipsWeek({ ...stagedWorld, market: { ...stagedWorld.market, tick: week } }, { takes: [], releases: [flop] }, week)
    const edge = findEdge(written, FROZEN.directorId, FROZEN.cast.support)!
    expect(edge.closeness).toBe(clamp(floor('Acquaintances') - RELATIONSHIP_FAILURE_DELTA))
    expect(edge.closeness).toBeLessThan(floor('Acquaintances'))
    expect(currentTier(edge, week)).toBe('Strained')
    expect(pairChemistry(written, FROZEN.directorId, FROZEN.cast.support, week)).toMatchObject({ tier: 'Strained', sign: -1 })
    for (const e of edges(written)) expect(['Enemies', 'Nemeses']).not.toContain(currentTier(e, week))
    // The natural release on whichever branch its real score selects: the driver, and no Enemies/Nemeses anywhere.
    const { after } = releaseWorld()
    for (const e of edges(after)) expect(['Enemies', 'Nemeses']).not.toContain(currentTier(e, after.market.tick))
  })
})

// ─────────────────────────────────────────────────────────────────────────────────────────────────────
describe('family 5 — RELEASE and CANCEL drivers (scope (2b)-(2c); 647-B R1 week stamp; coexistence with the promise seam)', () => {
  it('the genuine player release mints the driver its real criticScore selects on all six pairs ONCE, stamped driver.week = state.market.tick = film.releaseTick + 1; rngState equals the frozen release control', () => {
    expect(typeof advanceRelationshipsWeek).toBe('function')
    const { before, after, film } = releaseWorld()
    const week = after.market.tick
    expect(week).toBe(film.releaseTick + 1)
    expect(after.rngState).toBe(FROZEN.rngAfterRelease) // the release consumes the FROZEN reception stream only
    const kind: DriverKind | null = film.criticScore >= RELATIONSHIP_SUCCESS_CRITIC_SCORE ? 'sharedSuccess'
      : film.criticScore < RELATIONSHIP_FAILURE_CRITIC_SCORE ? 'sharedFailure' : null
    for (const p of seatPairs({ directorId: FROZEN.directorId, cast: FROZEN.cast })) {
      const was = findEdge(before, p.x, p.y)!
      const edge = findEdge(after, p.x, p.y)!
      if (kind === null) { expect(edge).toEqual(was); continue } // between the edges: nothing (:440-441 "above a threshold")
      const delta = kind === 'sharedSuccess' ? RELATIONSHIP_SUCCESS_DELTA : -RELATIONSHIP_FAILURE_DELTA
      expect(edge.recent.filter((d) => d.kind === kind)).toEqual([{ kind, week, ref: FROZEN.productionId, delta }])
      expect(edge.closeness).toBe(clamp(driftOracle(was.closeness, week - was.lastEventWeek) + delta))
      expect(edge.lastEventWeek).toBe(week)
      expect(edge[kind === 'sharedSuccess' ? 'sharedSuccesses' : 'sharedFailures']).toBe(1)
      expect(edge.sharedProductions).toBe(was.sharedProductions)
    }
    // idempotent across a re-tick: the next advance carries no release for THIS picture, so its six pairs are
    // untouched (662-T2 amendment, 658-W item 2: a RIVAL release in that same week lawfully drives ITS pairs —
    // plan (2b) is symmetric — so the loop is scoped to the player's six pairs, never to every edge)
    const again = tick(after)
    for (const p of seatPairs({ directorId: FROZEN.directorId, cast: FROZEN.cast })) expect(findEdge(again, p.x, p.y)).toEqual(findEdge(after, p.x, p.y))
    // and the seam replayed on the SAME release mints nothing twice (idempotent by (edgeId, kind, productionId))
    const replayed = advanceRelationshipsWeek(after, { takes: [], releases: [film] }, week)
    expect(JSON.stringify(edges(replayed))).toBe(JSON.stringify(edges(after)))
  })

  it('a rival release (hollywood.films / industry.growth) mints under the same law; a release whose take predates every edge mints nothing (I2)', () => {
    const { beforeRelease, atRelease } = rivalWorld()
    const week = atRelease.market.tick
    const released = atRelease.hollywood!.films.find((f) => f.filmId === FROZEN.rival.firstTake)
    assert.ok(released && released.provenance === 'simulation/v1', 'chain premise: the rival film is not a live release')
    expect(released.result.releaseTick).toBe(week - 1)
    const take = atRelease.firstTakes.find((t) => t.productionId === FROZEN.rival.firstTake)!
    const kind: DriverKind | null = released.result.criticScore >= RELATIONSHIP_SUCCESS_CRITIC_SCORE ? 'sharedSuccess'
      : released.result.criticScore < RELATIONSHIP_FAILURE_CRITIC_SCORE ? 'sharedFailure' : null
    for (const p of seatPairs(take)) {
      const was = findEdge(beforeRelease, p.x, p.y)!
      const edge = findEdge(atRelease, p.x, p.y)!
      if (kind === null) { expect(edge).toEqual(was); continue }
      const delta = kind === 'sharedSuccess' ? RELATIONSHIP_SUCCESS_DELTA : -RELATIONSHIP_FAILURE_DELTA
      expect(edge.recent.filter((d) => d.kind === kind)).toEqual([{ kind, week, ref: released.filmId, delta }])
      expect(edge.closeness).toBe(clamp(driftOracle(was.closeness, week - was.lastEventWeek) + delta))
    }
    // Every OTHER film released between 196 and the repeat take took its first take before the recording of any edge: no edge, no driver.
    const { atRepeat } = rivalWorld()
    const preMigrationTakes = new Set(lifted('rival-current-p1-and-p2').firstTakes.map((t) => t.productionId))
    for (const film of atRepeat.hollywood!.films.filter((f) => preMigrationTakes.has(f.filmId))) {
      expect(edges(atRepeat).some((e) => e.recent.some((d) => d.ref === film.filmId))).toBe(false)
    }
    expect(edges(atRepeat).every((e) => e.sharedSuccesses + e.sharedFailures <= e.sharedProductions)).toBe(true)
  }, 60_000)

  it('a player cancel of a picture WITH a first take mints cancelledAfterFirstTake on its six pairs once (week = the action week) while breakPromisesOnCancel is a no-op for it', () => {
    expect(typeof recordCancelledAfterFirstTake).toBe('function')
    const { after: world } = takeWorld()
    const week = world.market.tick
    const promise = world.promises.find((p) => p.promiseId === 'promise-0')!
    expect(promise.outcome).toBe('SATISFIED') // the take satisfied it; :788 returns early for a filmed picture
    const cancelled = applyActions(world, [{ kind: 'cancel', productionId: FROZEN.productionId }])
    expect(cancelled.studio.activeProductions.some((p) => p.id === FROZEN.productionId)).toBe(false)
    expect(cancelled.promises.find((p) => p.promiseId === 'promise-0')).toEqual(promise) // the promise seam untouched
    expect(cancelled.firstTakes).toEqual(world.firstTakes) // a first take is never un-taken
    for (const p of seatPairs({ directorId: FROZEN.directorId, cast: FROZEN.cast })) {
      const was = findEdge(world, p.x, p.y)!
      const edge = findEdge(cancelled, p.x, p.y)!
      expect(edge.recent.filter((d) => d.kind === 'cancelledAfterFirstTake')).toEqual([{ kind: 'cancelledAfterFirstTake', week, ref: FROZEN.productionId, delta: -RELATIONSHIP_CANCEL_DELTA }])
      expect(edge.closeness).toBe(clamp(was.closeness - RELATIONSHIP_CANCEL_DELTA))
      expect(edge.sharedCancellations).toBe(1)
      expect(edge.lastEventWeek).toBe(week)
    }
    expect(JSON.stringify(cancelled.rngState)).toBe(JSON.stringify(world.rngState))
    // the pure helper directly: idempotent, and a no-op for a picture without a take
    const production = world.studio.activeProductions.find((p) => p.id === FROZEN.productionId)!
    const twice = recordCancelledAfterFirstTake(cancelled, player(cancelled), production)
    expect(JSON.stringify(edges(twice))).toBe(JSON.stringify(edges(cancelled)))
    const noTake = { ...production, id: 'prod-never-filmed' }
    expect(recordCancelledAfterFirstTake(cancelled, player(cancelled), noTake)).toBe(cancelled)
  })

  it('a cancel of a picture WITHOUT a take mints nothing while the promise seam judges on its own (coexistence; both seams fire independently)', () => {
    const { pre } = takeWorld() // the take is scheduled but not taken: no receipt for prod-0052
    expect(pre.firstTakes.some((t) => t.productionId === FROZEN.productionId)).toBe(false)
    const cancelled = applyActions(pre, [{ kind: 'cancel', productionId: FROZEN.productionId }])
    expect(edges(cancelled)).toEqual([])
    // The FROZEN promise law (never touched by B.5, scope (12)): measured on unchanged source this cancel leaves
    // promise-0 OPEN (a path remains before its due week 92); the seam judged, the relationship seam did not.
    expect(cancelled.promises.find((p) => p.promiseId === 'promise-0')!.outcome).toBeNull()
    expect(cancelled.firstTakes).toEqual(pre.firstTakes)
  })
})

// ─────────────────────────────────────────────────────────────────────────────────────────────────────
describe('family 6 — D5 IN THE CHOOSER under the D1 roster predicate (scope (5); companion :116, :120)', () => {
  const closeTieAt207 = (base: F6Base, counterpart: string, lastEventWeek = 207): GameState =>
    stage(base.at207, stagedEdge(base.at207, F6.subject, counterpart, floor('CloseFriends'), lastEventWeek))

  it('the base (no edge) declines by the tie order: every landed band ties between the two survivors (measured premise)', () => {
    expect(typeof pairChemistry).toBe('function')
    const base = f6Base()
    const after = tick(base.at207)
    const receipt = settlementAt208(after)
    expect(receipt.kind).toBe('declined')
    expect(receipt.reasons).toEqual([TIE_SENTENCE])
    expect(receipt.dropped).toHaveLength(3)
    expect(rosterAt(after, base.playerId, F6.subject, F6.W)).toEqual([base.offCycle])
    expect(rosterAt(after, base.r01, F6.subject, F6.W)).toEqual([])
    expect(rosterAt(after, F6.incumbent, F6.subject, F6.W)).toEqual([]) // the churned incumbent: every row closed AT W (647-B D1)
    expect(after.hollywood!.employment.some((e) => e.studioId === base.playerId && e.terms.talentId === base.closedAtW && e.endedWeek === F6.W)).toBe(true)
    expect(newSentences(receipt.reasons.filter((s) => s !== TIE_SENTENCE))).toEqual([])
  }, 120_000)

  it('a CloseFriends counterpart on the player\'s OFF-CYCLE row (startWeek < W, active at W) settles the case for the player with the D5 sentence as the ONLY reason', () => {
    const base = f6Base()
    const treated = closeTieAt207(base, base.offCycle)
    const after = tick(treated)
    const receipt = settlementAt208(after)
    expect(receipt.kind).toBe('settled')
    expect(receipt.studioId).toBe(base.playerId)
    const sentence = newSentences(receipt.reasons)
    expect(sentence).toHaveLength(1)
    expect(receipt.reasons).toEqual(sentence) // bands equal elsewhere: nothing but D5 is strictly won
    expect(sentence[0]).not.toMatch(/\d/) // ordering-only: no number
    for (const name of [F6.subject, base.offCycle, ...LADDER]) expect(sentence[0]).not.toContain(name) // no person, no tier
    expect(receipt.dropped).toEqual(settlementAt208(tick(base.at207)).dropped)
    expect(after.hollywood!.employment.some((e) => e.studioId === base.playerId && e.terms.talentId === F6.subject && e.terms.startWeek === F6.W && e.endedWeek === null)).toBe(true)
    expect(pairChemistry(after, F6.subject, base.offCycle, F6.W).tier).toBe('CloseFriends')
    expect(JSON.stringify(after.rngState)).toBe(JSON.stringify(tick(base.at207).rngState))
  }, 120_000)

  it('the same case at a W where that edge has DRIFTED below Close Friends declines by the tie order', () => {
    const base = f6Base()
    const lastEventWeek = F6.W - RELATIONSHIP_DRIFT_GRACE_WEEKS - Math.trunc(RELATIONSHIP_DRIFT_RETURN_WEEKS / 2)
    expect(lastEventWeek).toBeGreaterThanOrEqual(base.at207.studioHistory.recordingStartedWeek)
    const treated = closeTieAt207(base, base.offCycle, lastEventWeek)
    const edge = findEdge(treated, F6.subject, base.offCycle)!
    expect(rank(currentTier(edge, F6.W))).toBeLessThan(rank('CloseFriends')) // the premise, by the versioned rule
    expect(currentTier(edge, lastEventWeek)).toBe('CloseFriends')
    const receipt = settlementAt208(tick(treated))
    expect(receipt.kind).toBe('declined')
    expect(receipt.reasons).toEqual([TIE_SENTENCE])
  }, 120_000)

  it('a row CLOSED AT W (the actor signed at 0 for 208 weeks) never counts — the predicate\'s strict upper end', () => {
    const base = f6Base()
    const receipt = settlementAt208(tick(closeTieAt207(base, base.closedAtW)))
    expect(receipt.kind).toBe('declined')
    expect(receipt.reasons).toEqual([TIE_SENTENCE])
  }, 120_000)

  it('a row COMMITTED AT W (startWeek === W) never counts — the predicate\'s strict lower end; the same row one week earlier does', () => {
    const base = f6Base()
    const treated = closeTieAt207(base, base.free)
    // (i) the counterpart signed INSIDE the week-208 pass, before settlement: startWeek === W ⇒ off the roster
    let preMarket208: GameState | undefined
    const real = marketModule.advanceTalentMarketWeek
    const capture = vi.spyOn(marketModule, 'advanceTalentMarketWeek').mockImplementation((input) => {
      if (input.market.tick === F6.W) { preMarket208 = clone(input); throw new Error('captured') }
      return real(input)
    })
    try { expect(() => tick(treated)).toThrow('captured') } finally { capture.mockRestore() }
    assert.ok(preMarket208, 'F6 premise: no real pre-market week-208 input captured')
    assert.ok(hiringMarketIds(preMarket208, F6.W).includes(base.free), 'F6 premise: the free actor was taken before the 208 pass; never forge a row')
    const signedAtW = applyActions(preMarket208, [{ kind: 'signContract', talentId: base.free, termWeeks: 208 }])
    expect(signedAtW.hollywood!.employment.some((e) => e.studioId === base.playerId && e.terms.talentId === base.free && e.terms.startWeek === F6.W)).toBe(true)
    const receipt = settlementAt208(marketModule.advanceTalentMarketWeek(signedAtW))
    expect(receipt.kind).toBe('declined')
    expect(receipt.reasons).toEqual([TIE_SENTENCE])
    // (ii) the same counterpart signed at 207 (startWeek 207 < 208, active at 208): counts.
    const signedBefore = applyActions(treated, [{ kind: 'signContract', talentId: base.free, termWeeks: 208 }])
    const settled = settlementAt208(tick(signedBefore))
    expect(settled.kind).toBe('settled')
    expect(settled.studioId).toBe(base.playerId)
    expect(newSentences(settled.reasons)).toHaveLength(1)
  }, 120_000)

  it('`enemies here` is never read: without a Close Friends counterpart no D5 sentence appears, whatever the value on the record', () => {
    const base = f6Base()
    // A negative-band edge (Strained by rule) with its counterpart on the player's roster at W: D5 reads `none`, not `enemies here`.
    const strained = stage(base.at207, stagedEdge(base.at207, F6.subject, base.offCycle, floor('Enemies'), 207))
    expect(currentTier(findEdge(strained, F6.subject, base.offCycle)!, F6.W)).toBe('Strained')
    const receipt = settlementAt208(tick(strained))
    expect(receipt.kind).toBe('declined')
    expect(receipt.reasons).toEqual([TIE_SENTENCE])
  }, 120_000)
})

// 1348-C2 (revision of 1348-C, per review 1348-D blocking defect 2 and parent response 1348-F
// item 2): a SETTLEMENT-LEVEL D5 leaf that drives the real, private `bandsFor` combinator
// (talentMarket.ts:911-918) through this file's own `f6Base()`/`settlementAt208()` apparatus —
// not the copied-literal `d5Band()` in tests/p14b10-conflict-evidence.test.ts, which 1348-D
// correctly flagged as verifying only a frozen snapshot of the ternary text, never the live
// function. 1347-F Amendment 2: "with both on the roster, D5 reads close ties here (2) ... with
// only an enemy, enemies here (0)."
//
// PLAYER ISSUER ONLY (both leaves), disclosed and measured, not silently narrowed: r01's own
// roster for F6.subject is genuinely EMPTY in this fixture (measured on this scratch tree,
// `rosterAt(tick(base.at207), base.r01, F6.subject, F6.W)` returns `[]` — r01 employs nobody
// this subject's D1 predicate admits at week 208 on this seed). Reaching a rival-issuer
// settlement-decisive D5 signal would need either a synthetic rival employment-row injection
// (an unproven technique for a RIVAL business's employment/standing bookkeeping, unlike the
// player-side real re-sign this file already uses below) or a wholly separate tie-engineered
// fixture (the ~90-line cost 1348-D's own review weighed against duplicating). The existing
// `tiersOnRoster`-level D5 leaves in tests/p14b10-conflict-evidence.test.ts already cover a
// rival issuer (real rival roster, both "both present" and "enemy only") at that (documented,
// non-settlement) level — kept per the parent response's "the copied-combinator leaves may stay
// as documentation."
//
// FIXTURE FOR "BOTH PRESENT": the player's real roster at W has exactly one member (`offCycle`)
// by `f6Base()`'s own design (family 6 premise, line ~466 above). A second roster member is
// needed to hold BOTH tiers at once, so `base.reliable` — a REAL talent whose own first contract
// genuinely ended at week 52 (measured: `{start:0, end:52}` on this fixture, confirmed a true
// free agent by week 207, not a synthetic id) — is RE-SIGNED with a real `signContract` action at
// week 207 (`startWeek: 207 < W`, satisfying the strict D1 predicate). This is the SAME kind of
// real, validator-consistent action `f6Base()` itself uses throughout, not a hand-built
// employment row: `activeEmploymentOrdinals` and every other invariant stay consistent because
// the real production code path performs the signing. `reliable`'s identity is unclaimed by any
// OTHER family-6 assertion (see the fixture's own note, line ~450-457 above), so re-signing them
// disturbs no other test.
//
// REVISION 1348-C5 (parent rulings 1348-F4 item 1, production finding F1 against 1348-E): the two
// leaves below and BRANCH 1-over-0 further down each staged an edge at closeness `floor('Enemies')`
// = 11 with `sharedCompetitions: 3` and then asserted `currentTier(...) === 'Strained'` for that
// edge, commented "measured at BASE (v1)". That premise pins the OLD law on the exact edge D-1312-1,
// 1342-O item 8, 1347-F and `tests/p14b10-conflict-evidence.test.ts:151` require to read Enemies
// under v2 evidence-gating — and two of the three leaves' OWN settlement expectations (the player's
// `relationships` band reading 0, "enemies here", not 1, "none") only hold when that edge already
// reads Enemies. No single law can satisfy both the old premise and the settlement expectation
// beneath it; the parent read the contradiction directly (1348-F4 §1) after four reviews (1348-D
// through D3) missed it, because every one of these leaves already failed at RED for an unrelated
// reason (the sentence/status assertions further down), which hid the intermediate premise. Fixed:
// the three `.toBe('Strained')` premises become `.toBe('Enemies')`. This is a genuine test defect
// fix, not a loosened expectation — the corrected premise is what D-1312-1 and 1347-F already
// require, and it is what makes the "both present" leaf below a real RED leaf rather than a false
// control (its OWN settlement assertions were always going to hold regardless of this one line, so
// nothing about the leaf's settlement-level meaning changes; only its status does).
describe('family 6b — D5 SETTLEMENT-LEVEL through the real bandsFor (record 1348-C2, review 1348-D blocking defect 2)', () => {
  it('a player issuer: both a close tie and an enemy (with conflict evidence) on the roster — settlement reads close ties here (2) [RED under v2, 1347-F/1348-F4: the tier premise below now requires Enemies; the settlement outcome is unchanged under either law]', () => {
    const base = f6Base()
    const withClose = stage(base.at207, stagedEdge(base.at207, F6.subject, base.offCycle, floor('CloseFriends'), 207))
    const withSecondSigned = applyActions(withClose, [{ kind: 'signContract', talentId: base.reliable, termWeeks: 208 }])
    const withEnemy = stage(withSecondSigned, stagedEdge(withSecondSigned, F6.subject, base.reliable, floor('Enemies'), 207, { sharedCompetitions: 3 }))
    const after = tick(withEnemy)
    expect(rosterAt(after, base.playerId, F6.subject, F6.W)).toEqual(expect.arrayContaining([base.offCycle, base.reliable]))
    expect(rosterAt(after, base.playerId, F6.subject, F6.W)).toHaveLength(2)
    const enemyEdge = findEdge(after, F6.subject, base.reliable)!
    expect(currentTier(enemyEdge, F6.W)).toBe('Enemies') // 1347-F / 1348-F4 item 1: v2 evidence-gated tier (closeness 11, sharedCompetitions 3) reads Enemies, not Strained; RED at BASE, which still implements v1. The settlement outcome below is unchanged either way.
    const receipt = settlementAt208(after)
    expect(receipt.kind).toBe('settled')
    expect(receipt.studioId).toBe(base.playerId)
    expect(receipt.reasons).toEqual(["their roster holds this person's close ties"])
  }, 120_000)

  it('a player issuer: only the enemy (with conflict evidence) on the roster — settlement reads enemies here (0), the rival wins with the AT-ODDS sentence (1348-F2)', () => {
    const base = f6Base()
    const withEnemyOnly = stage(base.at207, stagedEdge(base.at207, F6.subject, base.offCycle, floor('Enemies'), 207, { sharedCompetitions: 3 }))
    const after = tick(withEnemyOnly)
    const enemyEdge = findEdge(after, F6.subject, base.offCycle)!
    expect(currentTier(enemyEdge, F6.W)).toBe('Enemies') // 1347-F / 1348-F4 item 1: same v2 premise as the leaf above; RED at BASE, which still implements v1
    const receipt = settlementAt208(after)
    // RED under v1: the redirect to Strained means the player's own `relationships` band reads
    // 'none' (1), identical to r01's baseline — the SAME tie the family-6 base case (no edge at
    // all) produces. Required under v2 (1347-F Amendment 2): the player's band reads 'enemies
    // here' (0), strictly below r01's 'none' (1), so r01 DOMINATES and wins outright with the D5
    // sentence as its sole reason (DESCRIPTOR_ORDER.relationships is the only strictly-better key).
    // 1348-F2 (parent decision, correcting 1348-C2's leaf): the winner here reads band 1 ("none"),
    // NOT band 2 ("close ties") — r01's OWN roster holds no close tie at all, so the close-ties
    // sentence would be a FALSE explanation. The reason depends on the WINNER's own band: winner
    // band 1 over a band-0 loser reads the NEW sentence, "every other offer comes from a roster
    // holding someone this person is at odds with".
    expect(receipt.kind).toBe('settled')
    expect(receipt.studioId).toBe(base.r01)
    expect(receipt.reasons).toEqual(['every other offer comes from a roster holding someone this person is at odds with'])
  }, 120_000)
})

// 1358-C5 (relationship slice B RED r5; parent ruling 1358-F4 item 2(a); 1347-A:60, §6 item 3; 1347-F
// Amendment 2): the romance consequence in D5, through the family 6b apparatus above. Partners counts as a
// close tie, still below hostility. The staged edge carries slice B's two new fields (`competitions`,
// `romance`) and goes in through `withEdges`, not `stage()`: at RED the Save43 validator inside `live()`
// refuses keys it does not know, which would fail these leaves on the save law instead of on D5.
describe('family 6c — D5 reads a Partners counterpart as a close tie, still below hostility (slice B, 1358-C5)', () => {
  type SliceBEdge = Edge & { competitions: readonly unknown[]; romance: { value: number; anchorWeek: number; bonds: readonly { formedWeek: number; endedWeek: number | null }[] } }
  const withPartners = (base: F6Base, closeness: number, extra: Partial<Edge> = {}): GameState => {
    const edge: SliceBEdge = { ...stagedEdge(base.at207, F6.subject, base.offCycle, closeness, 207, extra), competitions: [],
      romance: { value: 90, anchorWeek: 207, bonds: [{ formedWeek: 207, endedWeek: null }] } }
    return withEdges(base.at207, [...edges(base.at207), edge])
  }

  it('a player issuer: a Partners counterpart at Friends on the roster — settlement reads close ties here (2)', () => {
    const base = f6Base()
    const after = tick(withPartners(base, floor('Friends')))
    expect(currentTier(findEdge(after, F6.subject, base.offCycle)!, F6.W)).toBe('Friends') // premise: the friendship tier alone is no close tie
    const receipt = settlementAt208(after)
    expect(receipt.kind).toBe('settled')
    expect(receipt.studioId).toBe(base.playerId)
    expect(receipt.reasons).toEqual(["their roster holds this person's close ties"])
  }, 120_000)

  it('a player issuer: a Partners pair whose own tier is Enemies (with conflict evidence) — settlement reads enemies here (0), and the rival wins with the AT-ODDS sentence [control: passes at RED]', () => {
    const base = f6Base()
    const after = tick(withPartners(base, floor('Enemies'), { sharedCompetitions: 3 }))
    expect(currentTier(findEdge(after, F6.subject, base.offCycle)!, F6.W)).toBe('Enemies')
    const receipt = settlementAt208(after)
    expect(receipt.kind).toBe('settled')
    expect(receipt.studioId).toBe(base.r01)
    expect(receipt.reasons).toEqual(['every other offer comes from a roster holding someone this person is at odds with'])
  }, 120_000)
})

// 1348-C3 (revision of 1348-C2, per re-review 1348-D2 ACCEPT and parent decision 1348-F2): the
// "only enemy" leaf above pinned a FALSE reason (the close-ties sentence for a winner whose own
// roster holds no close tie). The parent's decision: the `relationships` reason depends on the
// WINNER's own band, not merely on "relationships was decisive" — winner band 2 keeps the
// existing close-ties sentence; winner band 1 (beating a band-0 loser) reads a NEW sentence. This
// describe block is the required "companion-copy test... a companion-text test per branch"
// (1348-F2's own citation of that rule) pinning each reachable branch EXPLICITLY.
//
// REVISION 1348-C4 (per parent dry run 1348-X3, requested change): the C3 "2 over 0" leaf staged
// a raw, ordinal-untracked `IndustryEmployment` row for r01 — a state `stage()`/`makeSave()` would
// reject (`hollywoodValidation.ts:201`, ordinal membership must equal `endedWeek===null &&
// endWeekExclusive>tick` for every row). Made the row LAWFUL for this revision: correct
// `contractId` format (`${studioId}:contract:${talentId}:${startWeek}`, `hollywoodValidation.ts:
// 176-177`), a matching `IndustryReceipt` of kind `employment`/`entry` with the exact ordinal
// `industry-event-N` (`hollywoodValidation.ts:522-523`), and its own ordinal genuinely included in
// `activeEmploymentOrdinals` — confirmed by actually calling the SAME `makeSave()` `stage()` uses
// and asserting no throw (`validated.saveVersion === LIVE_SAVE_VERSION`), not merely by
// construction. That state IS validator-lawful (measured on this scratch tree, disposable probe:
// `makeSave` returns saveVersion 42 with no error).
//
// BUT it does not survive the tick this leaf then needs: `src/core/hollywoodTick.ts`'s rival
// weekly `staff()` function terminates the row THE SAME WEEK regardless of its own contract
// validity. Its surplus-termination loop (`hollywoodTick.ts:182-195`) marks every
// `activeEmploymentOrdinals` member of a rival business SURPLUS unless it fills one of the FIXED
// `RIVAL_TEAM_ROLES` canonical production slots (the earlier `filled` set, :127-159) or is a
// research scientist (:183); the only escapes for a surplus row are being `seated` on a live
// production/research seat (:187, `industryBusyTalentIds`) or having too little term left
// (`endWeekExclusive-week<=TUNING.HIRING_TERMINATION_CAP_WEEKS`, also :187). A freshly-staged
// actor in no canonical slot and no production satisfies neither escape, so it is terminated
// (`endedWeek:week`, :192) inside the SAME tick that would otherwise read its roster membership at
// settlement. Measured directly: the staged row's `endedWeek` reads the tick's own processing week
// post-tick, and `rosterAt(after, base.r01, F6.subject, F6.W)` returns `[]` — the row never reaches
// settlement. This is the blocking invariant the parent's dry run anticipated: not the SAVE
// validator (which the row now satisfies), but the RIVAL'S OWN deterministic weekly staffing
// policy, which this record has no lawful way to hold a non-canonical-role person against without
// also faking a production/research seat assignment (a materially larger, still-synthetic
// construction, and one this record's scope does not extend to).
//
// Per the coordinator's instruction, BRANCH 2 over 0 therefore moves to the exported PURE
// accessor `relationshipsReasonSentence(band: 0|1|2): string` (new export, `src/core/
// relationships.ts` — PARENT API DECISION for this revision), tested via a dynamic import inside
// the leaf so it fails RED on the missing export, exactly the same discipline
// `tests/p14b10-mentor-label.test.ts`'s `loadLabels()` already uses for a brand-new export on an
// EXISTING module. BRANCH 2 over 1 and BRANCH 1 over 0 are UNCHANGED — both are reachable through
// the real settlement path without any rival-side injection (r01 naturally holds no signal, band
// 1, in both), so they keep their C3 form and RED status exactly.
async function loadRelationshipsReasonSentence(): Promise<((band: 0 | 1 | 2) => string) | undefined> {
  const mod = (await import('../src/core/relationships.js')) as unknown as Record<string, unknown>
  return mod.relationshipsReasonSentence as ((band: 0 | 1 | 2) => string) | undefined
}
describe('D5 REASON SENTENCE — companion-copy test per branch (record 1348-C3/C4, parent decision 1348-F2)', () => {
  it('BRANCH 2 over 1: a close tie beats a roster holding no signal — reads the close-ties sentence, unchanged [control]', () => {
    const base = f6Base()
    const withClose = stage(base.at207, stagedEdge(base.at207, F6.subject, base.offCycle, floor('CloseFriends'), 207))
    const after = tick(withClose)
    expect(rosterAt(after, base.r01, F6.subject, F6.W)).toEqual([]) // premise: r01 holds no signal at all (band 1, "none")
    const receipt = settlementAt208(after)
    expect(receipt.kind).toBe('settled')
    expect(receipt.studioId).toBe(base.playerId)
    expect(receipt.reasons).toEqual(["their roster holds this person's close ties"])
  }, 120_000)

  it('BRANCH 2 over 0: the exported relationshipsReasonSentence(2) is the close-ties sentence, unchanged — the winner\'s own band governs, no loser band matters [RED: export does not exist at BASE]', async () => {
    // 1348-C4: moved off the settlement path (see the header note above: no rival employment row
    // in a non-canonical role survives the tick, regardless of the save validator).
    const relationshipsReasonSentence = await loadRelationshipsReasonSentence()
    expect(typeof relationshipsReasonSentence).toBe('function')
    expect(relationshipsReasonSentence!(2)).toBe("their roster holds this person's close ties")
  })

  it('BRANCH 1 over 0: a roster holding no signal beats a roster holding evidence-backed enemies — reads the NEW at-odds sentence [RED under v1]', () => {
    const base = f6Base()
    const withEnemyOnly = stage(base.at207, stagedEdge(base.at207, F6.subject, base.offCycle, floor('Enemies'), 207, { sharedCompetitions: 3 }))
    const after = tick(withEnemyOnly)
    expect(rosterAt(after, base.r01, F6.subject, F6.W)).toEqual([]) // premise: r01 holds no signal at all (band 1, "none")
    const enemyEdge = findEdge(after, F6.subject, base.offCycle)!
    expect(currentTier(enemyEdge, F6.W)).toBe('Enemies') // 1347-F / 1348-F4 item 1: same v2 premise as family 6b above; RED at BASE, which still implements v1
    const receipt = settlementAt208(after)
    const sentence = 'every other offer comes from a roster holding someone this person is at odds with'
    expect(sentence).not.toMatch(/\d/) // 1348-F2: "stays in the sentence class of :744-745: ordering only, naming no person, tier or number"
    for (const name of [F6.subject, base.offCycle, base.r01, base.playerId, ...LADDER]) expect(sentence).not.toContain(name)
    expect(receipt.kind).toBe('settled')
    expect(receipt.studioId).toBe(base.r01)
    expect(receipt.reasons).toEqual([sentence])
  }, 120_000)
})

// ─────────────────────────────────────────────────────────────────────────────────────────────────────
describe('family 7 — PUBLIC ORDER: the SEVEN-member companion orders (§2.1.7 :120), term preference unchanged', () => {
  it('publicPriorityOrder is byte-equal to the companion order for both archetypes and publicPreferredTerm is value-identical', () => {
    expect(typeof pairChemistry).toBe('function')
    const state = p13aGeneratedStudio()
    const unproven = state.talent.find((p) => p.age < 30 && careerIdentity(p).identityDisciplines.length === 0)
    const proven = state.talent.find((p) => p.age >= 30 || careerIdentity(p).identityDisciplines.length > 0)
    assert.ok(unproven && proven, 'fixture premise failed: both archetypes must exist on the default seed')
    expect(publicPriorityOrder(state, unproven.id)).toEqual(UNPROVEN_ORDER)
    expect(publicPriorityOrder(state, proven.id)).toEqual(PROVEN_ORDER)
    const options = TUNING.CONTRACT_TERM_OPTIONS
    expect(publicPreferredTerm(state, proven.id)).toBe(options[options.length - 1])
    expect(publicPreferredTerm(state, unproven.id)).toBe(options[0])
  })
})

// ─────────────────────────────────────────────────────────────────────────────────────────────────────
describe('family 8 — RESERVATION enumerated and CHEMISTRY read-only (scope (6)-(7); §5.6 :476, :482)', () => {
  it('pairChemistry returns {null, 0, []} without an edge, sign +1 for Colleagues and above, −1 for Strained and below, no digit in any reason, and reads nothing but the record', () => {
    expect(typeof pairChemistry).toBe('function')
    const { after: world } = takeWorld()
    const week = world.market.tick
    expect(pairChemistry(world, FROZEN.cast.lead, 't-wri-03', week)).toEqual({ tier: null, sign: 0, reasons: [] }) // the writer seat is EXCLUDED (no edge)
    expect(pairChemistry(world, 'nobody-1', 'nobody-2', week)).toEqual({ tier: null, sign: 0, reasons: [] })
    for (const tier of LADDER) {
      const staged = stage(world, stagedEdge(world, FROZEN.cast.lead, 't-wri-03', floor(tier), week))
      const forward = pairChemistry(staged, FROZEN.cast.lead, 't-wri-03', week) as Chemistry
      const backward = pairChemistry(staged, 't-wri-03', FROZEN.cast.lead, week) as Chemistry
      expect(backward).toEqual(forward) // the canonical key is an identity, not a choice
      expect(forward.tier).toBe(tierOracle(floor(tier)))
      expect(forward.sign).toBe(rank(forward.tier!) >= rank('Colleagues') ? 1 : forward.tier === 'Acquaintances' ? 0 : -1)
      expect(forward.reasons.length).toBeGreaterThan(0)
      for (const reason of forward.reasons) { expect(reason).not.toMatch(/\d/); expect(typeof reason).toBe('string') }
      expect(JSON.stringify(staged.rngState)).toBe(JSON.stringify(world.rngState))
    }
    // A pair at the Acquaintances floor reads sign 0 (§5.3 :426 "no effect"); the ladder is symmetric about it.
    const neutral = stage(world, stagedEdge(world, FROZEN.cast.lead, 't-wri-03', RELATIONSHIP_BASELINE, week))
    expect((pairChemistry(neutral, FROZEN.cast.lead, 't-wri-03', week) as Chemistry)).toMatchObject({ tier: 'Acquaintances', sign: 0 })
  })

  it('nemesisOnRoster is an enumerated FreezeDrop member; Nemeses needs a conflict record B.5 never mints, so no genuine edge can trip it', () => {
    const member: FreezeDrop = 'nemesisOnRoster' // type-level pin on the closed vocabulary (typecheck)
    expect(member).toBe('nemesisOnRoster')
    const { after: world } = takeWorld()
    for (const e of edges(world)) expect(currentTier(e, world.market.tick)).not.toBe('Nemeses')
    expect(edges(world).every((e) => e.recent.every((d) => KINDS.includes(d.kind)))).toBe(true)
  })
})

// ─────────────────────────────────────────────────────────────────────────────────────────────────────
// 1370-AR r4 (1361-N S9 MASKED; review item 11): the exact first guard family 10's downgrades meet, measured on
// the r4 source at all seven sites (migrateToV30/29/28/27/26/25 of `admitted`, migrateToV30 of `empty`): once the
// market law records the route's one week-60 row, the Save45 P15 guard at migrateToV44 fires before the Save42
// shelving guard. Pre-1365 first guard, kept for the record:
//   /^migrateToV42: cannot downgrade or discard a screenplay shelving rejection count of studio-aca408ec-r01$/
// The shelving guard stays covered on its own V43 input in p14d1-rival-shelving-save-v43.test.ts.
// Landed predecessor pin retained; current P15B head refusal above is authoritative:
// const FAMILY10_FIRST_GUARD = /^migrateToV44: cannot downgrade or discard a recorded shared-market assessment \(1 recorded\)$/
describe('family 10 — the V31 ROOT VALIDATOR refuses every malformed edge; family 9\'s ONE-EDGE downgrade refusal (scope (10))', () => {
  const v31 = () => { const { after } = takeWorld(); return JSON.parse(JSON.stringify(makeSave(after))) as { saveVersion: number; seed: string; state: Record<string, unknown> & { relationships: Edge[] }; broadcastCache: unknown } }
  const expectRefused = (mutate: (edges: Edge[], state: Record<string, unknown>) => void, pattern: RegExp) => {
    const save = v31()
    mutate(save.state.relationships, save.state)
    expect(() => validateLiveSave(save)).toThrow(pattern)
    // 1320-A: save is genuinely live (era 42, from v31()'s makeSave); the era-31
    // default would refuse on the unrelated new sharedCompetitions field before
    // ever reaching the deliberate tamper below it.
    // 1358-N S1: live is era 44 now; era 42 would refuse the unrelated
    // `competitions` and `romance` keys first, the same way.
    // 1361-N S1: the envelope validator above is Save45 now. It hands the frozen V44 chain the
    // state without the four P15 roots (src/core/save.ts:10970), so the tampered edge meets its
    // own guard as under Save44, and Save45 adds no relationships field: this root's own era
    // stays 44.
    expect(() => validateRelationshipsRoot(save.state, 44)).toThrow(pattern)
  }

  it('validateSaveV32/validateRelationshipsRoot exist and admit the genuinely minted world round-trip', () => {
    // P14C.2a: `validateSaveV33` still exists (it is a frozen historical step,
    // never removed) — this checks the SYMBOL, unrelated to which one is live.
    expect(typeof validateSaveV33).toBe('function'); expect(typeof validateRelationshipsRoot).toBe('function')
    const save = v31()
    expect(save.saveVersion).toBe(LIVE_SAVE_VERSION)
    expect(save.state.relationships).toHaveLength(6)
    expect(validateLiveSave(save)).toEqual(save)
  })

  it('refuses a missing root', () => {
    const save = v31()
    Reflect.deleteProperty(save.state, 'relationships')
    expect(() => validateLiveSave(save)).toThrow(/relationships/)
  })
  it('refuses a non-ordinal edgeId', () => expectRefused((e) => { e[0]!.edgeId = 'edge-x' }, /edgeId/))
  it('refuses a duplicate pair', () => expectRefused((e) => { e[1]!.a = e[0]!.a; e[1]!.b = e[0]!.b }, /duplicate|pair/i))
  it('refuses a non-canonical key', () => expectRefused((e) => { const [a, b] = [e[0]!.a, e[0]!.b]; e[0]!.a = b; e[0]!.b = a }, /canonical|order|a < b|\ba\b/i))
  it('refuses a person not in state.talent', () => expectRefused((e) => { e[0]!.b = 'zz-not-a-person' }, /person|talent/i))
  it('refuses firstSharedWeek > lastEventWeek', () => expectRefused((e) => { e[0]!.firstSharedWeek = e[0]!.lastEventWeek + 1 }, /firstSharedWeek|lastEventWeek/))
  it('refuses a week outside the recording interval (before the boundary; after market.tick)', () => {
    expectRefused((e) => { e[0]!.firstSharedWeek = -1 }, /recording|interval|firstSharedWeek/i)
    expectRefused((e, state) => { const tick = (state.market as { tick: number }).tick; e[0]!.lastEventWeek = tick + 1; e[0]!.recent = [] }, /recording|interval|lastEventWeek/i)
  })
  it('refuses a driver week after lastEventWeek', () => expectRefused((e) => { e[0]!.recent = [{ ...e[0]!.recent[0]!, week: e[0]!.lastEventWeek + 1 }] }, /week|driver/i))
  it('refuses recent over the cap', () => expectRefused((e) => { e[0]!.recent = Array.from({ length: RELATIONSHIP_RECENT_CAP + 1 }, () => ({ ...e[0]!.recent[0]! })) }, /recent|cap/i))
  it('refuses peakTier outside the catalogue', () => expectRefused((e) => { (e[0] as unknown as { peakTier: string }).peakTier = 'Partners' }, /peakTier|tier/i))
  it('refuses closeness outside 0..100 or non-integer', () => {
    expectRefused((e) => { e[0]!.closeness = 101 }, /closeness/)
    expectRefused((e) => { e[0]!.closeness = -1 }, /closeness/)
    expectRefused((e) => { e[0]!.closeness = 50.5 }, /closeness/)
  })
  it('refuses inconsistent counters', () => {
    expectRefused((e) => { e[0]!.sharedSuccesses = e[0]!.sharedProductions + 1 }, /sharedSuccesses|sharedFailures|sharedProductions|counter/i)
    expectRefused((e) => { e[0]!.sharedCancellations = e[0]!.sharedProductions + 1 }, /sharedCancellations|sharedProductions|counter/i)
    expectRefused((e) => { e[0]!.sharedProductions = -1 }, /sharedProductions|counter|non-negative/i)
  })
  it('refuses an unknown driver kind, an empty ref and a non-integer delta', () => {
    expectRefused((e) => { (e[0]!.recent[0] as unknown as { kind: string }).kind = 'conflict' }, /kind/)
    expectRefused((e) => { (e[0]!.recent[0] as unknown as { ref: string }).ref = '' }, /ref/)
    expectRefused((e) => { (e[0]!.recent[0] as unknown as { delta: number }).delta = 1.5 }, /delta/)
  })
  it('refuses an extra key on an edge', () => expectRefused((e) => { (e[0] as unknown as Record<string, unknown>).closenessShown = 1 }, /field|key|closenessShown/i))

  it('a V31 world holding ONE edge, and the SAME world with relationships emptied, both refuse migrateToV30 — MEASURED: the nearest guard is now V33s own materialization gate, one week past its migration boundary, not the V31-specific message', () => {
    expect(typeof projectRelationshipsPreV31).toBe('function')
    const save = v31()
    const one = { ...save, state: { ...save.state, relationships: [save.state.relationships[0]!] } }
    // P14C.4: `one.saveVersion` is genuinely live (35, from `v31()`'s `makeSave`) —
    // `validateSaveV34` would refuse it outright ("expected version 34"); this
    // moves to the live validator, same as every other `v31()`-derived save below.
    // P14C.2b: `one.saveVersion` moved once more, to 36 — the live validator moves
    // with it again, same reasoning.
    // 1320-A: `one.saveVersion` moved once more, to 42 (Save42) — the live validator
    // moves with it again, same reasoning.
    // 1358-N S1: and once more, to 44 (Save44); same reasoning.
    // 1361-N S1: and once more, to 45 (Save45); same reasoning.
    const admitted = validateLiveSave(one)
    const before = JSON.stringify(admitted)
    expect(() => projectRelationshipsPreV31(one.state)).toThrow()
    // RE-EXPRESSED (was: `/cannot downgrade SaveFileV31 or discard the relationship
    // record/`). `migrateToV30` on a saveVersion-33 input chains through
    // `convertV33ToV32` FIRST (save.ts:8819). `v31()`'s `talentProvenance` root IS
    // `legacy_age_anchor` (`lifted` migrates a genuine V30 fixture all the way to
    // V33, so `convertV32ToV33` built it, contract §6) — but `takeWorld()` then ticks
    // ONCE more (to record the take), so `market.tick` (61) disagrees with
    // `boundaryWeek` (60). MEASURED (not assumed): `convertV33ToV32` checks that
    // BEFORE it ever checks row kind (save.ts:9204-9210), and refuses with "an age
    // has materialized since week 60 (the campaign is at week 61), and V32 has
    // nowhere to record the provenance that produced it" — never reaching V31's own
    // relationship-specific downgrade guard at all. This was the SAME rule
    // `tests/p14c1-materialized-aging.test.ts` family 5 exercises directly ("ticking
    // once past the boundary is refused as a downgrade"), arriving here for a
    // different reason (a mandatory take-recording tick) than that file's.
    // 1309-X3 ruling 2 (MASKED, recorded reduction): migrateToV30 now crosses
    // convertV41ToV40 then convertV40ToV39 FIRST; `admitted`'s state genuinely
    // carries a recorded first-take subject (from `takeWorld()`'s extra tick, the
    // very fact the V33 guard above is about), so the NEW V39 guard refuses here
    // before the V33 aging guard is ever reached. The V33 aging guard itself is
    // unchanged and still covered on its own era's genuine input by
    // `tests/p14c1-materialized-aging.test.ts` family 5 (out of this sweep's scope,
    // retained with its own 1302 cause) — this site no longer reaches it.
    // 1344-N S9 (MASKED): migrateToV30 now crosses convertV43ToV42 FIRST
    // (src/core/save.ts:9210), and `takeWorld()`'s one tick gave
    // studio-aca408ec-r01 a screenplay shelving rejection count, so the V43
    // guard (save.ts:10698) refuses before the V39 subject guard
    // (save.ts:10557-10559). Measured (x2 at a318722): "migrateToV42: cannot
    // downgrade or discard a screenplay shelving rejection count of
    // studio-aca408ec-r01". The V39 subject guard stays covered on its own era's
    // genuine input by tests/p14p4p5-screenplay-status.test.ts Q11 (`factOnly`'s
    // last assertion: the genuine week-110 Save40 capture, downgraded once; 1358-F11,
    // since Save44's romance refusal now masks Q11's live chain), the V33
    // aging guard by tests/p14c1-materialized-aging.test.ts:445 (family 5, :423).
    // P15B (1370-ar, MASKED): the live chain now crosses the P15B step's converter FIRST, and every ticked industry
    // state carries evaluated condition records, so the P15B guard (naming the predecessor version) is the one that
    // actually refuses; the guard pinned before stays covered on its own-era input elsewhere.
    expect(() => convertV49ToV48(convertV50ToV49(convertV51ToV50(admitted as never)))).toThrow(/^migrateToV48: cannot downgrade or discard a recorded rights root$/)
    expect(() => migrateToV30(rightsStripped(admitted as never))).toThrow(new RegExp(`^migrateToV47: cannot downgrade or discard a corporateCondition record`))
    // Every older migrateToVn refuses too, but MEASURED (not assumed) to be for
    // two DIFFERENT reasons depending on vintage, so the loop's regex only claims
    // what both share: migrateToV29/28/27/26 chain through the same convertV33ToV32
    // gate as migrateToV30 above (the materialization message); migrateToV25 (and
    // every migrator older than V26) carries its OWN unconditional
    // `saveVersion === 33` refusal added directly beside the pre-existing V31 one
    // (save.ts:8265 and siblings), "cannot downgrade SaveFileV33 or discard the
    // talent provenance root" — never reaching convertV33ToV32 at all. Neither
    // reaches its own frozen V31-specific arm either way.
    // 1309-X3 ruling 2: same masking as above -- `admitted` still carries its
    // recorded first-take subject for every one of these older migrators too.
    // 1344-N S9: each also crosses convertV43ToV42 first (save.ts:9145, :9034,
    // :8935, :8768) on the same `admitted` (unchanged, asserted below), so the
    // same rejection-count guard refuses. Derived from source, not measured: x2
    // stopped at the migrateToV30(admitted) assertion.
    for (const older of [migrateToV29, migrateToV28, migrateToV27, migrateToV26]) {
      expect(() => convertV49ToV48(convertV50ToV49(convertV51ToV50(admitted as never)))).toThrow(/^migrateToV48: cannot downgrade or discard a recorded rights root$/)
      expect(() => older(rightsStripped(admitted as never))).toThrow(new RegExp(`^migrateToV47: cannot downgrade or discard a corporateCondition record`))
    }
    // P14C.4: migrateToV25 (and every migrator older than V26) now meets the
    // NEWER unconditional V35 guard FIRST — added directly beside the
    // P14C.2a-era V34 one, exactly as that V34 arm was once added beside
    // V33's. It never reaches the V34 arm, the V33-specific materialization
    // gate, or anything older; measured directly from source (save.ts's
    // `migrateToV25`), not assumed. `admitted` is genuinely live (V35) here.
    // P14C.2b: `migrateToV25` now meets a NEWER unconditional V36 guard FIRST,
    // added directly beside the P14C.4-era V35 one — `admitted` is genuinely
    // live (V36) here, so it never reaches the V35 arm either.
    // 1309-X3 ruling 2: `admitted` still masks migrateToV25's own V36
    // retirement-extension guard behind the same recorded first-take subject.
    // 1344-N S9: migrateToV25 crosses convertV43ToV42 first too (save.ts:8591);
    // derived from source, as above.
    expect(() => convertV49ToV48(convertV50ToV49(convertV51ToV50(admitted as never)))).toThrow(/^migrateToV48: cannot downgrade or discard a recorded rights root$/)
    expect(() => migrateToV25(rightsStripped(admitted as never))).toThrow(new RegExp(`^migrateToV47: cannot downgrade or discard a corporateCondition record`))
    expect(JSON.stringify(admitted)).toBe(before)

    // RE-EXPRESSED (was: "empty is lossless" — `migrateToV30(empty)` succeeded and
    // was compared byte-for-byte against a hand-stripped V30 twin). `empty` is built
    // from the SAME `v31()` campaign with only `relationships` changed, so it is
    // ALSO one tick past its own migration boundary — `convertV33ToV32` refuses it
    // for the identical materialization reason BEFORE it ever inspects
    // `relationships`. Emptying the relationship root no longer unlocks anything,
    // because the gate that now fires first has nothing to do with relationships.
    // That downgrade route does not exist for this fixture any more; the correct,
    // current-law assertion is that it is refused too — not a different message,
    // and not a success.
    const empty = validateLiveSave({ ...save, state: { ...save.state, relationships: [] } })
    expect(projectRelationshipsPreV31(empty.state)).toBeUndefined()
    // 1309-X3 ruling 2: `empty` is also takeWorld()-derived, so it too carries a
    // recorded first-take subject; the V39 guard masks the V33 materialization
    // gate here exactly as it does for `admitted` above.
    // 1344-N S9: `empty` differs from `admitted` only in `relationships`, so it
    // holds the same rival rejection count and convertV43ToV42 (save.ts:9210,
    // :10698) refuses it first too; derived from source, as above.
    expect(() => convertV49ToV48(convertV50ToV49(convertV51ToV50(empty as never)))).toThrow(/^migrateToV48: cannot downgrade or discard a recorded rights root$/)
    expect(() => migrateToV30(rightsStripped(empty as never))).toThrow(new RegExp(`^migrateToV47: cannot downgrade or discard a corporateCondition record`))
    // GAP, disclosed rather than hidden: the ORIGINAL claim under test here — that an
    // EMPTY relationship root downgrades losslessly — is a real, still-implemented
    // behavior of `convertV32ToV31`/`convertV31ToV30`, but it is not observable from
    // THIS file's only relationship-carrying fixture, because `takeWorld()` (every
    // relationship-minting fixture in this file is built on it) always ticks one week
    // past its own migration boundary to record the take, and that alone is now
    // sufficient for `convertV33ToV32` to refuse before relationships are ever
    // inspected. Exercising the lossless-when-empty behavior again needs a
    // `legacy_age_anchor` fixture AT its own boundary week — e.g. `convertV32ToV33`
    // applied directly to a genuine V32 corpus file with no further tick, which this
    // file does not hold and does not mint relationships on without one. No fixture
    // is invented here to paper over that; the gap is named instead.
  })
})
