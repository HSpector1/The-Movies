// ── §16 TUNING + rev. 4 additions ────────────────────────────────────────────
// One exported TUNING object: every §16 entry at its contract value, PLUS the
// rev. 4 "New TUNING entries" (docs/rev4-open-questions.md §4) and the two
// constants moved in per B17 (FORECAST_SIGMA, CONFIDENCE_INTERVAL_WIDTH) at their
// B17-revised values, and SEGMENT_TASTES per D-5.
//
// Other contract-declared constants (CAST_WEIGHT, ROLE_WEIGHT, SLOT_TRANSFORM,
// FORCE_VECTORS, INITIAL_STANDING, WORLD_CONFIG, the §13 grids) live as their own
// named exports below — the contract declares them outside §16.

import type {
  ArchetypePreset,
  BlueprintRequirement,
  CastSlot,
  CulturalForce,
  CreativeRole,
  FilmDiscipline,
  Discipline,
  Expression,
  FacilityBlueprint,
  Genre,
  PotentialTier,
  SegmentId,
  Standing,
} from './types.js'

export const TUNING = {
  // P12A bounded management policy; economics and reception remain the shared laws.
  HOLLYWOOD_DECISION_WEEKS: 1,
  // P14D.1 rival screenplay shelving (Owner ruling D-1329-1, charter 1344-A §5): named
  // PROVISIONAL tuning, hypotheses under the Owner's delegation, not settled law. Changing
  // one is a tuning amendment with its own record.
  HOLLYWOOD_SHELVE_AFTER_REJECTIONS: 13, // consecutive economic rejections of one ready screenplay
  HOLLYWOOD_SHELVE_COMMISSION_HOLD_WEEKS: 13, // no commission for this long after a shelving
  HOLLYWOOD_SHELVED_RETRY_WEEKS: 26, // between retries of one shelved screenplay
  HOLLYWOOD_CONTRACT_WEEKS: 208,
  HOLLYWOOD_UNASSESSED_ESTIMATE: 50,
  HOLLYWOOD_PROMISE_HALF_WIDTH: 0.35,
  HOLLYWOOD_NEGATIVE_CHOICES: [0.65,0.85,1.05] as const,
  HOLLYWOOD_POLICY_PREFERENCE_COST: 25_000,
  // P15A.2 Power Ranking law `power-ranking/v1` (src/core/powerRanking.ts). PROVISIONAL
  // TUNING under Owner ruling 1342-O item 2, which delegates the formula, weights and ties;
  // the formula was written in 1350-A §3, reviewed in 1350-B and adopted in 1350-F. Any
  // change to these values changes the law: bump POWER_RANKING_DEFINITION with it.
  POWER_RANKING_WINDOW_WEEKS: 52, // > 0; the window [W−52, W): four complete quarters
  POWER_RANKING_FILM_CAP: 4, // > 0; the Films lane averages a studio's best four film scores
  POWER_RANKING_RELEASE_CAP: 4, // > 0; four releases in the window fill the Releases lane
  POWER_RANKING_CRITIC_SHARE: 0.5, // in (0, 1]; critic score and audience reach weigh equally
  POWER_RANKING_REACH_SCALE: 0.9, // > 0; pooled p90 reach, copied so Standing tuning cannot move the rank
  POWER_RANKING_BAND_STABLE_WEEKS: 13, // below BAND_THRIVING_WEEKS; fixed-cost weeks of cash at which a band reads stable
  POWER_RANKING_BAND_THRIVING_WEEKS: 26, // above BAND_STABLE_WEEKS; fixed-cost weeks of cash at which a band reads thriving
  // §16 verbatim
  COHESION_CAP: 16,
  COHESION_SMOOTH_LO: 0.35,
  COHESION_SMOOTH_HI: 0.85,
  EXPECTED_EXPRESSION: 0.55,
  EXPRESSION_FLOOR: 0.65,
  CENTROID_MIN_MAGNITUDE: 0.15,
  CRITIC_SIGMA_BASE: 4,
  ORIGINALITY_MAX_BONUS: 12,
  DERIVATIVENESS_MAX_PENALTY: 4,
  PROMISE_MAX_BONUS: 12,
  PROMISE_PENALTY_MAX: 18,
  MARKETING_HALF_SATURATION: 400_000,
  APPEAL_CURVE_EXP: 1.8,
  LEGS_MIN: 1.8,
  LEGS_MAX: 4.0,
  AUTHORED_START_SKILL: 35,
  AUTHORED_START_FAME: 5,
  BROADCAST_THRESHOLD: 0.45,
  BROADCAST_COOLDOWN_K: 0.7,
  BROADCAST_WINDOW: 6,

  // rev. 4 §4 new TUNING entries
  TICKS_PER_YEAR: 52,
  PRODUCTION_TICKS: 8,
  // ── MAX_CONCURRENT_PRODUCTIONS IS DELETED (C2a-M4, owner law 1) ───────────
  //
  // Not raised — DELETED. "CAPACITY AND RESERVATIONS LIMIT THROUGHPUT; A GLOBAL
  // MOVIE COUNTER DOES NOT" (`00E`.3). A raised number would still be a magic
  // forbid; how many pictures a studio can run is now a fact about the rooms it
  // built and the queue that serves them (§3.3). The 3–4 concurrency figure in
  // the rulings is a mature balance TARGET, never a maximum: legitimately built
  // capacity may exceed it.
  //
  // Its ONE surviving descendant is `AGENT_MAX_SLATE`, below, which bounds the
  // headless AGENTS' policy and never the player (`00E` contradiction check).
  AGENT_MAX_SLATE: 2,
  INITIAL_CASH: 20_000_000,
  SALARY_BASE: 25_000,
  SALARY_SKILL_COEF: 150_000,
  SALARY_FAME_COEF: 600_000,
  ROI_COST_FLOOR: 500_000,

  // ── §6 standing, owner ruling D-6 (2026-07-26) ─────────────────────────────
  // Named constants for the three-channel update. Every value is normalized against
  // the STEP-1 per-release corpus distributions (200 seeds × 2 agents, 4000
  // releases; evidence in out/d6/step1-releases.jsonl). No magic number is inlined
  // in standing.ts; these are the only knobs.
  //
  // Awareness (reach primary, star secondary). reach = boxOffice.total /
  // baseMarketValue; SCALE = the reach that reads as "fully visible" (≈ pooled p90
  // reach 0.90). NEUTRAL = the normalized-reach pivot (0.58 ⇒ a film at ~0.58 of the
  // "fully visible" reach contributes ~0 from the reach term); below it the reach
  // term is negative so a low-reach studio stays low-awareness. WEIGHTs set so a
  // high-reach slate (Oracle, reach_norm ≈ 0.9) climbs each release (→ ≥60 over ten)
  // while a low-reach slate (Random, reach_norm ≈ 0.47) hovers near its start.
  AWARENESS_REACH_SCALE: 0.9, // reach value read as "fully visible" (pooled p90)
  AWARENESS_REACH_NEUTRAL: 0.58, // normalized-reach pivot (0..1); below → negative reach term
  // ── D-17B §1 (E1) — the ENGAGED normalized-reach pivot ─────────────────────
  // The D-16 Tier-1 pivot `AWARENESS_REACH_NEUTRAL 0.58 → 0.45` is the recovery-side half of
  // the selected counter-flow design (the drift below is the anti-runaway half; §1 measured
  // them JOINTLY — corpus floor-week share 18.32% → 2.26%, awareness ceiling absorption 0.00%
  // on all 24 policies). It ships as a REGIME SPLIT rather than an unconditional retune:
  // `AWARENESS_REACH_NEUTRAL` is NOT engaged-gated at HEAD (standing.ts:107; tick step 4 is
  // ungated and the DISENGAGED reception branch reads awareness), so an unconditional 0.45
  // would move the M0A/headless corpus. Splitting it preserves M0A byte-identity BY
  // CONSTRUCTION — the legacy key keeps its exact 0.58 and the disengaged branch keeps
  // reading it — and preserves every measured number, since every lab arm is engaged.
  //
  // ESCALATION E1 (contract §0): a regime split inside a D-6 channel formula changes a
  // protected channel's APPLICABILITY, which needs an explicit Owner R4 extension. Recorded
  // FALLBACK if the extension is declined: ship `AWARENESS_REACH_NEUTRAL` unconditionally at
  // 0.45, re-baseline the M0A corpus, and strike the byte-identity gate. That is a ruling
  // outcome, not code: do NOT pre-implement it.
  AWARENESS_REACH_NEUTRAL_ENGAGED: 0.45, // [D-17B §1/E1] the same pivot in the ENGAGED regime
  AWARENESS_REACH_WEIGHT: 7, // primary reach coefficient (delta points per unit)
  AWARENESS_STAR_WEIGHT: 1.2, // secondary star-attention coefficient (delta points per unit)
  AWARENESS_DELTA_CAP: 6, // per-release |ΔaudienceAwareness| cap

  // ── D-17B §1 — the awareness counter-flow (Family C, one-sided) ─────────────
  // Each ENGAGED week: `awareness' = awareness − κ·max(0, awareness − ANCHOR)`, κ = 0.04,
  // ANCHOR = 35. Deterministic, weekly, NO RNG, engaged-gated, applied as tick step 5.5
  // (immediately after BROADCAST, before DEVELOPMENT — the placement the lab measured).
  // PULL-DOWN ONLY: it acts solely on studios ABOVE the anchor, which is structurally the
  // opposite of rubber-banding (authorization §18 — "no arbitrary rubber-banding"). Below
  // the anchor it is exactly inert, so it can never manufacture a death spiral; the recovery
  // side is the N pivot above. Awareness is valuable but not permanently OWNED (§18).
  AWARENESS_DRIFT_RATE: 0.04, // [D-17B §1] κ — weekly fraction of the above-anchor excess shed
  AWARENESS_DRIFT_ANCHOR: 35, // [D-17B §1] the anchor: at/below it the drift is exactly 0

  // ── D-17B §2 — the publicity campaign (menu R21) ────────────────────────────
  // ONE player action, three legible tiers, engaged-only, `canAfford`-gated, integer
  // dollars, immediate, NO RNG. Lift = maxLift · (1 − awareness/100)^PUBLICITY_SHAPE_EXP,
  // so the SAME money buys progressively less as the studio becomes visible: price per
  // point runs $67k at A=0 → $884k at A=35 → $1.43M at A=40, and the lifetime break-even
  // ($560–700k/pt) crosses at A≈30–32. That convexity is what makes it a DECISION rather
  // than an upkeep chore (authorization §8): a healthy studio rationally declines, a
  // distressed one has ONE recovery lever, not a rescue.
  //
  // DISCLOSED (contract §2, shown to the Owner before the three-tier shape is accepted):
  // measured tier usage is whisper 49.0% / push 45.7% / blitz 5.3% of buys; blitz is
  // bought ONLY by the adversarial maximum arm, and the C1(a)-passing maintenance policy
  // buys whisper exclusively. For competent play the measured mechanic is effectively one
  // rung and the ladder is presentational.
  PUBLICITY_TIERS: {
    whisper: { cost: 1_200_000, maxLift: 18, cooldownWeeks: 8 },
    push: { cost: 3_600_000, maxLift: 30, cooldownWeeks: 12 },
    blitz: { cost: 8_000_000, maxLift: 42, cooldownWeeks: 20 },
  },
  PUBLICITY_SHAPE_EXP: 6, // [D-17B §2] convexity of the diminishing lift (exponents 7-8 fail C1(a))
  PUBLICITY_GLOBAL_COOLDOWN_WEEKS: 6, // [D-17B §2] minimum weeks between ANY two campaigns

  // ── D-17B §4 — the capacity-anchored marketing menu (R6) ────────────────────
  // The three rungs are MULTIPLES of the film's own efficient marketing capacity, not dollar
  // literals: `Math.round(multiplier × capacity)` with strictly-ascending +$1 guards, exactly
  // as the lab measured it (run-d16-corpus.ts:124-129). The capacity swings ~8.3× across
  // states, which is why NO fixed dollar triple clears the ≤35% max-optimal-share gate;
  // measured max-optimal share for this menu is 38.7%, zero dead rungs, distressed access 9.4%.
  //
  // ESCALATION E2 (contract §0): this is a change of menu KIND (state-dependent rungs), and
  // R6's text names dollar triples — the Owner must rule that R6 extends to it. Recorded
  // FALLBACK if declined: the best gate-passing FIXED triple {350k, 775k, 1.525M} (39.8%
  // max-optimal), in-grant but inferior on distress access and stability. That is a ruling
  // outcome, NOT code: the anchored menu is what ships here.
  //
  // Any display rounding is PRESENTATIONAL only and must never change the charged amount —
  // a $25k display quantum collides rungs at MARKETING_CAPACITY_MIN and would invalidate
  // every measurement (reviewer B6).
  MARKETING_MENU_MULTIPLIERS: [1.3, 2.4, 3.7],

  // Prestige (absolute critic achievement). BENCHMARK sits near the pooled
  // criticScore median (46.5) so it is REACHABLE from both sides — the prior fixed
  // 60 was above ~p90, so prestige could only fall. SCALE 1.2 makes a criticScore
  // ~2.4 above the benchmark give ~+2/release; a critic gap ≥12 saturates the ±10 cap.
  PRESTIGE_CRITIC_BENCHMARK: 45, // reachable neutral benchmark (≈ criticScore median)
  PRESTIGE_CRITIC_SCALE: 1.2, // criticScore points per one prestige delta point
  PRESTIGE_DELTA_CAP: 10, // per-release |ΔindustryPrestige| cap

  // Confidence (ROI primary, budget discipline penalty). ROI = profit /
  // max(cost, floor); ROI_SCALE = the ROI at which roiSignal saturates to 1
  // (≈ Oracle median ROI 5). DISCIPLINE_WEIGHT prices the over-funding fraction
  // (overrun ∈ {0, 0.25} in the corpus). COST_FLOOR guards the ROI denominator
  // (min observed committed cost ≈ 2.5M, so the 500k floor is a pure guard, matching
  // D-1's ROI_COST_FLOOR rationale). No absolute-reach term; no reuse of the
  // awareness surprise signal.
  CONFIDENCE_ROI_SCALE: 5, // ROI at which roiSignal saturates to ±1
  CONFIDENCE_ROI_WEIGHT: 4, // primary ROI coefficient (delta points per unit roiSignal)
  CONFIDENCE_DISCIPLINE_WEIGHT: 4, // over-funding penalty coefficient (delta points per unit overrun)
  CONFIDENCE_COST_FLOOR: 500_000, // ROI-denominator floor (currency); pure guard
  CONFIDENCE_DELTA_CAP: 5, // per-release |ΔcommercialConfidence| cap

  // moved into TUNING per B17, at B17-revised values
  FORECAST_SIGMA: { high: 5, medium: 10, low: 16 },
  CONFIDENCE_INTERVAL_WIDTH: { high: 7, medium: 11, low: 14 },
  // D-12 final downside: ENGAGED-only ASYMMETRIC downside widening (extra appeal points on the LOW
  // forecast band only — the expected value and upside are unchanged). At greenlight the studio does
  // not know future delivery, so an unproven / low-Fit / low-confidence package must show a genuinely
  // negative downside; a well-assembled, confident package keeps a tight band. Not engaged ⇒ 0 (M0A
  // byte-identical). Keyed by the film-level confidence tier.
  FORECAST_DOWNSIDE_WIDEN: { high: 0, medium: 7, low: 16 },

  // per D-5 — twelve numbers the tuning loop may adjust (intimacy, tonalWeight, kineticEnergy)
  SEGMENT_TASTES: {
    youngAdult: { intimacy: -0.45, tonalWeight: -0.3, kineticEnergy: 0.75 },
    family: { intimacy: 0.55, tonalWeight: -0.55, kineticEnergy: 0.2 },
    adult: { intimacy: -0.2, tonalWeight: 0.45, kineticEnergy: -0.15 },
    prestige: { intimacy: 0.4, tonalWeight: 0.7, kineticEnergy: -0.4 },
  } as Record<SegmentId, Expression>,

  // ── D-9.2 OVR (scalar knobs; OVR_WEIGHTS is a named table below) ─────────────
  OVR_WEAKNESS_KNEE: 80,
  OVR_WEAKNESS_COEF: 0.5,
  OVR_BREADTH_FLOOR: 70,
  OVR_BREADTH_COEF: 6,
  OVR_GATE_99_MEAN: 98,
  OVR_GATE_99_MINCORE: 94,
  OVR_GATE_95_MEAN: 93,
  OVR_GATE_95_MINCORE: 88,

  // ── D-9.3 project weighting (tables are named exports below) ─────────────────
  PROJECT_MOD_CLAMP: 1.6,

  // ── D-9.5 effective skill ────────────────────────────────────────────────────
  EXP_SKILL_CAP: 4,

  // ── D-9.6 Fit ────────────────────────────────────────────────────────────────
  FIT_ACTOR_ABILITY: 0.55,
  FIT_ACTOR_ROLEFIT: 0.3,
  FIT_ACTOR_EXP: 0.15,
  FIT_CREW_ABILITY: 0.65,
  FIT_CREW_TEMPER: 0.2,
  FIT_CREW_EXP: 0.15,
  FIT_CRAFT_ABILITY: 0.85,
  FIT_CRAFT_EXP: 0.15,
  FIT_MIN_ABILITY_SHARE: 0.45,
  FIT_ABILITY_FLOOR: 0.15,
  TEMPER_TOLERANCE: 1.8,

  // ── D-9.7 expected performance ───────────────────────────────────────────────
  EP_BASE_WIDTH: 5,
  EP_EXP_WIDTH: 6,
  EP_UNPROVEN_WIDTH: 5,

  // ── D-9.10 potential ─────────────────────────────────────────────────────────
  POTENTIAL_SCOUT_SIGMA: 4,
  POTENTIAL_BAND_HALF: 4,

  // ── D-9.13 generation ────────────────────────────────────────────────────────
  GEN_SKILL_MEAN: 60,
  GEN_SKILL_SD: 15,
  GEN_SKILL_LO: 20,
  GEN_SKILL_HI: 95,
  GEN_SKILL_SPREAD: 9,
  GEN_SPECIALIST_P: 0.22,
  GEN_SPECIALIST_SPIKE: [8, 20] as [number, number],
  GEN_SPECIALIST_SAG: [3, 9] as [number, number],
  GEN_WEAK_MEAN: 34,
  GEN_WEAK_SD: 10,
  GEN_WEAK_LO: 1,
  GEN_WEAK_HI: 70,
  GEN_PERCEIVED_SD: 6,
  GEN_HEADROOM_MEAN: 14,
  GEN_HEADROOM_SD: 10,
  GEN_HEADROOM_LO: 0,
  GEN_HEADROOM_HI: 60,
  GEN_WE_MEAN: 60,
  GEN_WE_SD: 18,
  GEN_EXP_MEAN: 12,
  GEN_EXP_SD: 12,
  GEN_EXP_LO: 0,
  GEN_EXP_HI: 60,
  GEN_EXP_PERCEIVED_SD: 6,

  // ── D-9.14 authored (creation budget) ────────────────────────────────────────
  AUTHORED_BUDGET: 100,
  AUTHORED_WE_COST: 30,
  AUTHORED_BIAS_COST: 20,
  AUTHORED_SECONDARY_COST: 20,
  AUTHORED_CEILING_JITTER: 3,
  AUTHORED_SECONDARY_PENALTY: 10,

  // ── D-9.15 migration ─────────────────────────────────────────────────────────
  MIGRATE_SKILL_SD: 7,
  MIGRATE_PERCEIVED_SD: 5,
  MIGRATE_SECONDARY_P: 0.15,
  MIGRATE_SECONDARY_PENALTY: [8, 22] as [number, number],
  MIGRATE_WEAK_MEAN: 34,
  MIGRATE_WEAK_SD: 10,
  MIGRATE_HEADROOM_MEAN: 14,
  MIGRATE_HEADROOM_SD: 10,
  MIGRATE_WE_MEAN: 60,
  MIGRATE_WE_SD: 18,

  // ── D-9.8 development + dev-rate range (shared by generation) ─────────────────
  DEV_RATE_MIN: 0.5,
  DEV_RATE_MAX: 1.5,
  DEV_BASE_RATE: 2.2,
  DEV_EXERCISE_THRESHOLD: 0.1,
  DEV_DIFFICULTY_SCALE: 5_000_000,
  DEV_DIFF_MIN: 0.7,
  DEV_DIFF_MAX: 1.3,
  DEV_RESULT_FLOOR: 0.35,
  DEV_RESULT_LO: 35,
  DEV_RESULT_HI: 75,
  DEV_HEADROOM_FULL: 20,
  DEV_HIGHLEVEL_SLOW: 0.4,
  DEV_WE_FLOOR: 0.5,
  DEV_WE_CEIL: 1.5,
  DEV_LAND_BIAS: 0.6,
  DEV_PERCEIVED_CATCHUP: 0.7,
  DEV_EXP_GAIN: 2,
  DEV_EXP_PERCEIVED_CATCHUP: 0.7,
  DEV_SECONDARY_WE_GATE: 70,
  DEV_AGE_YOUNG: 26,
  DEV_AGE_OLD: 60,
  DEV_AGE_FLOOR: 0.35,

  // ── D-9.12 forecast confidence (gated OFF per OQ-2; retained named for M1A) ───
  CONF_EXP_THRESHOLD: 60,

  // ── RULING B (2026-07-26) — capability vs career-identity threshold ──────────
  // A discipline is a "usable" capability at roleOVR ≥ this (the Strong/Limited-or-
  // developing boundary, D-9.2). Used by the Capable-but-Unproven career-identity
  // helper (capability = OVR ≥ threshold; career identity additionally requires a
  // demonstrated credit — workHistory[discipline] > 0).
  CAPABILITY_OVR_MIN: 60,

  // ── Phase 5.1 CYCLE 3 — Film Package assessment helpers (filmPackage.ts) ─────
  // PROVISIONAL weights/thresholds for the READ-ONLY UI assessment summaries. These
  // are NOT sim-read (the sim never reads filmPackage.ts, exactly like the D-9
  // talentSummary display functions). They only weight/threshold quantities that
  // already come out of REAL engine mechanics (reception §5, forecast §7, D-9 fit).
  // None of these change a reception/forecast/cohesion/D-3/D-6 formula.

  // creativeCohesion (#1) — talent-independent creative-brief coherence. Two real,
  // talent-independent alignment terms, both on the same Expression-distance metric
  // §5 uses (distance / sqrt(12), 0..1): (1) how well the shape's expression supports
  // the promise's intended expression (the promiseMismatch axes), and (2) how well
  // the combined brief expression sits in the intended-audience segment tastes (the
  // segmentFit metric). Blended, then mapped to 0..100. STRENGTH/CONFLICT band the
  // per-axis gap into "aligned"/"conflicting".
  COHESION_BRIEF_SHAPE_PROMISE_W: 0.55, // weight on shape↔promise expression support
  COHESION_BRIEF_SEGMENT_W: 0.45, // weight on brief↔intended-segment taste alignment
  COHESION_AXIS_ALIGNED: 0.35, // |per-axis gap| ≤ this ⇒ that axis is a STRENGTH
  COHESION_AXIS_CONFLICT: 0.9, // |per-axis gap| ≥ this ⇒ that axis is a CONFLICT
  COHESION_TIER_STRONG: 70, // score ≥ ⇒ 'strong' | ≥ MIXED ⇒ 'mixed' | else 'weak'
  COHESION_TIER_MIXED: 45,

  // executionConfidence (#3) — aggregate PERCEIVED-info confidence, 0..100. Blends
  // (a) the per-assignment expectedPerformance band widths (wider ⇒ less confident),
  // (b) the D-3 film-level forecast confidence tier, (c) production difficulty
  // (budgetAdequacy = negative/requiredNegative), (d) unproven cross-discipline
  // assignments (workHistory[discipline]==0). NEVER Work Ethic (development-only).
  EXEC_CONF_BAND_W: 0.4, // weight on the (inverted) mean EP band width
  EXEC_CONF_FORECAST_W: 0.3, // weight on the D-3 confidence-tier score
  EXEC_CONF_BUDGET_W: 0.2, // weight on budgetAdequacy (production difficulty)
  EXEC_CONF_UNPROVEN_W: 0.1, // weight on the proven-assignment fraction
  EXEC_CONF_BAND_REF: 16, // EP half-width read as "fully uncertain" (EP max ≈ 16)
  EXEC_CONF_TIER_SCORE: { high: 100, medium: 60, low: 25 }, // D-3 tier → 0..100
  EXEC_CONF_TIER_STRONG: 70, // score ≥ ⇒ 'strong' | ≥ MIXED ⇒ 'mixed' | else 'weak'
  EXEC_CONF_TIER_MIXED: 45,

  // forecastProfitRange (#4) — no new numeric weights; it reuses computeBoxOffice on
  // the per-segment low/high estimates and the D-1 committed-cost identity verbatim.

  // ── D-11 Studio Employment, Contracts, Roster, Freelancer Market ─────────────
  // All calibration defaults (owner: "not immutable design truth"). The balance
  // study (run-roster-balance-study.ts) validates the resulting distributions.

  // Founding draft (D-11.2): applicant pool sizes + required starting-roster minimums.
  HIRING_DRAFT_ACTORS: 11, // applicant pool (owner range 10–12)
  HIRING_DRAFT_DIRECTORS: 4, // (owner range 3–4)
  HIRING_DRAFT_WRITERS: 6, // (owner range 5–6)
  HIRING_DRAFT_CRAFT: 3, // Production/Craft candidates (owner: 3)
  HIRING_MIN_ACTORS: 3, // required initial hires (owner: 3 as of D-11.A cycle-2; was 5)
  HIRING_MIN_DIRECTORS: 1, // (owner: 1)
  HIRING_MIN_WRITERS: 1, // (owner: 1 as of D-11.D cycle-4; was 2 — a second writer has no assignable role until persistent scripts)
  HIRING_MIN_CRAFT: 1, // (owner: 1 Production/Craft Lead)
  HIRING_FOUNDING_BUDGET: 6_000_000, // recruitment fund (signing-bonus pool; NOT cash)

  // Contract terms (D-11.4). Term stored in weeks; 1..4 years at TICKS_PER_YEAR = 52.
  CONTRACT_MIN_WEEKS: 52, // 1 year
  CONTRACT_MAX_WEEKS: 208, // 4 years
  CONTRACT_TERM_OPTIONS: [52, 104, 156, 208] as readonly number[], // 1/2/3/4-year offers

  // Contract offer pricing (D-11.6). askAnnualSalary = salaryCurve × ANNUAL_MULT ×
  // lengthFactor × ageFactor × scarcityJitter. ANNUAL_MULT MUST stay < ~9.75 so a
  // freelancer stays pricier per single film (FREELANCER_FEE_PREMIUM band, D-11.10).
  CONTRACT_ANNUAL_MULT: 3.0, // per-production salaryCurve → annual salary
  CONTRACT_LENGTH_FACTOR: { 52: 1.08, 104: 1.0, 156: 0.95, 208: 0.9 } as Record<number, number>,
  CONTRACT_AGE_PRIME: 34, // age of peak market demand (bell centered here)
  CONTRACT_AGE_FACTOR_MIN: 0.85, // youngest/oldest ageFactor floor
  CONTRACT_AGE_SPREAD: 22, // age half-spread for the ageFactor bell
  CONTRACT_SCARCITY_JITTER: 0.08, // ± deterministic jitter from the 'hiring' stream
  CONTRACT_SIGNING_BONUS_FRACTION: 0.18, // signingBonus = round(annualSalary × this)

  // Renewal / termination (D-11.7 / D-11.9).
  HIRING_RENEWAL_WINDOW_WEEKS: 12, // window opens when 0 < remaining ≤ this (owner 8–12)
  // P14A.1 (rulings §3.4.1 direction 2, companion §3.2): the early-termination
  // charge is the LESSER of all remaining guaranteed base salary and this many
  // weeks of it — `weekly × min(remaining, 26)`. The 50% fraction below is NOT
  // law any more (direction 1/S3); it is retained only as the D-16 observatory's
  // recorded historical constant.
  HIRING_TERMINATION_CAP_WEEKS: 26,
  HIRING_TERMINATION_FRACTION: 0.5, // HISTORICAL (pre-P14A): the discarded 50%-of-guaranteed rule

  // P14A.1 market premium tier (companion §2.1.4, R7). A small TYPED enum, not a
  // continuous input, symmetric for BOTH issuers: annual = round(ask(term) × tier).
  // 1.00 is the plain ask and the floor — a below-ask tier is not offered in P14A.
  // NUMERICAL HYPOTHESIS: the plan records the VALUES as OPEN; only the enum shape,
  // the 1.00 floor and monotonicity are settled.
  MARKET_PREMIUM_TIERS: [1.0, 1.05, 1.1, 1.15, 1.2, 1.25] as readonly number[],

  // P14C.2a retirement (companion §6.2; records 773 D1/D3/D4 and 777). PROVISIONAL
  // TUNING: the film windows are the companion's NUMERICAL HYPOTHESIS. Scientist
  // 62/72 is the Owner-approved craft-window amendment (773 §10, record 840), also
  // provisional tuning. The hard edge announces with notice; it removes nobody.
  RETIREMENT_WINDOWS: {
    actor: { start: 60, hard: 70 },
    director: { start: 65, hard: 75 },
    writer: { start: 65, hard: 75 },
    craft: { start: 62, hard: 72 },
    scientist: { start: 62, hard: 72 },
  } as Readonly<Record<'actor' | 'director' | 'writer' | 'craft' | 'scientist', { readonly start: number; readonly hard: number }>>,
  RETIREMENT_NOTICE_WEEKS: 52, // the announcement horizon
  RETIREMENT_RECENT_WORK_WEEKS: 104, // D3's recency horizon, and the record span it needs

  // P14C.3 delegated numerical hypotheses (942/946); no thresholds adapted to fixtures.
  PROFESSION_TRANSITION_MIN_ACTING_TAKES: 3,
  PROFESSION_TRANSITION_MIN_CONTEXT_PICTURES: 2,
  PROFESSION_TRANSITION_RECHECK_WEEKS: 52,
  PROFESSION_TRANSITION_WAIT_AGE_MARGIN: 5,

  // P14C.4 replenishment (companion §6.5; records 782 §7 and 793). PROVISIONAL TUNING:
  // the companion leaves every count to tuning. The accepted population is the measured
  // fresh-founding composition (record 792: genesis ROLE_BLOCKS + 4 founding rivals).
  COHORT_ACCEPTED_POPULATION: { actor: 40, director: 14, writer: 16, craft: 14 } as Readonly<Record<'actor' | 'director' | 'writer' | 'craft', number>>,
  COHORT_MAX_PER_REQUEST: 32, // companion §6.5 hard maximum; a clipped remainder is not carried
  COHORT_ENTRANT_AGE: { mean: 24, sd: 3, lo: 20, hi: 29 }, // 782 R5 as amended by §9 (hi 32 → 29: every entrant enters under 30); no era dependence selected
  COHORT_YOUTH_BELOW_AGE: 30, // the youth floor (782 §7.1, looking ahead to the next request per §9): the same 30 `isProven` reads
  COHORT_REQUEST_WEEKS: 52, // one request per campaign year (782 R2)

  // P14C.2b the single final extension (780 X1/X5, 806 §1). PROVISIONAL TUNING: the
  // companion's numerical hypotheses (window = the renewal window; the retirement factor).
  RETIREMENT_EXTENSION_WINDOW_WEEKS: 12, // the case opens at effectiveWeek − 12
  RETIREMENT_EXTENSION_RESERVATION_FACTOR: 1.10, // the offer must clear ask × 1.10 (equality accepts)

  // Freelancers (D-11.10). fee = round(salaryCurve × premium); a one-time project cost.
  FREELANCER_FEE_PREMIUM: 1.5, // freelancer one-film fee vs base per-production salary
  HIRING_FREELANCER_MARKET_SIZE: 6, // rotating freelancer listing size

  // Market rotation (D-11.14). Both markets rotate on this cadence, epoch-derived.
  HIRING_MARKET_ROTATION_WEEKS: 13,

  // ── D-11.C Balanced Creator specialization (cycle 3) ─────────────────────────
  // Every Balanced-Career professional skill starts at ≥ this floor (basic transferable
  // competence); the archetype preset then shapes the primary discipline to OVR ≈ 38–45.
  // Full Custom is UNRESTRICTED (may go below the floor). The player then allocates the
  // specialization budget (+1 per authoritative skill/genre point). See BALANCED_ARCHETYPES.
  BALANCED_CREATOR_SKILL_FLOOR: 15,
  BALANCED_CREATOR_SPECIALIZATION_POINTS: 40,

  // ── D-12 Studio Economy and Theatrical Runs (all Initial Calibration Hypotheses,
  // harness-tuned, unless marked owner) ────────────────────────────────────────
  // Gross is conserved (Σ weekly = opening×legs); only the TIMING and the SHARE change,
  // and everything is gated on economyEngaged so the M0A corpus is byte-identical.
  STUDIO_RENTAL_BLENDED: 0.52, // [ICH] fraction of weekly gross the studio keeps (sweep 0.42–0.62)
  THEATRICAL_WEEKS: 6, // [ICH] N_WEEKS modeled theatrical weeks
  THEATRICAL_HOLD_BASE: 0.42, // [ICH] geometric hold at LEGS_MIN
  THEATRICAL_HOLD_LEGS_COEF: 0.09, // [ICH] hold += this × (legs − LEGS_MIN)
  THEATRICAL_TAIL_FLOOR: 0.05, // [ICH] each modeled week earns ≥ this fraction of gross
  FAME_REACH_HALF_SAT: 50, // [OWNER surface/form; ICH value] Hill K for fame→opening-reach saturation
  OVERHEAD_BASE: 15_000, // [ICH] fixed weekly studio overhead
  OVERHEAD_PER_EMPLOYEE: 1_500, // [ICH] weekly overhead per contracted employee
  ECONOMY_MODEL_VERSION: 1, // [OWNER] 1 = D-12 blended-share theatrical run (0 = legacy full-gross)

  // ── D-12 owner calibration P2 (2026-07-28) ─────────────────────────────────
  // All THREE constants apply ONLY when the D-12 economy is engaged (saturateFame),
  // so the M0A corpus stays byte-identical (the non-engaged box-office path is the
  // legacy MARKETING_HALF_SATURATION Hill with no gross scale). See
  // docs/D-12-owner-calibration-contract.md.
  //
  // (1) Routine opening/gross scale — the single canonical multiplier on the ENGAGED
  // opening (and thus total + the conserved weekly schedule), applied once, after
  // creative/talent/Fame/Marketing determine opening and before the schedule + share.
  // Selected by the integrated owner-route gates: the highest value in [0.65,0.70] that
  // keeps money meaningfully constrained (competent 4-film median ~1.0–1.6×).
  ECONOMY_BOX_OFFICE_SCALE: 0.7, // [ICH; owner range 0.65–0.70] — selected: highest value passing the
  // four-film gates (competent median ~1.25×, p90 ~2.0–2.1×, ≥1 loss in 4 ≈ 47%, some runs below start).
  // (2) Awareness-conditioned Marketing efficient capacity. When engaged, the marketing
  // half-saturation is not a fixed 400k but scales with the film's PRE-marketing awareness
  // (studio audience awareness + the film's own opening appeal reach): a low-awareness film
  // saturates cheaply (CAP_MIN), a high-awareness event film absorbs a wide campaign (CAP_MAX).
  // capacity = CAP_MIN + (CAP_MAX − CAP_MIN) · awareness^EXP; marketingQuality = spend/(spend+capacity).
  // The EXP > 1 makes low-awareness films saturate their (small) capacity fast, so a maximum campaign
  // on a not-yet-visible film is wasted — an interior optimum — while a genuinely visible film still
  // absorbs a wide campaign efficiently. A NEW studio (low audience awareness) is therefore rarely
  // able to justify a maximum campaign until it has built awareness — the intended shape.
  MARKETING_CAPACITY_MIN: 15_000, // [ICH] efficient marketing capacity at zero pre-marketing awareness
  MARKETING_CAPACITY_MAX: 1_800_000, // [ICH] efficient marketing capacity at full pre-marketing awareness
  MARKETING_AWARENESS_STANDING_WEIGHT: 0.7, // [ICH] blend: studio audience awareness vs film opening-appeal reach (a NEW studio can't push a big campaign until it builds awareness)
  MARKETING_AWARENESS_EXP: 1.3, // [ICH] capacity ∝ awareness^EXP (capital-frontier fix: 2.0→1.3 so a low-awareness studio's capacity is larger → a Large campaign for a high-potential film keeps converting; a limited film still wastes it via low appeal + overexposure)
  // Stage A: MAXIMUM effective Marketing reach — the ceiling on how much of a film's opening reach a
  // campaign can supply, scaled by pre-marketing awareness. A not-yet-visible film converts even a
  // saturated campaign into only a little reach (so beyond efficient capacity, incremental reach
  // collapses and a maximum campaign overspends), while a visible film's campaign can carry a large
  // share of its reach. Replaces the flat 0.4 marketing weight in the ENGAGED path only (the legacy
  // non-engaged path keeps the fixed 0.4 for M0A byte-identity). Both marketing gross channels (base
  // awareness + the promise-specificity bonus) consume this single effective-Marketing value.
  MARKETING_REACH_MIN: 0.1, // [ICH] effective marketing reach ceiling at zero pre-marketing awareness
  MARKETING_REACH_MAX: 0.55, // [ICH] effective marketing reach ceiling at full pre-marketing awareness
  // ── D-12 discoverability (engaged only): reduce the organic opening FLOOR ─────
  // Capital-frontier fix. In M0A baseAwareness weights studio audience-awareness at 0.6 — every legal
  // film gets a large guaranteed reach even with no star draw and Small marketing (no obscurity risk).
  // Engaged play uses a lower weight so an unknown-cast, small-marketing film can genuinely fail to
  // find an audience — while established Awareness, Star Power, and paid Marketing still drive reach,
  // and a strong film can still build word of mouth (legs) after a weak opening. M0A keeps 0.6.
  ORGANIC_AWARENESS_FLOOR_WEIGHT: 0.52, // [ICH] engaged weight on studio audience awareness in baseAwareness (M0A literal 0.6) — a gentle cut: enough obscurity risk for unknown+small films without crushing established/marketed reach
  // ── D-13 CONDITIONAL discoverability uncertainty (engaged only) ──────────────
  // The organic-floor cut above is a global reach lever; it could not deliver a real obscurity TAIL
  // without crushing all films (owner rejected a deeper cut). This adds a governed, CONDITIONAL
  // opening-reach multiplier whose SPREAD widens only when the package lacks reach support — low
  // reachSupport = low awarenessFactor (studio awareness + paid marketing) and low star draw. A single
  // N(0,1) draw z comes from an ISOLATED engaged-only derived stream stream(seed,'discovery-v1',prodId)
  // (never state.rngState → deterministic replay + M0A byte-identity), applied to OPENING (week-1
  // turnout) and thus TOTAL; LEGS/WAS/critic are untouched (a strong film that opens weak can still leg
  // out → sleeper; a weak one disappears). Depends ONLY on awareness/marketing/star — never script
  // price, budget label, cheap-film class, critic, or eventual audience score. z=0 ⇒ multiplier 1
  // (M0A + forecast center = deterministic). Median (z=0) is preserved; the tails widen for low support.
  DISC_SUPPORT_AWARENESS: 0.55, // [ICH] weight of awarenessFactor (awareness + marketing) in reachSupport
  DISC_SUPPORT_STAR: 0.45, // [ICH] weight of opening star draw / 100 in reachSupport
  // D-17B §3 (tuple (ii) BALANCED — the selected D-13 shape family, R5). THRESHOLD .45→.375,
  // SPREAD 3.5→4.0, FLOOR .2→.30; EXP stays 1.5 and CEIL stays 1.8. Constants ONLY — the
  // functional form is untouched, so the `discovery-v1` stream is NOT re-keyed (§3 RNG ruling /
  // authorization §11). Engaged-gated by construction at reception.ts:643 (`engaged ? … : 0`),
  // so the M0A/headless path still draws no z and applies multiplier exactly 1 → byte-identical.
  // Measured (§3): harvest breakouts 5.2% / disasters 4.1% / sign-flips 7.5% (baseline 11.4/9.5/17.1);
  // corpus 3.3 / 2.6 / 5.6%; G4 cost-deciles 0/10 >40%; cost-quartile sd ratio 0.313.
  DISC_SUPPORT_THRESHOLD: 0.375, // [ICH; D-17B §3] reach-support level at/above which discovery risk is ZERO — a real cast, Standard/Large marketing, or established awareness makes a film reliable; only genuinely unsupported (unknown+Small+low-awareness) packages get variance
  DISC_SPREAD: 4.0, // [ICH; D-17B §3] max lognormal spread of the opening multiplier at zero reach support
  DISC_SUPPORT_EXP: 1.5, // [ICH] convexity of the (threshold−support) ramp (>1 ⇒ risk concentrates at the very-low-support corner)
  DISC_FLOOR: 0.3, // [ICH; D-17B §3] floor on the opening multiplier (a positive tail always remains; worst-case truncation only — ~96% inert for survivability)
  DISC_CEIL: 1.8, // [ICH] ceiling on the opening multiplier (bounded discovery upside; the sleeper comes from legs/word of mouth, not a huge opening)
  DISC_FORECAST_LOW_Z: 1.28, // [ICH] |z| used to widen the forecast LOW opening band (≈10th pct) — DISPLAY only, no realized draw
  // Stage B: deterministic OVEREXPOSURE pressure (engaged only; NO new RNG, NO critic effect). Spending
  // far beyond a film's efficient marketing capacity raises audience expectations the delivered movie
  // must satisfy; when it under-delivers (low weighted audience score) those expectations sour and the
  // film FRONT-LOADS — its LEGS (hold) shrink. A film that delivers keeps its legs, so a genuine
  // high-awareness event film can still rationally run a maximum campaign; a weak or mismarketed film
  // that overspends loses money. Opening reach and critic score are untouched.
  OVEREXPOSURE_THRESHOLD: 1.3, // [ICH] overexposure begins above this spend÷capacity ratio
  OVEREXPOSURE_RANGE: 2.0, // [ICH] ratio span from threshold to full overexposure
  OVEREXPOSURE_LEGS_COEF: 0.5, // [ICH] max fractional LEGS reduction at full overexposure × full delivery gap
  // A film that DELIVERS (weighted audience score ≥ REF) creates no expectation gap — it withstands a
  // big campaign. The gap opens only as delivery falls below REF, saturating at REF − RANGE.
  OVEREXPOSURE_DELIVERY_REF: 58, // [ICH] audience score at/above which a big campaign is fully justified
  OVEREXPOSURE_DELIVERY_RANGE: 28, // [ICH] audience-score span over which the delivery gap opens to full

  // ── D-12 production-budget realization/reliability (engaged only) ───────────
  // A SEPARATE engaged-only layer ON TOP of the frozen M0A `budgetAdequacy` (which is left unchanged
  // in computeCraft/computeDeterministicCore). It answers "how much funding does THIS film need to
  // realize its ambition reliably", using the film's production DEMAND = requiredNegative (concept
  // base cost × shape budgetDemandMultiplier × era). Under-funding a DEMANDING film (high demand)
  // materially lowers realized craft; a contained film barely notices. Over-funding has sharply
  // diminishing craft returns (a little execution protection), and never multiplies box office or
  // buys critic points on its own. It is a deterministic craft delta — no new RNG, engaged-gated so
  // M0A stays byte-identical. See docs/D-12-owner-calibration-contract.md.
  BUDGET_UNDERFUND_COEF: 60, // [ICH] max craft points lost at full shortfall × full ambition
  BUDGET_AMBITION_REF: 0.8, // [ICH] budgetDemandMultiplier at/below which underfunding sensitivity ≈ 0 (contained)
  BUDGET_AMBITION_RANGE: 0.38, // [ICH] demand span to full ambition sensitivity (0.95 → 1.40)
  BUDGET_AMBITION_MIN: 0.15, // [ICH] floor: even a contained film loses a little if severely underfunded
  BUDGET_OVERFUND_COEF: 4, // [ICH] max craft protection from over-funding (small; diminishing)
  BUDGET_OVERFUND_SCALE: 0.3, // [ICH] over-funding diminishing-return scale (ratio units above 1.0)

  // ── D-12 script potential → commercial opportunity (engaged only) ────────────
  // Capital-frontier fix (owner 2026-07-30, audit verdict D). Two engaged-only levers make a
  // script's baseline potential matter commercially WITHOUT price ever multiplying box office:
  //  (1) beginFounding correlates negative-cost with baselineStrength (a rank-blend, no RNG; M0A
  //      never calls beginFounding, so non-engaged concept values are byte-identical) so price is
  //      a PROBABILISTIC market signal of potential — overlapping, never deterministic.
  //  (2) a delivery-GATED segment-appeal term lets high-potential material realize a higher audience
  //      CEILING only in proportion to how well it is delivered (craft) — so an underfunded premium
  //      script is an expensive flop, not a guaranteed win. Flows through the existing craft→appeal→
  //      reach/legs systems; never a price multiplier, never a critic-score multiplier.
  SCRIPT_COST_POTENTIAL_CORRELATION: 0.4, // [ICH] cost↔baselineStrength rank-blend (0 = independent, 1 = deterministic; <1 keeps overlap)
  SCRIPT_POTENTIAL_APPEAL_COEF: 22, // [ICH] max segment-appeal points a top-potential script adds WHEN fully delivered (craft=100)
  SCRIPT_POTENTIAL_REF: 60, // [ICH] baselineStrength reference (mean): appeal delta = coef·clamp((strength−ref)/40,0,1)·(craft/100) — UPSIDE only, so a limited script's lower ceiling comes from correlation (lower craft), not an appeal penalty

  // ── D-12 final downside: engaged retention (legs) reshape ───────────────────
  // The M0A legs curve `LEGS_MIN(1.8) + (LEGS_MAX-LEGS_MIN)·(WAS/100)` has a 1.8× floor — even a
  // genuine bomb multiplies its opening by ≥1.8×, so weak delivery can never collapse a film. That
  // floor is FROZEN (M0A byte-identity). This engaged-only reshape gives retention a LOWER floor and a
  // CONVEX response so delivered audience satisfaction (weighted audience score) actually governs word
  // of mouth: a poorly-delivered film opens and fades (legs → ~1), a well-delivered film holds (→ LEGS_MAX).
  // Engaged legs = LEGS_MIN_ENGAGED + (LEGS_MAX − LEGS_MIN_ENGAGED)·(WAS/100)^LEGS_RETENTION_EXP, then the
  // overexposure penalty applies as before. Not engaged ⇒ the legacy linear curve (byte-identical).
  LEGS_MIN_ENGAGED: 1.2, // [ICH] engaged retention floor (a true bomb opens and dies)
  LEGS_RETENTION_EXP: 1.4, // [ICH] convex WAS→legs response (>1 ⇒ weak delivery retains poorly)

  // ── D-14 Talent Career Impact — Star Power (fame) progression at release ─────
  // DETERMINISTIC (no new RNG; the realized film outcome is the only "uncertainty").
  // Applied once per participant at FilmResult creation, ENGAGED-only (requires the
  // frozen prod.participants) so M0A/non-engaged is byte-identical. Affects FUTURE
  // films only. All inputs are already-authoritative realized outcomes. See
  // src/core/starPower.ts. Constants are calibration starting points for §6 targets.
  STAR_POWER_REACH_HALF: 10_000_000, // total gross ($) at which realized reach01 = 0.5 (saturating)
  STAR_POWER_AUD_FLOOR: 40, // audience score below which exposure produces no Star Power gain
  STAR_POWER_AUD_GOOD: 65, // audience score giving the full (1.0) audience gain multiplier
  STAR_POWER_AUD_MAX: 1.2, // cap on the audience gain multiplier (a rapturous response)
  STAR_POWER_FC_WEIGHT: 0.3, // SECONDARY weight of forecast over/under-performance on the gain
  STAR_POWER_FC_MIN: 0.85, // lower bound of the forecast multiplier
  STAR_POWER_FC_MAX: 1.15, // upper bound of the forecast multiplier
  STAR_POWER_SAT_EXP: 1.6, // diminishing-returns exponent on remaining headroom ((100-fame)/100)^exp
  STAR_POWER_BASE_GAIN: 9, // overall gain scale (the primary calibration knob for §6 A–D)
  STAR_POWER_AUD_POOR: 45, // audience score below which a VISIBLE film can cost draw
  STAR_POWER_ESTAB_EXP: 1.5, // exponent: only ESTABLISHED stars (high fame) have reputation to lose
  STAR_POWER_ESTAB_LOSS: 16, // overall visible-failure loss scale (calibrates §6 E)
  STAR_POWER_MAX_GAIN: 10.0, // per-film delta upper clamp (owner §6)
  STAR_POWER_MAX_LOSS: 4.0, // per-film delta lower clamp MAGNITUDE (owner §6)
  STAR_POWER_FC_EXCEED: 1.15, // total/expectedTotal ≥ this ⇒ exceededCommercialExpectations reason
  STAR_POWER_FC_MISS: 0.85, // total/expectedTotal ≤ this ⇒ missedCommercialExpectations reason
  STAR_POWER_NEGLIGIBLE: 0.05, // |delta| below this ⇒ noMeaningfulCareerChange reason
  // Role-visibility weights (§5): from the FROZEN participant assignment, never OVR/fame.
  // Lead > Antagonist > Director > Support > Writer > craft contributor.
  STAR_POWER_ROLE_WEIGHTS: {
    lead: 1.0,
    antagonist: 0.7,
    director: 0.55,
    support: 0.45,
    writer: 0.35,
    craft: 0.2,
  },

  // ── Placement Core V12 ─────────────────────────────────────────────────────
  // The Annex's capital law is NON-NEGOTIABLE: $780,000 / 13 weeks / +1 shared
  // Development & Casting slot, carried over verbatim from the accepted V11
  // fixed-parcel project so the bump changes no committed number.
  PLACEMENT_ANNEX_CAPEX: 780_000, // [OWNER, V11 law] Annex capital cost
  PLACEMENT_ANNEX_BUILD_WEEKS: 13, // [OWNER, V11 law] weeks from commit to operational
  PLACEMENT_ANNEX_CAPACITY: 1, // [OWNER, V11 law] shared development-casting slots gained
  // The one genuinely NEW number this milestone: what an operational placed
  // facility costs to run every week. Sized against the existing weekly overhead
  // it sits beside — OVERHEAD_BASE 15,000 and OVERHEAD_PER_EMPLOYEE 1,500 — an
  // annex block carries roughly the standing cost of two support staff plus its
  // own utilities and maintenance. That is $182,000 a year against a $780,000
  // capex: a real carrying cost that makes size a decision, small enough beside
  // INITIAL_CASH 20,000,000 that it can never manufacture a death spiral, and it
  // is exactly the size-scaling operating cost D-17B's charter asked to
  // instrument rather than an arbitrary cash sink.
  PLACEMENT_ANNEX_WEEKLY_OPERATING_COST: 3_500, // [ICH] weekly opex per operational Annex
  PLACEMENT_ANNEX_FOOTPRINT_WIDTH: 3, // [ICH] cells along gx
  PLACEMENT_ANNEX_FOOTPRINT_DEPTH: 2, // [ICH] cells along gy
  PLACEMENT_ANNEX_CLEARANCE_RING: 1, // [ICH] cells of separation from other placements

  // ── C2a-M0 — the FOUNDING facility capacities (charter §12-M0 "capacity hoists
  // to TUNING") ──────────────────────────────────────────────────────────────
  // These are the shared-slot counts of the five facilities every managed studio
  // is founded with (`INITIAL_STUDIO_FACILITIES`, src/core/operations.ts). They
  // were literals inside that array; C2 makes studio capacity a thing the player
  // changes, so the numbers that define "how much studio you start with" have to
  // be named and tunable in ONE place before anything is allowed to move them.
  //
  // VALUES ARE UNCHANGED FROM THE FROZEN V1 SET — this hoist is pure naming, and
  // the initial-v1 facility-identity invariant still pins the founding array
  // element-by-element, so a value edit here fails loudly rather than silently
  // re-founding every studio.
  //
  // Each founding SOUNDSTAGE carries one slot and there are two of them
  // (Soundstage 7, Soundstage 12); the per-stage capacity is named once because
  // both stages share it, and C2's N-stage world derives new stages from it.
  FOUNDING_DEVELOPMENT_CASTING_CAPACITY: 2, // [V1 law] Development & Casting shared slots
  FOUNDING_POST_CAPACITY: 2, // [V1 law] Post Building shared slots
  FOUNDING_SCENERY_CAPACITY: 2, // [V1 law] Scenery Shop shared slots
  FOUNDING_SOUNDSTAGE_CAPACITY: 1, // [V1 law] shared slots on EACH founding soundstage

  // ── C2a-M1 — the studioEvents retention window (charter §5 pin 3) ───────────
  // How many weeks of Tier-W operating chatter — reservation grants and releases,
  // phase entries, scenery arrivals, queue admissions and expiries — the studio's
  // history keeps. Tier D (premiere, wrapped, constructionCompleted, setBuilt,
  // setRetired) is PERMANENT and this constant does not touch it; neither does it
  // touch the cash `state.ledger`, which is permanent history and is never pruned
  // (`00B`.5).
  //
  // WHY 26 — the reasoning, not a preference:
  //   * IT IS A HALF-YEAR OF GAME TIME. Every consumer of Tier W asks a
  //     recent-past question ("what is holding this stage", "what happened while
  //     I was away", "why did this picture stall"). Half a year answers all of
  //     them with room to spare; a year answers none of them any better.
  //   * IT IS BIGGER THAN THE LONGEST THING IT DESCRIBES. A managed production
  //     runs 8 weeks and the longest build in the catalog is 13, so a 26-week
  //     window always contains the WHOLE life of any single in-flight subject —
  //     the window can never cut a story in half.
  //   * THE MEASUREMENT SAYS IT COSTS ALMOST NOTHING. `scripts/measure-v14-save-size.mts`
  //     exports a played save at weeks 52 / 208 / 520 and records the sizes in
  //     its header; windowed Tier W is a bounded per-week cost that stops growing
  //     after week 26 while Tier D and the cash ledger keep accumulating — which
  //     is the whole point of windowing THIS root and nothing else.
  //
  // Compaction is a pure function of `market.tick`: the window is INCLUSIVE of
  // the current week, so a row survives while `row.week >= tick - (WINDOW - 1)`.
  STUDIO_EVENT_WINDOW_WEEKS: 26, // [ICH] weeks of Tier-W studio history retained

  // ── C2a-M1 — the endowed house sets (charter §3.1) ─────────────────────────
  // The two generic sets a managed studio is founded with, and the initial values
  // every set is born with. M2 authors the full SET_BLUEPRINTS catalog, the
  // uplift/novelty/condition families, and their bounded-term tests; these are
  // the values the V14 migrator and `activateStudioOperations` need to mint an
  // endowment that is honest about being modest.
  HOUSE_SET_QUALITY: 45, // [ICH] 0..100 — modest: a serviceable house set, not a showpiece
  HOUSE_SET_GENRE_WEIGHT: 0.5, // [ICH] 0..1 — NEUTRAL: identical on all six genres, favouring none
  HOUSE_SET_PRIORITY_GENRE: 'drama' as Genre, // [ICH] the neutral weights make this advisory only
  SET_NOVELTY_INITIAL: 1, // [ICH] 0..1 — a newly standing set is wholly fresh
  SET_CONDITION_INITIAL: 100, // [ICH] 0..100 — a newly standing set is undamaged

  // ── C2a-M2 — the §3.4 buildable slate ──────────────────────────────────────
  // Four families. Every number here is priced against the C1 catalog's own scale
  // — the Development & Casting Annex ($780,000 / 13 weeks / $3,500 a week for one
  // shared slot) and the Hall ($1,400,000 / 20 weeks / $6,000 for two) — because a
  // catalog whose new half is priced on a different scale is two catalogs.
  //
  // GROUND (charter §3.4, answered by the sweep at
  // `docs/c2-planning/16-placement-sweep.md`, HEAD f3d4313): the C2a slate FITS on
  // today's road-served parcels, so the pre-authorized north-back-lot road spur is
  // DROPPED and no spur is authored. Two binding facts came out of that sweep and
  // are honoured by the footprints below:
  //   * a 4x4 soundstage has 5 legal origins and AT MOST TWO can stand at once;
  //   * every SUPPORT building must be at most THREE cells wide, because only
  //     three parcels are four wide and the two stages take the only two of those
  //     that are available. Depth is cheap (west-lawn is 3x6); width is not.
  // A future support building grows in gy, never in gx.

  // Soundstage (Standard) — ONE stage class in C2a (§3.1). The largest structure
  // on the lot and the only one that adds a production LINE rather than a slot
  // inside an existing one, so it sits at the top of the catalog: more capital
  // than the Hall, more weeks than any office, and the highest weekly cost of
  // anything a studio can build. `simultaneousProductions` names its unit — one
  // picture shoots on a stage at a time, which is the whole scarcity C2 is about.
  STAGE_STANDARD_CAPEX: 2_400_000, // [ICH] capital cost of one Standard soundstage
  STAGE_STANDARD_BUILD_WEEKS: 16, // [ICH] weeks from commit to operational
  STAGE_STANDARD_WEEKLY_OPERATING_COST: 9_000, // [ICH] weekly opex — the catalog's dearest
  STAGE_STANDARD_SIMULTANEOUS_PRODUCTIONS: 1, // [ICH] pictures that may shoot on it at once
  STAGE_STANDARD_FOOTPRINT_WIDTH: 4, // [SWEEP] cells along gx — matches founding Stage 7 / 12
  STAGE_STANDARD_FOOTPRINT_DEPTH: 4, // [SWEEP] cells along gy
  STAGE_STANDARD_CLEARANCE: 1, // [SWEEP] cells of separation from other placements

  // P13A S1-A candidate tuning (companion §4.2). Existing stage prices above govern.
  RESEARCH_LABORATORY_CAPEX: 900_000,
  RESEARCH_LABORATORY_BUILD_WEEKS: 12,
  RESEARCH_LABORATORY_WEEKLY_OPERATING_COST: 3_000,
  RESEARCH_LABORATORY_CAPACITY: 4,
  ACOUSTIC_INSTRUMENTS_CAPEX: 350_000,
  ACOUSTIC_INSTRUMENTS_BUILD_WEEKS: 5,
  SOUND_STAGE_SITE_CAPEX: 450_000,
  SOUND_STAGE_SITE_WEEKS: 9,
  SOUND_STAGE_INSTALLATION_CAPEX: 150_000,
  SOUND_STAGE_INSTALLATION_WEEKS: 3,
  SOUND_CAPTURE_PACKAGE_CAPEX: 75_000,
  SOUND_POST_CAPEX: 300_000,
  SOUND_POST_BUILD_WEEKS: 6,
  SOUND_MODULE_WEEKLY_OPERATING_COST: 2_000,

  // P13B-S2 lighting control (companion §4, provisional tuning — not Owner-approved balance).
  ELECTRICAL_CONTROL_INSTRUMENTS_CAPEX: 350_000,
  ELECTRICAL_CONTROL_INSTRUMENTS_BUILD_WEEKS: 5,
  ELECTRICAL_CONTROL_INSTRUMENTS_WEEKLY_OPERATING_COST: 2_000,
  LIGHTING_STAGE_SITE_CAPEX: 50_000,
  LIGHTING_STAGE_SITE_WEEKS: 2,
  LIGHTING_STAGE_INSTALLATION_CAPEX: 50_000,
  LIGHTING_STAGE_INSTALLATION_WEEKS: 2,
  LIGHTING_MODULE_WEEKLY_OPERATING_COST: 1_000,

  // P13B-S4 Office standard conversion — [O1 candidate, not Owner-approved]
  // (companion 02 §6 / 03-PAPER-ECONOMICS "Office gap conversion"). A conversion
  // raises an EXISTING Development & Casting body's standard in place; the price
  // and duration of the III conversion depend on the standard it starts from, and
  // a staged I→II→III route is deliberately dearer and slower than the direct one.
  OFFICE_CONVERSION_II_CAPEX: 500_000,
  OFFICE_CONVERSION_II_BUILD_WEEKS: 4,
  OFFICE_CONVERSION_II_WEEKLY_OPERATING_COST: 2_500,
  OFFICE_CONVERSION_III_FROM_I_CAPEX: 1_250_000,
  OFFICE_CONVERSION_III_FROM_I_BUILD_WEEKS: 16,
  OFFICE_CONVERSION_III_FROM_II_CAPEX: 850_000,
  OFFICE_CONVERSION_III_FROM_II_BUILD_WEEKS: 8,
  OFFICE_CONVERSION_III_WEEKLY_OPERATING_COST: 4_000,

  // P13B-S6 restoration after a cancelled installation — [candidate tuning, not
  // Owner-approved] (plan "S6 — Option-B installation cancellation", Delegated
  // implementation decisions). Putting a part-adapted body back into service is
  // its own short job, priced well below the site adaptation it undoes: a studio
  // that changes its mind pays for the mess, never for the whole conversion twice.
  // Sound and lighting figures are the plan's own; the office figure is authored
  // here as a CANDIDATE (the plan names "the II/III component's own site cost
  // share", and an office conversion authors ONE component with no site share to
  // take) at the same 1/18th ratio to its conversion that the sound restoration
  // bears to its own site component, rounded to the sound figure.
  RESTORATION_SOUND_STAGE_CAPEX: 25_000,
  RESTORATION_SOUND_STAGE_WEEKS: 2,
  RESTORATION_LIGHTING_STAGE_CAPEX: 10_000,
  RESTORATION_LIGHTING_STAGE_WEEKS: 1,
  RESTORATION_OFFICE_CAPEX: 25_000,
  RESTORATION_OFFICE_WEEKS: 1,

  // Post Building — the second instance of the founding class (the display-name
  // ruling, §3.1: the engine facility name is the single spoken authority, and the
  // founding one is already called "Post Building"). It carries the same two
  // shared slots the founding one does, because it IS the same building; a
  // different capacity would make one of them a lie.
  POST_BUILDING_CAPEX: 1_150_000, // [ICH] capital cost
  POST_BUILDING_BUILD_WEEKS: 14, // [ICH] weeks from commit to operational
  POST_BUILDING_WEEKLY_OPERATING_COST: 5_000, // [ICH] weekly opex
  POST_BUILDING_CAPACITY: 2, // [ICH] shared post slots gained — the founding count
  POST_BUILDING_FOOTPRINT_WIDTH: 3, // [SWEEP] at most three cells wide
  POST_BUILDING_FOOTPRINT_DEPTH: 2, // [SWEEP] cells along gy
  POST_BUILDING_CLEARANCE: 1, // [SWEEP] cells of separation

  // Scenery Shop — likewise the second instance of the founding class, and the
  // building set construction, repair and load-in are all supplied by. Cheaper and
  // quicker than Post: a carpentry and paint shop, not a laboratory.
  SCENERY_SHOP_CAPEX: 850_000, // [ICH] capital cost
  SCENERY_SHOP_BUILD_WEEKS: 11, // [ICH] weeks from commit to operational
  SCENERY_SHOP_WEEKLY_OPERATING_COST: 4_000, // [ICH] weekly opex
  SCENERY_SHOP_CAPACITY: 2, // [ICH] shared set-scenery slots gained — the founding count
  SCENERY_SHOP_FOOTPRINT_WIDTH: 3, // [SWEEP] at most three cells wide
  SCENERY_SHOP_FOOTPRINT_DEPTH: 2, // [SWEEP] cells along gy
  SCENERY_SHOP_CLEARANCE: 1, // [SWEEP] cells of separation

  // Baseline Development & Casting Office — the from-scratch path (§3.4), the one
  // baseline blueprint, and the building a studio with no Development & Casting at
  // all must be able to put up. Two shared slots, like the founding department it
  // reproduces.
  //
  // PRICED SO IT DOMINATES NOTHING, deliberately. Against the Hall it costs
  // $100,000 MORE for the same two slots; what it buys for that money is six weeks
  // and three-cell-wide ground, which the sweep proves is the ground that is
  // actually left once two stages stand. Against the Annex it is twice the money
  // for twice the slots. Neither incumbent becomes pointless, which is the test a
  // new catalog entry has to pass — the C1 economy snapshot already recorded one
  // entry (the Hall) whose measured benefit was negative, and a second entry that
  // silently retires a frozen owner-law building would be worse than that.
  BASELINE_DEVELOPMENT_CASTING_CAPEX: 1_500_000, // [ICH] capital cost
  BASELINE_DEVELOPMENT_CASTING_BUILD_WEEKS: 14, // [ICH] weeks from commit to operational
  BASELINE_DEVELOPMENT_CASTING_WEEKLY_OPERATING_COST: 5_500, // [ICH] weekly opex
  BASELINE_DEVELOPMENT_CASTING_CAPACITY: 2, // [ICH] shared slots gained — the founding count
  BASELINE_DEVELOPMENT_CASTING_FOOTPRINT_WIDTH: 3, // [SWEEP] at most three cells wide
  BASELINE_DEVELOPMENT_CASTING_FOOTPRINT_DEPTH: 2, // [SWEEP] cells along gy
  BASELINE_DEVELOPMENT_CASTING_CLEARANCE: 1, // [SWEEP] cells of separation

  // ── C2a-M2 — the Set families (charter §3.1/§9) ────────────────────────────
  //
  // BUILD-WEEK BANDS. A set is scenery, not a building: the cheapest goes up in
  // under a month and the showpiece takes two. Three named rungs rather than a
  // per-blueprint week, so "how long does a set take" is a property of its CLASS
  // and a new catalog entry cannot invent a fourth answer.
  SET_BUILD_WEEKS_BAND_LOW: 3, // [ICH] weeks — flats, a door and a dressing
  SET_BUILD_WEEKS_BAND_MID: 5, // [ICH] weeks — a full room or a street face
  SET_BUILD_WEEKS_BAND_HIGH: 8, // [ICH] weeks — the showpiece build
  // A NAMED ZERO, and the evidence for it is the strongest single number in
  // lane 3: the original's set schema carries `[finance] annualcost` and
  // `dailyrate` and BOTH ARE 0 IN EVERY EXAMPLE RECOVERED
  // (`03-original-sets-dataset.md` §11, TECH-SCHEMA-001). A set costs capital once
  // and labour forever, never a visible recurring cash charge. Named, charged
  // through the ordinary weekly path, and invariant-checked, exactly as
  // FACILITY_MOVE_COST is — so a real standing charge is a one-line tuning change
  // whose path is already proven by the tests that run with it at zero.
  SET_WEEKLY_MAINTENANCE_COST: 0, // [CORPUS] weekly cash cost of one standing set
  // CONDITION. Wear is per-USE and deterministic (§3.1), applied at wrap. The
  // threshold GATES USE ONLY in V1 — the corpus self-contradicts on whether
  // disrepair also costs quality (Bible §7.1 says usability only;
  // `movie_rating_pipeline.json` stage 2 lists it as a quality component), and
  // lane 3 §6 records the tension, so V1 ships the manual-corroborated reading.
  //
  // THE LAW BETWEEN THESE TWO NUMBERS: the threshold must exceed the wear, so a
  // set that is legal to shoot on cannot be worn past zero by shooting on it. That
  // is what makes `condition === 0` mean one thing and one thing only — "this set
  // has never stood" — which is how a set under FIRST construction is told apart
  // from a standing set being REPAIRED without adding a schema member V14 froze
  // shut. A bounded-term test pins the inequality.
  SET_CONDITION_WEAR_PER_PRODUCTION: 9, // [ICH] condition lost per wrapped production
  SET_CONDITION_UNUSABLE_THRESHOLD: 35, // [ICH] below this a set cannot be bound
  SET_REPAIR_COST: 60_000, // [ICH] cash to restore a worn set to full condition
  SET_REPAIR_WEEKS: 2, // [ICH] weeks a repair holds one set-scenery slot
  // A NAMED ZERO (§3.1 states it as one): striking a set is instant. There is no
  // schedule to wait on — the flats come down and the stage is clear — and a
  // duration invented here would be a delay with nothing behind it.
  SET_STRIKE_WEEKS: 0, // [ICH] weeks a strike takes
  // ── SCENERY LOAD-IN FROM LAYOUT (C2a-M5, charter §4.2; Owner-signed §18.8) ──
  //
  // The ONE place in this campaign where GROUND has a deterministic consequence
  // on TIME. `weeks = BASE + floor(distance × PER_DISTANCE)`, clamped to
  // `[BASE, MAX]`, where `distance` is the Manhattan grid distance between the
  // supplying set-scenery body and the bound stage's body.
  //
  // THE HEAD START IS PART OF THE MECHANIC. The scenery is called the week the
  // picture takes its STAGE (`bindings.heldSinceWeek` — already persisted, already
  // preserved across sticky retention), not the week the director is assigned. The
  // flats are trucked over while the company rehearses, which is both how a lot
  // works and what makes the duration a pure function of state. Rehearsal plus the
  // entry advance is TWO weeks, so a trip of ≤2 weeks is always finished before
  // the cameras are ready and costs a picture nothing.
  //
  // MEASURED at this HEAD, on the founding lot the campaign actually ships (body
  // centres derived from `INITIAL_PROPERTY_STRUCTURES`, printed from the engine):
  // the Scenery Shop shares the Production/Post body at (19,18); Stage A's body
  // centre is (18,3) and Stage B's is (18,10) — so the two founding runs are 16
  // and 9 cells, which are 2 and 1 weeks. BOTH ARRIVE ON TIME: nothing the campaign
  // has already measured moves. (Verified: the whole core and ui suites green with
  // the mechanic live.) Stage A's run is the honest edge of that — the scenery gets
  // there exactly as the cameras are ready — and Stage B's is comfortable.
  //
  // What DOES cost a picture time is ground a player chose. A second Scenery Shop
  // on the West Lawn (body centre (1,11)) is 25 cells from Stage A: three weeks, so
  // one week of the company standing on a bare stage. The widest run this lot
  // allows is ~43 cells — five weeks, three of them waiting — which is where MAX
  // sits, so the term is bounded by the property itself rather than by a guess.
  //
  // This is the WHOLE of §4.2's layout licence. No route, no vehicle, no ETA
  // surface, no per-person travel; `00E`.13's general travel consequence stays a
  // NAMED PARITY RESIDUAL owned by the C3+ docket.
  SCENERY_LOAD_IN_WEEKS_BASE: 1, // [ICH] weeks a load-in takes at zero distance
  SCENERY_LOAD_IN_WEEKS_PER_DISTANCE: 0.1, // [ICH] additional weeks per grid cell
  SCENERY_LOAD_IN_WEEKS_MAX: 5, // [ICH] hard ceiling; the widest trip this lot allows
  // The fraction of a set's ORIGINAL capital cost returned when it is struck.
  // LOWER than a building's half (FACILITY_DEMOLITION_REFUND_FRACTION = 0.5)
  // because a struck set recovers timber, flats and dressing rather than a
  // structure. Strictly less than 1 is the law that makes build-then-strike always
  // a net loss; the exact fraction is tuning.
  SET_DEMOLITION_REFUND_FRACTION: 0.35, // [ICH] depreciated fraction refunded at strike
  // NOVELTY. Per-INSTANCE (the explicit ruling at §3.1: a duplicate stage+set is a
  // concurrency AND a freshness purchase), locked at bind, depleted per RELEASE —
  // never per greenlight, so a cancelled picture burns none.
  SET_NOVELTY_DEPLETION_PER_RELEASE: 0.15, // [ICH] 0..1 lost when a film shot here releases
  // The floor of the bounded reception factor a stale set produces. At novelty 1
  // the factor is exactly 1.0 — a bit-exact IEEE no-op, which is what keeps an
  // unbound or freshly built set byte-identical rather than merely equal.
  SET_NOVELTY_RECEPTION_FACTOR_MIN: 0.85, // [ICH] draw multiplier at novelty 0
  // THE UPLIFT — owner law 3's teeth, and §9's ONE ratified exception to
  // "instrument, don't fix". Two additive craft points, bounded by construction:
  // quality contributes at most SET_QUALITY_UPLIFT_MAX and fit at most
  // SET_GENRE_FIT_UPLIFT_MAX, so the whole lever is at most 10 points of a 0..100
  // craft score. Isolated for measurement by the 19th economy figure.
  SET_QUALITY_UPLIFT_MAX: 6, // [ICH] craft points at quality 100
  SET_GENRE_FIT_UPLIFT_MAX: 4, // [ICH] craft points at fit 1
  SET_GENRE_FIT_PRIORITY_BONUS: 0.25, // [ICH] fit added when priorityGenre === the picture's genre
  // The authored weight rungs a blueprint's per-genre weights are written in.
  // Rungs rather than free floats so "what is this set good for" is a decision
  // from a small vocabulary and two entries cannot disagree by 0.03 for no reason.
  // NEUTRAL is the house set's weight, and is deliberately the same number
  // HOUSE_SET_GENRE_WEIGHT already carries.
  SET_GENRE_WEIGHT_PRIMARY: 0.9, // [ICH] what this place was built for
  SET_GENRE_WEIGHT_STRONG: 0.7, // [ICH] convincing, not native
  SET_GENRE_WEIGHT_NEUTRAL: 0.5, // [ICH] serviceable — the house-set weight
  SET_GENRE_WEIGHT_WEAK: 0.25, // [ICH] it will read as the wrong place

  // ── C2a-M3 — how long a screenplay takes to write (charter §3.5, `00E`.9) ──
  //
  // THE RULED LAW, and it reverses what C1 shipped: *writer experience affects
  // WRITING SPEED, not script quality; the office tier owns the achievable
  // quality ceiling* [CORPUS Prima, developer-reviewed, verbatim: "The more
  // experience a scriptwriter has, the faster scripts will be completed.
  // Scriptwriter experience has no bearing on the quality of the script. To speed
  // the writing of scripts, put multiple writers on the project."] These numbers
  // are that sentence, in weeks.
  //
  // THE BLAST-RADIUS BOUND, stated as a design constraint rather than discovered
  // later: a POOL concept's draft is ONE WEEK UNCONDITIONALLY. Adapting a premise
  // the market already owns is the fast path, every C1 commission keeps the clock
  // it was measured with, and the variable clock belongs to the thing that is
  // genuinely new — writing an original.
  SCRIPT_DRAFT_WEEKS_POOL: 1, // [ICH] weeks to adapt a market concept — the C1 clock, unchanged
  SCRIPT_DRAFT_WEEKS_BASE: 3, // [ICH] weeks an original screenplay starts from
  SCRIPT_DRAFT_WEEKS_MIN: 1, // [ICH] no draft is ever instant (`00E`.9 names the floor)
  SCRIPT_DRAFT_WEEKS_MAX: 6, // [ICH] and none is ever open-ended
  // RICHNESS. A better office writes a RICHER script — more scenes, more roles —
  // and the corpus is explicit that richer takes longer: Basic scripts "take the
  // shortest time to write", every tier above "take[s] longer to write"
  // [CORPUS Prima per-tier descriptions; Bible §5.2]. One week per tier above the
  // studio's baseline development office.
  SCRIPT_DRAFT_RICHNESS_WEEKS_PER_OFFICE_TIER: 1, // [CORPUS] weeks added per office tier above baseline
  // EXPERIENCE. The veteran's whole advantage, and its ceiling. Applied through
  // smoothstep over 0..100 perceived genre experience, so a first-timer pays full
  // freight and the difference between two veterans is small.
  SCRIPT_DRAFT_EXPERIENCE_WEEKS_MAX: 2, // [ICH] weeks the most experienced hand can save
  // POOLING. "To speed the writing of scripts, put multiple writers on the
  // project" [CORPUS Prima]. Half a week per extra hand: four extra writers buy
  // two weeks, which is the same size as the whole experience lever — deliberately,
  // so neither dominates.
  SCRIPT_DRAFT_WEEKS_PER_EXTRA_WRITER: 0.5, // [ICH] weeks saved per writer beyond the first
  SCRIPT_DRAFT_MAX_WRITERS: 5, // [CORPUS] the five-writer cap, verbatim (Prima; Bible §5.4)
  // A renamed screenplay is a marquee title, not an essay. Bounded so a rename can
  // never make a card, a hoarding or a headline unrenderable.
  SCREENPLAY_TITLE_MAX_LENGTH: 64, // [ICH] characters a player-chosen title may run to

  // P15A.1 shared-market law, the live era `p15a1-market-v3` (src/core/sharedMarket.ts; 1323-A §3
  // as amended by 1323-F). PROVISIONAL TUNING under Owner decision D-1323-1 (record 1340-O):
  // the Owner approved the formula with these constants as provisional, to be judged
  // KEEP/REVISE/REJECT at the Wave 4 playtest. A revision changes the law: bump
  // SHARED_MARKET_DEFINITION with it and freeze the outgoing seven in sharedMarket.ts.
  // 1365 (1361-F5 ruling 3, G2 verdict Retune): the maximum penalty moves 0.25 -> 0.15, the
  // Owner's named weaker alternative (1323-F:61-63); the other six are v1's. v1's seven are
  // frozen as SHARED_MARKET_LAW_V1 so a v1 row reconciles under its own law.
  // ASTRA Sprint 19 (Owner decision D): v3 keeps these seven numbers and prices through engine-independent
  // arithmetic (portableMath.ts); v2's seven are frozen as SHARED_MARKET_LAW_V2 with the engine's arithmetic.
  SHARED_MARKET_WINDOW_WEIGHTS: [1, 0.55, 0.55, 0.2] as readonly number[], // weight by week offset in the window [R, R+4)
  SHARED_MARKET_STOCK_START: 0.2, // genre-saturation stock weight at R+4, continuous with the last window week
  SHARED_MARKET_STOCK_HALF_LIFE_WEEKS: 13, // the stock weight halves every 13 weeks
  SHARED_MARKET_RETIRE_AFTER_WEEKS: 26, // a release weighs nothing from R+26
  SHARED_MARKET_FACTOR_MAX_PENALTY: 0.15, // f(P) = 1 − 0.15·(1 − e^(−P/2)): (0.85, 1] exactly; float64 reaches 0.85 past P ≈ 72, so the tested range is [0.85, 1]
  SHARED_MARKET_PRESSURE_SCALE: 2, // the P scale in that exponent
  SHARED_MARKET_STUDIO_WINDOW_CAP: 1, // one release's worth: a studio's window pressure per genre is clamped here

  // P15B Wave 1 corporate condition law `corporate-condition/v1` (src/core/corporateCondition.ts)
  // and loan law `studio-loan/v1` (src/core/studioLoan.ts). PROVISIONAL TUNING under Owner
  // ruling 3 of 1342-O and the delegated rule authoring of 1352-A §4.5 as amended by 1352-F;
  // the Owner's playtest judges them. Every key is an integer > 0 (tests/p15b1-studio-loan
  // tuning-bounded-terms). A change to a CORPORATE_* value changes the condition law: bump
  // CORPORATE_CONDITION_VERSION with it. A change to a LOAN_* value changes the loan law: bump
  // STUDIO_LOAN_VERSION with it.
  CORPORATE_WARN_COVER_WEEKS: 4, // integer > 0; a week is low when cover (cash / obligations) is below this
  CORPORATE_WARN_SUSTAIN_WEEKS: 4, // integer > 0; consecutive low weeks that move stable or recovery to warning
  CORPORATE_CLEAR_WEEKS: 4, // integer > 0; consecutive clear weeks that move warning back to stable
  CORPORATE_DISTRESS_SUSTAIN_WEEKS: 8, // integer > 0; consecutive negative-cash weeks that move warning to distress
  CORPORATE_RECOVERY_STABLE_WEEKS: 13, // integer > 0; consecutive clear weeks that move recovery to stable
  CORPORATE_CLOSURE_DISTRESS_WEEKS: 26, // integer > 0, equal to LOAN_MAX_FIXED_COST_WEEKS; distress weeks, with negative cash, that close a studio
  LOAN_MAX_FIXED_COST_WEEKS: 26, // integer > 0, equal to CORPORATE_CLOSURE_DISTRESS_WEEKS; max principal = floor(26·fixed cost / step)·step
  LOAN_TERM_WEEKS: 52, // integer > 0, at most LOAN_AMOUNT_STEP·(100 + LOAN_INTEREST_PERCENT)/100 (1,120), so no installment is 0
  LOAN_INTEREST_PERCENT: 12, // integer > 0; flat over the term: total = principal·(100 + 12)/100
  LOAN_AMOUNT_STEP: 1000, // integer > 0; principals are whole multiples, which keeps the flat interest an integer
  // ── P15B Wave 4 (closure/v1; the Wave-4 closure contract §4 and 1367-G): newly selected provisional
  // tuning, not earlier Owner arithmetic. A change bumps CLOSURE_LAW_VERSION with it.
  CLOSURE_ESTATE_WINDOW_WEEKS: 13, // integer > THEATRICAL_WEEKS; an estate opens at C, admits bids in [C, C + 13) and closes once at D = C + 13
  CLOSURE_QUERY_PAGE_ROWS: 100, // integer in [1, 100]; a disposition query page holds at most 100 rows (annex D.5), never the closure itself

  // P15C Legacy law `campaign-legacy/v2` (src/core/campaignLegacy.ts; charter 1353-A §5.5,
  // adopted in 1353-F, amended by 1353-T and 1353-F6). PROVISIONAL TUNING under Owner rulings 5 and 6 of 1342-O, which
  // delegate the archetype thresholds: the §9 measurement gate measures them before Wave 2
  // and the Owner playtest judges them. Each value is a positive integer, the range
  // `tuning-legacy-bounded-terms` asserts. Any change changes the law: bump
  // CAMPAIGN_LEGACY_DEFINITION with it. B is derived from the calendar, never tuned here.
  LEGACY_CRITIC_ACCLAIM_MIN: 60, // positive integer; critic band "hit" floor (receptionVerdict.ts), copied so a presentation retune cannot move a Legacy (1353-T)
  LEGACY_CRITIC_PAN_BELOW: 35, // positive integer; critic tier "pan" ceiling (receptionVerdict.ts), copied likewise
  LEGACY_AUDIENCE_LIKED_MIN: 57, // positive integer; audience tier "liked" floor (receptionVerdict.ts), copied likewise
  LEGACY_MIN_FILMS: 5, // positive integer; a pattern, not a streak: minimum acclaimed releases or settled hits
  LEGACY_MIN_SHARE_PERCENT: 20, // positive integer; one release in five, above the rival rate at either line, so volume alone cannot qualify (1353-T)
  LEGACY_HIT_REACH_PERCENT: 49, // positive integer; a hit grosses at least 49% of baseMarketValue; 18.1% of seed-b's rival releases as run, 15.2% under shared-market pressure (1353-T; 1353-F6)
  LEGACY_FLOP_REACH_PERCENT: 30, // positive integer; a flop grosses below 30% of baseMarketValue, under the rival pool's lower quartile (1353-T)
  LEGACY_AUDIENCE_MIN_DECADES: 4, // positive integer; forty years of audience decades
  LEGACY_DECADE_MIN_RELEASES: 2, // positive integer; one scored release does not make a decade
  LEGACY_PIONEER_WEEKS: 52, // positive integer; operational within a year of commercial availability
  LEGACY_TECH_LATE_WEEKS: 260, // positive integer; first operational more than five years after availability is late
  LEGACY_FOUNDRY_MIN_PEOPLE: 3, // positive integer; three real careers
  LEGACY_FOUNDRY_MIN_CREDITS: 10, // positive integer; film credits before B that make a career
  LEGACY_FOUNDRY_SETTLE_WEEKS: 260, // positive integer; five years to earn a second credit before a one-credit discovery is contrary
  LEGACY_GENRE_MIN_FILMS: 8, // positive integer; a majority of eight is five releases

  // ── P16 (rights, sales, diligence, estates): PROVISIONAL tuning, never Owner prices ──
  // Authority: P16A r3 (coefficients adopted by 1370-AD as cashless provisional tuning);
  // P16 integration contract §6 (reserve, fee, window, offer age, cooldown, holdback are
  // producer deliverables; ~26-week reserve and 52-week holdback are candidate tuning);
  // 1367-G (13-week estate window); 1362-O §5.5 (fee delegated as provisional tuning).
  RIGHTS_R2_CATALOGUE_VALUE_AT_100: 100_000, // positive whole dollars; one released film at critic score 100 (propertyValuation.ts)
  RIGHTS_R1_OPTION_VALUE_AT_100: 25_000, // positive whole dollars, below the catalogue coefficient; one property at max linked quality 100
  RIGHTS_RESERVE_WEEKS: 26, // whole weeks in [1,104]; cash after a purchase must cover this many weeks of the buyer's resulting fixed cost
  RIGHTS_DUE_DILIGENCE_FEE: 50_000, // positive whole dollars; charged once per disclosure event
  RIGHTS_DISCLOSURE_STALE_WEEKS: 13, // whole weeks in [1,104]; a disclosure older than this must be refreshed before a binding offer
  RIGHTS_OFFER_DURATION_WEEKS: 4, // whole weeks in [1,104]; a binding offer is valid while week < week + this
  RIGHTS_OFFER_COOLDOWN_WEEKS: 4, // whole weeks in [1,104]; after a rejection the same offeror cannot re-offer the same subject sooner
  RIGHTS_WILLINGNESS_PREMIUM_PERCENT: 20, // whole percent in (0,100); a rival sells at >= value * (100 + p) / 100 and buys at <= value * (100 - p) / 100
  RIGHTS_RESALE_HOLDBACK_WEEKS: 52, // whole weeks in [1,104], above the offer duration; a bought title cannot be resold sooner
  ESTATE_WINDOW_WEEKS: 13, // whole weeks; the half-open estate disposal window [opensWeek, closesWeek) adopted by 1367-G

  // ── P17 continuations — canonical rev02 f2eff635 §5.7 symbol index, copied exactly ────────────
  // PROVISIONAL starting points (rev02 §19.3) under the Owner's bounded P17 approval; the Owner choices
  // (P17-RECOVERED-SPECIFICATION-STATE.md) are the 0.35 floor, healthy reboots legal, dormant return as
  // DirectSequel. A change to any value is a tuning amendment with its own record.
  P17_RECOGNITION_HALF_LIFE_WEEKS: 650, // HL_R (~12.5 years)
  P17_RECOGNITION_RESIDUAL_WEIGHT: 0.15, // κ_R: every non-peak film's weight
  P17_RECOGNITION_FLOOR_FRACTION: 0.35, // Owner choice 2026-09-27: durable floor of the quality-qualified peak
  P17_RECOGNITION_GATE_LO: 0.5, // gateR(q) = clamp((q − 0.50)/0.25, 0, 1) (C1)
  P17_RECOGNITION_GATE_SPAN: 0.25,
  P17_MOMENTUM_HALF_LIFE_WEEKS: 24, // HL_M
  P17_FATIGUE_SATIATION_Q: 0.75, // q ≥ 0.75 accrues nothing
  P17_FATIGUE_SATIATION_SPAN: 0.1, // gate ramp width
  P17_FATIGUE_HALF_LIFE_BASE_WEEKS: 104, // paydown half-life after a mediocre film
  P17_FATIGUE_PAYDOWN_COEF: 1.5, // 104 / (1 + 1.5·clamp((lastQ − 0.5)/0.5)) → ~42 weeks after an excellent film
  P17_FATIGUE_PAYDOWN_Q_FLOOR: 0.5, // (0, 1]: the last quality at which faster paydown begins (§5.2 "lastQuality − 0.5")
  P17_FATIGUE_PAYDOWN_Q_SPAN: 0.5, // (0, 1]: the quality span over which paydown reaches its maximum (§5.2 "/0.5")
  P17_QUALITY_CRITIC_WEIGHT: 0.5, // (0, 1]: quality = w·critic01 + (1 − w)·aud01, the §5.2 "starting blend"
  P17_SURPRISE_COMPARATOR_WEIGHT: 0.5, // (0, 1]: surprise = clamp(w·(comparator − 1) + (quality − pivot), −1, 1) (§5.2)
  P17_SURPRISE_QUALITY_PIVOT: 0.5, // (0, 1]: the quality that contributes zero surprise (§5.2 "quality − 0.5")
  P17_SIMILARITY: { directSequel: 0.9, prequel: 0.9, remake: 0.7, reboot: 0.6, spinOff: 0.5 }, // derived from the type (C6)
  P17_AWARENESS_RECOGNITION_WEIGHT: 0.8, // AWARE_WR
  P17_AWARENESS_MOMENTUM_WEIGHT: 0.2, // AWARE_WM (positive Momentum only)
  P17_FATIGUE_AWARENESS_WEIGHT: 0.5, // × (1 − 0.5·min(F,100)/100) (C2)
  P17_REMAKE_COMPARISON_WEIGHT: 0.5, // REMAKE_W
  P17_REMAKE_HALF_LIFE_WEEKS: 260, // HL_REMAKE
  P17_REBOOT_PARTIAL_WEIGHT: 0.4, // W_PARTIAL (C4′)
  P17_REBOOT_REF_RECENT_WEEKS: 416,
  P17_REBOOT_REF_STRONG_Q: 0.65,
  P17_CONTINUITY_CREDIT_FLOOR: 0.75, // 0.75 + 0.25·credit (§11)
  P17_RECAST_RETENTION: 0.35,
  P17_ASSOCIATION_CAP: 4,
  P17_MIN_APPEARANCES_FOR_MAJOR: 2, // an explicit law: one blockbuster credit never makes anyone iconic
  P17_ROLE_IMPORTANCE: { lead: 1.0, director: 0.9, antagonist: 0.7, support: 0.45, writer: 0.35 }, // craft excluded
  P17_ASSOCIATION_ICONIC_LEAD_MIN: 1.6, // (0, CAP]: §11 ICONIC LEAD (lead-dominant, ≥2 appearances, weight ≥ 1.6)
  P17_ASSOCIATION_SIGNATURE_DIRECTOR_MIN: 1.3, // (0, CAP]: §11 SIGNATURE DIRECTOR (≥ 1.3)
  P17_ASSOCIATION_RECURRING_MIN: 0.3, // (0, CAP]: §11 RECURRING SUPPORT (≥ 0.3); also the CORE ENSEMBLE floor (contract gap)
  P17_MAX_OPEN_CONTINUITIES: 3, // N_MAX_OPEN_CONTINUITIES; lifetime unbounded
  P17_DORMANT_WEEKS: 150,
  P17_REVIVAL_R_BAR: 25,
  P17_MOMENTUM_COOL: -5,
  P17_FATIGUE_HOT: 60,
  P17_REACT_WINDOW_WEEKS: 26,
  P17_MAX_LIVE_SUBPROPERTIES: 3,
  P17_SPINOFF_TRANSFER_BASE: 0.38, // transferFraction = 0.38 + 0.27·hookWeight (§9)
  P17_SPINOFF_TRANSFER_HOOK_COEF: 0.27,
  P17_SPINOFF_FATIGUE_INHERIT: 0.5, // SPINOFF_F_INHERIT
  P17_HOOK_WEIGHT_DEFAULT: 0.5, // location / major-concept hooks
  // ── P17 Shape A cameo — 1367-stage/p17-prep/P17-CAMEO-CONTRACT.md, adopted as versioned PROVISIONAL rules ──
  P17_CAMEO_UNLOCK_WEEK: 1872, // 1956 Week 1: no featured slots before; zero to two from here (one unlock, no EraConfig widening)
  P17_CAMEO_MAX_GUESTS: 2,
  P17_CAMEO_FEE_FRACTION: 0.35, // fee = round(0.35·(SALARY_BASE + SKILL·(ovr/100)² + FAME·(fame/100)²))
  P17_CAMEO_CANCEL_RETAINED_FRACTION: 0.25, // round(fee·0.25) retained; the remainder refunds until completed work
  P17_CAMEO_CAST_WEIGHT: 0.1, // a guest's weight in castExecution; never in the cohesion centroid or ROLE_WEIGHT
  P17_CAMEO_VISIBILITY_WEIGHT: 0.1, // one completed appearance's role-visibility weight in the fame pipeline
  P17_CAMEO_RANK_DECAY: 0.5, // publicity pool 0.5^rank
  P17_CAMEO_POOL_NORMALIZER: 2, // delta = (P_all − P_principals)/2 (the pool's < 2 bound)
  /** Provisional film-professional publicity affinities by ACTUAL profession (contract §2); actors neutral. */
  P17_CAMEO_PROFILE: {
    actor: { youngAdult: 1, family: 1, adult: 1, prestige: 1 },
    director: { youngAdult: 0.6, family: 0.6, adult: 0.85, prestige: 1 },
    writer: { youngAdult: 0.5, family: 0.65, adult: 1, prestige: 0.85 },
    craft: { youngAdult: 0.5, family: 0.6, adult: 0.75, prestige: 0.9 },
    scientist: { youngAdult: 0.35, family: 0.5, adult: 0.75, prestige: 1 },
  } satisfies Record<CreativeRole, Record<SegmentId, number>>,

  // ── P18 bounded first season `tv-limited-season/v1` (src/core/tvCommission.ts, tvSeason.ts;
  // 1367-stage/p18-prep/P18-FIRST-SEASON-CONTRACT.md §4-§5, adopted under 1342-O ruling 10 with one independent
  // review). PROVISIONAL TUNING: finite reproducible integers, not validated balance. A change is a versioned
  // contract amendment, never a silent retune. ──
  TV_SEASON_EPISODES: 6, // delivery metadata, never six production clocks
  TV_SCRIPT_UNITS: 3, // scripts block: one contracted writer, one development-casting slot
  TV_PREPARATION_UNITS: 1, // preparation: the five company members, one development-casting slot
  TV_REHEARSAL_UNITS: 1, // rehearsal: the adoption's sound stage with its bound set
  TV_SHOOTING_UNITS: 4, // shooting: stage + set + set-scenery on the exact sound chain
  TV_POST_UNITS: 3, // post and delivery master: the adoption's Post; 3+1+1+4+3 = 12
  TV_SEASON_FEE: 600_000, // F, the contracted maximum season fee = the three milestones
  TV_SEASON_ADVANCE: 120_000, // A, paid once at acceptance, fully recoupable from earned fees
  TV_MILESTONE_SCRIPTS: 120_000, // earned after all three script units
  TV_MILESTONE_PICTURE_LOCK: 240_000, // earned after all four shooting units
  TV_MILESTONE_DELIVERY: 240_000, // earned at accepted delivery less the late deduction (Sprint 13)
  TV_UNIT_SPEND: 25_000, // incremental non-payroll spend per credited unit; 12 x 25,000 = 300,000
  TV_DUE_WEEKS: 16, // contractual due delivery boundary C + 16
  TV_FINAL_WEEKS: 20, // final permitted delivery boundary C + 20
  TV_LATE_DEDUCTION_PER_WEEK: 12_000, // frozen into the terms; applied by the Sprint 13 delivery
  TV_LATE_DEDUCTION_MAX: 48_000,
  TV_CANCELLATION_CHARGE: 120_000, // K, frozen into the terms; assessed by the Sprint 13 cancellation
  TV_DISTRIBUTION_WEEKS: 52, // the exclusive window after delivery; the commissioner's licence covers C + 72
  TV_ADMISSION_CASH_FLOOR: 300_000, // the admission quote's floor, before the advance
  TV_ADMISSION_QUOTE_WEEKS: 20, // the next twenty advances of mandatory fixed obligations
  TV_ADMISSION_CANCELLATION_PROVISION: 120_000, // the cancellation provision in the admission quote
  /**
   * UNRESOLVED OWNER ASSUMPTION (decision 19A, Assumptions item 3): the commissioner's exclusive R4
   * `televisionDistribution` licence is minted at acceptance through P16's licence producer with a zero-amount
   * `licenceGrant` transaction, and the agreement carries the money. 19A names this "one for the Owner: the Owner may
   * set another consideration". It is the provisional value this slice runs on, disclosed in the commission preview,
   * not adopted authority. A non-zero ruling also needs a paying account for the commissioner, which the contract
   * denies it ("no simulated balance sheet"), so `grantCounterpartyLicence` refuses any other value until then.
   */
  TV_COMMISSIONER_LICENCE_CONSIDERATION: 0,
} as const

// ── Placement Core V12 — the facility blueprint catalog ──────────────────────
// Blueprints are authored constants, never persisted: a placed facility stores
// only its `blueprintId`, so a later catalog correction can never rewrite a cost,
// duration, or footprint that has already been committed and charged.
//
// V1 of the catalog is HONEST AND SMALL: exactly one real blueprint. The
// Development & Casting Annex keeps its accepted V11 law to the dollar and the
// week; the only thing added is the weekly operating cost every operational
// placement now carries. The catalog is a list so more blueprints are additive,
// but no second blueprint is invented here.
//
// `facilityIdBase` / `projectIdBase` are the identities the FIRST placement of a
// blueprint takes verbatim — these are the exact V11 Annex identities, which is
// what lets a migrated V11 Annex keep every reservation and ledger row it owns.
// Later placements of the same blueprint take `${base}-${placementId}`.
export const DEVELOPMENT_CASTING_ANNEX_BLUEPRINT = {
  id: 'development-casting-annex',
  name: 'Development & Casting Annex',
  capability: 'development-casting',
  capacity: TUNING.PLACEMENT_ANNEX_CAPACITY,
  footprint: {
    width: TUNING.PLACEMENT_ANNEX_FOOTPRINT_WIDTH,
    depth: TUNING.PLACEMENT_ANNEX_FOOTPRINT_DEPTH,
  },
  clearanceRing: TUNING.PLACEMENT_ANNEX_CLEARANCE_RING,
  // A construction site needs truck access; the site must front a road.
  requiresRoadAccess: true,
  buildWeeks: TUNING.PLACEMENT_ANNEX_BUILD_WEEKS,
  capex: TUNING.PLACEMENT_ANNEX_CAPEX,
  weeklyOperatingCost: TUNING.PLACEMENT_ANNEX_WEEKLY_OPERATING_COST,
  facilityIdBase: 'facility-development-casting-annex',
  projectIdBase: 'construction-development-casting-annex',
  ledgerNote: 'Development & Casting Annex construction',
  effectSummary:
    'Adds one shared Development & Casting slot, so one more screenplay or audition can run at a time.',
  // C1-M2: the Annex is unconditionally available and unlimited, which is exactly
  // what it has been since V11. An empty list and an absent `maxInstances` are the
  // schema's way of writing "no change" — the declarative gate arrives with the
  // Annex's proven behaviour untouched, and M4 authors real gates on NEW entries.
  requires: [],
} as const satisfies FacilityBlueprint

/**
 * C1-M4 — the widened catalog.
 *
 * PRODUCT LAW: no decorative blueprints. Every entry below changes a real number
 * the player can already see today, with no dependency on any system that does
 * not exist yet. The `effectSummary` on each one is the sentence that has to be
 * true, and the catalog invariant refuses an entry that cannot write one.
 *
 * Effect-only buildings carry `capacity: 0`. They are real buildings — they take
 * ground, pay opex, can be moved and demolished — but they provide no SHARED SLOT,
 * so they never enter the capacity registry the allocator scans. `capability` on
 * a capacity-0 entry is a classification (which department the building belongs
 * to), not a claim to schedule work.
 */

/**
 * Development Office II — the flagship, and the original's office tier in our
 * vocabulary. It raises what a screenplay BECOMES: +4 EST on every first draft
 * written while it stands.
 *
 * `maxInstances: 1` because the uplift does not stack. Two offices are one
 * standard of development, so a second is provably worth nothing, and refusing it
 * up front is kinder than letting a player spend the capital to find out.
 */
export const DEVELOPMENT_OFFICE_2_BLUEPRINT = {
  id: 'development-office-2',
  name: 'Development Office II',
  capability: 'development-casting',
  capacity: 0,
  footprint: { width: 3, depth: 2 },
  clearanceRing: 1,
  requiresRoadAccess: true,
  buildWeeks: 8,
  capex: 600_000,
  weeklyOperatingCost: 2_500,
  facilityIdBase: 'facility-development-office-2',
  projectIdBase: 'construction-development-office-2',
  ledgerNote: 'Development Office II construction',
  effectSummary:
    'Raises every screenplay drafted here by 4 points of estimated strength. An original screenplay written to this standard is richer, and takes a week longer to write.',
  requires: [],
  maxInstances: 1,
} as const satisfies FacilityBlueprint

/**
 * Development Office III — the higher tier, and the catalog's first REAL use of a
 * facility requirement: it cannot be built until Development Office II is
 * operational. Highest tier wins rather than summing, so a studio holding both
 * gets +9, not +13.
 */
export const DEVELOPMENT_OFFICE_3_BLUEPRINT = {
  id: 'development-office-3',
  name: 'Development Office III',
  capability: 'development-casting',
  capacity: 0,
  footprint: { width: 3, depth: 2 },
  clearanceRing: 1,
  requiresRoadAccess: true,
  buildWeeks: 12,
  capex: 1_200_000,
  weeklyOperatingCost: 4_000,
  facilityIdBase: 'facility-development-office-3',
  projectIdBase: 'construction-development-office-3',
  ledgerNote: 'Development Office III construction',
  effectSummary:
    'Raises every screenplay drafted here by 9 points of estimated strength, replacing the second office\u2019s smaller gain. An original screenplay written to this standard takes two weeks longer to write.',
  requires: [{ kind: 'facility', blueprintId: 'development-office-2' }],
  maxInstances: 1,
} as const satisfies FacilityBlueprint

/**
 * Development & Casting Hall — the proven Annex pattern at twice the scale. Two
 * shared slots, so two more screenplays or auditions can run at once. Unlimited,
 * exactly as the Annex is: capacity genuinely stacks, which is why this one has
 * no instance limit while the office tiers do.
 */
export const DEVELOPMENT_CASTING_HALL_BLUEPRINT = {
  id: 'development-casting-hall',
  name: 'Development & Casting Hall',
  capability: 'development-casting',
  capacity: 2,
  footprint: { width: 4, depth: 3 },
  clearanceRing: 1,
  requiresRoadAccess: true,
  buildWeeks: 20,
  capex: 1_400_000,
  weeklyOperatingCost: 6_000,
  facilityIdBase: 'facility-development-casting-hall',
  projectIdBase: 'construction-development-casting-hall',
  ledgerNote: 'Development & Casting Hall construction',
  effectSummary:
    'Adds two shared Development & Casting slots, so two more screenplays or auditions can run at a time.',
  requires: [],
} as const satisfies FacilityBlueprint

/**
 * Craft Services Annex — the studio feeds its own crew, so hired crew stop
 * pricing it in. Every one-film freelancer fee falls by 15%.
 *
 * `maxInstances: 1` because the discount does not stack, for the same reason the
 * office tiers do not: a stacking discount would make the correct play "build
 * until crew are free", which is an arbitrage rather than a decision.
 */
export const CRAFT_ANNEX_BLUEPRINT = {
  id: 'craft-annex',
  name: 'Craft Services Annex',
  capability: 'set-scenery',
  capacity: 0,
  footprint: { width: 3, depth: 2 },
  clearanceRing: 1,
  requiresRoadAccess: true,
  buildWeeks: 6,
  capex: 400_000,
  weeklyOperatingCost: 2_000,
  facilityIdBase: 'facility-craft-annex',
  projectIdBase: 'construction-craft-annex',
  ledgerNote: 'Craft Services Annex construction',
  effectSummary:
    'Cuts the one-film fee for every freelancer a production hires by 15%.',
  requires: [],
  maxInstances: 1,
} as const satisfies FacilityBlueprint

// ── C2a-M2 — the §3.4 slate: the build path C2 could not otherwise reach ─────
//
// The catalog before this milestone held five entries, ZERO soundstage, ZERO post
// and ZERO effective set-scenery: a studio could add development desks and nothing
// else. Every one of the four below adds capacity the player can already feel
// missing, and none of them gates on a system that does not exist — `requires` is
// empty on all four, so CASH IS THE ONLY ACTIVE GATE, which is the C1 law the
// Annex shipped under and the honest thing to say while rank, certificates,
// awards, research and land are all still unattainable kinds.
//
// GROUND: see the sweep note in the TUNING block above. The slate fits; the
// north-back-lot spur is dropped; no support building is wider than three cells.

/**
 * Soundstage (Standard) — the only stage class in C2a (§3.1; Soundstage (Large)
 * is deferred at §19 because `bakeStage()` hard-codes footprint and rise).
 *
 * It is the first blueprint in this catalog that adds a whole production LINE
 * rather than another desk inside one. No `maxInstances`: the ground is the limit
 * and it is a visible one — the sweep measured exactly two more 4x4 origins on
 * today's road-served parcels, and a player who tries for a third is refused by
 * geometry, in the place where geometry is legible, rather than by a number in a
 * table nobody can see.
 */
export const STAGE_STANDARD_BLUEPRINT = {
  id: 'stage-standard',
  name: 'Soundstage',
  capability: 'soundstage',
  capacity: TUNING.STAGE_STANDARD_SIMULTANEOUS_PRODUCTIONS,
  footprint: {
    width: TUNING.STAGE_STANDARD_FOOTPRINT_WIDTH,
    depth: TUNING.STAGE_STANDARD_FOOTPRINT_DEPTH,
  },
  clearanceRing: TUNING.STAGE_STANDARD_CLEARANCE,
  requiresRoadAccess: true,
  buildWeeks: TUNING.STAGE_STANDARD_BUILD_WEEKS,
  capex: TUNING.STAGE_STANDARD_CAPEX,
  weeklyOperatingCost: TUNING.STAGE_STANDARD_WEEKLY_OPERATING_COST,
  // `facility-stage`, deliberately NOT `facility-soundstage`: the founding stages
  // are `facility-soundstage-07` and `facility-soundstage-12`, and the frozen
  // historical-boundary guards detect a placed facility by the prefix
  // `${facilityIdBase}-`. A base of `facility-soundstage` would make both founding
  // stages look like V12 placements to every one of those guards.
  facilityIdBase: 'facility-stage',
  projectIdBase: 'construction-stage',
  ledgerNote: 'Soundstage construction',
  effectSummary:
    'One more picture can shoot at a time. Sets are mounted on it, and a set must stand on a stage before anything can be filmed there.',
  requires: [],
  // Soundstage 7 and Soundstage 12 are already on the lot; a third called plainly
  // "Soundstage" would read as a missing number.
  numberedInstances: true,
} as const satisfies FacilityBlueprint

/**
 * Post Building — a second instance of the founding class, at the founding
 * capacity. It relieves the head-of-line hold honestly: a picture that has
 * wrapped is waiting on a cutting room, and this is the cutting room.
 */
export const POST_BUILDING_BLUEPRINT = {
  id: 'post-building',
  name: 'Post Building',
  capability: 'post',
  capacity: TUNING.POST_BUILDING_CAPACITY,
  footprint: {
    width: TUNING.POST_BUILDING_FOOTPRINT_WIDTH,
    depth: TUNING.POST_BUILDING_FOOTPRINT_DEPTH,
  },
  clearanceRing: TUNING.POST_BUILDING_CLEARANCE,
  requiresRoadAccess: true,
  buildWeeks: TUNING.POST_BUILDING_BUILD_WEEKS,
  capex: TUNING.POST_BUILDING_CAPEX,
  weeklyOperatingCost: TUNING.POST_BUILDING_WEEKLY_OPERATING_COST,
  facilityIdBase: 'facility-post-building',
  projectIdBase: 'construction-post-building',
  ledgerNote: 'Post Building construction',
  effectSummary:
    'Adds two cutting rooms, so two more wrapped pictures can be in post at a time.',
  requires: [],
} as const satisfies FacilityBlueprint

/**
 * Scenery Shop — a second instance of the founding class, and the building that
 * supplies set construction, repair and load-in. The name is the founding
 * facility's name verbatim (the §3.1 display-name ruling: the engine facility
 * name is the single spoken authority, and r2's "Scenery Workshop" is unified
 * away).
 */
export const SCENERY_SHOP_BLUEPRINT = {
  id: 'scenery-shop',
  name: 'Scenery Shop',
  capability: 'set-scenery',
  capacity: TUNING.SCENERY_SHOP_CAPACITY,
  footprint: {
    width: TUNING.SCENERY_SHOP_FOOTPRINT_WIDTH,
    depth: TUNING.SCENERY_SHOP_FOOTPRINT_DEPTH,
  },
  clearanceRing: TUNING.SCENERY_SHOP_CLEARANCE,
  requiresRoadAccess: true,
  buildWeeks: TUNING.SCENERY_SHOP_BUILD_WEEKS,
  capex: TUNING.SCENERY_SHOP_CAPEX,
  weeklyOperatingCost: TUNING.SCENERY_SHOP_WEEKLY_OPERATING_COST,
  facilityIdBase: 'facility-scenery-shop',
  projectIdBase: 'construction-scenery-shop',
  ledgerNote: 'Scenery Shop construction',
  effectSummary:
    'Adds two scenery crews, so two more sets can be built, repaired or loaded in at a time.',
  requires: [],
} as const satisfies FacilityBlueprint

/**
 * Baseline Development & Casting Office — the from-scratch path, and the ONE
 * baseline blueprint (§3.4; the same-capability duplicate was cut). A studio that
 * owns no Development & Casting at all cannot commission a screenplay or hold an
 * audition; this is the building that puts it in business.
 */
export const BASELINE_DEVELOPMENT_CASTING_BLUEPRINT = {
  id: 'development-casting-office',
  name: 'Development & Casting Office',
  capability: 'development-casting',
  capacity: TUNING.BASELINE_DEVELOPMENT_CASTING_CAPACITY,
  footprint: {
    width: TUNING.BASELINE_DEVELOPMENT_CASTING_FOOTPRINT_WIDTH,
    depth: TUNING.BASELINE_DEVELOPMENT_CASTING_FOOTPRINT_DEPTH,
  },
  clearanceRing: TUNING.BASELINE_DEVELOPMENT_CASTING_CLEARANCE,
  requiresRoadAccess: true,
  buildWeeks: TUNING.BASELINE_DEVELOPMENT_CASTING_BUILD_WEEKS,
  capex: TUNING.BASELINE_DEVELOPMENT_CASTING_CAPEX,
  weeklyOperatingCost: TUNING.BASELINE_DEVELOPMENT_CASTING_WEEKLY_OPERATING_COST,
  facilityIdBase: 'facility-development-casting-office',
  projectIdBase: 'construction-development-casting-office',
  ledgerNote: 'Development & Casting Office construction',
  effectSummary:
    'Adds two shared Development & Casting slots, so two more screenplays or auditions can run at a time.',
  requires: [],
} as const satisfies FacilityBlueprint

/**
 * The stage classes, named as their own list (§9's `STAGE_BLUEPRINTS`). One entry
 * in C2a. It exists as a list so the N-stage world reads "every stage blueprint"
 * rather than "the stage blueprint", which is the whole difference between a
 * second class being additive and being a rewrite.
 */
export const STAGE_BLUEPRINTS: readonly FacilityBlueprint[] = [STAGE_STANDARD_BLUEPRINT]

/** The laboratory is a real P09 body with four shared seats; Core staffs one. */
export const RESEARCH_LABORATORY_BLUEPRINT = {
  id: 'research-laboratory', name: 'Research Laboratory', capability: 'laboratory',
  capacity: TUNING.RESEARCH_LABORATORY_CAPACITY,
  footprint: { width: 3, depth: 2 }, clearanceRing: 1, requiresRoadAccess: true,
  buildWeeks: TUNING.RESEARCH_LABORATORY_BUILD_WEEKS,
  capex: TUNING.RESEARCH_LABORATORY_CAPEX,
  weeklyOperatingCost: TUNING.RESEARCH_LABORATORY_WEEKLY_OPERATING_COST,
  facilityIdBase: 'facility-research-laboratory', projectIdBase: 'construction-research-laboratory',
  ledgerNote: 'Research Laboratory construction',
  effectSummary: 'Provides four laboratory seats; assign one Scientist to research synchronized sound.',
  requires: [],
} as const satisfies FacilityBlueprint

/** Installed modules live on the target body; the ordinary Build catalogue omits them. */
export const FACILITY_INSTALLATION_BLUEPRINTS: readonly FacilityBlueprint[] = [
  {
    id: 'acoustic-instruments', name: 'Acoustic Instruments', capability: 'laboratory', capacity: 0,
    footprint: { width: 1, depth: 1 }, clearanceRing: 0, requiresRoadAccess: false,
    buildWeeks: TUNING.ACOUSTIC_INSTRUMENTS_BUILD_WEEKS, capex: TUNING.ACOUSTIC_INSTRUMENTS_CAPEX,
    weeklyOperatingCost: TUNING.SOUND_MODULE_WEEKLY_OPERATING_COST,
    installationTargetCapability: 'laboratory',
    installationComponents: [{ label: 'Acoustic instruments', cost: TUNING.ACOUSTIC_INSTRUMENTS_CAPEX, weeks: TUNING.ACOUSTIC_INSTRUMENTS_BUILD_WEEKS }],
    facilityIdBase: 'module-acoustic-instruments', projectIdBase: 'installation-acoustic-instruments',
    ledgerNote: 'Acoustic instrument installation',
    effectSummary: 'Equips this Laboratory for synchronized-sound research after five weeks.', requires: [],
  },
  {
    id: 'synchronized-sound-stage', name: 'Synchronized Sound Stage Conversion', capability: 'soundstage', capacity: 0,
    footprint: { width: 1, depth: 1 }, clearanceRing: 0, requiresRoadAccess: false,
    buildWeeks: TUNING.SOUND_STAGE_SITE_WEEKS + TUNING.SOUND_STAGE_INSTALLATION_WEEKS,
    capex: TUNING.SOUND_STAGE_SITE_CAPEX + TUNING.SOUND_STAGE_INSTALLATION_CAPEX + TUNING.SOUND_CAPTURE_PACKAGE_CAPEX,
    weeklyOperatingCost: TUNING.SOUND_MODULE_WEEKLY_OPERATING_COST,
    installationTargetCapability: 'soundstage',
    installationComponents: [
      { label: 'Stage site adaptation', cost: TUNING.SOUND_STAGE_SITE_CAPEX, weeks: TUNING.SOUND_STAGE_SITE_WEEKS },
      { label: 'Equipment installation', cost: TUNING.SOUND_STAGE_INSTALLATION_CAPEX, weeks: TUNING.SOUND_STAGE_INSTALLATION_WEEKS },
      { label: 'Compatible capture package (with equipment)', cost: TUNING.SOUND_CAPTURE_PACKAGE_CAPEX, weeks: 0 },
    ],
    facilityIdBase: 'module-synchronized-sound-stage', projectIdBase: 'installation-synchronized-sound-stage',
    ledgerNote: 'Synchronized sound stage conversion and capture installation',
    effectSummary: 'Converts this stage for synchronized recording and capture over nine weeks of site work followed by three weeks of installation.',
    requires: [{ kind: 'research', packId: 'synchronized-sound' }],
  },
  {
    id: 'electrical-control-instruments', name: 'Electrical Control Instruments', capability: 'laboratory', capacity: 0,
    footprint: { width: 1, depth: 1 }, clearanceRing: 0, requiresRoadAccess: false,
    buildWeeks: TUNING.ELECTRICAL_CONTROL_INSTRUMENTS_BUILD_WEEKS, capex: TUNING.ELECTRICAL_CONTROL_INSTRUMENTS_CAPEX,
    weeklyOperatingCost: TUNING.ELECTRICAL_CONTROL_INSTRUMENTS_WEEKLY_OPERATING_COST,
    installationTargetCapability: 'laboratory',
    installationComponents: [{ label: 'Electrical control instruments', cost: TUNING.ELECTRICAL_CONTROL_INSTRUMENTS_CAPEX, weeks: TUNING.ELECTRICAL_CONTROL_INSTRUMENTS_BUILD_WEEKS }],
    facilityIdBase: 'module-electrical-control-instruments', projectIdBase: 'installation-electrical-control-instruments',
    ledgerNote: 'Electrical control instrument installation',
    effectSummary: 'Equips this Laboratory for lighting-control research after five weeks.', requires: [],
  },
  {
    id: 'lighting-control-stage', name: 'Lighting Control Stage Fit-out', capability: 'soundstage', capacity: 0,
    footprint: { width: 1, depth: 1 }, clearanceRing: 0, requiresRoadAccess: false,
    buildWeeks: TUNING.LIGHTING_STAGE_SITE_WEEKS + TUNING.LIGHTING_STAGE_INSTALLATION_WEEKS,
    capex: TUNING.LIGHTING_STAGE_SITE_CAPEX + TUNING.LIGHTING_STAGE_INSTALLATION_CAPEX,
    weeklyOperatingCost: TUNING.LIGHTING_MODULE_WEEKLY_OPERATING_COST,
    installationTargetCapability: 'soundstage',
    installationComponents: [
      { label: 'Stage site adaptation', cost: TUNING.LIGHTING_STAGE_SITE_CAPEX, weeks: TUNING.LIGHTING_STAGE_SITE_WEEKS },
      { label: 'Lighting control installation', cost: TUNING.LIGHTING_STAGE_INSTALLATION_CAPEX, weeks: TUNING.LIGHTING_STAGE_INSTALLATION_WEEKS },
    ],
    facilityIdBase: 'module-lighting-control-stage', projectIdBase: 'installation-lighting-control-stage',
    ledgerNote: 'Lighting control stage fit-out',
    effectSummary: 'Fits this stage for controlled lighting after two weeks of site work followed by two weeks of installation.',
    requires: [{ kind: 'research', packId: 'lighting-control-01' }],
  },
  {
    id: 'programmable-lighting-stage', name: 'Programmable Lighting Console Fit-out', capability: 'soundstage', capacity: 0,
    footprint: { width: 1, depth: 1 }, clearanceRing: 0, requiresRoadAccess: false,
    buildWeeks: 4, capex: 120_000, weeklyOperatingCost: 600,
    installationTargetCapability: 'soundstage', requiresTargetInstallationId: 'lighting-control-stage',
    installationComponents: [
      { label: 'Cue circuit site adaptation', cost: 70_000, weeks: 2 },
      { label: 'Console installation and testing', cost: 50_000, weeks: 2 },
    ],
    facilityIdBase: 'module-programmable-lighting-stage', projectIdBase: 'installation-programmable-lighting-stage',
    ledgerNote: 'Programmable lighting console fit-out',
    effectSummary: 'Fits a stage with programmable cues for the Ballroom reveal.',
    requires: [{ kind: 'research', packId: 'programmable-lighting-cues' }],
  },
  {
    id: 'synchronized-sound-post', name: 'Sound Post Fit-out', capability: 'post', capacity: 0,
    footprint: { width: 1, depth: 1 }, clearanceRing: 0, requiresRoadAccess: false,
    buildWeeks: TUNING.SOUND_POST_BUILD_WEEKS, capex: TUNING.SOUND_POST_CAPEX,
    weeklyOperatingCost: TUNING.SOUND_MODULE_WEEKLY_OPERATING_COST,
    installationTargetCapability: 'post',
    installationComponents: [{ label: 'Sound-capable Post fit-out', cost: TUNING.SOUND_POST_CAPEX, weeks: TUNING.SOUND_POST_BUILD_WEEKS }],
    facilityIdBase: 'module-synchronized-sound-post', projectIdBase: 'installation-synchronized-sound-post',
    ledgerNote: 'Sound-capable Post fit-out',
    effectSummary: 'Fits this Post Building for synchronized dialogue after six weeks.',
    requires: [{ kind: 'research', packId: 'synchronized-sound' }],
  },
  {
    id: 'office-conversion-ii', name: 'Development Office II Conversion', capability: 'development-casting', capacity: 0,
    footprint: { width: 1, depth: 1 }, clearanceRing: 0, requiresRoadAccess: false,
    buildWeeks: TUNING.OFFICE_CONVERSION_II_BUILD_WEEKS, capex: TUNING.OFFICE_CONVERSION_II_CAPEX,
    weeklyOperatingCost: TUNING.OFFICE_CONVERSION_II_WEEKLY_OPERATING_COST,
    installationTargetCapability: 'development-casting',
    takesTargetOffline: true,
    // ONE constant label whatever the source standard: the quote moves its price
    // and weeks (P13B-S4), never the SCOPE, so a plan approved before its
    // predecessor finishes is still a plan for the same piece of work.
    installationComponents: [{ label: 'Office conversion to Development Office II', cost: TUNING.OFFICE_CONVERSION_II_CAPEX, weeks: TUNING.OFFICE_CONVERSION_II_BUILD_WEEKS }],
    facilityIdBase: 'module-office-conversion-ii', projectIdBase: 'installation-office-conversion-ii',
    ledgerNote: 'Development Office II conversion',
    effectSummary: 'Raises this Development & Casting building to Development Office II standard; it is closed while the work runs.',
    requires: [],
  },
  {
    id: 'office-conversion-iii', name: 'Development Office III Conversion', capability: 'development-casting', capacity: 0,
    footprint: { width: 1, depth: 1 }, clearanceRing: 0, requiresRoadAccess: false,
    buildWeeks: TUNING.OFFICE_CONVERSION_III_FROM_I_BUILD_WEEKS, capex: TUNING.OFFICE_CONVERSION_III_FROM_I_CAPEX,
    weeklyOperatingCost: TUNING.OFFICE_CONVERSION_III_WEEKLY_OPERATING_COST,
    installationTargetCapability: 'development-casting',
    takesTargetOffline: true,
    installationComponents: [{ label: 'Office conversion to Development Office III', cost: TUNING.OFFICE_CONVERSION_III_FROM_I_CAPEX, weeks: TUNING.OFFICE_CONVERSION_III_FROM_I_BUILD_WEEKS }],
    facilityIdBase: 'module-office-conversion-iii', projectIdBase: 'installation-office-conversion-iii',
    ledgerNote: 'Development Office III conversion',
    effectSummary: 'Raises this Development & Casting building to Development Office III standard; it is closed while the work runs, and the work is shorter from Office II.',
    requires: [],
  },
]

/**
 * P13B-S6 — the restoration family. A restoration is NOT a thing the player may
 * choose to build: it is committed automatically by a cancellation that had
 * already torn up its target's site, and it is refused by `cancelInstallation`
 * because it IS the cost of that cancellation. So it is authored OUTSIDE
 * `FACILITY_INSTALLATION_BLUEPRINTS` (which is what the installation catalogue and
 * every P09 quote offer) and only joined to `FACILITY_BLUEPRINTS`, which is the
 * identity/price/weeks authority every placement record is read against.
 *
 * Each one carries `takesTargetOffline: true`, so S4's own closed-body law applies
 * to it unchanged: the body offers no slot, feeds no effect ladder and charges no
 * standard increment while the work runs, and gets all three back the week it
 * completes. The `restoration-` id prefix is the discriminator.
 */
export const RESTORATION_BLUEPRINT_ID_PREFIX = 'restoration-'
export const RESTORATION_BLUEPRINTS: readonly FacilityBlueprint[] = [
  {
    id: 'restoration-sound-stage', name: 'Sound Stage Restoration', capability: 'soundstage', capacity: 0,
    footprint: { width: 1, depth: 1 }, clearanceRing: 0, requiresRoadAccess: false,
    buildWeeks: TUNING.RESTORATION_SOUND_STAGE_WEEKS, capex: TUNING.RESTORATION_SOUND_STAGE_CAPEX,
    weeklyOperatingCost: 0,
    installationTargetCapability: 'soundstage',
    takesTargetOffline: true,
    installationComponents: [{ label: 'Stage restoration', cost: TUNING.RESTORATION_SOUND_STAGE_CAPEX, weeks: TUNING.RESTORATION_SOUND_STAGE_WEEKS }],
    facilityIdBase: 'module-restoration-sound-stage', projectIdBase: 'installation-restoration-sound-stage',
    ledgerNote: 'Sound stage restoration after cancellation',
    effectSummary: 'Puts this stage back to its original working condition after cancelled sound work; the stage is closed until it is done.',
    requires: [],
  },
  {
    id: 'restoration-lighting-stage', name: 'Lighting Stage Restoration', capability: 'soundstage', capacity: 0,
    footprint: { width: 1, depth: 1 }, clearanceRing: 0, requiresRoadAccess: false,
    buildWeeks: TUNING.RESTORATION_LIGHTING_STAGE_WEEKS, capex: TUNING.RESTORATION_LIGHTING_STAGE_CAPEX,
    weeklyOperatingCost: 0,
    installationTargetCapability: 'soundstage',
    takesTargetOffline: true,
    installationComponents: [{ label: 'Stage restoration', cost: TUNING.RESTORATION_LIGHTING_STAGE_CAPEX, weeks: TUNING.RESTORATION_LIGHTING_STAGE_WEEKS }],
    facilityIdBase: 'module-restoration-lighting-stage', projectIdBase: 'installation-restoration-lighting-stage',
    ledgerNote: 'Lighting stage restoration after cancellation',
    effectSummary: 'Puts this stage back to its original working condition after cancelled lighting work; the stage is closed until it is done.',
    requires: [],
  },
  {
    id: 'restoration-office', name: 'Development Office Restoration', capability: 'development-casting', capacity: 0,
    footprint: { width: 1, depth: 1 }, clearanceRing: 0, requiresRoadAccess: false,
    buildWeeks: TUNING.RESTORATION_OFFICE_WEEKS, capex: TUNING.RESTORATION_OFFICE_CAPEX,
    weeklyOperatingCost: 0,
    installationTargetCapability: 'development-casting',
    takesTargetOffline: true,
    installationComponents: [{ label: 'Office restoration', cost: TUNING.RESTORATION_OFFICE_CAPEX, weeks: TUNING.RESTORATION_OFFICE_WEEKS }],
    facilityIdBase: 'module-restoration-office', projectIdBase: 'installation-restoration-office',
    ledgerNote: 'Development office restoration after cancellation',
    effectSummary: 'Puts this building back into service after a cancelled conversion; it stays closed until the work is done.',
    requires: [],
  },
]

/** Whether this blueprint id names a restoration job (the S6 id family). */
export function isRestorationBlueprint(blueprintId: string): boolean {
  return blueprintId.startsWith(RESTORATION_BLUEPRINT_ID_PREFIX)
}

/** The restoration a cancelled installation of this blueprint commits, or null. */
export function restorationBlueprintIdFor(blueprintId: string): string | null {
  return RESTORATION_FOR_INSTALLATION[blueprintId] ?? null
}

/**
 * The closed map from an installation to the restoration its cancellation owes.
 * ABSENT means the blueprint's work leaves nothing to put back: a Laboratory
 * instrument installation and a Post fit-out author no site-adaptation component
 * at all, so there is no torn-up body to restore however far they had run.
 * PRESENT means the FIRST authored component is that blueprint's site work, and a
 * cancellation owes this restoration exactly when that component had begun.
 */
const RESTORATION_FOR_INSTALLATION: Readonly<Record<string, string>> = {
  'synchronized-sound-stage': 'restoration-sound-stage',
  'lighting-control-stage': 'restoration-lighting-stage',
  'programmable-lighting-stage': 'restoration-lighting-stage',
  'office-conversion-ii': 'restoration-office',
  'office-conversion-iii': 'restoration-office',
}

/** Exclusive contract accommodation, separate from stages, set crews and the catering annex. */
export const STAR_DRESSING_TRAILER = {
  id: 'star-dressing-trailer',
  name: 'Star Dressing Trailer',
  capability: 'set-scenery',
  capacity: 0,
  footprint: { width: 2, depth: 2 },
  clearanceRing: 1,
  requiresRoadAccess: true,
  buildWeeks: 4,
  capex: 250_000,
  weeklyOperatingCost: 1_200,
  facilityIdBase: 'facility-star-trailer',
  projectIdBase: 'construction-star-trailer',
  ledgerNote: 'Star dressing trailer construction',
  effectSummary: 'Offer this private dressing trailer to one Star for their contract term. Equivalent offers can turn on this benefit.',
  requires: [],
} as const satisfies FacilityBlueprint

export const FACILITY_BLUEPRINTS: readonly FacilityBlueprint[] = [
  DEVELOPMENT_CASTING_ANNEX_BLUEPRINT,
  DEVELOPMENT_CASTING_HALL_BLUEPRINT,
  DEVELOPMENT_OFFICE_2_BLUEPRINT,
  DEVELOPMENT_OFFICE_3_BLUEPRINT,
  CRAFT_ANNEX_BLUEPRINT,
  STAR_DRESSING_TRAILER,
  ...STAGE_BLUEPRINTS,
  POST_BUILDING_BLUEPRINT,
  SCENERY_SHOP_BLUEPRINT,
  BASELINE_DEVELOPMENT_CASTING_BLUEPRINT,
  RESEARCH_LABORATORY_BLUEPRINT,
  ...FACILITY_INSTALLATION_BLUEPRINTS,
  ...RESTORATION_BLUEPRINTS,
]

/** The canonical ledger note for a weekly placed-facility operating charge. */
export const FACILITY_OPEX_LEDGER_NOTE = 'weekly facility operating cost'
// P15B Wave 2 (1357-A §6.3): the two loan ledger notes. Wave 4: the claim payment note prefix.
export const LOAN_PRINCIPAL_LEDGER_NOTE = 'studio loan principal'
export const LOAN_INSTALLMENT_LEDGER_NOTE = 'studio loan installment'
export const CLAIM_PAYMENT_LEDGER_NOTE = 'closure claim payment'

// ── C2a-M2 — SET_TYPES: the closed authored location vocabulary (§9) ─────────
//
// A `BlueprintBeat`'s `requiredSetType` resolves against this list, which is why
// it has to be CLOSED: a beat demanding a location no blueprint can ever satisfy
// is an unrelievable queue reason, and owner law 2 forbids those. The other half
// of that guarantee is `SET_BLUEPRINTS` below — every id here is buildable, and a
// catalog invariant refuses the day one stops being.
//
// ── HOW THE LIST WAS CHOSEN (source-first) ──────────────────────────────────
//
// The 2005 catalog (`docs/c2-planning/03-original-sets-dataset.md` §3.1 — 39 rows
// in nine families) is the SHAPE this follows and deliberately not the content.
// Five of its families are physical (Urban / Suburban / Rural / Tropical /
// Traveling Vehicle) and three are thematic (Sci-Fi / Wild West / War) — a
// taxonomy lane 3 itself flags as internally inconsistent. A location vocabulary
// that mixes "where the camera is" with "what kind of picture this is" cannot
// answer a beat, because a beat asks the first question only.
//
// So every entry below is a PLACE, and the genre association lives where the
// corpus proves it lives: on the SET, as per-genre float weights plus an explicit
// priority genre (`set_definition_schema.csv` TECH-SET-008), never on the type.
// That is also what makes the corpus's two famous inversions representable rather
// than embarrassing — a Wild West Saloon that trains Romance and a Wild West Bank
// that trains Comedy are a place and a number, not a contradiction.
//
// ERA-CLEANLINESS (G15). No entry names a decade, a technology or a genre
// fashion. A city street, a courtroom and a graveyard are the same request in 1920
// and in 2040; a "Starship Bridge" is not.
export const SET_TYPES = Object.freeze([
  // The undressed stage interior every house set is — §9's generic type. It suits
  // any beat passably and none well, which is the whole point of a house set.
  'generic-interior',
  // ── exteriors ──
  'city-street',
  'back-alley',
  'country-field',
  'graveyard',
  'jungle-clearing',
  // ── interiors ──
  'apartment-interior',
  'grand-ballroom',
  'hotel-lobby',
  'police-station',
  'courtroom',
  'old-house-interior',
] as const)

export type KnownSetTypeId = (typeof SET_TYPES)[number]

/**
 * What a player calls each location.
 *
 * Authored beside the vocabulary rather than in a UI file because the same words
 * appear in a set's name, in the package surface's "shot on" line and in a beat's
 * demand — three surfaces that must never disagree about what the place is. These
 * are FILMMAKING words: a player reads "Back Alley", never `back-alley`.
 */
export const SET_TYPE_LABELS: Readonly<Record<KnownSetTypeId, string>> = Object.freeze({
  'generic-interior': 'Standing Interior',
  'city-street': 'City Street',
  'back-alley': 'Back Alley',
  'country-field': 'Country Field',
  graveyard: 'Graveyard',
  'jungle-clearing': 'Jungle Clearing',
  'apartment-interior': 'Apartment Interior',
  'grand-ballroom': 'Grand Ballroom',
  'hotel-lobby': 'Hotel Lobby',
  'police-station': 'Police Station',
  courtroom: 'Courtroom',
  'old-house-interior': 'Old House Interior',
})

// ── C2a-M2 — SET_BLUEPRINTS: what a studio may build a set FROM (§9) ─────────
//
// Authored constants, never persisted — a standing set stores only its
// `blueprintId`, exactly as a placed facility does, so a later catalog correction
// can never rewrite a cost that has already been charged or a quality that has
// already been shot on.
//
// ONE ENTRY PER SET TYPE, and that is a law rather than a coincidence: it is what
// makes the closed vocabulary safe (above). The catalog invariant proves it.
//
// PRICING, from lane 3 and from this repo's own scale. The corpus prices sets at
// $5,000-$99,999 against facilities at $3,000-$77,777 — sets were "the expensive
// half of the lot" (§11), the top set dearer than the top facility. Ours are
// deliberately NOT: a set here is scenery mounted inside a $2,400,000 soundstage
// the studio has already paid for, so the ladder runs $150,000 (the house set) to
// $900,000 (the showpiece street) — 3% to 19% of a typical $4.8M negative, which
// makes a set a repeatable decision rather than a once-a-campaign event.
//
// The corpus's cost↔quality relationship is reproduced honestly, INVERSIONS
// INCLUDED (§3.4: rho ~ +0.76 with real exceptions — a $5,000 Battlefield at
// quality 0, a $99,999 School Library at 55). Old House Interior is dearer in
// quality and cheaper in cash than Police Station on purpose: a good set is not
// simply an expensive one, and a catalog where price is a perfect proxy for
// quality is a catalog with no decisions in it.
//
// `attractiveness` is DATA WIRED TO NOTHING (§9) — C3's prestige lane. It is
// always NEGATIVE, which is the corpus's own finding (§11: -25 to -60 across the
// eight known rows, "roughly an order of magnitude worse than facilities'").

const W = {
  primary: TUNING.SET_GENRE_WEIGHT_PRIMARY,
  strong: TUNING.SET_GENRE_WEIGHT_STRONG,
  neutral: TUNING.SET_GENRE_WEIGHT_NEUTRAL,
  weak: TUNING.SET_GENRE_WEIGHT_WEAK,
} as const

/** One buildable set class. Authored data; never a persisted shape. */
export type SetBlueprint = {
  id: string
  name: string
  setType: KnownSetTypeId
  /** 0..100 — the hidden Quality of every instance built from it, SHOWN by us. */
  quality: number
  capex: number
  buildWeeks: number
  /** Lot-prestige cost of the thing existing. DATA ONLY — wired to nothing (§9). */
  attractiveness: number
  genreWeights: Readonly<Record<Genre, number>>
  priorityGenre: Genre
  /** Declarative unlock gates. EMPTY on every C2a entry: cash is the only live gate. */
  requires: readonly BlueprintRequirement[]
}

function setGenreWeights(weights: Record<Genre, number>): Readonly<Record<Genre, number>> {
  return Object.freeze({ ...weights })
}

export const SET_BLUEPRINTS: readonly SetBlueprint[] = Object.freeze([
  {
    // The blueprint the two endowed house sets already carry. Its id was fixed at
    // M1 so a migrated save and a newly activated studio name the same thing; its
    // quality is HOUSE_SET_QUALITY and its weights are the neutral rung, because
    // the endowment was minted from exactly these numbers and a catalog that
    // disagreed with what is already standing would be a catalog nobody could
    // trust.
    id: 'set-house-generic',
    name: 'House Set',
    setType: 'generic-interior',
    quality: TUNING.HOUSE_SET_QUALITY,
    capex: 150_000,
    buildWeeks: TUNING.SET_BUILD_WEEKS_BAND_LOW,
    attractiveness: -20,
    genreWeights: setGenreWeights({
      comedy: W.neutral,
      drama: W.neutral,
      crime: W.neutral,
      romance: W.neutral,
      horror: W.neutral,
      adventure: W.neutral,
    }),
    priorityGenre: TUNING.HOUSE_SET_PRIORITY_GENRE,
    requires: [],
  },
  {
    id: 'set-city-street',
    name: 'City Street',
    setType: 'city-street',
    quality: 80,
    capex: 900_000,
    buildWeeks: TUNING.SET_BUILD_WEEKS_BAND_HIGH,
    attractiveness: -55,
    genreWeights: setGenreWeights({
      comedy: W.strong,
      drama: W.strong,
      crime: W.primary,
      romance: W.neutral,
      horror: W.neutral,
      adventure: W.strong,
    }),
    priorityGenre: 'crime',
    requires: [],
  },
  {
    id: 'set-back-alley',
    name: 'Back Alley',
    setType: 'back-alley',
    quality: 60,
    capex: 320_000,
    buildWeeks: TUNING.SET_BUILD_WEEKS_BAND_LOW,
    attractiveness: -45,
    genreWeights: setGenreWeights({
      comedy: W.weak,
      drama: W.neutral,
      crime: W.primary,
      romance: W.weak,
      horror: W.strong,
      adventure: W.neutral,
    }),
    priorityGenre: 'crime',
    requires: [],
  },
  {
    id: 'set-country-field',
    name: 'Country Field',
    setType: 'country-field',
    quality: 55,
    capex: 260_000,
    buildWeeks: TUNING.SET_BUILD_WEEKS_BAND_LOW,
    attractiveness: -25,
    genreWeights: setGenreWeights({
      comedy: W.neutral,
      drama: W.primary,
      crime: W.weak,
      romance: W.strong,
      horror: W.weak,
      adventure: W.strong,
    }),
    priorityGenre: 'drama',
    requires: [],
  },
  {
    id: 'set-graveyard',
    name: 'Graveyard',
    setType: 'graveyard',
    quality: 65,
    capex: 380_000,
    buildWeeks: TUNING.SET_BUILD_WEEKS_BAND_MID,
    attractiveness: -50,
    genreWeights: setGenreWeights({
      comedy: W.weak,
      drama: W.neutral,
      crime: W.neutral,
      romance: W.weak,
      horror: W.primary,
      adventure: W.neutral,
    }),
    priorityGenre: 'horror',
    requires: [],
  },
  {
    id: 'set-jungle-clearing',
    name: 'Jungle Clearing',
    setType: 'jungle-clearing',
    quality: 70,
    capex: 620_000,
    buildWeeks: TUNING.SET_BUILD_WEEKS_BAND_MID,
    attractiveness: -35,
    genreWeights: setGenreWeights({
      comedy: W.weak,
      drama: W.neutral,
      crime: W.weak,
      romance: W.weak,
      horror: W.strong,
      adventure: W.primary,
    }),
    priorityGenre: 'adventure',
    requires: [],
  },
  {
    id: 'set-apartment-interior',
    name: 'Apartment Interior',
    setType: 'apartment-interior',
    quality: 60,
    capex: 340_000,
    buildWeeks: TUNING.SET_BUILD_WEEKS_BAND_LOW,
    attractiveness: -20,
    genreWeights: setGenreWeights({
      comedy: W.strong,
      drama: W.primary,
      crime: W.neutral,
      romance: W.strong,
      horror: W.neutral,
      adventure: W.weak,
    }),
    priorityGenre: 'drama',
    requires: [],
  },
  {
    id: 'set-grand-ballroom',
    name: 'Grand Ballroom',
    setType: 'grand-ballroom',
    quality: 85,
    capex: 880_000,
    buildWeeks: TUNING.SET_BUILD_WEEKS_BAND_HIGH,
    attractiveness: -30,
    genreWeights: setGenreWeights({
      comedy: W.strong,
      drama: W.strong,
      crime: W.neutral,
      romance: W.primary,
      horror: W.weak,
      adventure: W.weak,
    }),
    priorityGenre: 'romance',
    requires: [],
  },
  {
    id: 'set-hotel-lobby',
    name: 'Hotel Lobby',
    setType: 'hotel-lobby',
    quality: 72,
    capex: 560_000,
    buildWeeks: TUNING.SET_BUILD_WEEKS_BAND_MID,
    attractiveness: -30,
    genreWeights: setGenreWeights({
      comedy: W.primary,
      drama: W.neutral,
      crime: W.strong,
      romance: W.strong,
      horror: W.weak,
      adventure: W.weak,
    }),
    priorityGenre: 'comedy',
    requires: [],
  },
  {
    id: 'set-police-station',
    name: 'Police Station',
    setType: 'police-station',
    quality: 62,
    capex: 400_000,
    buildWeeks: TUNING.SET_BUILD_WEEKS_BAND_MID,
    attractiveness: -40,
    genreWeights: setGenreWeights({
      comedy: W.neutral,
      drama: W.strong,
      crime: W.primary,
      romance: W.weak,
      horror: W.weak,
      adventure: W.weak,
    }),
    priorityGenre: 'crime',
    requires: [],
  },
  {
    id: 'set-courtroom',
    name: 'Courtroom',
    setType: 'courtroom',
    quality: 75,
    capex: 520_000,
    buildWeeks: TUNING.SET_BUILD_WEEKS_BAND_MID,
    attractiveness: -25,
    genreWeights: setGenreWeights({
      comedy: W.neutral,
      drama: W.primary,
      crime: W.strong,
      romance: W.weak,
      horror: W.weak,
      adventure: W.weak,
    }),
    priorityGenre: 'drama',
    requires: [],
  },
  {
    // THE AUTHORED INVERSION (see the note above): better than the Police Station
    // and cheaper than it. A rotting staircase and a landing is a small build that
    // photographs beautifully.
    id: 'set-old-house-interior',
    name: 'Old House Interior',
    setType: 'old-house-interior',
    quality: 68,
    capex: 300_000,
    buildWeeks: TUNING.SET_BUILD_WEEKS_BAND_MID,
    attractiveness: -45,
    genreWeights: setGenreWeights({
      comedy: W.weak,
      drama: W.neutral,
      crime: W.neutral,
      romance: W.weak,
      horror: W.primary,
      adventure: W.weak,
    }),
    priorityGenre: 'horror',
    requires: [],
  },
] as const satisfies readonly SetBlueprint[])

/** The set blueprint with this id, or null. */
export function setBlueprintById(blueprintId: string): SetBlueprint | null {
  for (const blueprint of SET_BLUEPRINTS) {
    if (blueprint.id === blueprintId) return blueprint
  }
  return null
}

// ── C1-M3a Move & Demolish V1 ────────────────────────────────────────────────
/**
 * What relocating one placed facility costs. ZERO in V1: moving a building is a
 * planning decision, and charging for it before there is any reason to would be
 * a number invented to look like economy.
 *
 * It exists as a named constant, is charged through the ordinary cash path, and
 * is invariant-checked, so introducing a real relocation fee later is a one-line
 * tuning change rather than a new code path — and the path is already proven by
 * the tests that run with it set to zero.
 */
export const FACILITY_MOVE_COST = 0

/**
 * The fraction of a facility's ORIGINAL capital cost returned when it is
 * demolished. Reasonable depreciation: half.
 *
 * Deliberately FLAT in V1. An age curve (newer buildings recover more) is future
 * tuning, not law — the law is that it is strictly less than 1, which is what
 * makes build-then-demolish always a net loss and refund farming impossible. The
 * invariant enforces that bound so no future tuning can quietly break it.
 *
 * The same fraction applies to a site demolished mid-construction. The studio
 * committed the whole capital sum at the moment it broke ground; a half-built
 * building is not worth more than a finished one, and a second fraction would be
 * a second number to justify with nothing to justify it.
 */
export const FACILITY_DEMOLITION_REFUND_FRACTION = 0.5

// ── C1-M4 facility effects ───────────────────────────────────────────────────
/**
 * How many EST points an operational Development Office adds to a screenplay's
 * FIRST DRAFT, by tier. The original's office tier capped what a script could
 * become; ours raises it, in the same currency the player already reads.
 *
 * Applied inside the existing 0..100 clamp, to BOTH the hidden actual strength
 * and the visible perceived one — an office that moved only the estimate would be
 * changing the player's information, not the studio's work, which is a lie
 * dressed as a feature.
 *
 * Only the HIGHEST operational tier counts, and tier III requires tier II, so a
 * fully built studio gets +9 and never +13. Two of the same tier do not stack —
 * see `developmentOfficeEstUplift`.
 *
 * Scale check: the EST bands are Fragile/Workable/Promising/Strong at 45/60/75.
 * +4 is clearly visible at the .1 precision the player sees and rarely changes a
 * band by itself; +9 can carry a script across one. That is deliberately a
 * meaningful nudge rather than a re-roll of the writer's contribution.
 */
export const SCRIPT_DEVELOPMENT_OFFICE_TIER_2_EST_UPLIFT = 4
export const SCRIPT_DEVELOPMENT_OFFICE_TIER_3_EST_UPLIFT = 9

/**
 * The share of a one-film freelancer fee an operational Craft Services Annex
 * saves. Craft services is what a studio provides so that hired crew do not have
 * to price it in.
 *
 * Applied as the last factor before the ONE existing rounding in `freelancerFee`,
 * so a discounted fee rounds exactly once and the no-facility path multiplies by
 * exactly 1.0 — a bit-exact no-op. It does NOT stack: a second annex saves
 * nothing, which the catalog says out loud.
 *
 * Historical films are priced from their ledger rows, so a discount never
 * retroactively changes what a past film cost.
 */
export const FREELANCER_FEE_CRAFT_ANNEX_DISCOUNT = 0.15

/** The canonical ledger note for a demolition refund credit. */
export const FACILITY_DEMOLITION_LEDGER_NOTE = 'facility demolition refund'

// ── §5.1 cast weighting ──────────────────────────────────────────────────────
export const CAST_WEIGHT: Record<CastSlot, number> = { lead: 1.0, antagonist: 0.6, support: 0.35 }

// ── Casting Sessions V1 ──────────────────────────────────────────────────────────
// Named constants keep the frozen audition law inspectable without adding a cash
// tuning surface. V1 is one week, one shared facility slot, and no fee.
export const CASTING_CANDIDATES_PER_ROLE = 2
export const CASTING_MIN_UNIQUE_CANDIDATES = 3
export const CASTING_SESSION_WEEKS = 1
export const CASTING_OBSERVATION_SIGMA = 3
export const CASTING_RESULT_HALF_WIDTH = 6

// ── §5.2 expressive contribution weighting ───────────────────────────────────
// Axis-specific, NOT whole-vector negation. Antagonistic contrast reverses
// relational warmth; it does not reverse tone or kinetics.
export const SLOT_TRANSFORM: Record<CastSlot, Expression> = {
  lead: { intimacy: 1, tonalWeight: 1, kineticEnergy: 1 },
  antagonist: { intimacy: -1, tonalWeight: 1, kineticEnergy: 1 },
  support: { intimacy: 1, tonalWeight: 1, kineticEnergy: 1 },
}

// Contributor set for the centroid: writer, director, cast slots, shape.
export const ROLE_WEIGHT = {
  writer: 1.0,
  director: 1.6,
  lead: 1.4,
  antagonist: 0.8,
  support: 0.5,
  shape: 1.2,
} as const

// ── §5.3 cultural-force tuning vectors ───────────────────────────────────────
// Canonical accumulation order, shared with world generation. Save/load may
// reorder record keys; floating-point arithmetic must retain this sequence.
export const FORCE_ORDER: readonly CulturalForce[] = [
  'escapism',
  'patriotism',
  'realism',
  'darkness',
  'optimism',
  'spectacle',
] as const

export const FORCE_VECTORS: Record<CulturalForce, Expression> = {
  escapism: { intimacy: 0.2, tonalWeight: -0.6, kineticEnergy: 0.4 },
  patriotism: { intimacy: 0.1, tonalWeight: 0.5, kineticEnergy: 0.4 },
  realism: { intimacy: 0.5, tonalWeight: 0.4, kineticEnergy: -0.4 },
  darkness: { intimacy: -0.3, tonalWeight: 0.8, kineticEnergy: 0.0 },
  optimism: { intimacy: 0.6, tonalWeight: -0.4, kineticEnergy: 0.1 },
  spectacle: { intimacy: -0.4, tonalWeight: 0.1, kineticEnergy: 0.9 },
}

// ── §6 standing ──────────────────────────────────────────────────────────────
export const INITIAL_STANDING: Standing = {
  audienceAwareness: 40,
  industryPrestige: 40,
  commercialConfidence: 50,
}

// ── §9 world generation config ───────────────────────────────────────────────
export const WORLD_CONFIG = {
  talentCount: 60,
  conceptCount: 30,
  marketValueRange: [20_000_000, 80_000_000] as [number, number],
} as const

/**
 * B11 — every film concept gets exactly these three cast slots, in this order.
 *
 * Hoisted here from `worldgen.ts` at C2a-M3 (same members, same order, so every
 * generated world is byte-identical) because the screenplay mint has to build its
 * `roleRequirements` in the SAME fixed order: the draw order IS the values, and
 * two copies of a "fixed order" is how a fixed order stops being one.
 */
export const SLOT_ORDER: readonly CastSlot[] = ['lead', 'antagonist', 'support'] as const

/**
 * THE DISTRIBUTIONS A FILM CONCEPT IS DRAWN FROM (§9, B8, B11).
 *
 * Hoisted out of `worldgen.ts` at C2a-M3 at their exact shipped values — the
 * generated worlds are byte-identical — because a MINTED original screenplay must
 * draw its latents from *the same distribution the world's own premises came
 * from* (charter §3.5). Two copies of "mean 60, sd 15, floor 20, ceiling 95"
 * could drift apart in a later tuning pass and nobody would notice until an
 * original screenplay was quietly a different kind of thing from a pool one.
 * One table, two readers, and a test asserts both read it.
 */
export const CONCEPT_DISTRIBUTIONS = {
  /** The hidden latent: 60% of C1's assessed strength, 100% of M3's. */
  baselineStrength: { mean: 60, sd: 15, min: 20, max: 95 },
  originalityRaw: { mean: 55, sd: 20, min: 5, max: 100 },
  /**
   * The funding-demand anchor. A minted concept never DRAWS this — it derives it
   * from its own strength (charter §3.5, lane 14 §8.9), and these are the
   * parameters that derivation maps onto.
   */
  baseNegativeCost: { mean: 4_500_000, sd: 1_500_000, min: 2_000_000, max: 9_000_000 },
  /** Per-slot persona target axes, uniform over this interval. */
  roleTargetAxis: { min: -1, max: 1 },
  roleTolerance: { min: 0.8, max: 1.8 },
} as const

// ═══════════════════════════════════════════════════════════════════════════════
// D-9 Multi-Discipline Talent — named tables (large, non-scalar; kept as their own
// exports beside CAST_WEIGHT/FORCE_VECTORS per the contract's table pattern).
// Every table is declared in a FIXED field order so Object.keys iteration and
// stableStringify are stable (D-9.16).
// ═══════════════════════════════════════════════════════════════════════════════

// D-9.1 — the six skill keys per discipline, in the exact D-9.1 order. Drives
// every deterministic draw, weighted mean, and Record insertion order.
export const SKILL_ORDER = {
  acting: [
    'actingTechnique',
    'emotionalRange',
    'dialogueDelivery',
    'comicTiming',
    'physicalPerformance',
    'screenPresence',
  ],
  writing: [
    'storyStructure',
    'characterDevelopment',
    'dialogue',
    'originality',
    'narrativePacing',
    'rewriting',
  ],
  directing: [
    'visualStorytelling',
    'performanceDirection',
    'toneControl',
    'directingPacing',
    'productionManagement',
    'adaptability',
  ],
  craft: [
    'cinematography',
    'editing',
    'productionDesign',
    'soundAndMusic',
    'effectsExecution',
    'technicalCoordination',
  ],
  research: ['scientificMethod', 'acoustics', 'instrumentation', 'experimentation', 'engineering', 'documentation'],
} as const satisfies Record<Discipline, readonly string[]>

// Fixed discipline iteration order (D-9.16): acting → writing → directing → craft.
export const DISCIPLINE_ORDER: readonly FilmDiscipline[] = [
  'acting',
  'writing',
  'directing',
  'craft',
] as const

// P13 person profile order. The four-discipline order above remains the frozen
// film generation/development order and must not consume new research RNG draws.
export const PERSON_DISCIPLINE_ORDER: readonly Discipline[] = [...DISCIPLINE_ORDER, 'research']

// S1-A candidate tuning: payroll is independent of assignment and film fame.
export const SCIENTIST_WEEKLY_SALARY = 2_000
export const SCIENTIST_ANNUAL_SALARY = SCIENTIST_WEEKLY_SALARY * 52

// Fixed genre iteration order (matches worldgen's GENRE_ORDER; drives the 24
// (discipline,genre) genre-experience records so their key order is stable).
export const GENRE_ORDER: readonly Genre[] = [
  'comedy',
  'drama',
  'crime',
  'romance',
  'horror',
  'adventure',
] as const

// role → primary discipline mapping (D-9.13 step 1).
export const ROLE_TO_DISCIPLINE = {
  writer: 'writing',
  director: 'directing',
  actor: 'acting',
  craft: 'craft',
  scientist: 'research',
} as const satisfies Record<CreativeRole, Discipline>

// ═══════════════════════════════════════════════════════════════════════════════
// RULING B (2026-07-26) — multi-hyphenate generation mixture (D-9.13 step 4 retune)
// ═══════════════════════════════════════════════════════════════════════════════
// The old single "secondary at μ = primary−(8..22)" scheme almost never cleared the
// (unchanged) roleOVR weakness/breadth penalties, so genuine multi-hyphenates were
// effectively absent. This replaces it with an ARCHETYPE MIXTURE that generates
// genuinely strong, broad SECONDARY SKILLS (never an OVR-formula bonus — the SAME
// roleOVR applies to every discipline). The PRIMARY distribution is untouched (only
// non-primary disciplines are enriched), so M0A/D-6 calibration (role-partitioned,
// primary-only) does not move. Frequencies calibrated (in-process sample) to:
//   ~11% of talent have ≥1 non-primary discipline with roleOVR ≥ 60,
//   ~4% ≥70, ~0.6% ≥80, two secondaries ≥60 rare, three ≥60 very rare,
// with NO material increase in 90+/95+/99 counts (secondaries top out well below).

// GEN_ARCHETYPE_MIX — the five archetypes' frequencies (sum = 1, checked below).
// Walked once per talent from the 'talent-secondary' substream (the FIRST draw).
//   ordinary    — strong primary, all three secondaries weak (the majority).
//   adjacent    — ONE usable ADJACENT secondary (an adjacent creative).
//   prospect    — ONE usable, stronger secondary (a genuine multi-hyphenate prospect,
//                 possibly low fame/unproven — fame is an independent stream).
//   established — TWO usable secondaries (a rare established multi-hyphenate).
//   triple      — THREE usable secondaries (a very-rare triple-threat).
export const GEN_ARCHETYPE_MIX = {
  ordinary: 0.72,
  adjacent: 0.175,
  prospect: 0.065,
  established: 0.03,
  triple: 0.01,
} as const

// GEN_SECONDARY_BANDS — per-archetype usable-secondary skill CENTER band. The
// center μ_sec = clamp(c + corr·(μ_primary − 60) + N(0, sd), floor, cap). `corr` is
// a MODEST positive tendency (stronger primaries lean to stronger secondaries), NOT
// a rule. Centers/caps are tuned so most usable secondaries land in the 60–69
// "Limited-or-developing" OVR band, with a thin 70+ tail and a very thin 80+ tail,
// and never a 90+ (caps ≤ 81). Persona/temperament plays NO part here.
export const GEN_SECONDARY_BANDS = {
  adjacent: { c: 66, corr: 0.28, sd: 5.5, floor: 52, cap: 79 },
  prospect: { c: 69, corr: 0.26, sd: 5.0, floor: 58, cap: 80 },
  established: { c: 69, corr: 0.28, sd: 4.5, floor: 60, cap: 81 },
  triple: { c: 67, corr: 0.26, sd: 4.5, floor: 56, cap: 80 },
} as const satisfies Record<
  string,
  { c: number; corr: number; sd: number; floor: number; cap: number }
>

// GEN_ADJACENCY — modest discipline adjacency correlations (tendencies, not rules)
// used to WEIGHT which non-primary discipline(s) become the usable secondary. Read
// as GEN_ADJACENCY[primary][candidate]. Writing↔Directing strongest; Acting↔Directing
// moderate; Acting↔Writing moderate/weak; Craft↔Directing moderate; Craft↔Acting weak.
// (Not every writer is a director — a positive weight is only a lean, and only the
// selected archetype grants a usable secondary at all.)
export const GEN_ADJACENCY: Record<Discipline, Partial<Record<Discipline, number>>> = {
  writing: { acting: 0.5, directing: 1.0, craft: 0.2 },
  directing: { acting: 0.6, writing: 1.0, craft: 0.5 },
  acting: { writing: 0.5, directing: 0.6, craft: 0.2 },
  craft: { acting: 0.2, writing: 0.2, directing: 0.5 },
  research: { craft: 1 },
}

// ── D-9.2 OVR core-weights (6-vectors in SKILL_ORDER, Σ = 1 per discipline) ────
export const OVR_WEIGHTS = {
  // acting: presence + emotionalRange lead; comicTiming softest.
  acting: [0.18, 0.2, 0.16, 0.1, 0.14, 0.22],
  // writing: structure + character lead; rewriting softest.
  writing: [0.2, 0.2, 0.16, 0.14, 0.17, 0.13],
  // directing: performanceDirection + visualStorytelling lead.
  directing: [0.2, 0.2, 0.18, 0.14, 0.15, 0.13],
  // craft: balanced (inert headless — D-4/OQ-6).
  craft: [0.17, 0.17, 0.17, 0.17, 0.16, 0.16],
  research: [0.2, 0.2, 0.15, 0.2, 0.15, 0.1],
} as const satisfies Record<Discipline, readonly number[]>

// ── D-9.3 base per-genre skill profiles (unnormalized 6-vectors in SKILL_ORDER) ─
// Normalized at use in projectSkillWeights. Weights need not sum to 1.
export const GENRE_SKILL_WEIGHTS = {
  acting: {
    // [actingTechnique, emotionalRange, dialogueDelivery, comicTiming, physicalPerformance, screenPresence]
    comedy: [1.0, 0.8, 1.2, 2.0, 0.7, 1.1],
    drama: [1.2, 2.0, 1.4, 0.4, 0.6, 1.2],
    crime: [1.3, 1.2, 1.1, 0.4, 1.0, 1.4],
    romance: [1.0, 1.8, 1.3, 0.8, 0.6, 1.3],
    horror: [1.1, 1.3, 0.7, 0.3, 1.6, 1.2],
    adventure: [1.0, 0.8, 0.8, 0.6, 1.9, 1.4],
  },
  writing: {
    // [storyStructure, characterDevelopment, dialogue, originality, narrativePacing, rewriting]
    comedy: [1.0, 1.1, 1.9, 1.3, 1.4, 1.0],
    drama: [1.4, 1.9, 1.4, 1.1, 1.0, 1.1],
    crime: [1.8, 1.2, 1.1, 1.2, 1.5, 1.1],
    romance: [1.1, 1.8, 1.5, 1.0, 1.1, 1.0],
    horror: [1.3, 1.0, 0.8, 1.4, 1.8, 1.1],
    adventure: [1.7, 1.0, 0.9, 1.3, 1.5, 1.0],
  },
  directing: {
    // [visualStorytelling, performanceDirection, toneControl, directingPacing, productionManagement, adaptability]
    comedy: [1.0, 1.5, 1.3, 1.8, 0.9, 1.1],
    drama: [1.2, 1.9, 1.5, 1.0, 0.9, 1.0],
    crime: [1.4, 1.3, 1.7, 1.3, 1.0, 1.0],
    romance: [1.1, 1.8, 1.5, 1.0, 0.9, 1.0],
    horror: [1.5, 1.2, 1.8, 1.4, 0.9, 1.1],
    adventure: [1.7, 1.0, 1.1, 1.3, 1.5, 1.3],
  },
  craft: {
    // Uniform 1.0 (CRAFT_GENRE_UNIFORM), effectsExecution → 1.6 for horror/adventure.
    // [cinematography, editing, productionDesign, soundAndMusic, effectsExecution, technicalCoordination]
    comedy: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
    drama: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
    crime: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
    romance: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
    horror: [1.0, 1.0, 1.0, 1.0, 1.6, 1.0],
    adventure: [1.0, 1.0, 1.0, 1.0, 1.6, 1.0],
  },
  // Research has no genre specialization; this neutral vector keeps person
  // inspection exhaustive without granting film capability or genre experience.
  research: {
    comedy: [1, 1, 1, 1, 1, 1], drama: [1, 1, 1, 1, 1, 1],
    crime: [1, 1, 1, 1, 1, 1], romance: [1, 1, 1, 1, 1, 1],
    horror: [1, 1, 1, 1, 1, 1], adventure: [1, 1, 1, 1, 1, 1],
  },
} as const satisfies Record<Discipline, Record<Genre, readonly number[]>>

// ── D-9.3 shape → skill nudges (multipliers on the named skill; absent = 1.0) ──
// Keyed by FilmShape slot value. Each entry maps a skill name → multiplier.
export const SHAPE_SKILL_MODS: Record<string, Record<string, number>> = {
  // opening
  immediateAction: { physicalPerformance: 1.25, directingPacing: 1.2, narrativePacing: 1.2 },
  slowSetup: { emotionalRange: 1.15, characterDevelopment: 1.2, toneControl: 1.15 },
  mysteryHook: { storyStructure: 1.2, visualStorytelling: 1.15 },
  // midpoint
  reversal: { storyStructure: 1.2, rewriting: 1.15 },
  escalation: { physicalPerformance: 1.15, directingPacing: 1.15 },
  revelation: { emotionalRange: 1.15, performanceDirection: 1.15 },
  // ending
  triumph: { physicalPerformance: 1.1, narrativePacing: 1.1 },
  bittersweet: { emotionalRange: 1.2, toneControl: 1.2, characterDevelopment: 1.15 },
  tragic: { emotionalRange: 1.2, toneControl: 1.2, characterDevelopment: 1.15 },
  ambiguous: { toneControl: 1.2, originality: 1.15 },
}

// ── D-9.3 promise → skill nudges (keyed by a signal name; see projectSkillWeights)
export const PROMISE_SKILL_MODS = {
  seriousTone: { emotionalRange: 1.15, toneControl: 1.15, characterDevelopment: 1.1 }, // tMid ≥ +0.4
  lightTone: { comicTiming: 1.2, dialogue: 1.1 }, // tMid ≤ −0.4
  kinetic: { physicalPerformance: 1.2, visualStorytelling: 1.15, directingPacing: 1.15 }, // kMid ≥ +0.4
  intimate: { emotionalRange: 1.1, dialogueDelivery: 1.1, performanceDirection: 1.1 }, // iMid ≥ +0.4
  specific: { toneControl: 1.1, storyStructure: 1.05 }, // specificity ≥ 0.5
} as const satisfies Record<string, Record<string, number>>

// The promise-signal thresholds (D-9.3) — named so they are not inlined.
export const PROMISE_MOD_THRESHOLDS = {
  tonalSerious: 0.4,
  tonalLight: -0.4,
  kinetic: 0.4,
  intimate: 0.4,
  specific: 0.5,
} as const

// ── D-9.3 cast slot → skill nudges (actors only; absent = 1.0) ─────────────────
export const SLOT_SKILL_MODS: Record<CastSlot, Record<string, number>> = {
  lead: { emotionalRange: 1.2, screenPresence: 1.2 },
  antagonist: { screenPresence: 1.3, physicalPerformance: 1.1, emotionalRange: 0.9 },
  support: {}, // flat 1.0 — generalist
}

// ── D-9.8 temperament display bands (thresholds ascending; 5 words per axis) ───
// Buckets: ≤ −0.6 | (−0.6,−0.2] | (−0.2,+0.2] | (+0.2,+0.6] | > +0.6.
export const TEMPER_BANDS = {
  thresholds: [-0.6, -0.2, 0.2, 0.6] as const, // four cut points → five bands
  warmth: ['Cold', 'Reserved', 'Even', 'Warm', 'Radiant'] as const,
  gravity: ['Playful', 'Light', 'Balanced', 'Serious', 'Grave'] as const,
  physicality: ['Still', 'Subtle', 'Measured', 'Kinetic', 'Explosive'] as const,
} as const

// ── D-9.10 potential tier thresholds (upside = estOVR − currentOVR) ────────────
// tierOf(upside): < 3 Limited · 3–8 Steady · 9–15 Promising · 16–24 High Upside · ≥25 Exceptional.
export const POTENTIAL_TIER_THRESHOLDS = {
  steady: 3,
  promising: 9,
  highUpside: 16,
  exceptionalUpside: 25,
} as const

// ── D-9.14 authored budget tier costs + ceiling-OVR bands (per PotentialTier) ──
export const AUTHORED_TIER_COST = {
  Limited: 5,
  Steady: 12,
  Promising: 22,
  HighUpside: 32,
  ExceptionalUpside: 40,
  GenerationalUpside: 45,
} as const satisfies Record<PotentialTier, number>

// The ceiling-OVR band drawn per tier (the range shown to the player). Authored
// only; worldgen never uses these (its ceilings come from headroom, D-9.13).
export const AUTHORED_TIER_RANGE = {
  Limited: [40, 55],
  Steady: [55, 68],
  Promising: [68, 82],
  HighUpside: [82, 91],
  ExceptionalUpside: [91, 96],
  GenerationalUpside: [96, 99],
} as const satisfies Record<PotentialTier, readonly [number, number]>

// Authored talent's starting primary-discipline skill center (D-9.14, keeps the
// spirit of AUTHORED_START_SKILL = 35).
export const AUTHORED_START_OVR = 35

// ═══════════════════════════════════════════════════════════════════════════════
// D-11.C — Balanced Creator archetype presets (cycle 3)
// ═══════════════════════════════════════════════════════════════════════════════
// The profession-shaped BASELINE profile before the player spends the 40 specialization
// points. `primarySkills` are 6 absolute values in SKILL_ORDER for the primary discipline,
// tuned (validated with the authoritative roleOVR, NOT a creator formula — see the
// creator-baseline calibration study) so the pre-specialization primary OVR lands ≈ 38–45
// for focused prospects (High-Upside intentionally lower current OVR; Polished near the top).
// Archetypes distribute the six skills DIFFERENTLY so same-OVR people feel distinct.
// `secondaryBaseline` sets all non-primary skills (secondary OVR ≈ 15–28; ≥ the floor).
// A multi-hyphenate raises ONE adjacent secondary via `secondaryBoost`. `genreBaseline` is
// a small primary-discipline genre-experience start. Presets set ONLY authoritative values.
// PERCENTILE-CALIBRATED (owner amendment 2026-07-27): baselines tuned so a focused
// prospect lands ≈ 30–50th percentile pre-spec and ≈ 40–60th post-spec within the
// working-age/signable/matching-profession population (median primary OVR ≈ 43). Raw OVR
// is a consequence of the percentile target, not the target itself. See the calibration
// study (run-creator-baseline-study.ts). ONLY these baselines were tuned — never the
// global roleOVR / generated distribution / development / D-6 / market rules.
export const BALANCED_ARCHETYPES: readonly ArchetypePreset[] = [
  // ── Acting ──
  { id: 'balancedActingProspect', label: 'Balanced Acting Prospect', appliesTo: 'acting',
    primarySkills: [56, 56, 56, 56, 56, 56], secondaryBaseline: 42, genreBaseline: { drama: 15 },
    defaultPotentialTier: 'Steady', defaultWorkEthic: 60, fame: 8 },
  { id: 'comedyProspect', label: 'Comedy Prospect', appliesTo: 'acting',
    primarySkills: [54, 49, 60, 66, 53, 57], secondaryBaseline: 42, genreBaseline: { comedy: 30, drama: 12 },
    defaultPotentialTier: 'Promising', defaultWorkEthic: 60, fame: 10 },
  { id: 'dramaticProspect', label: 'Dramatic Prospect', appliesTo: 'acting',
    primarySkills: [58, 64, 57, 45, 52, 59], secondaryBaseline: 42, genreBaseline: { drama: 30, romance: 12 },
    defaultPotentialTier: 'Promising', defaultWorkEthic: 62, fame: 9 },
  { id: 'physicalPerformer', label: 'Physical Performer', appliesTo: 'acting',
    primarySkills: [55, 49, 51, 51, 69, 60], secondaryBaseline: 42, genreBaseline: { adventure: 25, crime: 12 },
    defaultPotentialTier: 'Steady', defaultWorkEthic: 58, fame: 9 },
  // ── Writing ──
  { id: 'balancedWritingProspect', label: 'Balanced Writing Prospect', appliesTo: 'writing',
    primarySkills: [56, 56, 56, 56, 56, 56], secondaryBaseline: 42, genreBaseline: { drama: 15 },
    defaultPotentialTier: 'Steady', defaultWorkEthic: 62, fame: 5 },
  { id: 'dialogueSpecialist', label: 'Dialogue Specialist', appliesTo: 'writing',
    primarySkills: [52, 54, 68, 54, 53, 55], secondaryBaseline: 42, genreBaseline: { comedy: 22, drama: 15 },
    defaultPotentialTier: 'Promising', defaultWorkEthic: 62, fame: 5 },
  { id: 'storyArchitect', label: 'Story Architect', appliesTo: 'writing',
    primarySkills: [68, 54, 52, 55, 55, 53], secondaryBaseline: 42, genreBaseline: { crime: 22, drama: 12 },
    defaultPotentialTier: 'Promising', defaultWorkEthic: 64, fame: 5 },
  { id: 'originalVoice', label: 'Original Voice', appliesTo: 'writing',
    primarySkills: [53, 53, 55, 68, 53, 52], secondaryBaseline: 42, genreBaseline: { horror: 20 },
    defaultPotentialTier: 'Promising', defaultWorkEthic: 60, fame: 6 },
  // ── Directing ──
  { id: 'balancedDirectingProspect', label: 'Balanced Directing Prospect', appliesTo: 'directing',
    primarySkills: [56, 56, 56, 56, 56, 56], secondaryBaseline: 42, genreBaseline: { drama: 15 },
    defaultPotentialTier: 'Steady', defaultWorkEthic: 62, fame: 6 },
  { id: 'visualDirector', label: 'Visual Director', appliesTo: 'directing',
    primarySkills: [68, 51, 55, 55, 54, 53], secondaryBaseline: 42, genreBaseline: { adventure: 22 },
    defaultPotentialTier: 'Promising', defaultWorkEthic: 62, fame: 7 },
  { id: 'performanceDirector', label: 'Performance Director', appliesTo: 'directing',
    primarySkills: [53, 68, 56, 52, 53, 55], secondaryBaseline: 42, genreBaseline: { drama: 22 },
    defaultPotentialTier: 'Promising', defaultWorkEthic: 63, fame: 7 },
  // ── Craft ──
  { id: 'balancedCraftProspect', label: 'Balanced Craft Prospect', appliesTo: 'craft',
    primarySkills: [56, 56, 56, 56, 56, 56], secondaryBaseline: 42, genreBaseline: { drama: 15 },
    defaultPotentialTier: 'Steady', defaultWorkEthic: 60, fame: 4 },
  { id: 'cinematographyProspect', label: 'Cinematography Prospect', appliesTo: 'craft',
    primarySkills: [68, 53, 55, 52, 52, 55], secondaryBaseline: 42, genreBaseline: { adventure: 18 },
    defaultPotentialTier: 'Promising', defaultWorkEthic: 60, fame: 4 },
  { id: 'effectsSpecialist', label: 'Effects Specialist', appliesTo: 'craft',
    primarySkills: [52, 52, 53, 53, 68, 55], secondaryBaseline: 42, genreBaseline: { horror: 20, adventure: 15 },
    defaultPotentialTier: 'Promising', defaultWorkEthic: 60, fame: 4 },
  // ── Career path (any profession) ──
  // D-11.D: labelled "Raw Prospect" (a low-current-ability STARTING SKILL PROFILE), not
  // "High-Upside" — the upside now lives solely in the separate Career Potential control
  // (defaultPotentialTier 'HighUpside'), so the two creator dropdowns stop duplicating "upside".
  { id: 'highUpsideProspect', label: 'Raw Prospect', appliesTo: 'any',
    primarySkills: [52, 52, 52, 52, 52, 52], secondaryBaseline: 38, genreBaseline: {},
    defaultPotentialTier: 'HighUpside', defaultWorkEthic: 85, fame: 4 },
  { id: 'polishedLowCeiling', label: 'Polished Low-Ceiling Professional', appliesTo: 'any',
    primarySkills: [60, 60, 60, 60, 60, 60], secondaryBaseline: 44, genreBaseline: { drama: 18 },
    defaultPotentialTier: 'Limited', defaultWorkEthic: 55, fame: 12 },
  { id: 'multiHyphenateProspect', label: 'Multi-Hyphenate Prospect', appliesTo: 'any',
    primarySkills: [54, 54, 54, 54, 54, 54], secondaryBaseline: 42,
    secondaryBoost: { role: 'director', skills: [52, 52, 52, 52, 52, 52] }, genreBaseline: {},
    defaultPotentialTier: 'Promising', defaultWorkEthic: 68, fame: 6 },
] as const satisfies readonly ArchetypePreset[]
