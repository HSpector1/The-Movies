import { describe, expect, it } from 'vitest'
import { applyActions } from '../src/core/actions.js'
import { activeContract, hiringMarketIds } from '../src/core/employment.js'
import { makeSave, importSave, migrateToLive, stableStringify } from '../src/core/save.js'
import { scriptProjectsReadModel } from '../src/core/scriptReadModel.js'
import { tick } from '../src/core/tick.js'
import { GENRE_ORDER } from '../src/core/tuning.js'
import type { CommissionOriginalScreenplayPayload, GameState } from '../src/core/types.js'
import { liveFromGenuine } from './helpers/p16-fixtures.js'

function signCommissionWriter(state: GameState): GameState {
  const retained = state.talent.find(t => t.role === 'writer' && t.age < 60 &&
    (activeContract(state, t.id)?.endWeekExclusive ?? 0) >= state.market.tick + 6)
  if (retained) return state
  const market = new Set(hiringMarketIds(state))
  const writer = state.talent.filter(t => market.has(t.id) && t.role === 'writer')
    .sort((a,b) => a.age - b.age || a.id.localeCompare(b.id))[0]
  if (!writer) throw new Error('The operating studio has no available writer.')
  return applyActions(state, [{ kind: 'signContract', talentId: writer.id, termWeeks: 104 }])
}

function commissionAndAccept(state: GameState, count: number, source: 'market' | 'original'): GameState {
  for (let index = 0; index < count; index++) {
    state = signCommissionWriter(state)
    const board = scriptProjectsReadModel(state).commission
    expect(source === 'original' ? board.canStartOriginal : board.canStart).toBe(true)
    const writer = board.writers.find(w => w.available && state.talent.some(person => person.id === w.id && person.age < 60) &&
      (activeContract(state, w.id)?.endWeekExclusive ?? 0) >= state.market.tick + 6)!
    const premise = source === 'market' ? board.concepts[0]! : null
    const genre = premise?.genre ?? GENRE_ORDER[state.originalScreenplays.nextOrdinal % GENRE_ORDER.length]!
    const screenplay: CommissionOriginalScreenplayPayload = {
      writerId: writer.id, genre, shape: { opening: 'mysteryHook', midpoint: 'reversal', ending: 'bittersweet' },
      promise: { genre, intendedSegments: ['adult'], ranges: { intimacy: [-0.4, 0.6], tonalWeight: [0, 0.8], kineticEnergy: [-0.7, 0.2] } },
    }
    state = applyActions(state, [premise
      ? { kind: 'commissionScript', project: { conceptId: premise.id, writerId: writer.id, shape: screenplay.shape, promise: screenplay.promise } }
      : { kind: 'commissionOriginalScreenplay', screenplay }])
    const projectId = state.scriptDevelopment.projects.at(-1)!.id
    for (let week = 0; week < 12 && state.scriptDevelopment.projects.at(-1)?.status !== 'review'; week++) state = tick(state)
    state = applyActions(state, [{ kind: 'acceptScript', projectId }])
    // Sample this studio across more than twenty actual campaign years. Weekly advances
    // settle payroll, expire contracts and release new recruiting classes between scripts.
    if (source === 'original') for (let week = 0; week < 35; week++) state = tick(state)
  }
  return state
}

describe('renewable originals beyond the 1920–2040 campaign', () => {
  it('commissions a thirty-first original on a genuine 120-year-old studio and repeats it identically after reload', () => {
    const archived = liveFromGenuine('routeL6240')
    expect(archived.market.tick).toBe(6240)
    const existingConcepts = [...archived.concepts]
    const historicalFilms = [...archived.studio.releasedFilms]
    expect(historicalFilms.length).toBeGreaterThanOrEqual(10)
    const managed = applyActions(archived, [{ kind: 'activateStudioOperations' }, { kind: 'activateScriptDevelopment' }])
    expect(existingConcepts).toHaveLength(30)
    const allClaimed = commissionAndAccept(managed, scriptProjectsReadModel(managed).commission.concepts.length, 'market')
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
