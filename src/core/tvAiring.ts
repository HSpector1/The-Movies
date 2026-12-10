import { mean, weightedMean } from './math.js'
import { stream } from './rng.js'
import { starPowerRoleWeight } from './starPower.js'
import { tvDistributionAvailable } from './tvCommission.js'
import type { TelevisionRoot, TvSeason } from './tvTypes.js'
import type { CastSlot, GameState, SegmentId } from './types.js'
import { distance, personaToExpression } from './vector.js'

export type TvFirstAiring = {
  week: number
  workId: string
  licenceId: string
  segments: {
    segmentId: SegmentId
    panel: number
    watched: number
    liked: number
    recognition: { talentId: string; role: CastSlot; recognized: number }[]
  }[]
}

/** First exhibition through the commissioned outlet. A panel measures this one airing, without extrapolating a population. */
export function tvFirstAiring(root: TelevisionRoot | undefined, seasonId: string): TvFirstAiring | null {
  return root?.seasons.find(season => season.seasonId === seasonId)?.firstAiring ?? null
}

export function tvAudienceRecognition(root: TelevisionRoot | undefined, seasonId: string, talentId: string) {
  const airing = tvFirstAiring(root, seasonId)
  const person = airing?.segments[0]?.recognition.find(row => row.talentId === talentId)
  if (!airing || !person) return null
  return {
    week: airing.week, workId: airing.workId, talentId, role: person.role,
    segments: airing.segments.map(row => ({
      segmentId: row.segmentId, watched: row.watched,
      recognized: row.recognition.find(credit => credit.talentId === talentId)!.recognized,
    })),
  }
}

const screenRoles = ['lead', 'antagonist', 'support'] as const
const panelSize = 1_000

/** The master uses the six participants' recorded performance at delivery. Casting and market tastes use the same
 * permanent persona vectors and audience segments as film reception. Current OVR, celebrity and contracts may change
 * independently after delivery and never stand in for how this particular programme was made. */
export function sampleTvFirstAiring(state: GameState, season: TvSeason, week: number): TvFirstAiring {
  const work = season.practice
  if (!work?.length) throw new Error('A television first airing requires a completed master with recorded role work.')
  const performance = (credit: typeof work[number]) => mean(credit.skills.map(skill => skill.actualBefore)) / 100
  const execution = mean(work.map(performance))
  const cast = screenRoles.map(role => {
    const credit = work.find(row => row.role === role)!
    return { talentId: credit.talentId, role, performance: performance(credit) }
  })
  const tone = weightedMean(work.map(credit => {
    const person = state.talent.find(row => row.id === credit.talentId)!
    return [personaToExpression(person.actual), credit.workUnits]
  }))
  let cumulativeShare = 0
  let assigned = 0
  const segments = state.market.segments.map((segment, index) => {
    cumulativeShare += segment.share
    const next = index === state.market.segments.length - 1 ? panelSize : Math.round(cumulativeShare * panelSize)
    const panel = next - assigned
    assigned = next
    // One purpose-specific panel per named work, segment and airing week; these draws never advance the film simulation.
    const random = stream(state.seed, 'tv-first-airing-v1', season.workId + ':' + week + ':' + segment.id)
    const fit = 1 - distance(tone, segment.taste) / Math.sqrt(12)
    const tuneIn = 0.15 + 0.55 * fit
    const approval = 0.30 * fit + 0.70 * execution
    const recognition = cast.map(({ talentId, role }) => ({ talentId, role, recognized: 0 }))
    let watched = 0
    let liked = 0
    for (let viewer = 0; viewer < panel; viewer++) {
      if (random.next() >= tuneIn) continue
      watched++
      const positive = random.next() < approval
      if (positive) liked++
      for (const [i, actor] of cast.entries()) {
        const recall = starPowerRoleWeight(actor.role) * (0.15 + 0.55 * actor.performance + (positive ? 0.25 : 0))
        if (random.next() < recall) recognition[i]!.recognized++
      }
    }
    return { segmentId: segment.id, panel, watched, liked, recognition }
  })
  return { week, workId: season.workId, licenceId: season.distributionLicenceId, segments }
}

/** Run after a full service week. New commissions are eligible prospectively. A later order cannot backfill an older
 * work, and the distributor must still control this specific licence in the week the audience would watch. */
export function recordTvFirstAirings(state: GameState, root: TelevisionRoot | undefined): TelevisionRoot | undefined {
  if (!root?.airingFromSeasonId) return root
  const first = root.seasons.findIndex(season => season.seasonId === root.airingFromSeasonId)
  if (first < 0) throw new Error('Unknown first television airing policy commission.')
  let updated = root
  for (const season of root.seasons.slice(first)) {
    if (season.firstAiring || season.status !== 'delivered' || season.deliveredWeek! > state.market.tick) continue
    const agreement = root.agreements.find(row => row.agreementId === season.agreementId)!
    if (!tvDistributionAvailable(state, season, agreement.terms, state.market.tick)) continue
    const firstAiring = sampleTvFirstAiring(state, season, state.market.tick)
    updated = { ...updated, seasons: updated.seasons.map(row => row === season ? { ...row, firstAiring } : row) }
  }
  return updated
}
