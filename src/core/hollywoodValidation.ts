import type { AbsorbedPromiseAuthority } from './absorbedObligations.js'
import type { CarriedProductionAuthority } from './continuedScripts.js'
import type { AbsorptionRecord } from './rights.js'
import type { ProfessionValidationContext } from './professionHistory.js'
import type { FoundingFundingContext } from './foundingFunding.js'
import { flattenParticipants } from './starPower.js'
import type { RetirementWritingAuthority } from './retirementWriting.js'
import { sameContractTerms } from './industryEmployment.js'
import { HOLLYWOOD_STARTING_MANIFEST, RIVAL_CREDIT_ROLES, RIVAL_TEAM_ROLES } from './hollywoodStartingData.js'
import { persistedConceptIds, persistedProductionIds, playerProductionIdsForHollywood } from './productionIdentity.js'
import { weeklySalary, PRE_V28_TERMINATION_LAW, terminationCost } from './employment.js'
import type { TerminationLaw } from './employment.js'
import type { GameState } from './types.js'
import { CAMPAIGN_CALENDAR_POLICY, campaignDate, historicalDate, RIVAL_ARRIVAL_WEEKS } from './calendar.js'
import { RIVAL_LOAN_MONEY_KINDS, RIVAL_MONEY_KINDS, RIVAL_RESEARCH_MONEY_KINDS, instrumentWeeklyOperatingCost, rivalCapacityOpex, rivalStartingFacilities, hollywoodWorldKey } from './hollywood.js'
import { P16_RIVAL_MONEY_KINDS } from './hollywoodTypes.js'
import {openTheatricalRun} from './economy.js'
import { GENRE_ORDER, TUNING } from './tuning.js'
import { instrumentReceiptTechnology, isTechnologyId, technologyEntry } from './technologyCatalogue.js'
import { assertStudioOperationsInvariants } from './operations.js'
import { assertScriptDevelopmentInvariants, activeScriptWriterAssignments } from './scriptDevelopment.js'
import { productionCompanyTalentIds } from './productionPeople.js'
import type { GameStateV18, PhysicalPlan, Production, StudioOperations, ScriptDevelopment } from './types.js'
import type { HollywoodState, IndustryFilm, RivalBusiness } from './hollywoodTypes.js'
import type { StudioTechnology, StudioTechnologyV3 } from './technologyTypes.js'

function requireFact(condition: unknown, detail: string): asserts condition {
  if (!condition) throw new Error(`Hollywood save: ${detail}`)
}
function exact(value: unknown, keys: readonly string[]): asserts value is Record<string, unknown> {
  requireFact(value !== null && typeof value === 'object' && !Array.isArray(value), 'object required')
  requireFact(Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value,k)),`exact keys required: ${keys.join(',')}`)
}
function number(value: unknown, min = -Infinity, max = Infinity): asserts value is number {
  requireFact(typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max,'finite bounded number required')
}
function integer(value: unknown, min = 0): asserts value is number {
  number(value,min); requireFact(Number.isSafeInteger(value),'safe integer required')
}
function text(value: unknown): asserts value is string {
  requireFact(typeof value === 'string' && value.length > 0 && value.length <= 256,'bounded text required')
}
function list(value: unknown): asserts value is unknown[] { requireFact(Array.isArray(value),'array required') }
function standing(value: unknown) {
  exact(value,['audienceAwareness','industryPrestige','commercialConfidence'])
  for (const n of Object.values(value)) number(n,0,100)
}
function close(a: number,b: number) { return Math.abs(a-b) <= 1e-7 * Math.max(1,Math.abs(a),Math.abs(b)) }

export type HollywoodLeafValidators = {
  concept: (value: unknown) => void
  contract: (value: unknown) => void
  film: (value: unknown, concepts: ReadonlySet<string>) => void
  production: (value: unknown, concepts: ReadonlySet<string>) => void
  run: (value: unknown, films: ReadonlySet<string>, concepts: ReadonlySet<string>) => void
  career: (value: unknown, films: ReadonlySet<string>) => void
  operations: (value: unknown, productions: Production[]) => StudioOperations
  development: (value: unknown) => ScriptDevelopment
}

/**
 * Strict additive root, using the same frozen leaf validators as player data.
 * P13B-S8: `research` is the V27 policy — the four research movement kinds and the
 * five rival research receipt kinds exist only under it, so no frozen envelope
 * learns them and every older file keeps exactly the law it shipped with.
 */
// R4 — `terminationLaw` is the save ERA's termination law, threaded in
// explicitly by the caller that knows which era it is reading (never sniffed off
// the state). It defaults to the FROZEN pre-V28 law, so every existing frozen
// reader keeps reconciling under the law its own era wrote.
// R3 — `rivalTermination` is the Save41 era: the `termination` movement and a rival's
// own termination end receipt exist only under it; every frozen reader keeps the
// player-only rule and the old period keyset.
// P14D.1 — `rivalShelving` is the Save43 era: `screenplayShelving` on every business and
// the `screenplayShelved` receipt exist only under it, and an unproduced screenplay is
// active or shelved, never both; every frozen reader keeps "unproduced ⇔ active".
// 1364 — `foundingFunding` is the Save47 era's validated recruitment-fund context (foundingFunding.ts):
// a `player-contract` row it names was paid from the founding draft's fund and carries no cash
// signing row; every frozen reader threads none and keeps the cash rule for every row.
// P15B (record 1370-ar) — `era` is the P15B era, threaded the same way: under `studioLoans` the
// three loan/closure money kinds exist on every period (loanPrincipal ≥ 0, loanInstallment ≤ 0,
// claimPayment ≤ 0; their reconciliation against the loan and closure roots is the V46 validator's);
// `closure` maps each actually closed studio to its closure week, and a closed business is validated as
// the terminal history it is (Wave 4): no decision cadence, costs charged only through its closure week,
// every interval ended at that week by a `closure` receipt, no active work. Every frozen reader keeps
// the operating law.
export type P15BEra = { studioLoans: boolean; closure: ReadonlyMap<string, number> | null; rights: boolean; /** P18 (Save51): admits the television ledger policy above the rights era. */ television?: boolean; carriedProduction?: CarriedProductionAuthority | undefined; absorbedPromises?: AbsorbedPromiseAuthority | undefined; absorptions?: ReadonlyMap<string, AbsorptionRecord> }
export const NO_P15B_ERA: P15BEra = { studioLoans: false, closure: null, rights: false }
export function validateHollywood(value: unknown, state: GameStateV18, shared: HollywoodLeafValidators, technology?: Pick<StudioTechnology, 'access' | 'adoptions'> | Pick<StudioTechnologyV3, 'access' | 'adoptions'>, research = false, plans: readonly PhysicalPlan[] = [], terminationLaw: TerminationLaw = PRE_V28_TERMINATION_LAW, retirementWriting?: RetirementWritingAuthority, professionContext?: ProfessionValidationContext, rivalTermination = false, rivalShelving = false, rivalCostCutting = false, rivalFacilityDisposal = false, foundingFunding?: FoundingFundingContext, era: P15BEra = NO_P15B_ERA): asserts value is HollywoodState | null {
  const researchKinds = new Set<string>(RIVAL_RESEARCH_MONEY_KINDS)
  const p16Kinds = new Set<string>(P16_RIVAL_MONEY_KINDS)
  const loanKinds = new Set<string>(RIVAL_LOAN_MONEY_KINDS)
  const moneyKinds = RIVAL_MONEY_KINDS.filter(kind =>
    (technology !== undefined || kind !== 'technologyAdoption') && (research || !researchKinds.has(kind)) && (rivalTermination || kind !== 'termination') && (rivalFacilityDisposal || kind !== 'facilityDemolitionRefund') && (era.studioLoans || !loanKinds.has(kind)) && (era.rights || !p16Kinds.has(kind)))
  const closedWeekOf = (studioId: string): number | null => era.closure?.get(studioId) ?? null
  const absorptionOf = (studioId: string) => era.rights ? era.absorptions?.get(studioId) : undefined
  const continuationOf = (contractId: string) => era.rights ? [...(era.absorptions?.values() ?? [])].flatMap(a => a.contracts.map(c => ({ a, c }))).find(x => x.c.buyerContractId === contractId) : undefined
  const continuedForBuyer=(studioId:string)=>{
    const rows=era.rights?[...(era.absorptions?.values()??[])].filter(a=>a.buyerId===studioId):[]
    for(const a of rows)requireFact([a.continuedProductions,a.buyerWorkflows,a.workReleases,a.workCancellations].every(Array.isArray)
      && [...a.continuedProductions,...a.buyerWorkflows,...a.workReleases,...a.workCancellations].every(row=>typeof row==='object' && row!==null),'continued operator dispositions must be arrays of records')
    return rows
  }
  // Only the same-call prevalidated current49 history grants these foreign
  // screenplay references; frozen readers have neither this version nor context.
  const rivalScripts=(studioId:string)=>era.rights&&era.carriedProduction!==undefined
    ?[...(era.absorptions?.values()??[])].filter((a):a is Extract<AbsorptionRecord,{producerVersion:'absorption-rival-scripts/v8'|'absorption-rival-obligations/v9'}>=>(a.producerVersion==='absorption-rival-scripts/v8'||a.producerVersion==='absorption-rival-obligations/v9')&&a.buyerId===studioId):[]
  const rivalCosts=(studioId:string)=>rivalScripts(studioId).flatMap(a=>a.scriptDecisions.flatMap(d=>d.kind==='greenlight'&&d.nativeCost?[d.nativeCost]:[]))
  const absorptionEnd = (studioId: string, contractId: string, week: number, reason: string) => {
    const a = absorptionOf(studioId), c = a?.contracts.find(c => c.sourceContractId === contractId)
    return a?.week === week && c !== undefined && reason === (c.buyerContractId === null ? 'absorptionExit' : 'absorptionContinuation')
  }
  const researchProjects = research ? ((technology as StudioTechnology | undefined)?.projects ?? []) : []
  campaignDate(state.market.tick)
  if (value === null) {
    // Explicit non-player corpus control; native New Game always starts founding.
    requireFact(state.founding === null,'a founding campaign requires its industry')
    return
  }
  exact(value,['version','calendarPolicy','startingManifest','origin','originWeek','worldId','playerStudioId',
    'identities','businesses','employment','activeEmploymentOrdinals','concepts','films','careerEvents','receipts','nextReceipt','chart','previousChart'])
  requireFact(value.version === 1 && value.calendarPolicy === CAMPAIGN_CALENDAR_POLICY &&
    value.startingManifest === 'living-hollywood-start/v1','unknown root/manifest/calendar policy')
  requireFact(value.origin === 'fresh' || value.origin === 'migration','unknown initialization provenance')
  integer(value.originWeek); requireFact(value.originWeek <= state.market.tick,'future origin')
  if (value.origin === 'fresh') requireFact(value.originWeek === 0,'fresh campaign starts at week zero')
  text(value.worldId); text(value.playerStudioId); integer(value.nextReceipt)
  for (const key of ['identities','businesses','employment','activeEmploymentOrdinals','concepts','films','careerEvents','receipts']) list(value[key])
  const h = value as unknown as HollywoodState
  const worldKey = hollywoodWorldKey(state.seed)
  requireFact(h.worldId === `world-${worldKey}`,'world identity differs from its seed')
  const studios = new Map(h.identities.map(s => [s.studioId,s]))
  requireFact(studios.size === 10 && h.identities.length === 10,'exactly player plus nine reserved studios')
  const names = new Set<string>()
  for (const [index,s] of h.identities.entries()) {
    exact(s,['studioId','role','row','name','mark','color','founding','eligibleWeek','enteredWeek','recordedFromWeek'])
    text(s.studioId); text(s.name); text(s.mark); text(s.color)
    const baseId = `studio-${worldKey}-${index === 0 ? 'player' : `r${String(index).padStart(2,'0')}`}`
    requireFact(s.studioId === baseId || (s.studioId.startsWith(`${baseId}-`) && /^[1-9]\d*$/.test(s.studioId.slice(baseId.length+1))), 'reserved studio identity differs from its world')
    requireFact(!state.talent.some(t=>t.id===s.studioId) && !state.concepts.some(c=>c.id===s.studioId), 'studio identity collides with an existing person or concept')
    if(index > 0) {
      const template=HOLLYWOOD_STARTING_MANIFEST.studios[index-1]!
      requireFact(s.name===template.name&&s.mark===template.mark&&s.color===template.color,'studio display identity differs from starting manifest')
    }
    requireFact(!names.has(s.name),'duplicate studio name'); names.add(s.name)
    requireFact(s.row === index && s.role === (index === 0 ? 'player' : 'rival'),'stable registry row/role')
    requireFact(s.eligibleWeek === (index === 0 ? 0 : RIVAL_ARRIVAL_WEEKS[index-1]),'fixed arrival policy mismatch')
    if (s.founding !== null) {
      if (s.founding.kind === 'beforeCampaign') { exact(s.founding,['kind','year']); historicalDate(s.founding.year) }
      else { exact(s.founding,['kind','week']); requireFact(s.founding.kind === 'campaign','unknown date'); integer(s.founding.week) }
    }
    if (s.enteredWeek === null) {
      requireFact(s.recordedFromWeek === null && s.eligibleWeek > state.market.tick,'overdue or partially entered studio')
      requireFact(!h.businesses.some(b => b.studioId === s.studioId),'inactive identity has business')
    } else {
      integer(s.enteredWeek); integer(s.recordedFromWeek)
      requireFact(s.enteredWeek >= s.eligibleWeek && s.enteredWeek <= state.market.tick,'invalid entry chronology')
      if (index > 0) requireFact(s.recordedFromWeek === s.enteredWeek,'entry recording boundary mismatch')
      if (index > 0) requireFact(s.enteredWeek===Math.max(s.eligibleWeek,h.originWeek),'studio entry differs from its actual due boundary')
      if (h.origin === 'migration' && index > 0) requireFact(s.enteredWeek >= h.originWeek && s.founding?.kind !== 'beforeCampaign','fabricated migration past')
    }
  }
  requireFact(h.identities[0]!.studioId === h.playerStudioId,'player identity mismatch')
  const talent = new Map(state.talent.map(t => [t.id,t]))
  const concepts = persistedConceptIds({...state,hollywood:null} as GameState)
  // Only independently proved carried production references may share their source concept.
  for(const concept of era.carriedProduction?.concepts??[]){
    requireFact(!state.concepts.some(own=>own.id===concept.id),'carried concept was copied into player ownership')
    concepts.delete(concept.id)
  }
  for (const c of h.concepts) { shared.concept(c); requireFact(!concepts.has(c.id),'concept identity collision'); concepts.add(c.id) }
  const hollywoodConcepts=new Map(h.concepts.map(c=>[c.id,c]))
  const operatedReleaseWeeks = new Map<string, number>()
  const operatedWrapWeeks = new Map<string, number>()
  const operatedSilentLockWeeks = new Map<string, number>()
  if (era.rights) for (const a of era.absorptions?.values() ?? []) {
    if (a.buyerId !== h.playerStudioId) continue
    requireFact(Array.isArray(a.workReleases) && Array.isArray(a.continuedProductions), 'continued release owner arrays missing')
    for (const step of a.workSteps) {
      if (step.beforeRemaining !== 6 || step.afterRemaining !== 5) continue
      const original = a.continuedProductions.find(p => p.productionId === step.productionId)
      const creatorBody = h.businesses.find(b => b.studioId === a.targetId)?.productions.some(p => p.id === step.productionId)
        || h.films.some(f => f.studioId === a.targetId && f.filmId === step.productionId)
      requireFact(original?.originalProduction?.id === step.productionId && creatorBody === true
        && Number.isSafeInteger(step.week) && step.week >= a.week && step.week < state.market.tick,
        'operated silent lock lacks actual creator work boundary')
      requireFact(!operatedSilentLockWeeks.has(step.productionId), 'operated silent identity has duplicate owners')
      operatedSilentLockWeeks.set(step.productionId, step.week)
    }
    for (const step of a.workSteps) {
      if (step.beforeRemaining !== 4 || step.afterRemaining !== 3) continue
      const original = a.continuedProductions.find(p => p.productionId === step.productionId)
      const creatorBody = h.businesses.find(b => b.studioId === a.targetId)?.productions.some(p => p.id === step.productionId)
        || h.films.some(f => f.studioId === a.targetId && f.filmId === step.productionId)
      requireFact(original?.originalProduction?.id === step.productionId && creatorBody === true
        && Number.isSafeInteger(step.week) && step.week >= a.week && step.week < state.market.tick,
        'operated wrap lacks actual creator work boundary')
      requireFact(!operatedWrapWeeks.has(step.productionId), 'operated wrap identity has duplicate owners')
      operatedWrapWeeks.set(step.productionId, step.week)
    }
    for (const release of a.workReleases) {
      requireFact(Number.isSafeInteger(release.week) && release.week >= a.week && release.week < state.market.tick, 'operated release observation outside actual completed boundary')
      const original = a.continuedProductions.find(p => p.productionId === release.productionId)
      const film = h.films.find(f => f.provenance === 'simulation/v1' && f.studioId === a.targetId && f.filmId === release.productionId && f.result.releaseTick === release.week)
      requireFact(original?.originalProduction?.id === release.productionId && film !== undefined, 'operated release lacks actual creator production/film')
      requireFact(!operatedReleaseWeeks.has(release.productionId), 'operated release identity has duplicate owners')
      operatedReleaseWeeks.set(release.productionId, release.week)
    }
  }
  const filmIds = operatedReleaseWeeks.size === 0 && operatedWrapWeeks.size === 0 && operatedSilentLockWeeks.size === 0
    ? persistedProductionIds({...state,hollywood:null} as GameState)
    : playerProductionIdsForHollywood({...state,hollywood:null} as GameState, operatedReleaseWeeks, operatedWrapWeeks, operatedSilentLockWeeks)
  const liveIds = new Set<string>()
  const films = new Map<string,IndustryFilm>()
  for (const f of h.films) {
    requireFact(f && typeof f === 'object','film object required')
    const common = ['filmId','studioId','conceptId','title','genre','credits','provenance']
    if (f.provenance === 'authored-start/v1') {
      exact(f,[...common,'released','criticScore','audienceScore','openingGross','totalGross','settled'])
      exact(f.released,['kind','year']); historicalDate(f.released.year)
      requireFact(f.released.kind === 'beforeCampaign' && f.settled === true && h.origin === 'fresh','invalid authored provenance')
      const s = studios.get(f.studioId)
      requireFact(s && s.row > 0 && s.row <= 4 && s.founding?.kind === 'beforeCampaign' && s.founding.year <= f.released.year,'authored film before company founding')
      requireFact(!concepts.has(f.conceptId),'authored concept collision'); concepts.add(f.conceptId)
      const template = HOLLYWOOD_STARTING_MANIFEST.studios[s.row-1]!
      const index = template.films!.findIndex(row => row[0] === f.title)
      const authored = template.films![index]
      requireFact(authored && f.filmId === `${s.studioId}:historical-film:${index}` &&
        f.conceptId === `${s.studioId}:historical-concept:${index}` &&
        JSON.stringify([f.title,f.released.year,f.genre,f.criticScore,f.audienceScore,f.openingGross,f.totalGross]) === JSON.stringify(authored),
        'authored film differs from canonical starting manifest')
      requireFact(f.credits.every((c,i) => c.role === RIVAL_CREDIT_ROLES[i] && c.name === template.names![i] &&
        (professionContext?.originalProfession(c.talentId) ?? talent.get(c.talentId)?.role) === RIVAL_TEAM_ROLES[i] && h.employment.some(e=>e.studioId===s.studioId&&e.reason==='entry'&&e.terms.talentId===c.talentId&&e.terms.startWeek===0)), 'authored credit differs from canonical starting manifest')
      number(f.criticScore,0,100); number(f.audienceScore,0,100); number(f.openingGross,0); number(f.totalGross,f.openingGross)
    } else {
      exact(f,[...common,'scriptProjectId','result','directCommitment','studioRevenueReceived','settledWeek','releaseCommitmentId'])
      requireFact(f.provenance === 'simulation/v1','unknown film provenance')
      shared.film(f.result,concepts); number(f.directCommitment,0); number(f.studioRevenueReceived,0)
      text(f.scriptProjectId); text(f.releaseCommitmentId)
      requireFact(f.result.productionId === f.filmId && f.result.conceptId === f.conceptId,'film result identity mismatch')
      requireFact(f.result.releaseTick >= studios.get(f.studioId)!.enteredWeek! && f.result.releaseTick <= state.market.tick,'invalid live release chronology')
      if (f.settledWeek !== null) { integer(f.settledWeek); requireFact(f.settledWeek >= f.result.releaseTick && f.settledWeek <= state.market.tick,'invalid settlement') }
      liveIds.add(f.filmId)
    }
    text(f.filmId); text(f.conceptId); text(f.title); requireFact(GENRE_ORDER.includes(f.genre),'unknown genre')
    requireFact(studios.get(f.studioId)?.enteredWeek !== null && studios.has(f.studioId),'film owner inactive/unknown')
    requireFact(!filmIds.has(f.filmId),'duplicate film identity'); filmIds.add(f.filmId); films.set(f.filmId,f)
    list(f.credits); const people = new Set<string>()
    for (const credit of f.credits) {
      exact(credit,['talentId','role','name']); text(credit.name)
      requireFact(talent.get(credit.talentId)?.name === credit.name,'credit name differs from its exact person')
      requireFact(talent.has(credit.talentId) && !people.has(credit.talentId),'unknown or duplicated credit'); people.add(credit.talentId)
      requireFact(['writer','director','lead','antagonist','support','craft'].includes(credit.role),'unknown credit role')
    }
    requireFact(f.credits.length === 6 && new Set(f.credits.map(c => c.role)).size === 6,'complete canonical six-person credits required')
  }
  const contractIds = new Set<string>()
  const contractById = new Map(h.employment.map(e=>[e.contractId,e]))
  const employmentByPerson = new Map<string,typeof h.employment>()
  for(const e of h.employment){const rows=employmentByPerson.get(e.terms.talentId)??[];rows.push(e);employmentByPerson.set(e.terms.talentId,rows)}
  const intervals = new Map<string,[number,number][]>(); const employed = new Set(state.contracts.filter(c => c.startWeek <= state.market.tick && state.market.tick < c.endWeekExclusive).map(c => c.talentId))
  for (const [ordinal,e] of h.employment.entries()) {
    exact(e,['contractId','studioId','terms','endedWeek','reason']); text(e.contractId)
    requireFact(!contractIds.has(e.contractId),'contract identity collision'); contractIds.add(e.contractId)
    const studio = studios.get(e.studioId); requireFact(studio?.enteredWeek !== null && studio,'contract owner inactive/unknown')
    shared.contract(e.terms)
    const player=e.studioId===h.playerStudioId
    requireFact(e.contractId===`${e.studioId}:contract:${e.terms.talentId}:${e.terms.startWeek}${player?`:player-${ordinal}`:''}`,'contract identity differs from actual interval start')
    requireFact(talent.has(e.terms.talentId) && (e.terms.startWeek >= studio.enteredWeek! || (player&&e.reason==='existing-player-contract'&&h.origin==='migration')) && e.terms.startWeek <= state.market.tick,'unknown person or invalid employment chronology')
    requireFact((player?['renewal','player-contract','existing-player-contract']:['entry','renewal','replacement']).includes(e.reason) || e.reason === 'absorptionContinuation' && continuationOf(e.contractId) !== undefined,'unknown employment cause')
    if(e.reason==='existing-player-contract')requireFact(h.origin==='migration'&&e.terms.startWeek<=h.originWeek&&e.terms.endWeekExclusive>h.originWeek,'invalid observed migration contract')
    if (e.endedWeek !== null) { integer(e.endedWeek); requireFact(e.endedWeek >= e.terms.startWeek && e.endedWeek <= e.terms.endWeekExclusive && e.endedWeek <= state.market.tick,'invalid contract end') }
    const end = e.endedWeek ?? e.terms.endWeekExclusive
    const prior = intervals.get(e.terms.talentId) ?? []
    requireFact(prior.every(([a,b]) => end <= a || e.terms.startWeek >= b),'overlapping industry employers')
    prior.push([e.terms.startWeek,end]); intervals.set(e.terms.talentId,prior)
    if (e.studioId !== h.playerStudioId && e.terms.startWeek <= state.market.tick && state.market.tick < end) {
      requireFact(!employed.has(e.terms.talentId),'double employer'); employed.add(e.terms.talentId)
      requireFact(!state.founding?.applicantIds.includes(e.terms.talentId),'rival stole founding applicant')
    }
    if(player&&e.endedWeek===null&&end>state.market.tick)requireFact(state.contracts.some(c=>sameContractTerms(c,e.terms)),'player employment differs from actual contract')
  }
  requireFact(new Set(h.activeEmploymentOrdinals).size===h.activeEmploymentOrdinals.length,'duplicate employment index')
  for(const i of h.activeEmploymentOrdinals){integer(i);requireFact(i<h.employment.length,'employment index out of bounds')}
  for(const [i,e] of h.employment.entries()) requireFact(h.activeEmploymentOrdinals.includes(i)===(e.endedWeek===null&&e.terms.endWeekExclusive>state.market.tick), 'active employment index differs from contract interval')
  const businesses = new Set<string>(); const productionIds = new Set([...filmIds,...state.studio.activeProductions.map(p => p.id)])
  const conceptOwners = new Set<string>()
  const assignments=new Map<string,string>()
  const claimAssignment=(personId:string,workId:string)=>{
    requireFact(!assignments.has(personId),`person ${personId} has simultaneous active assignments`)
    assignments.set(personId,workId)
  }
  // `claim` is false for an actually closed business: its retained productions and drafts are
  // terminal history, its people were released at the closure week (the busy set skips them,
  // closure/v1 §3), so they must not hold a live assignment here (stabilization 2026-10-22, L-05).
  // P16 rebase (audit C-01, ledger merge rule): an absorbed business claims only the buyer-continued
  // productions the buyer has not cancelled, the exact set `buyerContinuedProductions` seats in the
  // busy set; its written-off (`stoppedProductions`) and buyer-cancelled work and every draft
  // (including `absorption-scripts/v2` stopped drafts) claim nobody, because availability released
  // those people at the absorption week (`absorbedWork.ts` header).
  const verifyParticipants=(p:Production,required:boolean,claim=true)=>{
    const expected=[{id:p.writerId,role:'writer',discipline:'writing'},{id:p.directorId,role:'director',discipline:'directing'},
      ...(['lead','antagonist','support'] as const).map(role=>({id:p.cast[role],role,discipline:'acting'})),
      ...p.craftIds.map(id=>({id,role:'craft',discipline:'craft'}))]
    requireFact(new Set(expected.map(e=>e.id)).size===expected.length,'one person fills more than one production role')
    requireFact(!required||p.participants!==undefined,'rival production requires frozen participants')
    if(p.participants){const actual=flattenParticipants(p.participants)
      requireFact(actual.length===expected.length&&actual.every((a,i)=>{
        const e=expected[i]!;return a.talentId===e.id&&a.role===e.role&&a.discipline===e.discipline&&a.name===talent.get(e.id)?.name
      }),'frozen participants differ from the production company and screenplay credit')
    }
    if(claim)for(const id of productionCompanyTalentIds([p]))claimAssignment(id,p.id)
  }
  for(const p of state.studio.activeProductions)verifyParticipants(p,false)
  for(const a of activeScriptWriterAssignments(state.scriptDevelopment,state.concepts))claimAssignment(a.talentId,`${h.playerStudioId}:${a.projectId}`)
  for (const b of h.businesses) {
    exact(b,['studioId','entryKey','account','standing','operations','development','productions','activeScriptOrdinals','activeRunFilmOrdinals','releaseAuthority','runs','projects','nextDecisionWeek','policy',...(rivalShelving?['screenplayShelving']:[]),...(rivalCostCutting?['costCutting']:[])])
    requireFact(!businesses.has(b.studioId) && studios.get(b.studioId)?.role === 'rival' && studios.get(b.studioId)!.enteredWeek !== null,'duplicate/unknown business'); businesses.add(b.studioId)
    requireFact(b.entryKey === `${b.studioId}:entry`,'entry key mismatch'); integer(b.nextDecisionWeek); standing(b.standing)
    if (rivalCostCutting) {
      const cutting: unknown = b.costCutting
      exact(cutting,['version','since']); requireFact(cutting.version === 1,'cost cutting: unknown version')
      if (cutting.since !== null) {
        integer(cutting.since,studios.get(b.studioId)!.enteredWeek!)
        requireFact(cutting.since <= state.market.tick,'cost cutting: future entry')
        list(b.productions); list(b.runs)
        requireFact(b.productions.length === 0 && b.runs.length === 0,'cost cutting requires no production or run')
        const since = cutting.since
        requireFact(!h.receipts.some(r => r.studioId === b.studioId && r.week > since &&
          (r.kind === 'filmAnnounced' || r.kind === 'laboratoryCommitted' ||
            (r.kind === 'employment' && r.toStudioId === b.studioId))), 'cost cutting has a later commitment')
        // Operational completion is permitted when its commitment predates entry.
        requireFact(!technology?.adoptions.some(a => a.studioId === b.studioId && a.committedWeek > since),
          'cost cutting has a later technology adoption')
      }
    }
    // P15B Wave 4 (closure/v1): an actually closed business is terminal history. Its decision cadence
    // ended at its closure week, and its weekly charges ran through that week and no further.
    const terminalWeek=closedWeekOf(b.studioId) ?? absorptionOf(b.studioId)?.week ?? null
    // The one live-work rule (C-01): see `verifyParticipants`. Writer claims below use `terminalWeek`.
    const absorbed=absorptionOf(b.studioId)
    // Read only as arrays of records, so a malformed record or row is refused here by name, never as a TypeError
    // (here, in claimsLiveWork and at the continuedIds read below; P16 rebase round 5 extends it to the rows).
    requireFact(absorbed===undefined||Array.isArray(absorbed.continuedProductions)&&Array.isArray(absorbed.workCancellations)
      &&[...absorbed.continuedProductions,...absorbed.workCancellations].every(row=>typeof row==='object'&&row!==null),'absorption work dispositions must be arrays')
    const claimsLiveWork=(p:Production)=>closedWeekOf(b.studioId)===null&&(absorbed===undefined||
      (closedWeekOf(absorbed.buyerId)===null && absorbed.continuedProductions.some(c=>c.productionId===p.id)&&!absorbed.workCancellations.some(c=>c.productionId===p.id)))
    const chargedThrough=terminalWeek===null?state.market.tick:Math.min(state.market.tick,terminalWeek)
    if(terminalWeek===null)requireFact(b.nextDecisionWeek>=state.market.tick && b.nextDecisionWeek<=Math.max(state.market.tick,studios.get(b.studioId)!.enteredWeek!)+TUNING.HOLLYWOOD_DECISION_WEEKS,'decision boundary differs from actual cadence')
    exact(b.policy,['version','affinities','negativeScale','marketingRatio','reserveWeeks'])
    requireFact(b.policy.version === 1,'unknown policy version'); exact(b.policy.affinities,GENRE_ORDER)
    for (const n of Object.values(b.policy.affinities)) number(n,0,10)
    number(b.policy.negativeScale,.5,2); number(b.policy.marketingRatio,0,1); integer(b.policy.reserveWeeks)
    exact(b.account,['openingBalance','openingBasis','cash','periods']); number(b.account.openingBalance,0); number(b.account.cash)
    requireFact(b.account.openingBasis === 'before-capacity-and-signing','unknown opening basis'); list(b.account.periods)
    requireFact(b.account.periods.length > 0,'missing reconciliation')
    let balance = b.account.openingBalance; let through = studios.get(b.studioId)!.enteredWeek!
    // P13B-S8: money is booked into the LAST period whose window holds the week —
    // that is what `moveRivalMoney` does — so each research fact is attributed to
    // exactly one period even when a lawful record carries an earlier period that
    // overlaps it.
    const periodOf = (week: number): number => {
      let index = -1
      for (const [i, period] of b.account.periods.entries()) if (period.fromWeek <= week && week <= period.throughWeek) index = i
      return index
    }
    const expectedCapacity = b.account.periods.map(() => 0)
    const expectedSpend = b.account.periods.map(() => 0)
    // R3: each own early release is charged `terminationCost` at its end receipt's week.
    const expectedTermination = b.account.periods.map(() => 0)
    if (rivalTermination) {
      for (const r of h.receipts) {
        if (r.kind !== 'employment' || r.reason !== 'termination' && !(era.rights && r.reason === 'absorptionExit') || r.studioId !== b.studioId) continue
        const interval = contractById.get(r.contractId), index = periodOf(r.week)
        if (interval !== undefined && index >= 0) expectedTermination[index]! += terminationCost(interval.terms, r.week)
      }
    }
    if (research) {
      for (const plan of plans) {
        if (plan.studioId !== b.studioId || plan.commitReceipt === null) continue
        const index = periodOf(plan.commitReceipt.week)
        if (index >= 0) expectedCapacity[index]! += plan.commitReceipt.cost
      }
      for (const project of researchProjects) {
        if (project.studioId !== b.studioId) continue
        for (const worked of project.weeks) {
          const index = periodOf(worked.week)
          if (index >= 0) expectedSpend[index]! += worked.spend
        }
      }
    }
    for (const [periodIndex, p] of b.account.periods.entries()) {
      exact(p,['fromWeek','throughWeek','opening','closing','movements']); integer(p.fromWeek); integer(p.throughWeek)
      requireFact(p.fromWeek >= through && p.throughWeek >= p.fromWeek && p.throughWeek <= state.market.tick,'period chronology'); through=p.throughWeek
      number(p.opening); number(p.closing); exact(p.movements,moneyKinds)
      if (technology !== undefined) {
        const inPeriod = (week: number) => week >= p.fromWeek && week <= p.throughWeek
        const access = technology.access.filter(a => a.studioId === b.studioId && a.acquiredWeek !== null && inPeriod(a.acquiredWeek)).reduce((s,a)=>s+a.accessCost,0)
        const adoption = technology.adoptions.filter(a => a.studioId === b.studioId && inPeriod(a.committedWeek)).reduce((s,a)=>s+a.equipmentCost+a.installationCost,0)
        requireFact(p.movements.technologyAdoption === -access-adoption, 'technology adoption movements do not reconcile with receipts')
      }
      if (research) {
        // Capital: exactly the plans this studio had ADMITTED in the period, at the
        // price its own approved quote named (audit item 10).
        requireFact(close(p.movements.researchCapacity, -expectedCapacity[periodIndex]!), 'research capacity movements do not reconcile with admitted plans')
        // Spend: exactly the weeks this studio's own projects worked in the period.
        requireFact(close(p.movements.researchSpend, -expectedSpend[periodIndex]!), 'research spend movements do not reconcile with project receipts')
        // No rival cancellation policy exists (P13B-S8, OPEN): these two kinds are
        // carried by the record and are zero until one is authored with receipts.
        requireFact(p.movements.technologyRestoration === 0 && p.movements.technologyRefund === 0, 'rival restoration or refund without a cancellation receipt')
      }
      if (rivalTermination) requireFact(close(p.movements.termination, -expectedTermination[periodIndex]!), 'rival termination movements do not reconcile with termination receipts')
      for (const [kind,n] of Object.entries(p.movements)) {
        const positive = kind === 'studioRevenue' || kind === 'loanPrincipal' || (rivalFacilityDisposal && kind === 'facilityDemolitionRefund') || (era.rights && kind === 'estateSaleProceeds')
        const signed = era.rights && (kind === 'rightsConsideration' || kind === 'acquisitionOutlay')
        number(n,positive ? 0 : -Infinity,positive || signed ? Infinity : 0)
      }
      requireFact(close(balance,p.opening) && close(p.opening+Object.values(p.movements).reduce((a,n)=>a+n,0),p.closing),'unreconciled money')
      balance=p.closing
    }
    requireFact(close(balance,b.account.cash),'cash differs from reconciliation')
    const template = HOLLYWOOD_STARTING_MANIFEST.studios[studios.get(b.studioId)!.row-1]!
    requireFact(b.account.openingBalance === template.capital,'opening balance differs from entry endowment')
    const movements = Object.fromEntries(moneyKinds.map(kind => [kind,b.account.periods.reduce((sum,p)=>sum+p.movements[kind],0)])) as Record<string,number>
    requireFact(close(movements.capacity!, -(TUNING.BASELINE_DEVELOPMENT_CASTING_CAPEX + TUNING.STAGE_STANDARD_CAPEX +
      TUNING.SCENERY_SHOP_CAPEX + TUNING.POST_BUILDING_CAPEX)),'capacity acquisition not paid exactly once')
    const employed = h.employment.filter(e=>e.studioId===b.studioId)
    const employmentForPerson=new Map<string,typeof employed>()
    for(const e of employed){const rows=employmentForPerson.get(e.terms.talentId)??[];rows.push(e);employmentForPerson.set(e.terms.talentId,rows)}
    const acquiredScripts=rivalScripts(b.studioId).flatMap(a=>a.continuedScripts)
    const acquiredById=new Map(acquiredScripts.map(r=>[r.project.id,r]))
    const scriptById=new Map([...b.development.projects,...acquiredScripts.map(r=>r.project)].map(p=>[p.id,p]))
    requireFact(scriptById.size===b.development.projects.length+acquiredScripts.length,'duplicate screenplay identity')
    const activeProductionById=new Map(b.productions.map(p=>[p.id,p]))
    // A linked continuation carries its original paid signing provenance, not a
    // second payment by this employer. Ordinary entry/replacement/renewal still pay.
    requireFact(close(movements.signing!, -employed.filter(e=>e.reason!=='absorptionContinuation').reduce((sum,e)=>sum+e.terms.signingBonus,0)),'signing bonuses do not reconcile')
    const personWeeks = employed.map(e=>Math.max(0,Math.min(state.market.tick,e.endedWeek ?? e.terms.endWeekExclusive)-e.terms.startWeek))
    requireFact(close(movements.payroll!, -employed.reduce((sum,e,i)=>sum+personWeeks[i]!*weeklySalary(e.terms.annualSalary),0)), 'payroll does not reconcile with employment intervals')
    const elapsed = chargedThrough-studios.get(b.studioId)!.enteredWeek!
    requireFact(close(movements.overhead!, -(elapsed*TUNING.OVERHEAD_BASE+personWeeks.reduce((a,b)=>a+b,0)*TUNING.OVERHEAD_PER_EMPLOYEE)), 'overhead does not reconcile')
    // P13B-S8: the costed four pay from entry; a Laboratory and its instruments pay
    // from their OWN operational week. Nothing is back-charged to a week the plant
    // did not exist, which is exactly the legacy zero-Opex grandfathering.
    const baseOpex=rivalCapacityOpex({...b,operations:{...b.operations,facilities:rivalStartingFacilities(b.studioId)}} as RivalBusiness)
    const plantOpex=h.receipts.reduce((sum,r)=>r.studioId!==b.studioId?sum
      :r.kind==='laboratoryOperational'?sum+Math.max(0,Math.min(chargedThrough,
        rivalFacilityDisposal ? h.receipts.find(d=>d.kind==='facilityDisposed'&&d.studioId===r.studioId&&d.facilityId===r.facilityId)?.week ?? chargedThrough : chargedThrough)
        -r.week)*TUNING.RESEARCH_LABORATORY_WEEKLY_OPERATING_COST
      :r.kind==='instrumentOperational'?sum+Math.max(0,chargedThrough-r.week)*instrumentWeeklyOperatingCost(r.technologyId):sum,0)
    requireFact(close(movements.facilityOpex!, -(elapsed*baseOpex+plantOpex)), 'facility operating costs do not reconcile')
    for(const kind of ['development','production','marketing'] as const) requireFact(close(movements[kind]!, -b.projects.reduce((sum,p)=>sum+p[kind],0)-(kind==='development'?0:rivalCosts(b.studioId).reduce((sum,p)=>sum+p[kind],0))), `${kind} commitments do not reconcile`)
    if(acquiredScripts.length>0)for(const kind of ['production','marketing'] as const){
      const expected=b.account.periods.map(()=>0)
      for(const cost of [...b.projects,...rivalCosts(b.studioId)])if(cost.announcedWeek!==null){const at=periodOf(cost.announcedWeek);requireFact(at>=0||cost[kind]===0,'native carried cost has no actual account period');if(at>=0)expected[at]!-=cost[kind]}
      for(const [index,period] of b.account.periods.entries())requireFact(close(period.movements[kind],expected[index]!),`native carried ${kind} period differs from actual announcements`)
    }
    const ownedFilms = h.films.filter(f=>f.studioId===b.studioId && f.provenance==='simulation/v1')
    const ownedFilmById=new Map(ownedFilms.map(f=>[f.filmId,f]))
    requireFact(close(movements.studioRevenue!, ownedFilms.reduce((sum,f)=>sum+(f.provenance==='simulation/v1'?f.studioRevenueReceived:0),0) - (absorptionOf(b.studioId)?.runReceipts.reduce((sum,r)=>sum+r.revenue,0) ?? 0)
      + (era.rights ? [...(era.absorptions?.values() ?? [])].filter(a=>a.buyerId===b.studioId).reduce((sum,a)=>sum+a.runReceipts.reduce((paid,r)=>paid+r.revenue,0),0) : 0)), 'studio revenue does not reconcile')
    list(b.productions); list(b.runs); list(b.projects)
    for (const p of b.productions) {
      shared.production(p,concepts); requireFact(!productionIds.has(p.id),'production identity collision'); productionIds.add(p.id)
      verifyParticipants(p,true,claimsLiveWork(p))
      const script=b.development.projects.find(s=>s.productionId===p.id)??acquiredScripts.find(r=>r.project.productionId===p.id)?.project
      requireFact(script?.writerId===p.writerId,'production writer differs from its costed screenplay')
      for(const id of [p.writerId,...productionCompanyTalentIds([p])]){
        const at=id===p.writerId?script!.commissionedWeek:p.startTick
        const sourceWriter=id===p.writerId?acquiredById.get(script!.id):undefined
        const history=sourceWriter?h.employment.filter(e=>e.studioId===rivalScripts(b.studioId).find(a=>a.continuedScripts.includes(sourceWriter))!.targetId):employed
        requireFact(history.some(e=>e.terms.talentId===id&&e.terms.startWeek<=at&&at<(e.endedWeek??e.terms.endWeekExclusive)), 'rival production lacks its historical employer authority')
      }
    }
    if(terminalWeek===null)for(const a of activeScriptWriterAssignments(b.development,h.concepts))claimAssignment(a.talentId,`${b.studioId}:${a.projectId}`)
    list(b.activeScriptOrdinals);list(b.activeRunFilmOrdinals)
    requireFact(b.activeScriptOrdinals.length<=2 && new Set(b.activeScriptOrdinals).size===b.activeScriptOrdinals.length, 'bounded unique active screenplay index')
    for(const i of b.activeScriptOrdinals){integer(i);requireFact(i<b.development.projects.length,'screenplay index out of bounds')}
    for(const i of b.activeRunFilmOrdinals){integer(i);requireFact(i<h.films.length,'run film index out of bounds')}
    // P14D.1 (Save43): counts name active ready screenplays; a shelved one is ready, out of the
    // active index, and retried only after the week it was shelved. Both lists are sorted by ordinal.
    const shelvedOrdinals=new Set<number>()
    if(rivalShelving) {
      const shelving:unknown=b.screenplayShelving
      exact(shelving,['version','rejections','shelved','commissionHoldUntilWeek'])
      requireFact(shelving.version===1,'screenplay shelving: unknown version')
      list(shelving.rejections); list(shelving.shelved); integer(shelving.commissionHoldUntilWeek)
      let prior=-1
      for(const r of shelving.rejections) {
        exact(r,['ordinal','count']); integer(r.ordinal); integer(r.count)
        requireFact(r.ordinal>prior,'screenplay shelving: rejection counts are not sorted and unique by ordinal'); prior=r.ordinal
        requireFact(r.count>=1&&r.count<=TUNING.HOLLYWOOD_SHELVE_AFTER_REJECTIONS,'screenplay shelving: a rejection count lies outside [1, the shelving threshold]')
        requireFact(b.activeScriptOrdinals.includes(r.ordinal)&&b.development.projects[r.ordinal]?.status==='ready','screenplay shelving: a rejection count names a screenplay that is not active and ready')
      }
      prior=-1
      for(const e of shelving.shelved) {
        exact(e,['ordinal','week','retryWeek']); integer(e.ordinal); integer(e.week); integer(e.retryWeek)
        requireFact(e.ordinal>prior,'screenplay shelving: shelved screenplays are not sorted and unique by ordinal'); prior=e.ordinal
        requireFact(b.development.projects[e.ordinal]?.status==='ready','screenplay shelving: a shelved screenplay must be ready and unproduced')
        requireFact(!b.activeScriptOrdinals.includes(e.ordinal),'screenplay shelving: a shelved screenplay is still in the active index')
        requireFact(e.week<=state.market.tick&&e.retryWeek>e.week,'screenplay shelving: a retry week must follow its shelving week')
        shelvedOrdinals.add(e.ordinal)
      }
    }
    for(const [ordinal,p] of b.development.projects.entries()) requireFact((b.activeScriptOrdinals.includes(ordinal)||shelvedOrdinals.has(ordinal))===(p.status!=='produced'), 'active screenplay index differs from lifecycle')
    for(const [i,run] of b.runs.entries()) requireFact(h.films[b.activeRunFilmOrdinals[i]!]?.filmId===run.productionId, 'active run index differs from film identity')
    requireFact(b.activeRunFilmOrdinals.length===b.runs.length,'active run index size')
    shared.operations(b.operations,b.productions); shared.development(b.development)
    const costedFacilities=rivalStartingFacilities(b.studioId)
    requireFact(b.operations.facilities.length>=costedFacilities.length&&costedFacilities.every((expected,i)=>{
      const f=b.operations.facilities[i]!;return f.id===expected.id&&f.name===expected.name&&f.capability===expected.capability&&f.capacity===expected.capacity
    }), 'rival facilities differ from their costed configuration')
    // P13B-S8: every body a rival holds BEYOND its costed four is a Laboratory it
    // planned, paid for and completed — proved by its own receipts, because a rival
    // owns no placement. Two at most, four seats each.
    const laboratories=b.operations.facilities.slice(costedFacilities.length)
    requireFact(laboratories.length<=2,'a rival holds at most two Research Laboratories')
    for (const f of laboratories) {
      requireFact(f.capability==='laboratory'&&f.capacity===TUNING.RESEARCH_LABORATORY_CAPACITY,'rival capacity beyond its costed configuration')
      const operational=h.receipts.filter(r=>r.kind==='laboratoryOperational'&&r.studioId===b.studioId&&r.facilityId===f.id)
      requireFact(operational.length===1,'rival Laboratory without its operational receipt')
      const committed=h.receipts.filter(r=>r.kind==='laboratoryCommitted'&&r.studioId===b.studioId&&r.facilityId===f.id)
      requireFact(committed.length===1,'rival Laboratory without its commitment receipt')
      const commitment=committed[0]!
      requireFact(commitment.kind==='laboratoryCommitted','rival Laboratory without its commitment receipt')
      const plan=plans.find(row=>row.id===commitment.planId)
      requireFact(plan&&plan.studioId===b.studioId&&plan.status==='started'&&plan.commitReceipt?.week===commitment.week,'rival Laboratory without its admitted plan')
    }
    const continuedIds=new Set(absorptionOf(b.studioId)?.continuedProductions.map(p=>p.productionId)??[])
    const sourceOperatedProductions=b.productions.filter(p=>!continuedIds.has(p.id))
    const assignments=continuedForBuyer(b.studioId)
    const foreign=assignments.flatMap(a=>{
      const source=h.businesses.find(row=>row.studioId===a.targetId)
      requireFact(source,'continued operator source business missing')
      return source.productions.filter(p=>a.continuedProductions.some(row=>row.productionId===p.id) && !a.workCancellations.some(row=>row.productionId===p.id))
    })
    const operatingProductions=[...sourceOperatedProductions,...foreign]
    const operatingOperations={...b.operations,workflows:[...b.operations.workflows,...assignments.flatMap(a=>a.buyerWorkflows)]}
    if(foreign.length>0) {
      requireFact(operatingProductions.length===1,'rival continued work violates native one-production operation')
      requireFact(!rivalCostCutting || b.costCutting.since===null,'cost cutting has actual continued production')
    }
    assertStudioOperationsInvariants(operatingOperations,operatingProductions,{facilityPolicy:'configured'})
    const ownedConcepts = b.development.projects.map(p=>{const c=hollywoodConcepts.get(p.conceptId);requireFact(c,'screenplay concept owner missing');return c})
    // P15B Wave 4: a closed business's screenplays are judged as they stood at its closure week.
    assertScriptDevelopmentInvariants(b.development,{currentWeek:chargedThrough,concepts:ownedConcepts,talent:state.talent,
      studioId:b.studioId,retirementWriting,
      contracts:employed.filter(e=>e.endedWeek===null||(terminalWeek!==null&&e.endedWeek===terminalWeek)).map(e=>e.terms),
      operations:b.operations,activeProductions:b.productions,current49ProductionScripts:new Map(acquiredScripts.filter(r=>r.project.productionId!==null).map(r=>[r.project.productionId!,r.project])),
      releasedFilms:ownedFilms.flatMap(f=>f.provenance==='simulation/v1'?[f.result]:[])})
    exact(b.releaseAuthority,['commitments']); list(b.releaseAuthority.commitments)
    for (const c of b.releaseAuthority.commitments) {
      exact(c,['productionId','commitmentId','committedAtWeek']); integer(c.committedAtWeek)
      requireFact(c.commitmentId === `release-commitment-${c.productionId}` && b.productions.some(p=>p.id===c.productionId && p.remainingTicks===1),'invalid release commitment')
    }
    for (const [ordinal,p] of b.projects.entries()) {
      exact(p,['scriptProjectId','conceptId','conceptOrdinal','productionId','development','production','marketing','announcedWeek'])
      const script=b.development.projects[ordinal]
      requireFact(script?.id===p.scriptProjectId && script.conceptId===p.conceptId && script.productionId===p.productionId, 'project cost ordinal, concept or production link mismatch')
      integer(p.conceptOrdinal);requireFact(h.concepts[p.conceptOrdinal]?.id===p.conceptId,'project concept index mismatch')
      requireFact(!conceptOwners.has(p.conceptId),'original screenplay concept has more than one costed owner');conceptOwners.add(p.conceptId)
      number(p.development,0); number(p.production,0); number(p.marketing,0)
      requireFact(p.productionId===null ? p.announcedWeek===null&&p.production===0&&p.marketing===0 : p.announcedWeek!==null,'paid production lost its actual announcement boundary')
      if(p.announcedWeek!==null) {integer(p.announcedWeek);requireFact(p.announcedWeek<=state.market.tick,'future announcement')}
      const production=p.productionId===null?undefined:activeProductionById.get(p.productionId)
      if(production)requireFact(production.startTick===p.announcedWeek&&close(production.budget.negative,p.production)&&close(production.budget.marketing,p.marketing),'active production budget or date differs from paid commitment')
    }
    const ownedIds = new Set(ownedFilms.map(f=>f.filmId))
    const costs = new Map<string,(typeof b.projects)[number]>()
    for(const p of [...b.projects,...rivalCosts(b.studioId)]) {
      requireFact(!costs.has(p.scriptProjectId),'duplicate project cost owner');costs.set(p.scriptProjectId,p)
      requireFact(p.productionId === null || activeProductionById.get(p.productionId)?.conceptId===p.conceptId ||
        ownedFilmById.get(p.productionId)?.conceptId===p.conceptId, 'costed production missing actual owner')
    }
    requireFact(costs.size === b.development.projects.length+acquiredScripts.filter(r=>r.project.productionId!==null).length, 'development project missing cost authority')
    const runs = new Set<string>()
    for (const run of b.runs) {
      shared.run(run,ownedIds,concepts); requireFact(!runs.has(run.productionId),'duplicate run');runs.add(run.productionId)
      const film=films.get(run.productionId);requireFact(film?.provenance==='simulation/v1','run owner missing')
      const expected=openTheatricalRun(film.result,film.result.boxOffice.opening,film.result.boxOffice.opening>0?film.result.boxOffice.total/film.result.boxOffice.opening:1,film.result.releaseTick)
      const elapsed=Math.min(expected.totalWeeks,state.market.tick-film.result.releaseTick)
      const gross=expected.weeklyGross.slice(0,elapsed).reduce((a,b)=>a+b,0)
      requireFact(run.weekIndex===elapsed&&run.status==='active'&&run.weekIndex<run.totalWeeks&&run.totalWeeks===expected.totalWeeks&&run.releaseTick===expected.releaseTick&&run.conceptId===expected.conceptId&&run.studioShare===expected.studioShare&&run.economyModelVersion===expected.economyModelVersion&&JSON.stringify(run.weeklyGross)===JSON.stringify(expected.weeklyGross)&&close(run.cumulativeGrossPaid,gross)&&close(run.cumulativeStudioRevenuePaid,gross*expected.studioShare)&&close(film.studioRevenueReceived,run.cumulativeStudioRevenuePaid), 'theatrical run differs from canonical schedule or paid prefix')
    }
    for (const f of ownedFilms) if(f.provenance==='simulation/v1') {
      const cost=costs.get(f.scriptProjectId)
      const script=scriptById.get(f.scriptProjectId)
      requireFact(script?.status==='produced' && script.productionId===f.filmId && cost?.productionId===f.filmId &&
        cost.conceptId===f.conceptId && close(f.directCommitment,cost.development+cost.production+cost.marketing), 'live film lacks its costed completed project')
      requireFact(f.releaseCommitmentId===`release-commitment-${f.filmId}`, 'live film lacks canonical release commitment')
      for(const credit of f.credits) {
        const at=credit.role==='writer'?script!.commissionedWeek:cost!.announcedWeek!
        const sourceWriter=credit.role==='writer'?acquiredById.get(script!.id):undefined
        const history=sourceWriter?h.employment.filter(e=>e.studioId===rivalScripts(b.studioId).find(a=>a.continuedScripts.includes(sourceWriter))!.targetId&&e.terms.talentId===credit.talentId):employmentForPerson.get(credit.talentId)
        requireFact(history?.some(e=>e.terms.startWeek<=at&&at<(e.endedWeek??e.terms.endWeekExclusive)), 'archived film credit lacks historical employer authority')
      }
      requireFact((f.settledWeek===null) === runs.has(f.filmId),'live/settled film run mismatch')
      if(f.settledWeek!==null){const run=openTheatricalRun(f.result,f.result.boxOffice.opening,f.result.boxOffice.opening>0?f.result.boxOffice.total/f.result.boxOffice.opening:1,f.result.releaseTick)
        requireFact(f.settledWeek===f.result.releaseTick+run.totalWeeks-1&&close(f.studioRevenueReceived,run.weeklyGross.reduce((a,b)=>a+b*run.studioShare,0)), 'settled film revenue or date differs from canonical run')}
      requireFact(f.result.participants && f.result.directorId===f.result.participants.director.talentId &&
        f.credits.length===flattenParticipants(f.result.participants).length && f.credits.every((c,i)=>{
          const p=flattenParticipants(f.result.participants!)[i]!
          const discipline=c.role==='writer'?'writing':c.role==='director'?'directing':c.role==='craft'?'craft':'acting'
          return p.talentId===c.talentId&&p.role===c.role&&p.name===c.name&&p.discipline===discipline
        }), 'live credit differs from release result')
    }
  }
  requireFact(businesses.size === h.identities.filter(s=>s.role==='rival'&&s.enteredWeek!==null).length,'entry missing business')
  requireFact(conceptOwners.size===h.concepts.length,'original screenplay concept has no costed owner')
  const events = new Set<string>()
  for (const e of h.careerEvents) {
    shared.career(e,liveIds); requireFact(!events.has(e.eventId),'duplicate career event'); events.add(e.eventId)
    const f=films.get(e.filmId); requireFact(f?.provenance==='simulation/v1' && f.credits.some(c=>c.talentId===e.talentId&&c.role===e.role),'career credit does not match live film')
    requireFact(e.eventId===`${e.filmId}:${e.talentId}`&&e.filmTitle===f.title&&e.releaseWeek===f.result.releaseTick&&e.genre===f.genre&&e.realizedOpening===f.result.boxOffice.opening&&e.realizedTotal===f.result.boxOffice.total&&e.criticScore===f.result.criticScore,'career identity or frozen film facts mismatch')
  }
  requireFact(h.careerEvents.length===liveIds.size*6,'live industry film missing its six shared career consequences')
  const businessById=new Map(h.businesses.map(b=>[b.studioId,b]))
  const costByProduction=new Map(h.businesses.flatMap(b=>[...b.projects,...rivalCosts(b.studioId)].flatMap(p=>p.productionId===null?[]:[[p.productionId,{studioId:b.studioId,cost:p}] as const])))
  const receiptGroups=new Map<string,typeof h.receipts>()
  const grouped=(kind:string,id:string)=>receiptGroups.get(`${kind}:${id}`)??[]
  const receiptIds=new Set<string>(); let priorWeek=h.originWeek
  for (const r of h.receipts) {
    const base=['eventId','week','studioId']
    const extra = {studioEntered:['entryKey','origin'],employment:['talentId','fromStudioId','toStudioId','contractId','reason'],filmAnnounced:['productionId','conceptId'],filmReleased:['productionId','conceptId','before','after'],filmSettled:['productionId'],technologyAdopted:technology === undefined ? undefined : ['adoptionId'],
      // P13B-S8: the five rival research kinds exist only under the V27 policy.
      laboratoryCommitted:research?['planId','facilityId']:undefined, laboratoryOperational:research?['facilityId']:undefined,
      instrumentOperational:research?['facilityId','technologyId']:undefined,
      researchSeatAssigned:research?['projectId','talentId']:undefined, researchCompleted:research?['projectId']:undefined,
      // P14D.1: a rival's shelving receipt exists only under the Save43 era.
      screenplayShelved:rivalShelving?['scriptProjectId','conceptId','rejections']:undefined,
      facilityDisposed:rivalFacilityDisposal?['facilityId','planId','blueprintId','refund']:undefined}[r.kind]
    requireFact(extra,'unknown receipt kind'); exact(r,[...base,'kind',...extra])
    integer(r.week); requireFact(r.week>=priorWeek&&r.week<=state.market.tick,'receipt chronology'); priorWeek=r.week
    const owner=studios.get(r.studioId)
    requireFact(owner&&owner.enteredWeek!==null&&owner.enteredWeek<=r.week,'unknown or not-yet-entered receipt studio'); text(r.eventId)
    requireFact(!receiptIds.has(r.eventId),'duplicate receipt'); receiptIds.add(r.eventId)
    requireFact(/^industry-event-\d+$/.test(r.eventId) && Number(r.eventId.slice(15)) < h.nextReceipt,'receipt high water mark')
    if(r.kind==='employment') {
      const interval=contractById.get(r.contractId)
      requireFact(interval&&interval.terms.talentId===r.talentId&&interval.studioId===r.studioId,'unknown or inconsistent employment receipt subject')
      if(r.toStudioId===null)requireFact(r.fromStudioId===r.studioId&&interval.endedWeek===r.week&&
        (r.reason==='expiry'&&interval.terms.endWeekExclusive===r.week || r.reason==='termination'&&(rivalTermination||r.studioId===h.playerStudioId)&&r.week<interval.terms.endWeekExclusive
          // P15B Wave 4 (closure/v1 §3): the studio's actual closure ended the interval at its closure week.
          || r.reason==='closure'&&closedWeekOf(r.studioId)===r.week&&r.week<interval.terms.endWeekExclusive
          || absorptionEnd(r.studioId,r.contractId,r.week,r.reason)),'employment end receipt differs from actual end')
      else {
        const prior=employmentByPerson.get(r.talentId)!.find(e=>e!==interval&&e.studioId===r.studioId&&e.endedWeek===r.week&&e.terms.endWeekExclusive>r.week)
        requireFact(r.toStudioId===r.studioId&&r.week===(interval.reason==='existing-player-contract'?h.originWeek:interval.terms.startWeek)&&r.reason===interval.reason&&
          r.fromStudioId===(r.reason==='absorptionContinuation'?continuationOf(r.contractId)?.a.targetId:r.reason==='renewal'&&prior?r.studioId:null),'employment start receipt differs from actual transition')
        if(r.reason==='renewal')requireFact(employmentByPerson.get(r.talentId)!.some(e=>e!==interval&&e.studioId===r.studioId&&e.endedWeek!==null&&e.endedWeek<=r.week),'renewal lacks earlier employment')
      }
    }
    if(r.kind==='studioEntered')requireFact(businessById.get(r.studioId)?.entryKey===r.entryKey&&r.week===owner.enteredWeek&&r.origin===(r.week===h.originWeek?h.origin:'scheduled'),'entry receipt differs from actual studio entry')
    if(r.kind==='filmAnnounced'){
      const row=costByProduction.get(r.productionId)
      requireFact(row&&row.studioId===r.studioId&&row.cost.conceptId===r.conceptId&&row.cost.announcedWeek===r.week,'announcement receipt has no matching paid project')
    }
    if(r.kind==='filmReleased'||r.kind==='filmSettled'){
      const f=films.get(r.productionId)
      requireFact(f?.provenance==='simulation/v1'&&f.studioId===r.studioId,'film receipt owner differs from live film')
      if(r.kind==='filmReleased'){requireFact(f.conceptId===r.conceptId&&f.result.releaseTick===r.week,'release receipt differs from actual film');standing(r.before);standing(r.after)}
      else requireFact(f.settledWeek===r.week,'settlement receipt differs from actual final payment')
    }
    if(r.kind==='technologyAdopted') requireFact(technology?.adoptions.some(a=>a.id===r.adoptionId&&a.studioId===r.studioId&&a.operationalWeek===r.week),'adoption receipt has no matching operational capability')
    // P13B-S8: "no rival authority without a receipt" holds in both directions —
    // each receipt names a fact the roots actually carry.
    if(r.kind==='laboratoryCommitted') {
      requireFact(r.studioId!==h.playerStudioId,'a rival research receipt cannot name the player')
      const plan=plans.find(row=>row.id===r.planId)
      requireFact(plan&&plan.studioId===r.studioId&&plan.status==='started'&&plan.commitReceipt?.week===r.week,'Laboratory commitment receipt has no admitted plan')
    }
    if(r.kind==='laboratoryOperational') {
      requireFact(r.studioId!==h.playerStudioId,'a rival research receipt cannot name the player')
      const business=businessById.get(r.studioId)
      requireFact(business?.operations.facilities.some(f=>f.id===r.facilityId&&f.capability==='laboratory') ||
        (rivalFacilityDisposal && h.receipts.some(d=>d.kind==='facilityDisposed'&&d.studioId===r.studioId&&d.facilityId===r.facilityId)),
        rivalFacilityDisposal ? 'Laboratory operational receipt has no Laboratory or validated disposal' : 'Laboratory operational receipt has no Laboratory')
    }
    if(r.kind==='facilityDisposed') { text(r.facilityId); text(r.planId); text(r.blueprintId); number(r.refund,0) }
    if(r.kind==='instrumentOperational') {
      requireFact(r.studioId!==h.playerStudioId,'a rival research receipt cannot name the player')
      const business=businessById.get(r.studioId)
      requireFact(business?.operations.facilities.some(f=>f.id===r.facilityId&&f.capability==='laboratory'),'instrument receipt has no Laboratory')
      requireFact(isTechnologyId(r.technologyId) && instrumentReceiptTechnology(technologyEntry(r.technologyId).instrumentBlueprintId) === r.technologyId, 'instrument receipt must identify the technology that introduced its physical module')
    }
    if(r.kind==='researchSeatAssigned') {
      requireFact(r.studioId!==h.playerStudioId,'a rival research receipt cannot name the player')
      const project=researchProjects.find(row=>row.id===r.projectId)
      requireFact(project&&project.studioId===r.studioId&&project.seats.some(seat=>seat.talentId===r.talentId&&seat.assignedWeek===r.week),'seat receipt has no assigned seat')
    }
    if(r.kind==='researchCompleted') {
      requireFact(r.studioId!==h.playerStudioId,'a rival research receipt cannot name the player')
      const project=researchProjects.find(row=>row.id===r.projectId)
      requireFact(project&&project.studioId===r.studioId&&project.completedWeek===r.week,'completion receipt has no completed project')
    }
    if(r.kind==='screenplayShelved') {
      const business=businessById.get(r.studioId)
      const ordinal=business?.development.projects.findIndex(p=>p.id===r.scriptProjectId)??-1
      const acquired=rivalScripts(r.studioId).flatMap(a=>a.continuedScripts.map(row=>({a,row}))).find(x=>x.row.project.id===r.scriptProjectId)
      requireFact(business&&(acquired?acquired.row.originalScript.conceptId===r.conceptId:ordinal>=0&&business.projects[ordinal]?.conceptId===r.conceptId),'screenplayShelved receipt names no costed screenplay of its rival')
      integer(r.rejections,1)
      if(acquired)requireFact(r.rejections===TUNING.HOLLYWOOD_SHELVE_AFTER_REJECTIONS,'screenplayShelved receipt lacks native rejection threshold')
      if(acquired){const entry=acquired.a.scriptShelving.shelved.find(e=>e.projectId===r.scriptProjectId);requireFact(entry?entry.week===r.week:acquired.row.project.status!=='ready','acquired screenplayShelved differs from actual native lifecycle')}
      else {const entry=business.screenplayShelving.shelved.find(e=>e.ordinal===ordinal);requireFact(entry?entry.week===r.week:business.development.projects[ordinal]!.status!=='ready','screenplayShelved receipt differs from the shelved screenplay')}
    }
    const key=r.kind==='employment'?`${r.kind}:${r.contractId}:${r.toStudioId===null?'end':'start'}`:r.kind==='studioEntered'?`${r.kind}:${r.studioId}`:r.kind==='technologyAdopted'?`${r.kind}:${r.adoptionId}`
      :r.kind==='screenplayShelved'?`${r.kind}:${r.studioId}:${r.scriptProjectId}`
      :r.kind==='filmAnnounced'||r.kind==='filmReleased'||r.kind==='filmSettled'?`${r.kind}:${r.productionId}`:`${r.kind}:${r.eventId}`
    const rows=receiptGroups.get(key)??[];rows.push(r);receiptGroups.set(key,rows)
    if(r.kind==='screenplayShelved')requireFact(rows.length===1,'a screenplay carries more than one screenplayShelved receipt')
  }
  requireFact(h.nextReceipt===h.receipts.length,'receipt sequence cannot be erased or have gaps')
  for(const adoption of technology?.adoptions ?? []) if(adoption.studioId!==h.playerStudioId&&adoption.operationalWeek!==null) requireFact(grouped('technologyAdopted',adoption.id).length===1,'missing or repeated public adoption consequence')
  for(const [index,r] of h.receipts.entries()) requireFact(r.eventId===`industry-event-${index}`,'noncanonical receipt sequence')
  for(const b of h.businesses) {
    const identity=studios.get(b.studioId)!
    const entries=grouped('studioEntered',b.studioId)
    requireFact(entries.length===1 && entries[0]!.kind==='studioEntered' && entries[0]!.entryKey===b.entryKey && entries[0]!.week===identity.enteredWeek, 'missing or repeated entry receipt')
    const entry=entries[0]!
    requireFact(entry.kind==='studioEntered' && entry.origin===(identity.enteredWeek===h.originWeek?h.origin:'scheduled'), 'entry provenance mismatch')
    if(h.origin==='fresh' && identity.row<=4) requireFact(h.films.filter(f=>f.studioId===b.studioId&&f.provenance==='authored-start/v1').length===2,'canonical starting film missing')
  }
  for(const e of h.employment) {
    const starts=grouped('employment',`${e.contractId}:start`)
    requireFact(starts.length===1 && starts[0]!.kind==='employment' && starts[0]!.talentId===e.terms.talentId && starts[0]!.week===(e.reason==='existing-player-contract'?h.originWeek:e.terms.startWeek) && starts[0]!.reason===e.reason, 'employment interval lacks exact signing or observation receipt')
    const ends=grouped('employment',`${e.contractId}:end`)
    const terminated=ends.length===1&&ends[0]!.kind==='employment'&&ends[0]!.reason==='termination'&&(rivalTermination||e.studioId===h.playerStudioId)
    const absorbedEnd=ends.length===1&&ends[0]!.kind==='employment'&&absorptionEnd(e.studioId,e.contractId,e.endedWeek!,ends[0]!.reason)
    const closedEnd=ends.length===1&&ends[0]!.kind==='employment'&&ends[0]!.reason==='closure'&&closedWeekOf(e.studioId)===e.endedWeek
    if(terminated&&e.studioId===h.playerStudioId){const lawful=terminationLaw(e.terms,e.endedWeek!,e.contractId);requireFact(state.ledger.some(row=>row.kind==='termination'&&row.talentId===e.terms.talentId&&row.week===e.endedWeek&&lawful.some(charge=>close(row.amount,-charge))),'employment termination lacks its actual player payment')}
    // 1364: a row the Save47 funding context names was paid from the recruitment fund (its allocation
    // is proven by foundingFunding.ts); every other row keeps the cash rule exactly as before.
    if(e.studioId===h.playerStudioId&&e.reason!=='existing-player-contract'&&e.reason!=='absorptionContinuation'&&!(h.origin==='fresh'&&e.reason==='player-contract'&&e.terms.startWeek===0)&&!(foundingFunding?.fundedContractIds.has(e.contractId)??false))
      requireFact(state.ledger.some(row=>row.kind==='signingBonus'&&row.talentId===e.terms.talentId&&row.week===e.terms.startWeek&&close(row.amount,-e.terms.signingBonus)),'employment start lacks its actual player signing payment')
    requireFact(ends.length===(e.endedWeek===e.terms.endWeekExclusive||terminated||closedEnd||absorbedEnd?1:0),'employment interval lacks exact end receipt or has an extra one')
    if(e.endedWeek!==null&&e.endedWeek<e.terms.endWeekExclusive&&!terminated&&!closedEnd&&!absorbedEnd)requireFact(employmentByPerson.get(e.terms.talentId)!.some(next=>next!==e&&next.studioId===e.studioId&&next.reason==='renewal'&&next.terms.startWeek===e.endedWeek),'early interval end lacks actual replacement renewal')
  }
  // 1364 (1364-A §3 "group reconciliation"): for every talent/week signing group that holds a funded
  // interval, each ordinary interval consumes one distinct matching cash row; a cash row left over
  // is attributable only to a funded interval and refuses as a double payment. A group with no
  // funded interval keeps the per-row rule above unchanged.
  if(foundingFunding!==undefined&&foundingFunding.fundedContractIds.size>0) {
    const groups=new Map<string,{talentId:string;week:number;funded:number;ordinary:number[]}>()
    for(const e of h.employment) {
      if(e.studioId!==h.playerStudioId||e.reason==='existing-player-contract'||e.reason==='absorptionContinuation')continue
      if(h.origin==='fresh'&&e.reason==='player-contract'&&e.terms.startWeek===0)continue
      const key=`${e.terms.talentId}:${e.terms.startWeek}`
      const group=groups.get(key)??{talentId:e.terms.talentId,week:e.terms.startWeek,funded:0,ordinary:[]}
      if(foundingFunding.fundedContractIds.has(e.contractId))group.funded++;else group.ordinary.push(e.terms.signingBonus)
      groups.set(key,group)
    }
    for(const group of groups.values()) {
      if(group.funded===0)continue
      const pool=state.ledger.filter(row=>row.kind==='signingBonus'&&row.talentId===group.talentId&&row.week===group.week)
      for(const bonus of group.ordinary) {
        const i=pool.findIndex(row=>close(row.amount,-bonus))
        requireFact(i>=0,'employment start lacks its actual player signing payment')
        pool.splice(i,1)
      }
      requireFact(pool.length===0,`founding signature of ${group.talentId} at week ${group.week} also carries a cash signing payment (double payment)`)
    }
  }
  for(const c of state.contracts.filter(c=>c.startWeek<=state.market.tick&&state.market.tick<c.endWeekExclusive))requireFact(h.activeEmploymentOrdinals.some(i=>{const e=h.employment[i]!;return e.studioId===h.playerStudioId&&sameContractTerms(e.terms,c)}),'actual player contract lacks industry employment observation')
  for(const b of h.businesses) for(const p of [...b.projects,...rivalCosts(b.studioId)]) {
    const announcements=p.productionId===null?[]:grouped('filmAnnounced',p.productionId)
    requireFact(p.announcedWeek===null ? announcements.length===0 : announcements.length===1 && announcements[0]!.kind==='filmAnnounced' && announcements[0]!.conceptId===p.conceptId && announcements[0]!.week===p.announcedWeek, 'announcement differs from actual commitment')
  }
  if(rivalShelving) for(const b of h.businesses) for(const e of b.screenplayShelving.shelved) {
    const receipts=grouped('screenplayShelved',`${b.studioId}:${b.development.projects[e.ordinal]!.id}`)
    requireFact(receipts.length===1&&receipts[0]!.week===e.week,'screenplay shelving: a shelved screenplay lacks its exact screenplayShelved receipt')
  }
  for(const f of h.films) if(f.provenance==='simulation/v1') {
    const releases=grouped('filmReleased',f.filmId)
    requireFact(releases.length===1 && releases[0]!.kind==='filmReleased' && releases[0]!.conceptId===f.conceptId && releases[0]!.week===f.result.releaseTick, 'live film lacks exact release receipt')
    const settlements=grouped('filmSettled',f.filmId)
    requireFact(f.settledWeek===null ? settlements.length===0 : settlements.length===1&&settlements[0]!.week===f.settledWeek, 'settlement receipt mismatch')
  }
  const firstChartWeek=h.originWeek+1
  const expectedChartWeek=Math.max(firstChartWeek,Math.floor(state.market.tick/13)*13)
  requireFact(state.market.tick===h.originWeek ? h.chart===null&&h.previousChart===null : h.chart?.week===expectedChartWeek,'chart differs from actual observation cadence')
  if(h.chart!==null)requireFact(h.chart.week===firstChartWeek ? h.previousChart===null : h.previousChart?.week===Math.max(firstChartWeek,h.chart.week-13),'previous chart is not the preceding observation')
  for(const snapshot of [h.chart,h.previousChart]) if(snapshot!==null) {
    exact(snapshot,['week','rows']); integer(snapshot.week); requireFact(snapshot.week<=state.market.tick,'future chart'); list(snapshot.rows)
    const ids=new Set<string>()
    const cohort=h.identities.filter(s=>s.enteredWeek!==null&&s.enteredWeek<=snapshot.week)
    requireFact(snapshot.rows.length===cohort.length,'chart cohort differs from studios entered at observation')
    for(const r of snapshot.rows) {
      exact(r,['studioId','standing','output']);standing(r.standing);integer(r.output)
      requireFact(cohort.some(s=>s.studioId===r.studioId)&&!ids.has(r.studioId),'invalid chart identity');ids.add(r.studioId)
      const output=r.studioId===h.playerStudioId ? state.studio.releasedFilms.filter(f=>f.releaseTick<snapshot.week).length :
        h.films.filter(f=>f.studioId===r.studioId&&(f.provenance==='authored-start/v1'||f.result.releaseTick<snapshot.week)).length
      requireFact(r.output===output,'chart output differs from actual released films at observation')
    }
  }
  for(const b of h.businesses) {
    const assignments=continuedForBuyer(b.studioId)
    const releases=assignments.flatMap(a=>a.workReleases)
    if(releases.length===0)continue
    const end=Math.min(state.market.tick,closedWeekOf(b.studioId)??Infinity,absorptionOf(b.studioId)?.week??Infinity)
    const observations=[
      ...h.receipts.flatMap(r=>r.kind==='filmReleased' && r.studioId===b.studioId && r.week<end
        ?[{week:r.week,productionId:r.productionId,before:r.before,after:r.after}]:[]),
      ...releases.filter(r=>r.week<end).map(r=>({week:r.week,productionId:r.productionId,before:r.standingBefore,after:r.standingAfter})),
    ].sort((left,right)=>left.week-right.week || (left.productionId<right.productionId?-1:left.productionId>right.productionId?1:0))
    requireFact(observations.length>0,'continued rival Standing has no actual observation')
    for(const row of observations){integer(row.week);standing(row.before);standing(row.after)}
    // Native prehistory is observational, especially across migration. Anchor at
    // the earliest retained actual release observation, never invent fresh-entry
    // Standing. If the first observation is itself a workRelease, its initial
    // before snapshot is producer-attested, not independent pre-acquisition proof.
    let replay={...observations[0]!.before},index=0
    for(let week=observations[0]!.week;week<end;week++) {
      while(index<observations.length && observations[index]!.week===week) {
        const row=observations[index++]!
        requireFact(Object.keys(replay).every(key=>close(replay[key as keyof typeof replay],row.before[key as keyof typeof replay])),'continued rival Standing observation breaks native release order')
        replay={...row.after}
      }
      const excess=Math.max(0,replay.audienceAwareness-TUNING.AWARENESS_DRIFT_ANCHOR)
      if(excess>0)replay={...replay,audienceAwareness:Math.max(0,Math.min(100,replay.audienceAwareness-TUNING.AWARENESS_DRIFT_RATE*excess))}
    }
    requireFact(index===observations.length && Object.keys(replay).every(key=>close(replay[key as keyof typeof replay],b.standing[key as keyof typeof replay])),'continued rival Standing differs from actual observations and native drift')
  }
  const playerFilms=new Map(state.studio.releasedFilms.map(f=>[f.productionId,f]))
  if(era.rights)for(const a of era.absorptions?.values()??[])if(a.buyerId===h.playerStudioId)for(const release of a.workReleases){const film=h.films.find(f=>f.provenance==='simulation/v1' && f.filmId===release.productionId);requireFact(film&&film.provenance==='simulation/v1','operated release has no authentic creator film');playerFilms.set(film.filmId,film.result)}
  const playerCareers=new Map(state.careerEvents.map(e=>[e.eventId,e]))
  for(const row of state.studioHistory.rows) {
    for(const subject of row.subjects) {
      if(subject.kind==='film')requireFact(playerFilms.has(subject.productionId),'history names an unknown player film')
      if(subject.kind==='person')requireFact(talent.has(subject.talentId),'history names an unknown person')
    }
    if(row.kind==='filmReleased') {
      const film=playerFilms.get(row.productionId)
      requireFact(film&&film.conceptId===row.conceptId&&film.releaseTick===row.week,'history release differs from its canonical film')
    }
    if(row.kind==='theatricalRunCompleted')requireFact(playerFilms.has(row.productionId),'history settlement names an unknown film')
    if(row.kind==='standingChanged'&&row.source.kind==='releaseResult')requireFact(playerFilms.has(row.source.productionId),'history Standing names an unknown release')
    if(row.kind==='careerMilestone') {
      const event=playerCareers.get(row.careerEventId)
      requireFact(event&&event.talentId===row.talentId&&event.filmId===row.filmId&&event.releaseWeek===row.week,'history career milestone differs from its canonical career event')
    }
  }
}
