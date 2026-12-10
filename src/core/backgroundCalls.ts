import { developTalent } from './development.js'
import { TUNING } from './tuning.js'
import { clamp } from './math.js'
import { stream } from './rng.js'
import { computeStarPowerDelta } from './starPower.js'
import type { ReleaseGrowthRecord } from './releaseCareers.js'
import { professionAtWeekIfKnown } from './professionTransitions.js'
import { assignmentRefusal } from './careerLifecycle.js'
import { activeContract, assignmentBlockedTalentIds, canAfford } from './employment.js'
import { isOperatingStudio } from './operatingState.js'
import { productionPhaseForRemainingTicksOrNull } from './productionPhases.js'
import { roleOVR } from './talentSummary.js'
import type { GameState, Genre, LedgerEntry, Production, Talent } from './types.js'

export const BACKGROUND_DAY_FEE = 250
export const BACKGROUND_MAX_FAME = 20
export const BACKGROUND_DEVELOPMENT = 0.20
export const BACKGROUND_VISIBILITY = 0.05
export type BackgroundCredit = {
  filmTitle: string; genre: Genre; releaseWeek: number
  actingBefore: number; actingAfter: number
  genreExperienceBefore: number; genreExperienceAfter: number
  starPowerBefore: number; starPowerAfter: number
}
export type BackgroundCall = {
  id: string; productionId: string; conceptId: string; talentId: string; week: number
  status: 'reserved' | 'performed' | 'cancelled'
  cancelReason: 'withdrawn' | 'shootMissed' | 'productionCancelled' | 'employmentEnded' | null
  credit: BackgroundCredit | null
}
export type BackgroundOffer = { talentId: string; name: string; acting: number; fame: number; fee: number; refusal: string | null }
type CancelReason = NonNullable<BackgroundCall['cancelReason']>
const FEE_NOTE = 'Background day call '
const REFUND_NOTE = 'Background day call refund '
export function isBackgroundCost(note: string | undefined): boolean { return note?.startsWith(FEE_NOTE) === true }

export function backgroundCastingBoard(state: GameState, productionId: string) {
  const p = state.studio.activeProductions.find(p => p.id === productionId)
  const calls = state.backgroundCalls?.filter(c => c.productionId === productionId) ?? []
  const offers: BackgroundOffer[] = []
  const title = state.concepts.find(c => c.id === (p?.conceptId ?? calls[0]?.conceptId))?.title ?? productionId
  const week = state.market.tick
  let reason: string | null = null
  if (!state.hollywood || state.founding !== null || !state.economyEngagedEver || !isOperatingStudio(state,state.hollywood.playerStudioId)) reason = 'Background casting requires an operating, founded studio.'
  else if (!p || !p.participants || !state.concepts.some(c => c.id === p.conceptId)) reason = 'Choose an active studio film.'
  else if (productionPhaseForRemainingTicksOrNull(p.remainingTicks) !== 'shooting') reason = 'A background call opens when this film reaches shooting.'
  else if (calls.some(c => c.status !== 'cancelled')) reason = 'This film already has a background performer.'
  else {
    const occupied = assignmentBlockedTalentIds(state, week, week + 1)
    const company = new Set([p.writerId, p.directorId, ...Object.values(p.cast), ...p.craftIds])
    for (const part of state.namedParts ?? []) {
      for (const booking of part.bookings) if (booking.productionId === productionId && booking.status !== 'cancelled') company.add(booking.talentId)
    }
    for (const guest of state.cameos?.bookings ?? []) {
      if (guest.productionId === productionId && guest.status !== 'cancelled') company.add(guest.talentId)
    }
    for (const talent of state.talent) {
      const contract = activeContract(state, talent.id)
      if (!contract || talent.role !== 'actor' || company.has(talent.id) || talent.fame > BACKGROUND_MAX_FAME) continue
      const refusal = occupied.has(talent.id) ? 'Already booked for work.'
        : assignmentRefusal(state, talent.id, week, 'actor', week+1) ??
          (!canAfford(state, BACKGROUND_DAY_FEE).ok ? 'The studio cannot currently cover the day fee.' : null)
      offers.push({ talentId:talent.id, name:talent.name, acting:roleOVR(talent,'acting'), fame:talent.fame, fee:BACKGROUND_DAY_FEE, refusal })
    }
    offers.sort((a,b) => a.name.localeCompare(b.name) || a.talentId.localeCompare(b.talentId))
    if (!offers.length) reason = 'Hire an available actor with 20 Star Power or less outside this film’s principal cast.'
  }
  return { productionId, title, week, reason, offers, calls }
}

function feeRow(call: BackgroundCall, week: number, refund: boolean): LedgerEntry {
  return { week, kind:'freelancerFee', productionId:call.productionId, talentId:call.talentId,
    amount:refund ? BACKGROUND_DAY_FEE : -BACKGROUND_DAY_FEE, note:(refund ? REFUND_NOTE : FEE_NOTE) + call.id }
}
export function bookBackgroundActor(state: GameState, productionId: string, talentId: string): GameState {
  const board = backgroundCastingBoard(state, productionId)
  const offer = board.offers.find(o=>o.talentId===talentId)
  if (!offer || offer.refusal) throw new Error(board.reason ?? offer?.refusal ?? 'Choose a contracted, available newcomer outside the company.')
  const production = state.studio.activeProductions.find(p=>p.id===productionId)!
  const call: BackgroundCall = { id:'background-' + ((state.backgroundCalls?.length ?? 0)+1), productionId,
    conceptId:production.conceptId, talentId, week:state.market.tick, status:'reserved', cancelReason:null, credit:null }
  return { ...state, backgroundCalls:[...(state.backgroundCalls ?? []),call], ledger:[...state.ledger,feeRow(call,state.market.tick,false)],
    studio:{...state.studio,cash:state.studio.cash-BACKGROUND_DAY_FEE} }
}

export function cancelMatchingBackgroundCalls(state: GameState, match: (call: BackgroundCall)=>boolean, reason: CancelReason): GameState {
  const rows: LedgerEntry[] = []
  if (!state.backgroundCalls?.some(c => c.status === 'reserved')) return state
  const calls = state.backgroundCalls.map(c => {
    if (c.status !== 'reserved' || !match(c)) return c
    rows.push(feeRow(c,state.market.tick,true))
    return { ...c, status:'cancelled' as const, cancelReason:reason }
  })
  if (!rows.length || !calls) return state
  return { ...state, backgroundCalls:calls, ledger:[...state.ledger,...rows],
    studio:{...state.studio,cash:rows.reduce((cash,row)=>cash+row.amount,state.studio.cash)} }
}
export function cancelBackgroundCall(state: GameState, callId: string): GameState {
  const next = cancelMatchingBackgroundCalls(state,c=>c.id===callId,'withdrawn')
  if (next===state) throw new Error('Only a reserved, unperformed background call can be cancelled.')
  return next
}

/** A shooting credit requires actual advancement on the exact shoot week, shared with featured appearances. */
export function appearanceWorked(before: Production | undefined, after: Production | undefined, held: boolean): boolean {
  return !held && before !== undefined && after !== undefined &&
    productionPhaseForRemainingTicksOrNull(before.remainingTicks) === 'shooting' && after.remainingTicks === before.remainingTicks-1
}
export function settleBackgroundShoot(state: GameState, after: readonly Production[], held: { has(id:string):boolean }) {
  const refunds: LedgerEntry[] = []
  if (!state.backgroundCalls?.some(c=>c.status==='reserved')) return { calls:state.backgroundCalls, refunds }
  const calls = state.backgroundCalls.map(c => {
    if (c.status!=='reserved') return c
    const performed = c.week===state.market.tick && appearanceWorked(state.studio.activeProductions.find(p=>p.id===c.productionId),
      after.find(p=>p.id===c.productionId), held.has(c.productionId))
    if (performed) return { ...c, status:'performed' as const }
    refunds.push(feeRow(c,state.market.tick,true))
    return { ...c, status:'cancelled' as const, cancelReason:'shootMissed' as const }
  })
  return {calls,refunds}
}

const check = (value: unknown, message: string) => { if (!value) throw new Error('Background casting: '+message) }
const keys = (v: unknown, names: readonly string[]) => v !== null && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).sort().join() === [...names].sort().join()
const whole = (v: unknown) => Number.isSafeInteger(v) && (v as number)>=0
export function validateBackgroundCalls(state: GameState): void {
  const calls = state.backgroundCalls
  const feeRows = state.ledger.filter(row=>isBackgroundCost(row.note))
  if (calls===undefined) { check(!feeRows.length,'orphan production fee'); return }
  check(Array.isArray(calls) && calls.length>0 && state.hollywood && state.founding===null && state.economyEngagedEver, 'invalid history')
  const earned = new Set<string>(), peopleWeeks = new Set<string>()
  let lastWeek = -1
  for (const [i,c] of calls.entries()) {
    check(keys(c,['id','productionId','conceptId','talentId','week','status','cancelReason','credit']) && c.id==='background-'+(i+1) &&
      whole(c.week) && c.week>=lastWeek && c.week<=state.market.tick, 'invalid call identity or date')
    lastWeek = c.week
    const production = state.studio.activeProductions.find(p=>p.id===c.productionId)
    const film = state.studio.releasedFilms.find(f=>f.productionId===c.productionId)
    const cost = state.ledger.find(r=>r.kind==='production' && r.productionId===c.productionId)
    const actor = state.talent.find(t=>t.id===c.talentId)
    check(actor && state.hollywood!.employment.some(e=>e.studioId===state.hollywood!.playerStudioId &&
      e.terms.talentId===c.talentId && e.terms.startWeek<=c.week && e.terms.endWeekExclusive>c.week &&
      (e.endedWeek===null || e.endedWeek>=c.week)), 'actor has no employment at call')
    check(cost && cost.week + 3 <= c.week && state.concepts.some(concept=>concept.id===c.conceptId) &&
      (!production || production.conceptId===c.conceptId) && (!film || film.conceptId===c.conceptId), 'named production is missing')
    const historicalRole = professionAtWeekIfKnown(state,c.talentId,c.week)
    check(historicalRole === undefined || historicalRole === 'actor','performer was not an actor at the call')
    const parts = production?.participants ?? film?.participants
    if (parts) check(![parts.writer.talentId,parts.director.talentId,...Object.values(parts.cast).map(p=>p.talentId),...parts.craft.map(p=>p.talentId)].includes(c.talentId),'principal cannot have a background credit')
    const matched = (refund: boolean) => feeRows.findIndex(r=>r.note===(refund?REFUND_NOTE:FEE_NOTE)+c.id && r.week===c.week && r.kind==='freelancerFee' &&
      r.talentId===c.talentId && r.productionId===c.productionId && r.amount===(refund?BACKGROUND_DAY_FEE:-BACKGROUND_DAY_FEE))
    const fee=matched(false);check(fee>=0,'missing day fee');feeRows.splice(fee,1)
    if (c.status==='cancelled') {
      check(c.credit===null && ['withdrawn','employmentEnded','productionCancelled','shootMissed'].includes(c.cancelReason ?? ''),'invalid cancellation')
      const refund=matched(true);check(refund>=0,'missing fee refund');feeRows.splice(refund,1)
      continue
    }
    const token=c.week+':'+c.talentId
    check(!earned.has(c.productionId) && !peopleWeeks.has(token) && c.cancelReason===null,'overlapping commitments')
    check(!state.cameos?.bookings.some(b => b.status !== 'cancelled' && b.talentId === c.talentId && (b.productionId === c.productionId || b.workWeek === c.week)), 'featured and background calls overlap')
    earned.add(c.productionId);peopleWeeks.add(token)
    if (c.status==='reserved') {
      check(c.week===state.market.tick && production && productionPhaseForRemainingTicksOrNull(production.remainingTicks)==='shooting' &&
        activeContract(state,c.talentId) && actor?.role==='actor' && actor.fame<=BACKGROUND_MAX_FAME && c.credit===null,'invalid reservation')
    } else {
      check(c.status==='performed' && c.week<state.market.tick,'invalid completed call')
      check((c.credit!==null)===!!film,'release and credit must agree')
      const credit=c.credit
      if (!credit || !film) continue
      check(keys(credit,['filmTitle','genre','releaseWeek','actingBefore','actingAfter','genreExperienceBefore','genreExperienceAfter','starPowerBefore','starPowerAfter']) &&
        credit.releaseWeek===film.releaseTick && credit.releaseWeek>=c.week+3 && credit.filmTitle===state.concepts.find(concept=>concept.id===c.conceptId)?.title &&
        credit.genre===state.concepts.find(concept=>concept.id===c.conceptId)?.genre, 'invalid release credit')
      const range = (v: number,min:number,max:number)=>Number.isFinite(v)&&v>=min&&v<=max
      check([credit.actingBefore,credit.actingAfter].every(v=>range(v,1,99)) &&
        [credit.genreExperienceBefore,credit.genreExperienceAfter,credit.starPowerBefore,credit.starPowerAfter].every(v=>range(v,0,100)) &&
        credit.actingAfter >= credit.actingBefore &&
        credit.genreExperienceAfter >= credit.genreExperienceBefore &&
        credit.genreExperienceAfter-credit.genreExperienceBefore <= BACKGROUND_DEVELOPMENT*TUNING.DEV_EXP_GAIN*TUNING.DEV_EXP_PERCEIVED_CATCHUP+1e-8 &&
        credit.starPowerAfter-credit.starPowerBefore <= BACKGROUND_VISIBILITY*TUNING.STAR_POWER_BASE_GAIN*TUNING.STAR_POWER_FC_MAX*TUNING.STAR_POWER_AUD_MAX+1e-8 &&
        credit.starPowerBefore-credit.starPowerAfter <= BACKGROUND_VISIBILITY*TUNING.STAR_POWER_ESTAB_LOSS+1e-8, 'invalid credited experience')
    }
  }
  check(!feeRows.length,'unmatched day fee or refund')
}

/** Only filmed work on a released picture earns acting practice and a named credit. */
export function awardBackgroundCredits(seed: string, talent: Talent[], calls: BackgroundCall[] | undefined, records: readonly ReleaseGrowthRecord[]) {
  if (!calls || !records.length) return { talent, calls }
  const credits = new Map<string, BackgroundCredit>()
  const people = new Map<string, Talent>()
  for (const rec of records) {
    const call = calls.find(c => c.productionId === rec.filmResult.productionId && c.status === 'performed' && !c.credit)
    if (!call) continue
    const actor = people.get(call.talentId) ?? talent.find(t => t.id === call.talentId)
    if (!actor) throw new Error('Missing background performer for ' + call.productionId)
    const ctx = rec.develop.ctx
    const genre = ctx.concept.genre
    const practiced = developTalent(actor, 'acting', ctx, stream(seed, 'develop', 'background:' + call.productionId + ':' + actor.id), BACKGROUND_DEVELOPMENT)
    const fame = computeStarPowerDelta({
      fameBefore: actor.fame, role: 'support', roleWeight: BACKGROUND_VISIBILITY,
      realizedTotal: rec.filmResult.boxOffice.total, audienceScore: rec.broadcast.weightedAudienceScore,
      expectedTotal: rec.filmResult.forecast?.expectedTotal ?? null,
    })
    const after = { ...practiced, fame: clamp(practiced.fame + fame.delta, 0, 100) }
    people.set(actor.id, after)
    credits.set(call.id, {
      filmTitle: ctx.concept.title, genre, releaseWeek: rec.filmResult.releaseTick,
      actingBefore: roleOVR(actor, 'acting'), actingAfter: roleOVR(after, 'acting'),
      genreExperienceBefore: actor.genreExperience.acting[genre]?.perceived ?? 0,
      genreExperienceAfter: after.genreExperience.acting[genre]?.perceived ?? 0,
      starPowerBefore: actor.fame, starPowerAfter: after.fame,
    })
  }
  if (!credits.size) return { talent, calls }
  return { talent: talent.map(t => people.get(t.id) ?? t),
    calls: calls.map(c => credits.has(c.id) ? { ...c, credit: credits.get(c.id)! } : c) }
}
