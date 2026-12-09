import { commitTelevisionWork, tvCommissionPreview, tvTermsPreview } from './tvCommission.js'
import { allocateTvId, tvTermsFor } from './tvReaders.js'
import { TV_FIRST_SEASON_RULESET, TV_PILOT_RULESET, TV_PITCH_WEEKS } from './tvTypes.js'
import type { CommissionTvSeasonRequest, TelevisionRoot, TvAgreementTerms, TvPilotPitch, TvRoster } from './tvTypes.js'
import type { GameState } from './types.js'

export function tvPilotPickupLabel(terms: TvAgreementTerms): string | null {
  return terms.firstSeasonCondition === 'deliverByDueWeek'
    ? `The outlet offers a first season only if the pilot arrives by week ${terms.dueWeek}.`
    : null
}

function pitchStatus(state: GameState, pitch: TvPilotPitch): 'offered' | 'accepted' | 'expired' {
  if (pitch.pilotSeasonId !== null) return 'accepted'
  return state.market.tick < pitch.expiresWeekExclusive ? 'offered' : 'expired'
}

export function tvPilotPreview(state: GameState, commission: CommissionTvSeasonRequest) {
  const preview = tvCommissionPreview(state, commission, TV_PILOT_RULESET)
  if (preview.refusal !== null) return preview
  const existing = state.television?.pilotPitches?.some(pitch =>
    pitch.commission.propertyId === commission.propertyId && (pitchStatus(state, pitch) === 'offered'
      || state.television?.seasons.some(s => s.seasonId === pitch.pilotSeasonId && s.status !== 'cancelled')))
  return existing ? { ...preview, refusal: 'This property already has a pilot offer or production with this outlet.' } : preview
}

export function pitchTvPilot(state: GameState, commission: CommissionTvSeasonRequest): GameState {
  const preview = tvPilotPreview(state, commission)
  if (preview.refusal !== null) throw new Error(preview.refusal)
  const root: TelevisionRoot = state.television ?? { version: 1, nextId: 1, series: [], seasons: [], agreements: [], receipts: [] }
  const allocated = allocateTvId(root, 'tv-pitch')
  const pitch: TvPilotPitch = {
    pitchId: allocated.id, offeredWeek: state.market.tick, expiresWeekExclusive: state.market.tick + TV_PITCH_WEEKS,
    commission: { ...commission, roster: { ...commission.roster, cast: { ...commission.roster.cast } } }, pilotSeasonId: null,
  }
  return { ...state, television: { ...allocated.root, version: root.version === 3 ? 3 : 2, pilotPitches: [...root.pilotPitches ?? [], pitch] } }
}

export function acceptTvPilot(state: GameState, pitchId: string): GameState {
  const pitch = state.television?.pilotPitches?.find(p => p.pitchId === pitchId)
  if (!pitch || pitchStatus(state, pitch) !== 'offered') throw new Error('This pilot offer is missing, expired or already accepted.')
  const next = commitTelevisionWork(state, pitch.commission, TV_PILOT_RULESET)
  const television = next.television!
  const season = television.seasons[television.seasons.length - 1]!
  return { ...next, television: { ...television, pilotPitches: television.pilotPitches!.map(p =>
    p.pitchId === pitchId ? { ...p, pilotSeasonId: season.seasonId } : p) } }
}

function firstSeasonRequest(state: GameState, pilotSeasonId: string, roster: TvRoster) {
  const pilot = state.television?.seasons.find(s => s.seasonId === pilotSeasonId && s.rulesetVersion === TV_PILOT_RULESET)
  if (!pilot || pilot.status !== 'delivered') return 'The outlet needs a delivered pilot before offering a first season.'
  if (pilot.deliveredWeek! > pilot.dueWeek) {
    return `The outlet passed. The pilot arrived in week ${pilot.deliveredWeek}, after its agreed week ${pilot.dueWeek} deadline.`
  }
  const series = state.television!.series.find(s => s.seriesId === pilot.seriesId)!
  if (series.seasonIds.length !== 1) return 'This pilot already has a first-season order.'
  const licence = state.rights.licences.find(l => l.id === pilot.distributionLicenceId)!
  if (state.market.tick < licence.endWeekExclusive) return 'The pilot distribution licence covers this property until week ' + String(licence.endWeekExclusive) + '.'
  return { series, commission: { seriesTitle: series.title, propertyId: series.propertyId, adoptionId: pilot.adoptionId, roster } }
}

export function firstTvSeasonPreview(state: GameState, pilotSeasonId: string, roster: TvRoster) {
  const request = firstSeasonRequest(state, pilotSeasonId, roster)
  return typeof request === 'string' ? tvTermsPreview(state, TV_FIRST_SEASON_RULESET, request)
    : tvCommissionPreview(state, request.commission, TV_FIRST_SEASON_RULESET)
}

export function orderFirstTvSeason(state: GameState, pilotSeasonId: string, roster: TvRoster): GameState {
  const request = firstSeasonRequest(state, pilotSeasonId, roster)
  if (typeof request === 'string') throw new Error(request)
  return commitTelevisionWork(state, request.commission, TV_FIRST_SEASON_RULESET, request.series)
}

export function tvPilotOffers(state: GameState) {
  const pitches = (state.television?.pilotPitches ?? []).map(pitch => {
    const status = pitchStatus(state, pitch)
    const preview = status === 'offered' ? tvCommissionPreview(state, pitch.commission, TV_PILOT_RULESET)
      : tvTermsPreview(state, TV_PILOT_RULESET, status === 'expired' ? 'This pilot offer expired.' : 'This pilot offer was accepted.')
    const agreement = state.television?.agreements.find(a => a.seasonId === pitch.pilotSeasonId)
    const terms = agreement?.terms ?? (status === 'expired'
      ? tvTermsFor(pitch.expiresWeekExclusive - 1, TV_PILOT_RULESET) : preview.terms)
    const commission = { ...pitch.commission, roster: { ...pitch.commission.roster, cast: { ...pitch.commission.roster.cast } } }
    return {
      pitchId: pitch.pitchId, title: pitch.commission.seriesTitle, propertyId: pitch.commission.propertyId,
      offeredWeek: pitch.offeredWeek, expiresWeekExclusive: pitch.expiresWeekExclusive, pilotSeasonId: pitch.pilotSeasonId,
      status, commission, preview, terms, refusal: preview.refusal,
    }
  })
  const firstSeasons = (state.television?.seasons ?? []).filter(pilot => pilot.rulesetVersion === TV_PILOT_RULESET && pilot.status === 'delivered').map(pilot => {
    const series = state.television!.series.find(s => s.seriesId === pilot.seriesId)!
    const licence = state.rights.licences.find(l => l.id === pilot.distributionLicenceId)!
    const preview = firstTvSeasonPreview(state, pilot.seasonId, pilot.roster)
    const decision: 'ordered' | 'passed' | 'offered' = series.seasonIds.length > 1 ? 'ordered'
      : pilot.deliveredWeek! > pilot.dueWeek ? 'passed' : 'offered'
    const orderedSeasonId = series.seasonIds[1] ?? null
    const agreement = state.television!.agreements.find(row => row.seasonId === orderedSeasonId)
    const terms = agreement?.terms ?? (decision === 'passed'
      ? tvTermsFor(pilot.deliveredWeek!, TV_FIRST_SEASON_RULESET) : preview.terms)
    return { decision, pilotSeasonId: pilot.seasonId, seriesId: series.seriesId, title: series.title, propertyId: series.propertyId,
      fromWeek: licence.endWeekExclusive, orderedSeasonId,
      returningRoster: { ...pilot.roster, cast: { ...pilot.roster.cast } }, terms, refusal: preview.refusal }
  })
  return { pitches, firstSeasons }
}
