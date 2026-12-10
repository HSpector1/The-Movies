import { fileTvEpisodeSchedule, tvEpisodeBoard, tvEpisodeCalendar } from '../src/core/tvEpisodeSchedule.js'
import type { Action, GameState } from '../src/core/types.js'
import type { BridgeTvEpisodeScheduleDraft, BridgeTvEpisodeScheduleQuote } from './schema/bridge-schema.ts'
import type { BridgeTvEpisodeBoard } from './schema/industry-schema.ts'

export type FileEpisodeSchedule = Extract<Action, { kind: 'fileTvEpisodeSchedule' }>

export function episodeScheduleBoard(state: GameState, seasonId: string): BridgeTvEpisodeBoard | null {
  const board = tvEpisodeBoard(state, seasonId)
  if (!board) return null
  const doubleBills = board.schedule?.doubleBills ?? []
  const dates: BridgeTvEpisodeBoard['dates'] = tvEpisodeCalendar(doubleBills).map(({ episode, offset }) => {
    const week = board.deliveredWeek === null ? null : board.deliveredWeek + offset
    const row = { episode, offset, week }
    if (board.cancelled) return { ...row, status: 'cancelled' }
    if (!board.schedule) return { ...row, status: 'proposed' }
    if (week === null) return { ...row, status: 'awaitingDelivery' }
    if (board.schedule.aired.some(airing => airing.episode === episode && airing.week === week))
      return { ...row, status: 'aired' }
    return { ...row, status: week < state.market.tick ? 'unaired' : 'scheduled' }
  })
  return { canFile: board.canFile, filedWeek: board.schedule?.filedWeek ?? null, doubleBills: [...doubleBills], dates }
}

/** Run the normal filing action on an immutable preview. Only confirming the minted intent alters the working studio. */
export function episodeScheduleQuote(state: GameState, draft: BridgeTvEpisodeScheduleDraft, intentId: string): BridgeTvEpisodeScheduleQuote {
  const season = state.television?.seasons.find(row => row.seasonId === draft.seasonId)
  const seriesTitle = state.television?.series.find(series => series.seriesId === season?.seriesId)?.title ?? null
  const review = {
    intentId, kind: 'fileTvEpisodeSchedule' as const, commitLabel: 'File episode schedule', queues: false, queueNote: null,
    draft: { seasonId: draft.seasonId, doubleBills: [...draft.doubleBills] }, seriesTitle,
  }
  try {
    const preview = fileTvEpisodeSchedule(state, draft.seasonId, draft.doubleBills)
    const board = episodeScheduleBoard(preview, draft.seasonId)!
    return { ...review, ok: true, refusalReason: null, startsNow: true, dates: board.dates.map(row => ({ ...row, status: 'proposed' })) }
  } catch (error) {
    return { ...review, ok: false, refusalReason: error instanceof Error ? error.message : String(error), startsNow: false, dates: [] }
  }
}
