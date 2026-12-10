import { isOperatingStudio } from './operatingState.js'
import { tvDistributionAvailable } from './tvCommission.js'
import type { TelevisionRoot, TvAgreementTerms, TvSeason } from './tvTypes.js'
import type { GameState } from './types.js'

export type TvEpisodeSchedule = {
  filedWeek: number
  /** An episode number here shares its predecessor's week. Episodes stay in story order. */
  doubleBills: number[]
  aired: { episode: number; week: number }[]
}

const episodes = [1, 2, 3, 4, 5, 6] as const

export function validDoubleBills(value: unknown): value is number[] {
  return Array.isArray(value) && value.length <= 3 && Array.from(value).every((episode, i) =>
    Number.isInteger(episode) && episode >= 2 && episode <= 6 && (i === 0 || episode > value[i - 1] + 1))
}

export function tvEpisodeCalendar(doubleBills: number[]) {
  if (!validDoubleBills(doubleBills)) throw new Error('Choose episodes 2–6 in order, with at most two episodes in any broadcast week.')
  let offset = 0
  return episodes.map(episode => {
    if (episode > 1 && !doubleBills.includes(episode)) offset++
    return { episode, offset }
  })
}

function mayFile(season: TvSeason, week: number) {
  return season.episodes === episodes.length && (season.status === 'live' ||
    (season.status === 'delivered' && season.deliveredWeek === week && !season.firstAiring))
}

export function tvEpisodeBoard(state: GameState, seasonId: string) {
  const season = state.television?.seasons.find(s => s.seasonId === seasonId)
  if (!season || season.episodes !== episodes.length) return null
  const canFile = mayFile(season, state.market.tick) && state.hollywood?.playerStudioId === season.producerStudioId
    && isOperatingStudio(state, season.producerStudioId)
  if (!canFile && !season.episodeSchedule) return null
  return {
    canFile, schedule: season.episodeSchedule ?? null, deliveredWeek: season.deliveredWeek ?? null,
    cancelled: season.status === 'cancelled',
  }
}

export function fileTvEpisodeSchedule(state: GameState, seasonId: string, doubleBills: number[]): GameState {
  const board = tvEpisodeBoard(state, seasonId)
  if (!board?.canFile) throw new Error('The outlet accepts a running order from the producing studio during production or in the delivery week, before the first broadcast closes.')
  tvEpisodeCalendar(doubleBills)
  const root = state.television!
  const episodeSchedule: TvEpisodeSchedule = { filedWeek: state.market.tick, doubleBills: [...doubleBills], aired: [] }
  return { ...state, television: { ...root, seasons: root.seasons.map(s => s.seasonId === seasonId ? { ...s, episodeSchedule } : s) } }
}

/** Only a closed, licensed service week exhibits an episode. The signed agreement still controls all fees and rights. */
export function recordTvEpisodeAirings(state: GameState, root: TelevisionRoot | undefined): TelevisionRoot | undefined {
  if (!root) return root
  const week = state.market.tick
  let updated = root
  for (const season of root.seasons) {
    const schedule = season.episodeSchedule
    const delivered = season.deliveredWeek
    if (!schedule || season.status !== 'delivered' || delivered === undefined || week < delivered || week >= delivered + episodes.length) continue
    const due = tvEpisodeCalendar(schedule.doubleBills).filter(row => delivered + row.offset === week &&
      !schedule.aired.some(airing => airing.episode === row.episode))
    if (!due.length) continue
    const terms = root.agreements.find(a => a.agreementId === season.agreementId)!.terms
    if (!tvDistributionAvailable(state, season, terms, week)) continue
    const aired = [...schedule.aired, ...due.map(row => ({ episode: row.episode, week }))]
    updated = { ...updated, seasons: updated.seasons.map(s => s.seasonId === season.seasonId ? { ...s, episodeSchedule: { ...schedule, aired } } : s) }
  }
  return updated
}

export function validateTvEpisodeSchedule(state: GameState, season: TvSeason, terms: TvAgreementTerms, fail: (reason: string) => never) {
  if (!Object.hasOwn(season, 'episodeSchedule')) return
  const schedule = season.episodeSchedule
  const lastFilingWeek = season.deliveredWeek ?? season.cancellation?.week ?? state.market.tick
  if (!schedule || Object.keys(schedule).sort().join(',') !== 'aired,doubleBills,filedWeek' ||
    season.episodes !== episodes.length || !validDoubleBills(schedule.doubleBills) || !Array.isArray(schedule.aired) ||
    !Number.isSafeInteger(schedule.filedWeek) || schedule.filedWeek < season.commitWeek || schedule.filedWeek > lastFilingWeek)
    fail('invalid television episode running order or filing week')
  const expected = season.status !== 'delivered' ? [] : tvEpisodeCalendar(schedule!.doubleBills)
    .map(({episode, offset}) => ({episode, week: season.deliveredWeek! + offset}))
    .filter(row => row.week < state.market.tick && tvDistributionAvailable(state, season, terms, row.week))
  if (schedule!.aired.length !== expected.length || expected.some((row, i) => {
    const saved = schedule!.aired[i]
    return !saved || Object.keys(saved).length !== 2 || saved.episode !== row.episode || saved.week !== row.week
  })) fail('television episode airings do not match the filed dates and licensed service weeks')
}
