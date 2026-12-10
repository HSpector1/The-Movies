import type { IndustryEmployment } from './hollywoodTypes.js'
import { starTitle } from './starRecognition.js'
import { STAR_DRESSING_TRAILER } from './tuning.js'
import type { FacilityEngagement, GameState, PlacedFacility, TalentMarketProposal } from './types.js'

/** An issued contract supplies the employee and dates. Its facility project supplies the paid accommodation. */
export type StarTrailerAward = { placementId: number; projectId: string; contractId: string }

export const TRAILER_PREFERENCE = 'If the Star’s higher-priority terms tie, the offered private trailer is considered before staying at their current studio. The trailer cannot guarantee a signature.'

function employmentForAward(state: GameState, award: StarTrailerAward): IndustryEmployment | undefined {
  const industry = state.hollywood
  return industry?.employment.find(row => row.contractId === award.contractId && row.studioId === industry.playerStudioId)
}

function overlaps(start: number, end: number, otherStart: number, otherEnd: number): boolean {
  return start < end && otherStart < otherEnd && start < otherEnd && otherStart < end
}

function contractEnd(employment: IndustryEmployment): number {
  return Math.min(employment.terms.endWeekExclusive, employment.endedWeek ?? employment.terms.endWeekExclusive)
}

function personName(state: GameState, talentId: string): string {
  return state.talent.find(person => person.id === talentId)?.name ?? talentId
}

function trailerName(placementId: number): string {
  return 'Star dressing trailer #' + placementId
}

function trailerRow(state: GameState, placement: PlacedFacility, talentId: string, startWeek: number, termWeeks: number) {
  const contracts = (state.starTrailerAwards ?? [])
    .filter(award => award.placementId === placement.id)
    .map(award => employmentForAward(state, award))
    .filter((row): row is IndustryEmployment => row !== undefined)
  const occupant = contracts.find(row => row.terms.startWeek <= state.market.tick && state.market.tick < contractEnd(row))
  const endWeek = startWeek + termWeeks
  const reserved = contracts.find(row => overlaps(startWeek, endWeek, row.terms.startWeek, contractEnd(row)))
  const offers = state.talentMarket.proposals.filter(row => row.trailerPlacementId === placement.id)
  const competing = offers.find(offer => offer.talentId !== talentId && overlaps(startWeek, endWeek, offer.startWeek, offer.startWeek + offer.termWeeks))
  const capital = state.ledger.find(entry => entry.kind === 'constructionCapex' && entry.constructionProjectId === placement.projectId)
  if (!capital) throw new Error('The dressing trailer is missing its construction payment.')
  const name = trailerName(placement.id)
  const person = state.talent.find(row => row.id === talentId)
  let refusal: string | null = null
  if (placement.status !== 'operational') refusal = name + ' opens in week ' + placement.completesWeek + '.'
  else if (!person || !starTitle(person.fame)) refusal = 'The dressing trailer is offered to someone with the Star title (above 70 Star Power).'
  else if (reserved) refusal = name + ' belongs to ' + personName(state, reserved.terms.talentId) + ' through week ' + (contractEnd(reserved) - 1) + '.'
  else if (competing) refusal = name + ' is already offered to ' + personName(state, competing.talentId) + ' for overlapping weeks.'
  return {
    placementId: placement.id, name, status: placement.status, opensWeek: placement.completesWeek,
    occupantName: occupant ? personName(state, occupant.terms.talentId) : null,
    occupantThroughWeekExclusive: occupant ? contractEnd(occupant) : null,
    promisedNames: offers.map(offer => personName(state, offer.talentId)),
    capex: -capital.amount, weeklyOperatingCost: STAR_DRESSING_TRAILER.weeklyOperatingCost,
    available: refusal === null, refusal,
  }
}

export function starTrailerBoard(state: GameState, talentId: string, startWeek: number, termWeeks: number) {
  return state.placement.facilities
    .filter(site => site.blueprintId === STAR_DRESSING_TRAILER.id && site.status !== 'cancelled')
    .map(site => trailerRow(state, site, talentId, startWeek, termWeeks))
}

export function trailerOfferRefusal(state: GameState, issuer: string, talentId: string, placementId: number, startWeek: number, termWeeks: number) {
  if (!state.hollywood || issuer !== state.hollywood.playerStudioId) return 'A studio may only offer a dressing trailer it owns.'
  const option = starTrailerBoard(state, talentId, startWeek, termWeeks).find(row => row.placementId === placementId)
  return option ? option.refusal : 'Choose a dressing trailer on this studio’s lot.'
}

export function bindWinningTrailer(state: GameState, proposal: TalentMarketProposal): GameState {
  if (proposal.trailerPlacementId === undefined) return state
  const site = state.placement.facilities.find(row => row.id === proposal.trailerPlacementId && row.blueprintId === STAR_DRESSING_TRAILER.id)
  const employment = state.hollywood?.employment.find(row => row.studioId === proposal.issuerStudioId
    && row.terms.talentId === proposal.talentId && row.terms.startWeek === proposal.startWeek && row.endedWeek === null)
  if (!site || !employment) throw new Error('The accepted dressing trailer must name a studio facility and its new contract.')
  const award = { placementId: site.id, projectId: site.projectId, contractId: employment.contractId }
  return { ...state, starTrailerAwards: [...(state.starTrailerAwards ?? []), award] }
}

export function trailerEngagements(state: GameState, facilityId: string): FacilityEngagement[] {
  const site = state.placement.facilities.find(row => row.facilityId === facilityId && row.blueprintId === STAR_DRESSING_TRAILER.id)
  if (!site) return []
  const holders: FacilityEngagement[] = []
  for (const offer of state.talentMarket.proposals) {
    if (offer.trailerPlacementId === site.id) holders.push({
      kind: 'starTrailer', facilityId, holderId: offer.talentId,
      activity: 'promised to ' + personName(state, offer.talentId) + ' if the offer is accepted',
    })
  }
  for (const award of state.starTrailerAwards ?? []) {
    if (award.placementId !== site.id) continue
    const employment = employmentForAward(state, award)
    if (!employment || contractEnd(employment) <= state.market.tick) continue
    const talentId = employment.terms.talentId
    holders.push({
      kind: 'starTrailer', facilityId, holderId: talentId,
      activity: 'reserved for ' + personName(state, talentId) + ' through week ' + (contractEnd(employment) - 1),
    })
  }
  return holders
}

export function starTrailerLotStatus(state: GameState, placementId: number, facilityId: string): string {
  const holders = trailerEngagements(state, facilityId)
  const held = holders.length ? holders.map(holder => holder.activity).join(' · ') : 'Vacant'
  const operatingCost = STAR_DRESSING_TRAILER.weeklyOperatingCost.toLocaleString('en-US')
  return trailerName(placementId) + ' · One private slot · ' + held + ' · $' + operatingCost + '/week'
}

export function signedStarTrailer(state: GameState, talentId: string) {
  for (const award of state.starTrailerAwards ?? []) {
    const employment = employmentForAward(state, award)
    if (employment?.terms.talentId === talentId && employment.terms.startWeek <= state.market.tick && state.market.tick < contractEnd(employment)) {
      return {
        placementId: award.placementId, name: trailerName(award.placementId),
        startWeek: employment.terms.startWeek, throughWeekExclusive: contractEnd(employment),
        weeklyOperatingCost: STAR_DRESSING_TRAILER.weeklyOperatingCost,
      }
    }
  }
  return null
}
