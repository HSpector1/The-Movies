import { outsideWorkConflict } from './crossoverTalent.js'
import { activeContract, weeklySalary } from './employment.js'
import { personReservationRefusal } from './talentMarket.js'
import { tvCommissionPreview } from './tvCommission.js'
import { TV_PILOT_RULESET } from './tvTypes.js'
import type { CommissionTvSeasonRequest, TelevisionRoot, TvPilotPitch, TvSeason } from './tvTypes.js'
import type { GameState, SegmentId } from './types.js'

export type TvOutsideRole = {
  sourceSeasonId: string
  talentId: string
  segmentId: SegmentId
  contractId: string
  fee: number
  deliveryPremium: number
  status: 'offered' | 'declined' | 'accepted'
  decisionWeek: number | null
}

export function outsideRoleRoster(pitch: TvPilotPitch) {
  const roster = pitch.commission.roster
  return pitch.outsideRole?.status === 'accepted'
    ? { ...roster, cast: { ...roster.cast, support: pitch.outsideRole.talentId } } : roster
}

export function outsideRoleFee(annualSalary: number) {
  const fee = 2 * weeklySalary(annualSalary)
  return { fee, deliveryPremium: fee + Math.round(fee / 2) }
}

/** A measured audience must actually have watched and responded well, with substantial named recognition. */
export function outsideRoleEvidence(source: TvSeason, talentId: string, segmentId: SegmentId) {
  const segment = source.firstAiring?.segments.find(row => row.segmentId === segmentId)
  const person = segment?.recognition.find(row => row.talentId === talentId)
  if (!segment || !person || segment.watched < 25 || 2 * segment.liked < segment.watched ||
    person.recognized < 10 || person.recognized / segment.watched < 0.4) return null
  return { segmentId, watched: segment.watched, liked: segment.liked, recognized: person.recognized }
}

function asSupport(commission: CommissionTvSeasonRequest, talentId: string) {
  return { ...commission, roster: { ...commission.roster, cast: { ...commission.roster.cast, support: talentId } } }
}

function currentEmployment(state: GameState, talentId: string) {
  const contract = activeContract(state, talentId)
  return contract && state.hollywood?.employment.find(row => row.studioId === state.hollywood?.playerStudioId &&
    row.endedWeek === null && row.terms.talentId === talentId && row.terms.startWeek === contract.startWeek &&
    row.terms.endWeekExclusive === contract.endWeekExclusive && row.terms.annualSalary === contract.annualSalary)
}

function performerRefusal(state: GameState, talentId: string, throughWeekExclusive: number) {
  const actor = state.talent.find(person => person.id === talentId)
  if (!actor || actor.role !== 'actor' || actor.age < 18) return 'The outside role requires an adult actor.'
  if (outsideWorkConflict(state, talentId, state.market.tick, throughWeekExclusive)) return 'The actor has disclosed another engagement on these dates.'
  if (!state.hollywood || personReservationRefusal(state, talentId, state.hollywood.playerStudioId, state.market.tick)) {
    return 'The performer declined to work with this studio or roster.'
  }
  return null
}

/** The broadcaster can make one optional alternative casting offer on a separate pilot. An ordinary pitch remains
 * available on its own original terms. Unrelated work, a proposal and a delivered but unshown master earn no offer. */
export function proposeTvOutsideRole(state: GameState, commission: CommissionTvSeasonRequest): TvOutsideRole | null {
  const week = state.market.tick
  const choices: { source: TvSeason; talentId: string; segmentId: SegmentId; recalled: number }[] = []
  for (const source of state.television?.seasons ?? []) {
    if (!source.firstAiring || source.propertyId === commission.propertyId || source.firstAiring.week >= week ||
      week - source.firstAiring.week > 52) continue
    for (const segment of source.firstAiring.segments) {
      for (const actor of segment.recognition) {
        if (Object.values(commission.roster.cast).includes(actor.talentId) ||
          !outsideRoleEvidence(source, actor.talentId, segment.segmentId)) continue
        choices.push({ source, talentId: actor.talentId, segmentId: segment.segmentId, recalled: actor.recognized })
      }
    }
  }
  choices.sort((a, b) => b.recalled - a.recalled || b.source.firstAiring!.week - a.source.firstAiring!.week ||
    a.talentId.localeCompare(b.talentId) || a.segmentId.localeCompare(b.segmentId))
  const checked = new Set<string>()
  for (const choice of choices) {
    if (checked.has(choice.talentId)) continue
    checked.add(choice.talentId)
    const employment = currentEmployment(state, choice.talentId)
    if (!employment) continue
    const preview = tvCommissionPreview(state, asSupport(commission, choice.talentId), TV_PILOT_RULESET)
    if (preview.refusal || performerRefusal(state, choice.talentId, preview.terms.finalWeek)) continue
    return { sourceSeasonId: choice.source.seasonId, talentId: choice.talentId, segmentId: choice.segmentId,
      contractId: employment.contractId, ...outsideRoleFee(employment.terms.annualSalary), status: 'offered', decisionWeek: null }
  }
  return null
}

export function tvOutsideRolePreview(state: GameState, pitchId: string) {
  const pitch = state.television?.pilotPitches?.find(row => row.pitchId === pitchId)
  const role = pitch?.outsideRole
  if (!pitch || !role) return null
  const source = state.television!.seasons.find(season => season.seasonId === role.sourceSeasonId)!
  const status = role.status === 'offered' && state.market.tick >= pitch.expiresWeekExclusive ? 'expired' : role.status
  const preview = status === 'offered' ? tvCommissionPreview(state, asSupport(pitch.commission, role.talentId), TV_PILOT_RULESET) : null
  const requiredCash = preview ? preview.quote.required + role.fee : null
  let refusal: string | null = 'This outside role is ' + status + '.'
  if (preview && requiredCash !== null) {
    refusal = currentEmployment(state, role.talentId)?.contractId !== role.contractId ? 'The employment agreement behind this fee has ended.'
      : performerRefusal(state, role.talentId, preview.terms.finalWeek) ?? preview.refusal ??
        (state.studio.cash < requiredCash ? 'Cash must cover the performer fee and the full pilot reserve.' : null)
  }
  const accepted = role.status === 'accepted' ? state.television!.seasons.find(season => season.seasonId === pitch.pilotSeasonId) : null
  const premium = state.television!.receipts.find(row => row.kind === 'outsideRoleDeliveryPayment' && row.pitchId === pitchId)
  return { ...role, status, pitchId, sourceTitle: state.television!.series.find(series => series.seriesId === source.seriesId)!.title,
    sourceWorkId: source.workId, airedWeek: source.firstAiring!.week, evidence: outsideRoleEvidence(source, role.talentId, role.segmentId)!,
    name: state.talent.find(person => person.id === role.talentId)!.name, slot: 'support' as const,
    propertyId: pitch.commission.propertyId, title: pitch.commission.seriesTitle, offeredWeek: pitch.offeredWeek,
    expiresWeekExclusive: pitch.expiresWeekExclusive, fromWeek: accepted?.commitWeek ?? (preview ? state.market.tick : null),
    throughWeekExclusive: accepted?.finalWeek ?? preview?.terms.finalWeek ?? null, requiredCash, refusal,
    earnedPremium: premium?.kind === 'outsideRoleDeliveryPayment' ? premium.amount : 0 } as const
}

export function setTvOutsideRole(root: TelevisionRoot, pitchId: string, status: 'accepted' | 'declined', week: number) {
  return { ...root, pilotPitches: root.pilotPitches!.map(p => p.pitchId === pitchId
    ? { ...p, outsideRole: { ...p.outsideRole!, status, decisionWeek: week } } : p) }
}

/** Outside-role options and archived decisions are identified by the original pitch on the Television desk. */
export function tvOutsideRoleBoard(state: GameState) {
  return (state.television?.pilotPitches ?? []).flatMap(pitch => {
    const option = tvOutsideRolePreview(state, pitch.pitchId)
    return option ? [option] : []
  })
}
