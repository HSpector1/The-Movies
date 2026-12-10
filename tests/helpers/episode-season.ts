import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { applyActions } from '../../src/core/actions.js'
import { importSave, migrateToLive } from '../../src/core/save.js'
import { tick } from '../../src/core/tick.js'

/** Reopen the archived, funded 2041 studio, wait out its pilot licence, and buy Season 1 with the returning cast. */
export function paidEpisodeSeason() {
  const archive = readFileSync('tests/fixtures/television/after-first-airing.save.json.gz')
  let state = migrateToLive(importSave(gunzipSync(archive).toString('utf8'))).state
  const pilot = state.television!.seasons[0]!
  const licence = state.rights.licences.find(row => row.id === pilot.distributionLicenceId)!
  while (state.market.tick < licence.endWeekExclusive) state = tick(state, { develop: true })
  return applyActions(state, [{ kind: 'orderFirstTvSeason', pilotSeasonId: pilot.seasonId, roster: pilot.roster }])
}

export function episodeSeasonBeforeDelivery() {
  let state = paidEpisodeSeason()
  for (let week = 0; week < 21; week++) {
    const next = tick(state, { develop: true })
    if (next.television!.seasons.at(-1)!.status === 'delivered') return state
    state = next
  }
  throw new Error('The broadcaster did not accept the master before the final service week.')
}
