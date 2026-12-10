import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { applyActions } from '../src/core/actions.js'
import { exportCurrentState, importSave, migrateToLive } from '../src/core/save.js'
import { tick } from '../src/core/tick.js'
import { recordTvEpisodeAirings, tvEpisodeBoard, tvEpisodeCalendar } from '../src/core/tvEpisodeSchedule.js'
import { tvDistributionAvailable } from '../src/core/tvCommission.js'
import { tvRenewalBoard } from '../src/core/tvRenewal.js'
import type { GameState } from '../src/core/types.js'
import { paidEpisodeSeason } from './helpers/episode-season.js'

const reload = (state: GameState) => migrateToLive(importSave(exportCurrentState(state))).state
const season = (state: GameState) => state.television!.seasons.at(-1)!
const schedule = (state: GameState, doubleBills: number[]) => applyActions(state, [
  { kind: 'fileTvEpisodeSchedule', seasonId: season(state).seasonId, doubleBills }
])
const advance = (state: GameState) => tick(state, { develop: true })
function delivery(state: GameState) {
  for (let weeks = 0; weeks < 21 && season(state).status === 'live'; weeks++) state = advance(state)
  expect(season(state).status).toBe('delivered')
  return state
}

describe('a broadcaster running order for the paid first season', () => {
  let opening: GameState
  beforeAll(() => { opening = paidEpisodeSeason() }, 60000)
  it('offers the calendar only for six episodes, validates the slots, and allows revision before exhibition', () => {
    const pilot = opening.television!.seasons[0]!
    expect(tvEpisodeBoard(opening, pilot.seasonId)).toBeNull()
    expect(() => applyActions(opening, [{kind:'fileTvEpisodeSchedule',seasonId:pilot.seasonId,doubleBills:[]}])).toThrow(/running order/)
    expect(tvEpisodeBoard(opening, season(opening).seasonId)?.schedule).toBeNull()
    for (const bad of [[1], [7], [2,2], [2,3], [4,2], [2,3,4,5]]) expect(() => schedule(opening,bad)).toThrow(/two episodes/)
    const filed = schedule(opening,[2,5])
    expect(season(reload(filed)).episodeSchedule).toEqual({filedWeek:opening.market.tick,doubleBills:[2,5],aired:[]})
    expect(season(schedule(filed,[2,4,6])).episodeSchedule!.doubleBills).toEqual([2,4,6])
    expect(season(filed).episodeSchedule!.doubleBills).toEqual([2,5])
    const cancelled = applyActions(filed,[{kind:'cancelTvSeason',seasonId:season(filed).seasonId}])
    expect(season(reload(advance(cancelled))).episodeSchedule!.aired).toEqual([])
    expect(() => schedule(cancelled,[])).toThrow(/running order/)
  })
  it('honours a normal title sale before or after delivery and retains the receipt beyond licence expiry', () => {
    const funded = schedule(opening, [2, 4, 6])
    const sellTitle = (state: GameState) => advance(applyActions(state, [{
      kind: 'makeRightsOffer',
      offer: { counterpartyId: 'studio-fa1c1996-r01', direction: 'sell', price: 12_058,
        instrument: { kind: 'title', subject: { right: 'R1', propertyId: season(state).propertyId } } },
    }]))
    const early = reload(advance(sellTitle(funded)))
    expect(season(early).cancellation?.cause).toBe('rights')
    expect(season(early).episodeSchedule!.aired).toEqual([])

    const accepted = delivery(funded)
    const T = accepted.market.tick
    let later = sellTitle(advance(accepted))
    const licence = later.rights.licences.find(grant => grant.id === season(later).distributionLicenceId)!
    while (later.market.tick < licence.endWeekExclusive) later = advance(later)
    later = reload(later)
    const series = season(later)
    const agreement = later.television!.agreements.find(a => a.agreementId === series.agreementId)!
    expect(series.episodeSchedule!.aired.map(row => row.week)).toEqual([T,T,T+1,T+1,T+2,T+2])
    expect(tvDistributionAvailable(later, series, agreement.terms, T)).toBe(true)
    expect(tvDistributionAvailable(later, series, agreement.terms, later.market.tick)).toBe(false)
    expect(agreement.earned).toBe(600_000)
  })
  it('records no episode when the exact distribution licence is unavailable for its service week', () => {
    const filed = schedule(delivery(opening), [2, 5])
    const master = season(filed)
    const otherLicence = { ...filed, rights: { ...filed.rights, licences: filed.rights.licences.map(licence =>
      licence.id === master.distributionLicenceId ? { ...licence, id: 'another-outlet-grant' } : licence) } }
    expect(recordTvEpisodeAirings(otherLicence, filed.television)).toBe(filed.television)
    const closed = recordTvEpisodeAirings(filed, filed.television)!
    expect(closed.seasons.at(-1)!.episodeSchedule!.aired).toHaveLength(2)
    expect(recordTvEpisodeAirings(filed, closed)).toBe(closed)
    const later = { ...filed, market: { ...filed.market, tick: filed.market.tick + 52 } }
    expect(recordTvEpisodeAirings(later, filed.television)).toBe(filed.television)
  })
  it('pairs actual licensed dates, keeps the original contract and outlet survey, and reopens mid-run and after its finale', () => {
    const delivered = delivery(opening)
    expect(season(delivered).episodeSchedule).toBeUndefined()
    const T = delivered.market.tick
    const receipt = JSON.parse(readFileSync('tests/fixtures/television/episode-calendar-receipt.json','utf8'))
    expect(season(delivered)).toMatchObject({ seasonId: receipt.seasonId, workId: receipt.work,
      deliveredWeek: receipt.deliveredWeek, distributionLicenceId: receipt.licence })
    expect(delivered.television!.agreements.find(a => a.agreementId === season(delivered).agreementId))
      .toMatchObject({ earned: receipt.earned, received: receipt.received })
    let weekly = schedule(delivered,[])
    let paired = schedule(delivered,[2,5])
    expect(tvEpisodeCalendar([2,5]).map(r => r.offset)).toEqual([0,0,1,2,2,3])
    const unfiled = advance(delivered)
    expect(season(unfiled).episodeSchedule).toBeUndefined()
    expect(() => schedule(unfiled,[])).toThrow(/before the first broadcast closes/)
    expect(season(advance(paired)).episodeSchedule!.aired).toEqual([{episode:1,week:T},{episode:2,week:T}])
    for (let i = 0; i < 6; i++) {
      paired = advance(paired); weekly = advance(weekly)
      if (i === 1 || i === 5) paired = reload(paired)
      expect(paired.studio.cash).toBe(weekly.studio.cash)
      expect(paired.rights).toEqual(weekly.rights)
      expect(paired.television!.agreements).toEqual(weekly.television!.agreements)
      expect(paired.television!.receipts).toEqual(weekly.television!.receipts)
      expect(season(paired).firstAiring).toEqual(season(weekly).firstAiring)
      expect(season(paired).credits).toEqual(season(weekly).credits)
    }
    expect(season(paired).episodeSchedule!.aired.map(a => a.week)).toEqual([T,T,T+1,T+2,T+2,T+3])
    expect(season(weekly).episodeSchedule!.aired.map(a => a.week)).toEqual([T,T+1,T+2,T+3,T+4,T+5])
    expect(season(paired).episodeSchedule!.aired).toEqual(receipt.schedule.aired)
    expect(season(weekly).episodeSchedule!.aired).toEqual(receipt.weekly.aired)
    expect(tvRenewalBoard(paired)).toEqual(tvRenewalBoard(weekly))
    expect(recordTvEpisodeAirings(paired, paired.television)).toBe(paired.television)
    expect(() => schedule(paired,[])).toThrow(/before the first broadcast closes/)
    const tampered = structuredClone(paired)
    season(tampered).episodeSchedule!.aired[0]!.week--
    expect(() => reload(tampered)).toThrow(/episode airings/)
  }, 90000)
})
