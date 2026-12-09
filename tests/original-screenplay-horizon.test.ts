import { describe, expect, it } from 'vitest'
import { makeSave, importSave, migrateToLive, stableStringify } from '../src/core/save.js'
import { scriptProjectsReadModel } from '../src/core/scriptReadModel.js'
import { GENRE_ORDER } from '../src/core/tuning.js'
import { commissionAndAccept, exhaustPremiseCatalogue } from './helpers/original-horizon.js'
import { liveFromGenuine } from './helpers/p16-fixtures.js'

describe('renewable originals beyond the 1920–2040 campaign', () => {
  it('commissions a thirty-first original on a genuine 120-year-old studio and repeats it identically after reload', () => {
    const archived = liveFromGenuine('routeL6240')
    expect(archived.market.tick).toBe(6240)
    const existingConcepts = [...archived.concepts]
    const historicalFilms = [...archived.studio.releasedFilms]
    expect(historicalFilms.length).toBeGreaterThanOrEqual(10)
    expect(existingConcepts).toHaveLength(30)
    const allClaimed = exhaustPremiseCatalogue(archived)
    expect(scriptProjectsReadModel(allClaimed).commission.concepts).toHaveLength(0)
    expect(allClaimed.originalScreenplays.nextOrdinal).toBe(0)
    const firstThirty = commissionAndAccept(allClaimed, 30, 'original')
    const reloaded = migrateToLive(importSave(JSON.stringify(makeSave(firstThirty)))).state
    const continuous = commissionAndAccept(firstThirty, 1, 'original')
    const resumed = commissionAndAccept(reloaded, 1, 'original')
    expect(continuous.market.tick - archived.market.tick).toBeGreaterThan(20 * 52)
    expect(continuous.originalScreenplays.nextOrdinal).toBe(31)
    expect(continuous.concepts.slice(0, existingConcepts.length)).toEqual(existingConcepts)
    expect(continuous.studio.releasedFilms).toEqual(historicalFilms)
    expect(continuous.concepts.at(-1)?.id).toBe('concept-orig-0030')
    expect(new Set(continuous.concepts.map(c => c.id)).size).toBe(continuous.concepts.length)
    expect(new Set(continuous.concepts.slice(existingConcepts.length).map(c => c.genre)).size).toBe(GENRE_ORDER.length)
    expect(stableStringify(makeSave(resumed))).toEqual(stableStringify(makeSave(continuous)))
  }, 30_000)
})
