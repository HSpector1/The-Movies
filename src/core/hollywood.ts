import { isStudioSupportStaff } from './staffJobs.js'
import { scheduleProfessionReconciliation } from './professionHistory.js'
import { productionCompanyTalentIds } from './productionPeople.js'
import { boundedStableSort } from './boundedStableSort.js'
import { recordPlayerEmployment } from './industryEmployment.js'
import { CAMPAIGN_CALENDAR_POLICY, historicalDate, RIVAL_ARRIVAL_WEEKS } from './calendar.js'
import { HOLLYWOOD_STARTING_MANIFEST, RIVAL_CREDIT_ROLES, RIVAL_TEAM_ROLES, startingStanding } from './hollywoodStartingData.js'
import { busyTalentIds, offerForTalent, weeklySalary } from './employment.js'
import { initialReleaseAuthority } from './releaseAuthority.js'
import { initialManagedScriptDevelopment, scriptProjectWriterIds } from './scriptDevelopment.js'
import { stream } from './rng.js'
import { withTalentProvenance } from './aging.js'
import { contractEndRefusal } from './careerLifecycle.js'
import { generateIndustryTalent } from './worldgen.js'
import { initialTechnology } from './technology.js'
import { FACILITY_BLUEPRINTS, GENRE_ORDER, ROLE_TO_DISCIPLINE, TUNING } from './tuning.js'
import { TECHNOLOGY_CATALOGUE } from './technologyCatalogue.js'
import type { GameState, GameStateV18, Genre, Talent } from './types.js'
import type { HollywoodState, IndustryReceipt, RivalAccount, RivalBusiness, RivalFinancePeriod,
  RivalLoanMoneyKind, RivalMoneyKind, RivalResearchMoneyKind, StudioIdentity } from './hollywoodTypes.js'
import { P16_RIVAL_MONEY_KINDS } from './hollywoodTypes.js'
import { cutoverRightsRoot, rightsRootIsEmpty } from './rights.js'

/** P13B-S8: the four research kinds, as one roster the save boundary and the projection share. */
export const RIVAL_RESEARCH_MONEY_KINDS: readonly RivalResearchMoneyKind[] =
  ['researchSpend','researchCapacity','technologyRestoration','technologyRefund']
/** P15B: the three loan/closure kinds, as one roster the save boundary and the projection share. */
export const RIVAL_LOAN_MONEY_KINDS: readonly RivalLoanMoneyKind[] = ['loanPrincipal','loanInstallment','claimPayment']
export const RIVAL_MONEY_KINDS: readonly RivalMoneyKind[] = ['capacity','signing','payroll','overhead',
  'facilityOpex','development','production','marketing','studioRevenue','technologyAdoption',
  ...RIVAL_RESEARCH_MONEY_KINDS,'termination','facilityDemolitionRefund',...RIVAL_LOAN_MONEY_KINDS,...P16_RIVAL_MONEY_KINDS]

export function uniqueIdentity(base: string, taken: Set<string>): string {
  let id = base
  for (let suffix = 1; taken.has(id); suffix++) id = `${base}-${suffix}`
  taken.add(id)
  return id
}

/** Explicit historical admission uses the V27 money roster; ordinary callers are live. */
export type RivalFinanceEra = 'live' | 'research-v27'

export function newFinancePeriod(week: number, opening: number, era: RivalFinanceEra = 'live'): RivalFinancePeriod {
  const kinds = era === 'live' ? RIVAL_MONEY_KINDS
    // P15B (1370-ar): the three loan kinds are the live era's too; a frozen-era period keeps the V27 roster.
    // P16 rebase round 6: so are the four P16 rights kinds, which the candidate appended to RIVAL_MONEY_KINDS only.
    : RIVAL_MONEY_KINDS.filter(kind => kind !== 'termination' && kind !== 'facilityDemolitionRefund' && !(RIVAL_LOAN_MONEY_KINDS as readonly string[]).includes(kind)
      && !(P16_RIVAL_MONEY_KINDS as readonly string[]).includes(kind))
  return { fromWeek: week, throughWeek: week, opening, closing: opening,
    movements: Object.fromEntries(kinds.map(kind => [kind,0])) as RivalFinancePeriod['movements'] }
}

/** Local working account only. Every committed movement reconciles its period. */
export function moveRivalMoney(account: RivalAccount, kind: RivalMoneyKind, amount: number, week: number, era: RivalFinanceEra = 'live'): void {
  if (era === 'research-v27' && (kind === 'termination' || kind === 'facilityDemolitionRefund')) {
    throw new Error('V27 rival finance does not admit later movement kinds')
  }
  if (!Number.isFinite(amount) || !Number.isFinite(account.cash + amount)) throw new Error('Nonfinite rival money')
  const previous = account.periods[account.periods.length-1]!
  const period = Math.floor(week/52) !== Math.floor(previous.fromWeek/52)
    ? newFinancePeriod(week,account.cash,era) : previous
  if (!Object.hasOwn(period.movements, kind)) throw new Error(`Rival finance period from week ${period.fromWeek} has no ${kind} movement`)
  if (period !== previous) account.periods.push(period)
  account.cash += amount
  period.movements[kind] += amount
  period.closing = account.cash
  period.throughWeek = week
}

const employmentByPerson=new WeakMap<HollywoodState['employment'],HollywoodState['employment']>()
export function rivalEmployment(state: Pick<GameState, 'hollywood'>, talentId: string, week: number) {
  const rows=state.hollywood?.employment
  if(!rows)return null
  let index=employmentByPerson.get(rows)
  if(!index){
    // Every row remains an original reference. Stability retains the original
    // first-eligible order within a person's history; eligibility is NOT cached.
    index=boundedStableSort(rows,(left,right)=>
      left.terms.talentId<right.terms.talentId ? -1 : left.terms.talentId>right.terms.talentId ? 1 : 0)
    employmentByPerson.set(rows,index)
  }
  let low=0,high=index.length
  while(low<high){
    const middle=low+Math.floor((high-low)/2)
    if(index[middle]!.terms.talentId<talentId)low=middle+1
    else high=middle
  }
  for(let i=low;i<index.length && index[i]!.terms.talentId===talentId;i++){
    const row=index[i]!
    if(row.studioId !== state.hollywood?.playerStudioId &&
      row.terms.startWeek <= week && week < row.terms.endWeekExclusive &&
      (row.endedWeek === null || week < row.endedWeek))return row
  }
  return null
}

export function rivalBusiness(state: Pick<GameState, 'hollywood'>, studioId: string): RivalBusiness | null {
  return state.hollywood?.businesses.find(row => row.studioId === studioId) ?? null
}

export function studioEmployerId(state: GameState, talentId: string, week = state.market.tick): string | null {
  if (state.contracts.some(c => c.talentId === talentId && c.startWeek <= week && week < c.endWeekExclusive)) {
    return state.hollywood?.playerStudioId ?? null
  }
  return rivalEmployment(state,talentId,week)?.studioId ?? null
}

/** P15B closure/v1 (r3; Wave-4 contract §4): `closed` (operatingState.closedWeekOf) leaves out an actually closed
 * business, whose retained work is terminal history and whose people were released at its closure week. */
export function industryBusyTalentIds(hollywood: HollywoodState | null | undefined, closed: ReadonlyMap<string, number> = new Map()): Set<string> {
  const ids = new Set<string>()
  for (const business of hollywood?.businesses ?? []) {
    if (closed.has(business.studioId)) continue
    for (const ordinal of business.activeScriptOrdinals) {
      const project=business.development.projects[ordinal]!
      if (project.status === 'drafting' || project.status === 'rewriting') {
        for (const id of scriptProjectWriterIds(project)) ids.add(id)
      }
    }
    for (const id of productionCompanyTalentIds(business.productions)) ids.add(id)
  }
  return ids
}

export function rivalWeeklyOperatingCost(business: RivalBusiness, hollywood: HollywoodState, week: number): number {
  const contracts = hollywood.activeEmploymentOrdinals.map(i=>hollywood.employment[i]!).filter(row => row.studioId === business.studioId && row.endedWeek === null &&
    row.terms.startWeek <= week && week < row.terms.endWeekExclusive)
  return contracts.reduce((sum,row) => sum + weeklySalary(row.terms.annualSalary),0) +
    TUNING.OVERHEAD_BASE + TUNING.OVERHEAD_PER_EMPLOYEE * contracts.length + rivalCapacityOpex(business,hollywood.receipts)
}

/** P13B-S8: the authored weekly operating cost of one technology's Laboratory instrument module. */
export function instrumentWeeklyOperatingCost(technologyId: string): number {
  const blueprintId = TECHNOLOGY_CATALOGUE.find(entry => entry.id === technologyId)?.instrumentBlueprintId
  const blueprint = FACILITY_BLUEPRINTS.find(row => row.id === blueprintId)
  if (!blueprint) throw new Error(`Unknown rival instrument technology: ${technologyId}`)
  return blueprint.weeklyOperatingCost
}

/**
 * P13B-S8 (B2): a rival Laboratory is real plant and pays its authored weekly cost,
 * and each instrument module it holds pays its own — module presence is a RECEIPT
 * for a studio with no placements. Opex starts at the Lab's operational week: the
 * weekly booking reads the facilities that exist THAT week, so nothing is ever
 * back-charged and a legacy rival that never built one is untouched.
 */
export function rivalCapacityOpex(business: RivalBusiness, receipts: readonly IndustryReceipt[] = []): number {
  const bodies = business.operations.facilities.reduce((sum,f) => {
    switch (f.capability) {
      case 'development-casting': return sum + TUNING.BASELINE_DEVELOPMENT_CASTING_WEEKLY_OPERATING_COST
      case 'soundstage': return sum + TUNING.STAGE_STANDARD_WEEKLY_OPERATING_COST
      case 'post': return sum + TUNING.POST_BUILDING_WEEKLY_OPERATING_COST
      case 'set-scenery': return sum + TUNING.SCENERY_SHOP_WEEKLY_OPERATING_COST
      case 'laboratory': return sum + TUNING.RESEARCH_LABORATORY_WEEKLY_OPERATING_COST
      default: {const unknown: never = f.capability; throw new Error(`Unknown rival capacity: ${String(unknown)}`)}
    }
  },0)
  const held = new Set(business.operations.facilities.map(f => f.id))
  return receipts.reduce((sum,r) => r.kind === 'instrumentOperational' && r.studioId === business.studioId && held.has(r.facilityId)
    ? sum + instrumentWeeklyOperatingCost(r.technologyId) : sum, bodies)
}

/** New root only; null is the historical non-player harness, never a native campaign. */
export function rivalStartingFacilities(studioId:string):RivalBusiness['operations']['facilities'] {
  return [
    {id:`${studioId}:development`,name:'Development & Casting',capability:'development-casting',capacity:2},
    {id:`${studioId}:stage`,name:'Production Stage',capability:'soundstage',capacity:1},
    {id:`${studioId}:scenery`,name:'Scenery Shop',capability:'set-scenery',capacity:2},
    {id:`${studioId}:post`,name:'Post Building',capability:'post',capacity:2},
  ]
}

export function hollywoodWorldKey(seed: GameState['seed']): string {
  return Math.floor(stream(seed,'hollywood-v1','identity').next()*0x100000000).toString(16).padStart(8,'0')
}

export function initializeHollywood(state: GameStateV18 & { hollywood?: HollywoodState | null; technology?: GameState['technology']; physicalPlans?: GameState['physicalPlans'] }, origin: 'fresh' | 'migration'): GameState {
  if (state.hollywood) return state as GameState
  const key = hollywoodWorldKey(state.seed)
  const taken = new Set(state.talent.map(t => t.id))
  for (const c of state.concepts) taken.add(c.id)
  const playerStudioId = uniqueIdentity(`studio-${key}-player`,taken)
  const identities: StudioIdentity[] = [{ studioId: playerStudioId, role: 'player', row: 0,
    name: 'Your Studio', mark: 'YOU', color: '#ECD9AA', founding: origin === 'fresh' ? {kind:'campaign',week:0} : null,
    eligibleWeek: 0, enteredWeek: state.market.tick, recordedFromWeek: state.studioHistory.recordingStartedWeek }]
  HOLLYWOOD_STARTING_MANIFEST.studios.forEach((template,index) => identities.push({
    studioId: uniqueIdentity(`studio-${key}-r${String(index+1).padStart(2,'0')}`,taken),
    role:'rival', row:index+1, name:template.name, mark:template.mark, color:template.color,
    founding: origin === 'fresh' && template.founded ? historicalDate(template.founded) : null,
    eligibleWeek:RIVAL_ARRIVAL_WEEKS[index]!, enteredWeek:null, recordedFromWeek:null,
  }))
  const hollywood: HollywoodState = { version:1, calendarPolicy:CAMPAIGN_CALENDAR_POLICY,
    startingManifest:'living-hollywood-start/v1', origin, originWeek:state.market.tick, worldId:`world-${key}`,
    playerStudioId, identities, businesses:[], employment:[], activeEmploymentOrdinals:[], concepts:[], films:[], careerEvents:[],
    receipts:[], nextReceipt:0, chart:null, previousChart:null }
  // P13B-S3: the physical-plan root TRAVELS WITH THE STATE and is never minted
  // here — the one caller that passes a pre-V23 state is the frozen V18→V19
  // conversion, whose output must carry no root V19 never had.
  // P16 (Save46): rights are recorded from the week the industry opens. A live state arrives with a
  // (necessarily empty) root whose recordedFromWeek may be 0 from worldgen; work greenlit before this
  // week has no identity to record a title against, so it is legacy from here on (derived, never
  // persisted). A frozen pre-V46 projection carries no root and gets none.
  const openedRights = 'rights' in state && rightsRootIsEmpty((state as GameState).rights) ? { rights: cutoverRightsRoot({ ...state, hollywood } as GameState) } : {}
  let next = {...state, hollywood, technology:state.technology ?? initialTechnology(state.market.tick), ...openedRights} as GameState
  // A due migration entry is at this state's own week, never its scheduled past.
  for (const identity of identities.slice(1)) if (identity.eligibleWeek <= state.market.tick) {
    next = enterRival(next,identity.studioId,origin)
  }
  return scheduleProfessionReconciliation(recordPlayerEmployment(next,origin==='migration'))
}

/** Atomic pure entry: no caller-owned object is modified, even if validation throws. */
export function enterRival(state: GameState, studioId: string, origin: 'fresh' | 'migration' | 'scheduled'): GameState {
  const source = state.hollywood
  if (!source) throw new Error('Industry identity registry is not initialized')
  const original = source.identities.find(s => s.studioId === studioId && s.role === 'rival')
  if (!original || original.eligibleWeek > state.market.tick) throw new Error('Rival is not due for entry')
  if (original.enteredWeek !== null) return state
  const h = {...source, identities:source.identities.map(s => ({...s})), businesses:[...source.businesses],
    employment:[...source.employment], activeEmploymentOrdinals:[...source.activeEmploymentOrdinals], films:[...source.films], receipts:[...source.receipts]}
  const identity = h.identities.find(s => s.studioId === studioId)!
  const template = HOLLYWOOD_STARTING_MANIFEST.studios[identity.row-1]!
  const week = state.market.tick
  const authored = origin === 'fresh' && identity.row <= 4
  const account: RivalAccount = {openingBalance:template.capital, openingBasis:'before-capacity-and-signing',
    cash:template.capital, periods:[newFinancePeriod(week,template.capital)]}
  const business: RivalBusiness = {studioId, entryKey:`${studioId}:entry`, account,
    standing:startingStanding(template,authored), operations:{mode:'managed',workflows:[],facilities:rivalStartingFacilities(studioId)}, development:initialManagedScriptDevelopment(), productions:[], activeScriptOrdinals:[], activeRunFilmOrdinals:[], releaseAuthority:initialReleaseAuthority(),
    runs:[], projects:[], nextDecisionWeek:week+1,
    screenplayShelving:{version:1,rejections:[],shelved:[],commissionHoldUntilWeek:0},
    costCutting:{version:1,since:null},
    policy:{version:1,affinities:Object.fromEntries(GENRE_ORDER.map(g => [g,template.anchors.includes(g)?5:1])) as Record<Genre,number>,
      negativeScale:template.negativeScale,marketingRatio:template.marketingRatio,reserveWeeks:template.reserveWeeks}}
  const capex = TUNING.BASELINE_DEVELOPMENT_CASTING_CAPEX + TUNING.STAGE_STANDARD_CAPEX +
    TUNING.SCENERY_SHOP_CAPEX + TUNING.POST_BUILDING_CAPEX
  moveRivalMoney(account,'capacity',-capex,week)
  let talent = [...state.talent]
  const reserved = busyTalentIds(state)
  for (const id of state.founding?.applicantIds ?? []) reserved.add(id)
  for (const c of state.contracts) reserved.add(c.talentId)
  for (const ordinal of h.activeEmploymentOrdinals) { const c=h.employment[ordinal]!; if (c.endedWeek === null && c.terms.endWeekExclusive > week) reserved.add(c.terms.talentId) }
  const peopleTaken = new Set(talent.map(t => t.id))
  // P14C.1 (record 762 §4/§9): the people this entry MINTS. A hire that reuses an
  // existing free agent appends nothing and must write NO row — writing one per hire
  // would give the same person a second row on the next rival that hired them, which
  // validator condition 1 refuses. Collected here and committed with the same
  // `talent` array below, never on a separate path that can diverge from it.
  // Each entry carries the EXACT entry age — the provenance anchor — while the person
  // pushed into `talent` carries its floor.
  const entered: {id: string; age: number}[] = []
  const credits = RIVAL_TEAM_ROLES.map((role,index) => {
    // P14C.2a (773 D7 / trap 1): the entry contract below is 208 weeks, so nobody it
    // would bind past an effective week — announced, finishing or retired — is picked.
    let person: Talent | undefined = authored ? undefined : talent.find(t => t.role === role && !isStudioSupportStaff(t) && !reserved.has(t.id)
      && contractEndRefusal(state,t.id,week+208) === null)
    if (!person) {
      const id = uniqueIdentity(`person-${studioId}-${index}`,peopleTaken)
      person = generateIndustryTalent(state.seed,id,role,authored ? template.names![index] : undefined)
      if (authored) {
        const discipline = ROLE_TO_DISCIPLINE[role]
        person = {...person,age:Math.max(28,person.age), workHistory:{...person.workHistory,[discipline]:template.films!.length}}
      }
      // P14C.1: the EXACT age at the append is the anchor and is recorded unrounded;
      // the COMMITTED person stores its floor, and it is that committed value
      // `offerForTalent` below prices, so the contract, the row and `state.talent` all
      // agree about which age this person has.
      entered.push({id: person.id, age: person.age})
      person = {...person, age: Math.floor(person.age)}
      talent.push(person)
    }
    reserved.add(person.id)
    const terms = offerForTalent(state.seed,person,208,week)
    const contractId = `${studioId}:contract:${person.id}:${week}`
    moveRivalMoney(account,'signing',-terms.signingBonus,week)
    h.activeEmploymentOrdinals.push(h.employment.length)
    h.employment.push({contractId,studioId,terms,endedWeek:null,reason:'entry'})
    h.receipts.push({eventId:`industry-event-${h.nextReceipt++}`,week,studioId,kind:'employment',talentId:person.id,
      fromStudioId:null,toStudioId:studioId,contractId,reason:'entry'})
    return {talentId:person.id,name:person.name,role:RIVAL_CREDIT_ROLES[index]!}
  })
  if (account.cash < 0) throw new Error('Rival entry endowment cannot pay its costed resources')
  identity.enteredWeek = week
  identity.recordedFromWeek = week
  // Scheduled companies genuinely begin here. Migration establishes entry only.
  if (origin === 'scheduled') identity.founding = {kind:'campaign',week}
  h.businesses.push(business)
  h.receipts.push({eventId:`industry-event-${h.nextReceipt++}`,week,studioId,kind:'studioEntered',entryKey:business.entryKey,origin})
  if (authored) template.films!.forEach(([title,year,genre,criticScore,audienceScore,openingGross,totalGross],index) => {
    h.films.push({filmId:`${studioId}:historical-film:${index}`,studioId,conceptId:`${studioId}:historical-concept:${index}`,
      title,genre,credits:credits.map(c => ({...c})),provenance:'authored-start/v1',released:historicalDate(year),
      criticScore,audienceScore,openingGross,totalGross,settled:true})
  })
  // The provenance write follows the SAME commit as the people it records, and
  // captures each age AS IT IS AT THE APPEND — after the `Math.max(28, …)` raise
  // above, never as drawn.
  let next: GameState = {...state,talent,hollywood:h}
  for (const person of entered) next = withTalentProvenance(next,person)
  return next
}
