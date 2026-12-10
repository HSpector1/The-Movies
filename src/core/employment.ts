import { TRAINING_WEEKS } from './actorTraining.js'
import { isBuilderWorking } from './constructionBuilders.js'
import { isStudioSupportStaff } from './staffJobs.js'
import { buyerScriptDevelopment, buyerScriptConcepts } from './continuedScripts.js'
import { productionCompanyTalentIds } from './productionPeople.js'
import { reservedCameoTalentIds } from './cameo.js'
import { uniqueIdentity, initializeHollywood, industryBusyTalentIds, rivalEmployment } from './hollywood.js'
import { buyerContinuedProductions, buyerOperatedProductions } from './continuedWork.js'
import { terminalWeekOf } from './operatingState.js'
import { campaignHasFounded, campaignRecordsFounding, ENGAGED_FOUNDING_REFUSAL, recordFoundingFund, recordsFoundingFund, SECOND_FOUNDING_REFUSAL } from './foundingFunding.js'
// ── D-11 Studio Employment, Contracts, Roster, Freelancer Market ──────────────
// A PURE module (like talentSummary/filmPackage): no React/DOM/async/IO, no time,
// no unseeded entropy. It derives employment status, prices deterministic contract
// offers, rotates the deterministic freelancer/hiring markets, opens the founding
// draft, and computes payroll/termination — all from state + the derived 'hiring'
// stream (never state.rngState). See docs/rev4-open-questions.md D-11.
//
// COMPATIBILITY (D-11.0): the employment system is ENGAGED only when the studio has
// entered it (founding open OR any contract exists). The headless M0A corpus never
// engages it, so it stays byte-identical; standing.ts is untouched.

import { clamp } from './math.js'
import { stream } from './rng.js'
import { activeScriptWriterAssignments } from './scriptDevelopment.js'
import { SCIENTIST_ANNUAL_SALARY, TUNING } from './tuning.js'
import { freelancerFeeMultiplier } from './facilityEffects.js'
import { contractEndRefusal, lifecycleStatus, missedCareerWindow, retirementRecordFor, withdrawnPersonIds } from './careerLifecycle.js'
import { tvEngagedTalentIds, reservedTvReturnActors } from './tvReaders.js'
import type {
  GameStateV3,
  Contract,
  CreativeRole,
  EmploymentStatus,
  FilmConcept,
  GameState,
  Production,
  Talent,
} from './types.js'
import { generateIndustryTalent, salaryCurve } from './worldgen.js'
import { withTalentProvenance } from './aging.js'

type CashState = Pick<GameStateV3, 'studio'>
type EmploymentState = Pick<GameStateV3, 'founding' | 'contracts'>

const iround = (x: number): number => Math.round(x)

// The fixed founding-draft role order (determinism: applicant ids appended here).
const DRAFT_ROLES: readonly { role: CreativeRole; count: keyof typeof TUNING }[] = [
  { role: 'actor', count: 'HIRING_DRAFT_ACTORS' },
  { role: 'director', count: 'HIRING_DRAFT_DIRECTORS' },
  { role: 'writer', count: 'HIRING_DRAFT_WRITERS' },
  { role: 'craft', count: 'HIRING_DRAFT_CRAFT' },
] as const

// Required starting-roster minimums, by primary role (D-11.2).
export const FOUNDING_MINIMUMS: Record<CreativeRole, number> = {
  actor: TUNING.HIRING_MIN_ACTORS,
  director: TUNING.HIRING_MIN_DIRECTORS,
  writer: TUNING.HIRING_MIN_WRITERS,
  craft: TUNING.HIRING_MIN_CRAFT,
  scientist: 0,
}

// ── engagement gate (D-11.0) ─────────────────────────────────────────────────
// The employment system is engaged iff a founding draft is open OR any contract
// exists. Derived from real state — NOT a §11 SimulationFlags object.
export function employmentEngaged(state: EmploymentState): boolean {
  return state.founding !== null || state.contracts.length > 0
}

// ── D-12 economy gate (D-12.21, corrected by D-17A/R2) ───────────────────────
// The theatrical-run economy engages iff the studio is a real PLAYER studio. That is a
// PERSISTED, MONOTONIC fact (`economyEngagedEver`), not a re-derivation from the current
// collections: a studio that let every contract expire — or fired everyone — is still a
// player studio, and used to silently fall back to the headless D-1 regime (the D-16
// engagement cliff: overhead stopped, the solvency gate lapsed, an active run's weekly
// Studio Revenue stopped being paid). The headless M0A corpus never sets the flag, so it
// keeps the D-1 single-lump credit and stays byte-identical.
export function economyEngaged(state: GameState): boolean {
  return state.economyEngagedEver
}

// ── D-12 solvency gate (D-12.11) ─────────────────────────────────────────────
// One authoritative affordability check for a VOLUNTARY immediate commitment (signing,
// renewal, freelancer engagement, greenlight, marketing). Rule: cash AFTER this immediate
// transaction must be ≥ 0. Only the immediate transaction is checked — NOT future payroll
// or overhead (that is advisory runway, never a legality rule). Unavoidable weekly debits
// (payroll/overhead/existing commitments) may still push cash below zero. The engine rejects
// illegal commitments with this reason; the UI disables + shows the SAME reason.
export type Affordability = { ok: true } | { ok: false; reason: string }
export function canAfford(state: CashState, amount: number): Affordability {
  const after = state.studio.cash - amount
  if (after >= 0) return { ok: true }
  return {
    ok: false,
    reason: `Insufficient cash — this ${Math.round(amount)} commitment would leave cash at ${Math.round(after)}. New commitments require cash to stay at or above zero (unavoidable weekly payroll and overhead may still run it negative).`,
  }
}

// ── contract lookups ─────────────────────────────────────────────────────────
// The active contract for a talent at the given week (default: current tick), or
// undefined. A contract is active while startWeek ≤ week < endWeekExclusive.
export function activeContract(
  state: GameState,
  talentId: string,
  week: number = state.market.tick,
): Contract | undefined {
  return state.contracts.find(
    (c) => c.talentId === talentId && c.startWeek <= week && week < c.endWeekExclusive,
  )
}

export function isContracted(state: GameState, talentId: string, week?: number): boolean {
  return activeContract(state, talentId, week) !== undefined
}

// ── P04A.2 — CREDIT IS NOT AN ASSIGNMENT (Owner ruling, 2026-08-28) ──────────
// Three distinct concepts used to be one set, and the conflation deadlocked the
// one-writer studio: a completed screenplay could not be greenlit while its
// CREDITED writer was drafting the next one, and a writer credited on a picture
// in production could not be commissioned again for the picture's whole run.
//
//   creditedWriterIds  ≠  activeProductionCompanyTalentIds  ≠  activeWritingAssignmentIds
//
// A screenplay's writer credit is PERMANENT and attaches by exact stable id. It
// survives Development, Casting, Greenlight, Production, Post, Release, contract
// expiry and off-lot status. It is never an availability claim and never a
// world-presence claim. Only real work — a production seat, or an actual drafting
// or rewriting assignment — makes someone unavailable.

/**
 * The people a picture actually RESERVES: director, the three cast slots, and
 * craft. The writer is NOT here — the credit is not a seat in the company
 * (Owner ruling §6: "The Writer is not part of the active Production company
 * merely because they wrote the screenplay").
 */
export function activeProductionCompanyTalentIds(state: GameState): Set<string> {
  return productionCompanyTalentIds(buyerOperatedProductions(state))
}

/**
 * R2 (companion §3.4): the active production that seats this person, if any. A
 * seat holds from greenlight through release; research seats and writer credits
 * are not production seats. Engine release and the Bridge ask this one question.
 */
export function seatingProduction(state: GameState, talentId: string,studioId=state.hollywood?.playerStudioId): Production | undefined {
  return buyerOperatedProductions(state,studioId).find((p) => productionCompanyTalentIds([p]).has(talentId))
}

/**
 * The writers doing actual writing work right now — drafting or rewriting, the
 * whole pooled crew, not just the attributed one. This is the ONLY sense in
 * which writing makes a writer busy.
 */
export function activeWritingAssignmentIds(state: GameState): Set<string> {
  const ids = new Set<string>()
  for (const assignment of activeScriptWriterAssignments(
    buyerScriptDevelopment(state),
    buyerScriptConcepts(state),
  )) {
    ids.add(assignment.talentId)
  }
  for(const buyer of new Set((state.rights?.absorptions??[]).filter(a=>(a.producerVersion==='absorption-rival-scripts/v8'||a.producerVersion==='absorption-rival-obligations/v9')).map(a=>a.buyerId)))
    if(!terminalWeekOf(state).has(buyer))for(const assignment of activeScriptWriterAssignments(buyerScriptDevelopment(state,buyer),buyerScriptConcepts(state,buyer)))ids.add(assignment.talentId)
  return ids
}

/**
 * The credited writers of every picture currently in production. CREDIT ONLY —
 * never union this into an availability test. It exists so callers that want to
 * NAME a credit (history, participant records, review copy) have an exact-id
 * source that is visibly separate from `busyTalentIds`.
 */
export function creditedWriterIds(state: GameState): Set<string> {
  const ids = new Set<string>()
  for (const p of buyerOperatedProductions(state)) ids.add(p.writerId)
  return ids
}

export function reservedNamedPartActorIds(state: GameState, fromWeek: number, untilWeekExclusive: number): Set<string> {
  const people = new Set<string>()
  for (const part of state.namedParts ?? []) {
    for (const booking of part.bookings) {
      if (booking.status === 'booked' && fromWeek <= booking.workWeek && booking.workWeek < untilWeekExclusive) people.add(booking.talentId)
    }
  }
  return people
}

// Ids engaged in real work — a seat in an active production company, or an
// active screenplay task. ONE authoritative availability set for actions,
// roster, markets, and player UI. A writer credit alone never appears here.
export function busyTalentIds(state: GameState, week = state.market.tick): Set<string> {
  const busy = activeProductionCompanyTalentIds(state)
  for (const id of activeWritingAssignmentIds(state)) busy.add(id)
  for (const id of industryBusyTalentIds(state.hollywood, terminalWeekOf(state))) busy.add(id)
  for(const buyer of new Set((state.rights?.absorptions??[]).map(a=>a.buyerId))) {
    if(terminalWeekOf(state).has(buyer))continue
    for(const id of productionCompanyTalentIds(buyerContinuedProductions(state,buyer)))busy.add(id)
  }
  for (const project of state.technology?.projects ?? []) {
    if (project.status !== 'active') continue
    for (const seat of project.seats) {
      if (seat.releasedWeek === null && activeContract(state, seat.talentId) !== undefined) busy.add(seat.talentId)
    }
  }
  // P18 (contract §4): a live season's five company members, and its writer until the scripts complete. One union,
  // so greenlights, commissions, casting, research seats, markets and cameo quotes all see the season (review P17-06).
  for (const id of tvEngagedTalentIds(state.television)) busy.add(id)
  for (const course of state.actorTraining ?? []) {
    if (course.status === 'active' && course.startWeek <= week && week < course.startWeek + TRAINING_WEEKS) busy.add(course.talentId)
  }
  for (const booking of state.placement?.builderBookings ?? []) {
    if (isBuilderWorking(booking, state.market.tick)) busy.add(booking.talentId)
  }
  for (const id of reservedNamedPartActorIds(state, week, week + 1)) busy.add(id)
  for (const call of state.backgroundCalls ?? []) {
    if (call.status === 'reserved' && call.week === week) busy.add(call.talentId)
  }
  return busy
}

/**
 * P17 Shape A (cameo contract §4): the ids a NEW assignment occupying `[week, untilWeekExclusive)` may not take —
 * everyone in actual work plus every guest holding a reserved one-week appearance inside that interval. A production
 * or research seat is open-ended (the default bound); writing passes its own due week, so an unrelated reserved week
 * stays usable. Hiring, markets and `employmentStatus` keep `busyTalentIds`: a booking accepted while freelance
 * survives later employment and the person stays signable.
 */
export function assignmentBlockedTalentIds(state: GameState, week: number = state.market.tick, untilWeekExclusive = Number.POSITIVE_INFINITY, exceptTvFirstSeasonId?: string): Set<string> {
  const blocked = busyTalentIds(state, week)
  for (const id of reservedNamedPartActorIds(state, week, untilWeekExclusive)) blocked.add(id)
  for (const row of state.castingOutreach ?? []) {
    if (row.responseWeek !== null && week <= row.outsideThroughWeek && row.openedWeek < untilWeekExclusive) blocked.add(row.talentId)
  }
  for (const id of reservedTvReturnActors(state, week, untilWeekExclusive, exceptTvFirstSeasonId)) blocked.add(id)
  for (const id of reservedCameoTalentIds(state.cameos, week, untilWeekExclusive)) blocked.add(id)
  return blocked
}

// ── salary / payroll / termination math (D-11.4 / D-11.5 / D-11.9) ───────────
export function weeklySalary(annualSalary: number): number {
  return iround(annualSalary / TUNING.TICKS_PER_YEAR)
}

// Remaining guaranteed compensation from `week` to expiry (weekly × remaining weeks).
export function guaranteedComp(contract: Contract, week: number): number {
  const remainingWeeks = Math.max(0, contract.endWeekExclusive - week)
  return weeklySalary(contract.annualSalary) * remainingWeeks
}

// Early-release termination cost (D-11.9, RECALIBRATED by P14A.1).
//
// Owner-selected product direction (rulings §3.4.1 item 2; companion §3.2): the
// charge is the LESSER of (a) all remaining guaranteed base salary and (b) 26
// weeks of that person's base salary:
//
//     charge = weekly × min(remaining, HIRING_TERMINATION_CAP_WEEKS)
//
// It never rounds (integer × integer). It equals the discarded 50% rule at
// exactly 52 weeks remaining, is HIGHER below that and LOWER above it, and is
// continuous at the 26-week boundary (companion §3.5 E5 — no cliff). The old
// `round(0.5 × guaranteed)` figure is explicitly not law (direction 1 / S3).
export function terminationCost(contract: Pick<Contract, 'annualSalary' | 'endWeekExclusive'>, week: number): number {
  const remainingWeeks = Math.max(0, contract.endWeekExclusive - week)
  return weeklySalary(contract.annualSalary) * Math.min(remainingWeeks, TUNING.HIRING_TERMINATION_CAP_WEEKS)
}

// ── the termination charge by SAVE ERA (R4, companion §3.4) ──────────────────
//
// `terminationCost` above is today's law for EVERY live caller. A FROZEN reader
// validating a save written before V28 must reconcile that save's charge under
// the law in force in ITS era, never today's: every player termination written
// before P14A.1 was charged `round(HIRING_TERMINATION_FRACTION × remaining
// guaranteed base salary)`, which is the one purpose that TUNING constant is
// still retained for.
export function legacyTerminationCost(contract: Contract, week: number): number {
  return Math.round(TUNING.HIRING_TERMINATION_FRACTION * guaranteedComp(contract, week))
}

/** The charges ONE reader will accept for ONE player termination. Threaded
 * explicitly down the save chain — never sniffed off the state. */
export type TerminationLaw = (contract: Contract, endedWeek: number, contractId: string) => readonly number[]

/**
 * Save V27 and earlier. A V27 envelope reaches a frozen reader two lawful ways:
 * as a genuine pre-P14A.1 file (the 50% law) or as the V27 PROJECTION of a live
 * V28 campaign (the cap law). The frozen reader cannot tell them apart and both
 * are real, so it accepts exactly those two charges and nothing else.
 */
export const PRE_V28_TERMINATION_LAW: TerminationLaw = (contract, endedWeek) =>
  [legacyTerminationCost(contract, endedWeek), terminationCost(contract, endedWeek)]

// Total weekly payroll: Σ round(annualSalary/52) over contracts active at `week`.
export function weeklyPayroll(state: GameState, week: number = state.market.tick): number {
  let total = 0
  for (const c of state.contracts) {
    if (c.startWeek <= week && week < c.endWeekExclusive) total += weeklySalary(c.annualSalary)
  }
  return total
}

// Annual payroll (display): Σ annualSalary over contracts active at `week`.
export function annualPayroll(state: GameState, week: number = state.market.tick): number {
  let total = 0
  for (const c of state.contracts) {
    if (c.startWeek <= week && week < c.endWeekExclusive) total += c.annualSalary
  }
  return total
}

// Renewal window (D-11.7): open when 0 < (end − week) ≤ HIRING_RENEWAL_WINDOW_WEEKS.
export function renewalWindowOpen(contract: Contract, week: number): boolean {
  const remaining = contract.endWeekExclusive - week
  return remaining > 0 && remaining <= TUNING.HIRING_RENEWAL_WINDOW_WEEKS
}

// ── deterministic contract offer (D-11.6) ────────────────────────────────────
// askAnnualSalary = salaryCurve × ANNUAL_MULT × lengthFactor × ageFactor × jitter.
// Grounded in OVR+fame (salaryCurve), contract length, age/career stage, and a small
// per-talent scarcity jitter. Potential/Work-Ethic NEVER inflate current OVR.
export type ContractOffer = {
  talentId: string
  annualSalary: number
  signingBonus: number
  termWeeks: number
  startWeek: number
  endWeekExclusive: number
}

function ageFactor(age: number): number {
  const d = (age - TUNING.CONTRACT_AGE_PRIME) / TUNING.CONTRACT_AGE_SPREAD
  const bell = Math.max(0, 1 - d * d)
  return TUNING.CONTRACT_AGE_FACTOR_MIN + (1 - TUNING.CONTRACT_AGE_FACTOR_MIN) * bell
}

// Price an offer for a Talent OBJECT (does not require it to be in state) — so a
// Full-Custom creation PREVIEW can show terms before the person exists in the world.
export function offerForTalent(
  seed: string,
  talent: Talent,
  termWeeks: number,
  week: number,
): ContractOffer {
  // Every signing verb (signContract, renewContract, a market proposal) prices through here, so
  // a term that is not a positive whole number of weeks is refused once, for all of them; the
  // clamp below never silently turned NaN into a contract (stabilization 2026-10-22, L-15).
  if (!Number.isInteger(termWeeks) || termWeeks <= 0) {
    throw new Error(`offerForTalent: termWeeks must be a positive whole number of weeks (got ${String(termWeeks)})`)
  }
  const term = clamp(termWeeks, TUNING.CONTRACT_MIN_WEEKS, TUNING.CONTRACT_MAX_WEEKS)
  // P14C.2b (806 §8.5): the factor of the LARGEST catalogue term at or below `term`, so a
  // 52–63-week retirement extension prices as the one-year contract it is. A catalogue
  // term reads its own factor, exactly as before.
  const lengthFactor = TUNING.CONTRACT_LENGTH_FACTOR[Math.max(...TUNING.CONTRACT_TERM_OPTIONS.filter((t) => t <= term))] ?? 1.0
  // Per-talent scarcity jitter (stable per person; not per week/term).
  const jitterS = stream(seed, 'hiring', `offer-${talent.id}`)
  const jitter = 1 + (jitterS.next() * 2 - 1) * TUNING.CONTRACT_SCARCITY_JITTER
  const annual = talent.role === 'scientist' ? SCIENTIST_ANNUAL_SALARY : iround(
    salaryCurve(talent) * TUNING.CONTRACT_ANNUAL_MULT * lengthFactor * ageFactor(talent.age) * jitter,
  )
  const signingBonus = iround(annual * TUNING.CONTRACT_SIGNING_BONUS_FRACTION)
  return {
    talentId: talent.id,
    annualSalary: annual,
    signingBonus,
    termWeeks: term,
    startWeek: week,
    endWeekExclusive: week + term,
  }
}

export function contractOffer(
  state: GameState,
  talentId: string,
  termWeeks: number,
  week: number = state.market.tick,
): ContractOffer {
  const talent = state.talent.find((t) => t.id === talentId)
  if (talent === undefined) {
    throw new Error(`contractOffer: unknown talent id "${talentId}"`)
  }
  return offerForTalent(state.seed, talent, termWeeks, week)
}

// The bounded set of term alternatives offered for a talent (D-11.6).
export function contractOfferOptions(
  state: GameState,
  talentId: string,
  week: number = state.market.tick,
): ContractOffer[] {
  return TUNING.CONTRACT_TERM_OPTIONS.map((t) => contractOffer(state, talentId, t, week))
}

// ── freelancer economics (D-11.10) ───────────────────────────────────────────
// One-film fee = round(salaryCurve × premium); a DIRECT project cost, never payroll.
//
// C1-M4: the fee now depends on the STUDIO as well as the person, because an
// operational Craft Services Annex discounts it. The state parameter is the whole
// reason this is not a pure function of talent any more, and it is deliberately
// REQUIRED rather than optional: an optional one would leave every existing call
// site silently quoting the undiscounted fee, which is exactly the trap a
// parallel `discountedFreelancerFee` helper would have set.
//
// The multiplier is the LAST factor before the one existing rounding, so a
// discounted fee rounds exactly once, and with no annex it multiplies by exactly
// 1.0 — a bit-exact IEEE no-op rather than merely an equal one.
export function freelancerFee(state: GameState, talent: Talent): number {
  return iround(
    salaryCurve(talent) * TUNING.FREELANCER_FEE_PREMIUM * freelancerFeeMultiplier(state),
  )
}

// ── assignmentProjectCost — promoted verbatim from ui/src/engine/adapter.ts
// (`assignmentProjectCost`, adapter.ts:4180) so a Core-only caller (e.g. a Casting
// Package projection pricing a candidate) never has to re-derive the same
// managed/legacy cost split the adapter's Budget step already shows. Regime split
// unchanged: legacy open-pool (never economy-engaged) prices the per-production
// salary (D-1); engaged + contracted is 0 (payroll already covers it — "On studio
// payroll"); engaged + not contracted is the one-time freelancer fee (D-11.10).
export function assignmentProjectCost(state: GameState, talentId: string): number {
  if (!economyEngaged(state)) {
    const t = state.talent.find((candidate) => candidate.id === talentId)
    return t ? t.salary : 0
  }
  if (isContracted(state, talentId)) return 0
  const t = state.talent.find((candidate) => candidate.id === talentId)
  return t ? freelancerFee(state, t) : 0
}

// ── deterministic markets (D-11.14) ──────────────────────────────────────────
// The "signable universe": talent neither contracted nor engaged in a production.
// P14C.2a (773 D11): nor finishing their commitments, nor retired from the profession.
// An ANNOUNCED person stays in it; the term cap then decides what may bind them.
function signableUniverse(state: GameState, week = state.market.tick): Talent[] {
  const busy = busyTalentIds(state)
  const withdrawn = withdrawnPersonIds(state)
  return state.talent.filter((t) => !busy.has(t.id) && !withdrawn.has(t.id) && !isContracted(state, t.id, week) && rivalEmployment(state, t.id, week) === null)
}

// Deterministic without-replacement sample of `n` ids from `pool`, drawing from
// `s` in a fixed order (partial Fisher–Yates). Returns ids in draw order.
function sampleIds(pool: readonly Talent[], n: number, s: ReturnType<typeof stream>): string[] {
  const work = pool.slice()
  const take = Math.min(n, work.length)
  for (let i = 0; i < take; i++) {
    const j = i + Math.floor(s.next() * (work.length - i))
    const tmp = work[i]!
    work[i] = work[j]!
    work[j] = tmp
  }
  return work.slice(0, take).map((t) => t.id)
}

// The current rotation epoch (D-11.14).
function marketEpoch(week: number): number {
  return Math.floor(week / TUNING.HIRING_MARKET_ROTATION_WEEKS)
}

// The rotating freelancer market: a deterministic subset of the signable universe
// for the current epoch. During a founding draft the freelancer market is empty
// (the player is assembling a roster, not staffing films yet).
export function freelancerMarketIds(state: GameState, week: number = state.market.tick): string[] {
  if (state.founding !== null) return []
  const epoch = marketEpoch(week)
  const pool = signableUniverse(state).filter(t => t.role !== 'scientist' && !isStudioSupportStaff(t))
  const s = stream(state.seed, 'hiring', `freelancers-${epoch}`)
  return sampleIds(pool, TUNING.HIRING_FREELANCER_MARKET_SIZE, s)
}

/** P13B programme capacity: two laboratories with four seats each. */
export const RESEARCH_SCIENTISTS_PER_STUDIO = 8
export function researchProgrammeFull(state: GameState, week = state.market.tick): boolean {
  return state.talent.filter(person => person.role === 'scientist' && isContracted(state, person.id, week)).length >= RESEARCH_SCIENTISTS_PER_STUDIO
}

/** Former employees retain their stored listing order. Founding has its own applicant list. */
export function hiringMarketIds(state: GameState, week: number = state.market.tick): string[] {
  if (state.founding !== null || (state.hollywood && terminalWeekOf(state).has(state.hollywood.playerStudioId))) return []
  const endWeek = week + TUNING.CONTRACT_MIN_WEEKS
  const programmeFull = researchProgrammeFull(state, week)
  const eligible = new Set(signableUniverse(state, week)
    .filter(person => person.role !== 'scientist' || !programmeFull)
    .filter(person => contractEndRefusal(state, person.id, endWeek) === null)
    .map(person => person.id))
  return [...new Set([...state.freeAgents.filter(id => eligible.has(id)), ...eligible])]
}

// ── employment status (D-11.1) — first-match priority, derived ────────────────
export function employmentStatus(
  state: GameState,
  talentId: string,
  week: number = state.market.tick,
): EmploymentStatus {
  if (rivalEmployment(state,talentId,week)) return 'unavailable'
  if (isContracted(state, talentId, week)) return 'contracted'
  if (busyTalentIds(state).has(talentId)) return 'engagedFreelancer'
  if (freelancerMarketIds(state, week).includes(talentId)) return 'availableFreelancer'
  if (hiringMarketIds(state, week).includes(talentId)) return 'freeAgent'
  return 'unavailable'
}

// A talent is a legal film assignment (when employment is engaged, D-11.12) iff
// contracted OR currently an available freelancer. (Availability/exclusivity and
// role/discipline checks are enforced separately in applyGreenlight.)
export function assignableForFilm(
  state: GameState,
  talentId: string,
  week: number = state.market.tick,
): boolean {
  // P14C.2a (773 D11): finishing and retired people take no new film. An announced
  // person stays assignable here; the greenlight's seat-release cap (773 D9) decides.
  const status = lifecycleStatus(state, talentId)
  if (status === 'finishing_commitments' || status === 'retired') return false
  return isContracted(state, talentId, week) || freelancerMarketIds(state, week).includes(talentId)
}

// ── roster helpers (D-11.2 / D-11.3) ─────────────────────────────────────────
// The studio roster = contracted talent, in state.talent order (stable).
export function rosterTalent(state: GameState, week: number = state.market.tick): Talent[] {
  return state.talent.filter((t) => isContracted(state, t.id, week))
}

// Count of CONTRACTED talent by primary role.
export function rosterCoverage(
  state: GameState,
  week: number = state.market.tick,
): Record<CreativeRole, number> {
  const out: Record<CreativeRole, number> = { actor: 0, director: 0, writer: 0, craft: 0, scientist: 0 }
  for (const t of rosterTalent(state, week)) out[t.role] += 1
  return out
}

// Founding minimums met iff every required discipline has ≥ its minimum (D-11.2).
export function foundingMinimumsMet(state: GameState): boolean {
  const cov = rosterCoverage(state)
  return (
    cov.actor >= FOUNDING_MINIMUMS.actor &&
    cov.director >= FOUNDING_MINIMUMS.director &&
    cov.writer >= FOUNDING_MINIMUMS.writer &&
    cov.craft >= FOUNDING_MINIMUMS.craft
  )
}

// Missing-discipline report for the founding UI (which minimums are unmet).
export function foundingGaps(state: GameState): Record<CreativeRole, number> {
  const cov = rosterCoverage(state)
  return {
    actor: Math.max(0, FOUNDING_MINIMUMS.actor - cov.actor),
    director: Math.max(0, FOUNDING_MINIMUMS.director - cov.director),
    writer: Math.max(0, FOUNDING_MINIMUMS.writer - cov.writer),
    craft: Math.max(0, FOUNDING_MINIMUMS.craft - cov.craft),
    scientist: 0,
  }
}

// ── founding draft (D-11.2) — pure entry point, NOT part of generateWorld ─────
// Opens the founding draft over a freshly-generated (employment-free) world: pick a
// bounded, deterministic, varied applicant pool per role from the 'hiring' stream,
// and seed the recruitment fund. generateWorld itself stays employment-free (D-11.0),
// so the headless corpus never calls this and never engages the gate.
// D-12 script potential (capital-frontier fix): make a script's negative-cost a probabilistic
// MARKET SIGNAL of its baseline potential — higher-potential scripts tend to cost more — via a
// deterministic rank-blend (NO RNG). The generated cost MULTISET is preserved (a permutation at
// w=1); only the pairing shifts toward the strength order, and the blend weight (<1) keeps overlap
// so a cheap script can still be excellent and an expensive one mediocre. Downstream this makes a
// high-potential script MORE DEMANDING to fund (requiredNegative → budgetAdequacy), so the extra
// commercial upside is realized only when the film is properly funded, talented, and delivered.
export function correlateConceptCost(concepts: FilmConcept[]): FilmConcept[] {
  const n = concepts.length
  if (n < 2) return concepts
  const costsAsc = [...concepts.map((c) => c.baseNegativeCost)].sort((a, b) => a - b)
  const strengthRank = new Array<number>(n)
  concepts
    .map((c, i) => ({ i, s: c.baselineStrength }))
    .sort((a, b) => a.s - b.s || a.i - b.i)
    .forEach((o, rank) => {
      strengthRank[o.i] = rank
    })
  const w = TUNING.SCRIPT_COST_POTENTIAL_CORRELATION
  return concepts.map((c, i) => ({
    ...c,
    baseNegativeCost: Math.round(c.baseNegativeCost * (1 - w) + costsAsc[strengthRank[i]!]! * w),
  }))
}

function beginFoundingDraft(state: GameState): GameState {
  if (state.founding !== null) return state
  // 1364 R-B (parent ruling 2026-10-11): one founding per campaign, on its founding facts (the
  // predicate the save validator reads too), never on the fund alone (a week-0 founding records none).
  // R-D adds an economy engaged outside a draft; that refusal names its own fact, because the campaign may
  // never have founded (r6 verification M5). Both public openers route through this draft opener.
  if (campaignRecordsFounding(state)) throw new Error(`beginFounding: the player studio has already founded; ${SECOND_FOUNDING_REFUSAL}`)
  if (campaignHasFounded(state)) throw new Error(`beginFounding: the campaign records no founding, but its economy engaged outside a founding draft (a founding before studio history recorded, or a signing outside any draft); ${ENGAGED_FOUNDING_REFUSAL}`)
  const applicantIds: string[] = []
  for (const { role, count } of DRAFT_ROLES) {
    const pool = state.talent.filter((t) => t.role === role)
    const s = stream(state.seed, 'hiring', `draft-${role}`)
    for (const id of sampleIds(pool, TUNING[count] as number, s)) applicantIds.push(id)
  }
  return {
    ...state,
    // Engaged boundary: correlate script price with potential. M0A never reaches here, so the
    // non-engaged concept values (and the SaveFileV1 byte-identity corpus) are unchanged.
    concepts: correlateConceptCost(state.concepts),
    founding: {
      applicantIds,
      budget: TUNING.HIRING_FOUNDING_BUDGET,
      spentBonus: 0,
    },
    // D-17A/R2 — opening the founding draft is the moment this becomes a player studio.
    // Monotonic: nothing ever sets this back to false.
    economyEngagedEver: true,
  }
}

/** Keep a late draft playable whether it was opened now or saved by an earlier version.
 * Every previously signed name and payment stays on the draft. Fill only unavailable unsigned
 * places, first from the existing local industry, then with people entering this week. */
export function refreshLateFoundingApplicants(state: GameState): GameState {
  const draft = state.founding
  if (!draft || state.market.tick === 0) return state
  const byId = new Map(state.talent.map(person => [person.id, person]))
  const available = (person: Talent) =>
    !missedCareerWindow(person, retirementRecordFor(state, person.id, person.role)) &&
    contractEndRefusal(state, person.id, state.market.tick + TUNING.CONTRACT_MIN_WEEKS) === null &&
    rivalEmployment(state, person.id, state.market.tick) === null
  const replace = draft.applicantIds.filter(id => !isContracted(state, id) && !available(byId.get(id)!))
  if (!replace.length) return state
  const used = new Set(draft.applicantIds)
  const replacements = new Map<string, string>()
  let next = state
  const taken = new Set(byId.keys())
  for (const { role } of DRAFT_ROLES) {
    const vacancies = replace.filter(id => byId.get(id)!.role === role)
    if (!vacancies.length) continue
    const local = state.talent.filter(person => person.role === role && !used.has(person.id) &&
      !isStudioSupportStaff(person) && !isContracted(state, person.id) && available(person))
    const choices = sampleIds(local, vacancies.length, stream(state.seed, 'hiring', 'late-draft-' + role + '-' + state.market.tick))
    for (const [index, prior] of vacancies.entries()) {
      let id = choices[index]
      if (id === undefined) {
        id = uniqueIdentity(`founding-${state.market.tick}-${role}-${index + 1}`, taken)
        const entrant = generateIndustryTalent(state.seed, id, role)
        const person = { ...entrant, age: Math.floor(entrant.age) }
        next = withTalentProvenance({ ...next, talent: [...next.talent, person], freeAgents: [...next.freeAgents, id] }, entrant)
      }
      replacements.set(prior, id)
    }
  }
  return { ...next, founding: { ...draft, applicantIds: draft.applicantIds.map(id => replacements.get(id) ?? id) } }
}

export function beginFounding(state: GameState): GameState {
  const alreadyOpen = state.founding !== null
  const next = initializeHollywood(refreshLateFoundingApplicants(beginFoundingDraft(state)),state.market.tick===0?'fresh':'migration')
  // 1364: a draft open after week 0 over the living industry records its fund once the industry
  // exists: `opened` when this call opened the draft, `observed-open-draft` when it was already open
  // (the historical control's headless draft). A week-0 draft keeps the ordinary cash path and a null
  // fund (parent ruling 2026-10-11 R-A). Re-entry over a recorded fund is a no-op.
  if ((next.foundingFunding?.fund ?? null) === null && recordsFoundingFund(next)) {
    return { ...next, foundingFunding: recordFoundingFund(next, alreadyOpen ? 'observed-open-draft' : 'opened') }
  }
  return next
}

/** Explicit historical analysis control; native campaign creation never calls this. */
export function beginFoundingHistoricalControl(state: GameState): GameState {
  if(state.hollywood!==null)throw new Error('Historical control cannot discard a living industry')
  return beginFoundingDraft(state)
}
