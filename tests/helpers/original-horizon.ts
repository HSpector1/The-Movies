import assert from 'node:assert/strict'
import { applyActions } from '../../src/core/actions.js'
import { activeContract, hiringMarketIds } from '../../src/core/employment.js'
import { scriptProjectsReadModel } from '../../src/core/scriptReadModel.js'
import { tick } from '../../src/core/tick.js'
import { GENRE_ORDER } from '../../src/core/tuning.js'
import type { CommissionOriginalScreenplayPayload, GameState } from '../../src/core/types.js'
import { supportJob } from '../../src/core/staffJobs.js'
import { liveFromGenuine } from './p16-fixtures.js'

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

export function commissionAndAccept(state: GameState, count: number, source: 'market' | 'original'): GameState {
  for (let index = 0; index < count; index++) {
    state = signCommissionWriter(state)
    const board = scriptProjectsReadModel(state).commission
    assert(source === 'original' ? board.canStartOriginal : board.canStart, 'Expected the script desk to accept the commission')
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

export function exhaustPremiseCatalogue(archived: GameState): GameState {
  const managed = applyActions(archived, [{ kind: 'activateStudioOperations' }, { kind: 'activateScriptDevelopment' }])
  const available = scriptProjectsReadModel(managed).commission.concepts.length
  assert(available > 0)
  return commissionAndAccept(managed, available, 'market')
}

/** Launch fixture. Every studio contract and the exhausted board come from actual accepted decisions. */
export function staffedOriginalDesk(): GameState {
  let state = signCommissionWriter(exhaustPremiseCatalogue(liveFromGenuine('routeL6240')))
  for (const role of ['director', 'actor', 'craft'] as const) {
    const seatCount = role === 'actor' ? 3 : 1
    const employed = state.talent.filter(t => t.role === role && !supportJob(t) && activeContract(state, t.id))
    const market = new Set(hiringMarketIds(state))
    const recruits = state.talent.filter(t => t.role === role && !supportJob(t) && market.has(t.id))
      .sort((a, b) => a.age - b.age || a.id.localeCompare(b.id)).slice(0, Math.max(0, seatCount - employed.length))
    state = applyActions(state, recruits.map(t => ({ kind: 'signContract', talentId: t.id, termWeeks: 104 })))
  }
  return state
}
