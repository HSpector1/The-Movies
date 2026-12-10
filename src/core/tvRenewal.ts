import { outsideWorkConflict } from './crossoverTalent.js'
import { activeContract, assignmentBlockedTalentIds, reservedNamedPartActorIds, seatingProduction, weeklySalary } from './employment.js'
import { assignmentRefusal } from './careerLifecycle.js'
import { reservedCameoTalentIds } from './cameo.js'
import { personReservationRefusal, publicPreferredOpportunity } from './talentMarket.js'
import { isOperatingStudio } from './operatingState.js'
import { appendTvReceipt, outsideFirstSeason as firstSeason, outsideRenewalWindow as outlet, reservedTvReturnActors, signedTvReturn as signed, tvSeasonEngaging } from './tvReaders.js'
import { commitTelevisionWork, tvCommissionPreview, tvTermsPreview } from './tvCommission.js'
import { TV_FIRST_SEASON_RULESET, TV_SECOND_SEASON_RULESET } from './tvTypes.js'
import type { TvRoster, TvSeason } from './tvTypes.js'
import type { CastSlot, GameState } from './types.js'

const parts = ['lead', 'antagonist', 'support'] as const
export type TvReturnDraft = { firstSeasonId: string; slot: CastSlot; talentId: string; form: 'option' | 'fresh'; fee: number }
export type TvReturnDeal = TvReturnDraft & {
  id: string; openedWeek: number; ask: number; optionFee: number
  response: 'accepted' | 'countered' | 'declined'
  signedWeek: number | null; waivedWeek: number | null; exercisedWeek: number | null
}
export type TvRenewals = { deals: TvReturnDeal[]; declines: { firstSeasonId: string; week: number }[] }
export type TvReturnStatus = 'signed' | 'countered' | 'declined' | 'exercised' | 'waived' | 'expired'
export type TvRenewalAction =
  | ({ kind: 'offerTvReturn' } & TvReturnDraft)
  | { kind: 'acceptTvReturnCounter'; dealId: string }
  | { kind: 'waiveTvReturn'; dealId: string }
  | { kind: 'declineTvRenewal'; firstSeasonId: string }
  | { kind: 'orderSecondTvSeason'; firstSeasonId: string; roster: TvRoster }

function renewalAllowed(state: GameState, first: TvSeason) {
  const decision = outlet(state, first)
  if (decision.status === 'passed') return first.status === 'cancelled' ? 'The outlet passed after Season 1 was cancelled.'
    : `The outlet passed. Season 1 arrived in week ${first.deliveredWeek}, after the agreed week ${first.dueWeek} deadline.`
  if (decision.status === 'declined') return 'Your studio declined this renewal.'
  if (decision.status === 'expired') return 'The outlet renewal offer expired.'
  if (decision.status === 'ordered') return 'Season 2 has already been ordered.'
  return null
}

const agreedFee = (deal: TvReturnDeal) => deal.response === 'countered' ? deal.ask : deal.fee

function dealRefusal(state: GameState, d: TvReturnDraft, ignoreDealId?: string): string | null {
  const first = firstSeason(state, d.firstSeasonId)
  if (!first) return 'Choose an outside first season.'
  const block = renewalAllowed(state, first)
  if (block) return block
  if (!parts.includes(d.slot) || (d.form !== 'option' && d.form !== 'fresh')) return 'Choose a principal acting part and form of offer.'
  if (!Number.isSafeInteger(d.fee) || d.fee < 0) return 'Offer a non-negative whole-dollar role fee.'
  if (d.form === 'option' && (first.status !== 'live' || first.roster.cast[d.slot] !== d.talentId))
    return 'A return option is offered to the person playing this part while Season 1 is in production.'
  if (d.form === 'fresh' && first.status !== 'delivered') return 'Fresh return offers open after Season 1 delivers.'
  const person = state.talent.find(row => row.id === d.talentId)
  const contract = activeContract(state, d.talentId)
  const window = outlet(state, first)
  if (!person || person.role !== 'actor' || person.age < 18) return 'Choose an adult actor.'
  if (!contract || contract.endWeekExclusive < window.latestEndWeekExclusive) return `The actor needs a studio contract through week ${window.latestEndWeekExclusive - 1}.`
  if (!state.hollywood || !isOperatingStudio(state, state.hollywood.playerStudioId)) return 'The studio is no longer operating.'
  const film = seatingProduction(state, d.talentId)
  if (film && state.market.tick + film.remainingTicks > window.fromWeek)
    return 'Their current film has production work scheduled into the proposed return dates.'
  const bookedSeason = tvSeasonEngaging(state.television, d.talentId)
  if (bookedSeason && bookedSeason.finalWeek > window.fromWeek)
    return 'Their current television agreement covers part of the proposed return dates.'
  if (state.market.tick >= window.fromWeek && assignmentBlockedTalentIds(state, state.market.tick, window.latestEndWeekExclusive, d.firstSeasonId).has(d.talentId))
    return 'The actor is already engaged during the proposed service dates.'
  const career = assignmentRefusal(state, d.talentId, window.fromWeek, 'actor', window.latestEndWeekExclusive)
  if (career) return career
  if (outsideWorkConflict(state, d.talentId, window.fromWeek, window.latestEndWeekExclusive))
    return 'The actor has disclosed outside work during the proposed service dates.'
  if (reservedNamedPartActorIds(state, window.fromWeek, window.latestEndWeekExclusive).has(d.talentId))
    return 'The actor has a named film part within the proposed service dates.'
  if (reservedCameoTalentIds(state.cameos, window.fromWeek, window.latestEndWeekExclusive).has(d.talentId))
    return 'The actor has a guest booking within the proposed service dates.'
  if (reservedTvReturnActors(state, window.fromWeek, window.latestEndWeekExclusive, d.firstSeasonId).has(d.talentId))
    return 'The actor is committed to another series during these dates.'
  const deals = (state.television?.renewals?.deals ?? []).filter(row => row.firstSeasonId === d.firstSeasonId && row.id !== ignoreDealId)
  if (deals.some(row => signed(row) && (row.slot === d.slot || row.talentId === d.talentId))) return 'A signed performer deal already covers this part or person.'
  if (deals.some(row => row.form === d.form && row.slot === d.slot && row.talentId === d.talentId)) return 'This performer has already responded to this offer.'
  return null
}

export function tvReturnPreview(state: GameState, draft: TvReturnDraft) {
  const person = state.talent.find(t => t.id === draft.talentId)
  const contract = activeContract(state, draft.talentId)
  const weekly = contract ? weeklySalary(contract.annualSalary) : 0
  const roleWeeks = draft.slot === 'lead' ? 3 : 2
  const prefersLead = person && state.hollywood && publicPreferredOpportunity(state, person.id) === 'significantCastRole'
  const ask = Math.max(1, Math.round(weekly * roleWeeks * (prefersLead && draft.slot === 'support' ? 1.25 : 1)))
  const optionFee = draft.form === 'option' ? Math.max(1, weekly) : 0
  const first = firstSeason(state, draft.firstSeasonId)
  const window = first ? outlet(state, first) : null
  const refusal = dealRefusal(state, draft) ?? (optionFee > state.studio.cash ? 'Cash does not cover the option payment.' : null)
  return {
    ask, optionFee, refusal, fromWeek: window?.fromWeek ?? null, throughWeekExclusive: window?.latestEndWeekExclusive ?? null,
    expiresWeekExclusive: window?.expiresWeekExclusive ?? null
  }
}

function record(state: GameState, renewals: TvRenewals): GameState {
  return { ...state, television: { ...state.television!, version: 3, renewals } }
}
function current(state: GameState): TvRenewals { return state.television?.renewals ?? { deals: [], declines: [] } }
function replace(state: GameState, revised: TvReturnDeal): GameState {
  const rows = current(state)
  return record(state, { ...rows, deals: rows.deals.map(d => d.id === revised.id ? revised : d) })
}
function pay(state: GameState, deal: TvReturnDeal, season: TvSeason, kind: 'returnOptionFee' | 'returnRoleFee', amount: number): GameState {
  if (amount > state.studio.cash) throw new Error('Cash does not cover the accepted performer terms.')
  const receipt = appendTvReceipt(state.television!, { kind, amount, week: state.market.tick, seasonId: season.seasonId, agreementId: season.agreementId, dealId: deal.id })
  return {
    ...state, television: receipt.root, studio: { ...state.studio, cash: state.studio.cash - amount },
    ledger: [...state.ledger, { kind: 'tvProductionSpend', week: state.market.tick, amount: -amount, note: receipt.receiptId }]
  }
}

export function offerTvReturn(state: GameState, draft: TvReturnDraft): GameState {
  const preview = tvReturnPreview(state, draft)
  if (preview.refusal) throw new Error(preview.refusal)
  const refusal = personReservationRefusal(state, draft.talentId, state.hollywood!.playerStudioId, state.market.tick)
  const response = refusal || draft.fee < Math.ceil(preview.ask / 2) ? 'declined' : draft.fee < preview.ask ? 'countered' : 'accepted'
  const rows = current(state)
  const deal: TvReturnDeal = {
    id: `tv-return-${rows.deals.length + 1}`, firstSeasonId: draft.firstSeasonId, slot: draft.slot, talentId: draft.talentId,
    form: draft.form, fee: draft.fee, ask: preview.ask, optionFee: preview.optionFee, response, openedWeek: state.market.tick,
    signedWeek: response === 'accepted' ? state.market.tick : null, waivedWeek: null, exercisedWeek: null
  }
  const next = record(state, { ...rows, deals: [...rows.deals, deal] })
  return signed(deal) && deal.optionFee > 0 ? pay(next, deal, firstSeason(state, deal.firstSeasonId)!, 'returnOptionFee', deal.optionFee) : next
}
function counterRefusal(state: GameState, deal: TvReturnDeal | undefined): string | null {
  if (!deal || deal.response !== 'countered' || deal.signedWeek !== null || deal.waivedWeek !== null)
    return 'There is no open performer counteroffer.'
  return dealRefusal(state, deal, deal.id) ?? (deal.optionFee > state.studio.cash ? 'Cash does not cover the agreed option payment.' : null)
}
function waiveRefusal(state: GameState, deal: TvReturnDeal | undefined): string | null {
  if (!deal || deal.waivedWeek !== null || deal.exercisedWeek !== null || deal.response === 'declined')
    return 'There is no open performer deal to waive.'
  const first = firstSeason(state, deal.firstSeasonId)!
  if (deal.form === 'option' && deal.signedWeek === null && first.status !== 'live')
    return 'The unsigned option expired when Season 1 production ended.'
  return renewalAllowed(state, first)
}
export function acceptTvReturnCounter(state: GameState, dealId: string): GameState {
  const deal = current(state).deals.find(row => row.id === dealId)
  const refusal = counterRefusal(state, deal)
  if (refusal || !deal) throw new Error(refusal ?? 'Unknown performer deal.')
  const next = replace(state, { ...deal, signedWeek: state.market.tick })
  return deal.optionFee > 0 ? pay(next, deal, firstSeason(state, deal.firstSeasonId)!, 'returnOptionFee', deal.optionFee) : next
}
export function waiveTvReturn(state: GameState, dealId: string): GameState {
  const deal = current(state).deals.find(row => row.id === dealId)
  const refusal = waiveRefusal(state, deal)
  if (refusal || !deal) throw new Error(refusal ?? 'Unknown performer deal.')
  return replace(state, { ...deal, waivedWeek: state.market.tick })
}

export function declineTvRenewal(state: GameState, firstSeasonId: string): GameState {
  const first = firstSeason(state, firstSeasonId)
  if (!first || outlet(state, first).status !== 'offered') throw new Error('There is no open outlet renewal to decline.')
  const rows = current(state)
  return record(state, { ...rows, declines: [...rows.declines, { firstSeasonId, week: state.market.tick }] })
}

function castDeals(state: GameState, firstId: string, roster: TvRoster) {
  return parts.map(slot => current(state).deals.find(row => signed(row) && row.firstSeasonId === firstId && row.slot === slot && row.talentId === roster?.cast?.[slot]))
}
export function secondTvSeasonPreview(state: GameState, firstSeasonId: string, roster: TvRoster) {
  const first = firstSeason(state, firstSeasonId)
  const window = first ? outlet(state, first) : null
  const deals = castDeals(state, firstSeasonId, roster)
  const castFees = deals.reduce((sum, row) => sum + (row ? agreedFee(row) : 0), 0)
  let refusal = !first ? 'Choose an outside first season.' : renewalAllowed(state, first)
  if (!refusal && window?.status === 'inProduction') refusal = 'The outlet needs a delivered Season 1.'
  if (!refusal && window && state.market.tick < window.fromWeek) refusal = `The prior exclusive distribution grant runs through week ${window.fromWeek - 1}. Season 2 can begin in week ${window.fromWeek}.`
  if (!refusal && deals.some(d => !d)) refusal = 'Agree performer terms for each of the three principal parts.'
  const base = !refusal && first && window ? tvCommissionPreview(state, { seriesTitle: window.series.title, propertyId: first.propertyId, adoptionId: first.adoptionId, roster }, TV_SECOND_SEASON_RULESET, firstSeasonId)
    : tvTermsPreview(state, TV_SECOND_SEASON_RULESET, refusal)
  const totalRequired = base.quote.required + castFees
  return { ...base, castFees, totalRequired, refusal: base.refusal ?? (state.studio.cash < totalRequired ? 'Cash must cover the performer fees and the whole season production.' : null) }
}
export function orderSecondTvSeason(state: GameState, firstSeasonId: string, roster: TvRoster) {
  const preview = secondTvSeasonPreview(state, firstSeasonId, roster)
  if (preview.refusal) throw new Error(preview.refusal)
  const first = firstSeason(state, firstSeasonId)!
  const { series } = outlet(state, first)
  const deals = castDeals(state, firstSeasonId, roster) as TvReturnDeal[]
  let next = commitTelevisionWork(state, { seriesTitle: series.title, propertyId: first.propertyId, adoptionId: first.adoptionId, roster }, TV_SECOND_SEASON_RULESET, series)
  const second = next.television!.seasons.at(-1)!
  for (const deal of deals) {
    next = replace(next, { ...deal, exercisedWeek: state.market.tick })
    next = pay(next, deal, second, 'returnRoleFee', agreedFee(deal))
  }
  return next
}

export function tvRenewalConditionLabel(dueWeek: number): string {
  return `The outlet considers a second season when all six episodes of Season 1 arrive by week ${dueWeek}.`
}

export function tvRenewalBoard(state: GameState) {
  return (state.television?.seasons ?? []).filter(first => first.rulesetVersion === TV_FIRST_SEASON_RULESET).map(first => {
    const { series, ...window } = outlet(state, first)
    const deals = current(state).deals.filter(row => row.firstSeasonId === first.seasonId).map(row => {
      const status: TvReturnStatus = row.exercisedWeek !== null ? 'exercised' : row.waivedWeek !== null ? 'waived' : row.response === 'declined' ? 'declined' :
        window.status === 'expired' || window.status === 'passed' || window.status === 'declined' || window.status === 'ordered' ? 'expired' :
          row.signedWeek !== null ? 'signed' : row.form === 'option' && first.status !== 'live' ? 'expired' : 'countered'
      return {
        ...row, status, name: state.talent.find(p => p.id === row.talentId)?.name ?? row.talentId,
        agreedFee: row.signedWeek === null ? 0 : agreedFee(row), counterRefusal: counterRefusal(state, row), waiveRefusal: waiveRefusal(state, row)
      }
    })
    return {
      ...window, renewalConditionLabel: tvRenewalConditionLabel(first.dueWeek), firstSeasonId: first.seasonId, title: series.title, seriesId: series.seriesId, propertyId: first.propertyId, returningRoster: structuredClone(first.roster),
      secondSeasonId: series.seasonIds[2] ?? null, reason: renewalAllowed(state, first), deals
    }
  })
}

/** New principal offers depend on the approaching service interval, so a current booking alone cannot hide a performer. */
export function tvReturnChoices(state: GameState, firstSeasonId: string, slot: CastSlot) {
  const first = firstSeason(state, firstSeasonId)
  if (!first || !parts.includes(slot)) return []
  return state.talent.filter(person => person.role === 'actor' && person.age >= 18 && activeContract(state, person.id)).map(person => {
    const { ask, optionFee, refusal } = tvReturnPreview(state, {
      firstSeasonId, slot, talentId: person.id, form: first.status === 'live' ? 'option' : 'fresh', fee: 0,
    })
    return { talentId: person.id, name: person.name, returning: first.roster.cast[slot] === person.id, ask, optionFee, refusal }
  })
}
