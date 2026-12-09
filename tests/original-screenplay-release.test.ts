import assert from 'node:assert/strict'
import { expect, it } from 'vitest'
import { applyActions } from '../src/core/actions.js'
import { activeContract } from '../src/core/employment.js'
import { resolveTitles, storyPropertyId } from '../src/core/rights.js'
import { exportCurrentState, importSave, migrateToLive } from '../src/core/save.js'
import { blueprintForConcept, screenplayProvenance } from '../src/core/screenplay.js'
import { nextStudioDecision, scriptProjectsReadModel } from '../src/core/scriptReadModel.js'
import { tick } from '../src/core/tick.js'
import type { CommissionOriginalScreenplayPayload, GameState } from '../src/core/types.js'
import { freePackage } from './_m4Fixtures.js'
import { staffedOriginalDesk } from './helpers/original-horizon.js'

const reload = (state: GameState) => migrateToLive(importSave(exportCurrentState(state))).state

function awaitReview(state: GameState, id: string) {
  for (let i = 0; i < 16; i++) {
    if (state.scriptDevelopment.projects.find(p => p.id === id)?.status === 'review') return state
    state = tick(state)
  }
  throw new Error('The commissioned draft did not reach review')
}

it('releases a revised and retitled original after exhausting the premises, preserves its writer and property, then commissions another', () => {
  let state = reload(staffedOriginalDesk())
  const initial = scriptProjectsReadModel(state).commission
  expect(initial).toMatchObject({ canStart: false, canStartOriginal: true, concepts: [] })
  expect(state.market.tick).toBeGreaterThan(6240)
  expect(state.studio.cash).toBeGreaterThan(0)
  const writer = initial.writers.find(w => w.available && activeContract(state, w.id))!
  const screenplay: CommissionOriginalScreenplayPayload = {
    genre: 'drama', writerId: writer.id,
    shape: { opening: 'mysteryHook', midpoint: 'reversal', ending: 'bittersweet' },
    promise: { genre: 'drama', intendedSegments: ['adult'], ranges: { intimacy: [-0.4, 0.6], tonalWeight: [0, 0.8], kineticEnergy: [-0.7, 0.2] } },
  }
  state = applyActions(state, [{ kind: 'commissionOriginalScreenplay', screenplay }])
  const first = state.scriptDevelopment.projects.at(-1)!
  expect(first.writerId).toBe(writer.id)
  const blueprint = blueprintForConcept(state.originalScreenplays, first.conceptId)!
  const title = 'After the Last Reel'
  expect(blueprint.generatedTitle).not.toBe(title)
  state = awaitReview(state, first.id)
  state = applyActions(state, [{ kind: 'requestScriptRewrite', projectId: first.id }])
  state = awaitReview(reload(state), first.id)
  state = applyActions(state, [{ kind: 'renameScreenplay', conceptId: first.conceptId, title }, { kind: 'acceptScript', projectId: first.id }])
  expect(state.scriptDevelopment.projects.find(p => p.id === first.id)).toMatchObject({ status: 'ready', rewriteCount: 1 })
  state = applyActions(state, [{ kind: 'greenlightScriptProject', production: freePackage(state, first.id) }])
  const filmId = state.scriptDevelopment.projects.find(p => p.id === first.id)!.productionId!
  const greenlitWeek = state.market.tick
  assert(filmId)
  for (let week = 0; week < 32; week++) {
    const film = state.studio.activeProductions.find(f => f.id === filmId)
    if (!film) break
    for (let task = 0; task < 4; task++) {
      const decision = nextStudioDecision(state)
      if (decision?.kind !== 'productionOperation' || decision.productionId !== filmId) break
      state = applyActions(state, [decision.command])
    }
    if (film.remainingTicks === 1) state = applyActions(state, [{ kind: 'commitPictureToRelease', productionId: filmId }])
    state = tick(state)
  }
  state = reload(state)
  const released = state.studio.releasedFilms.find(f => f.productionId === filmId)!
  expect(released.conceptId).toBe(first.conceptId)
  expect(released.participants?.writer).toMatchObject({ talentId: writer.id, name: writer.name, role: 'writer' })
  expect(released.releaseTick).toBeGreaterThan(greenlitWeek)
  expect(state.concepts.find(c => c.id === first.conceptId)?.title).toBe(title)
  expect(screenplayProvenance(blueprintForConcept(state.originalScreenplays, first.conceptId), writer.name))
    .toMatchObject({ origin: 'original', label: 'An Original Screenplay by ' + writer.name, generatedTitle: blueprint.generatedTitle, writerId: writer.id })
  const propertyId = storyPropertyId(first.conceptId)
  const titles = resolveTitles(state)
  const originalProperty = titles.properties.find(p => p.propertyId === propertyId)!
  expect(originalProperty).toMatchObject({ conceptId: first.conceptId, creatorStudioId: state.hollywood!.playerStudioId,
    origin: 'original', parentPropertyId: null, createdAt: { kind: 'campaign', week: greenlitWeek }, workLinks: [filmId] })
  expect(titles.events.filter(e => e.subject.right === 'R1' && e.subject.propertyId === propertyId)).toEqual([
    expect.objectContaining({ cause: 'genesis', priorHolder: null, newHolder: state.hollywood!.playerStudioId,
      source: { kind: 'greenlight', productionId: filmId } }),
  ])
  expect(scriptProjectsReadModel(state).commission).toMatchObject({ canStart: false, canStartOriginal: true, concepts: [] })
  state = reload(applyActions(state, [{ kind: 'commissionOriginalScreenplay', screenplay }]))
  const next = state.scriptDevelopment.projects.at(-1)!
  expect(next.writerId).toBe(first.writerId)
  expect(next.conceptId).not.toBe(first.conceptId)
  expect(next.id).not.toBe(first.id)
  expect(resolveTitles(state).properties.find(p => p.propertyId === propertyId)).toEqual(originalProperty)
  expect(resolveTitles(state).properties.some(p => p.propertyId === storyPropertyId(next.conceptId))).toBe(false)
}, 30_000)
