import assert from 'node:assert/strict'
import { expect, it } from 'vitest'
import { laboratoryActionSpecs } from '../bridge/laboratory.js'
import { activeContract, contractOffer, FOUNDING_MINIMUMS, hiringMarketIds } from '../src/core/employment.js'
import { hasOperationalFacilityInstallation } from '../src/core/facilityEffects.js'
import { applyActions, beginFounding, generateWorld, tick } from '../src/core/index.js'
import { commitFacilityInstallation } from '../src/core/placement.js'
import { exportCurrentState, importSave, migrateToLive } from '../src/core/save.js'
import { supportJob } from '../src/core/staffJobs.js'
import { researchCandidates, scientistResearchRating } from '../src/core/technology.js'
import { technologyEntry } from '../src/core/technologyCatalogue.js'
import { productionTechnologyView } from '../src/core/technologyProduction.js'
import type { TechnologyId } from '../src/core/technologyTypes.js'
import type { GameState, ProductionSetupRecord } from '../src/core/types.js'
import { advanceTo } from '../src/harness/p13a/fixtures.js'
import { productionBoard, runProductionCommand } from '../ui/src/engine/adapter.js'
import { productionPayload } from './contracts/_contractFixtures.js'

const filmRoles = ['actor', 'writer', 'director', 'craft'] as const
type FilmFormat = 'silent' | 'sound' | 'ballroom' | 'ordinary'

function reload(state: GameState) {
  return migrateToLive(importSave(exportCurrentState(state))).state
}

function advanceUntil(state: GameState, limit: number, reached: (current: GameState) => boolean) {
  const deadline = state.market.tick + limit
  while (!reached(state) && state.market.tick < deadline) state = tick(state)
  assert(reached(state), `Expected simulation milestone by week ${deadline}`)
  return state
}

function foundStudio() {
  let state = beginFounding(generateWorld('technology-route-comparison'))
  const applicants = state.founding!.applicantIds.map(id => state.talent.find(person => person.id === id)!)
  for (const role of filmRoles) {
    const minimum = Math.max(FOUNDING_MINIMUMS[role], role === 'actor' ? 3 : 0)
    const recruits = applicants.filter(person => person.role === role).slice(0, minimum)
    state = applyActions(state, recruits.map(person => ({ kind: 'signContract', talentId: person.id, termWeeks: 13 })))
  }
  return applyActions(state, [{ kind: 'foundStudio' }, { kind: 'activateStudioOperations' }])
}

function greenlightFilm(state: GameState) {
  // The founding contracts have expired by the time this technology becomes available.
  for (const role of filmRoles) {
    const required = role === 'actor' ? 3 : 1
    const employed = state.talent.filter(person => person.role === role && activeContract(state, person.id)).length
    const eligible = new Set(hiringMarketIds(state))
    const recruits = state.talent
      .filter(person => person.role === role && eligible.has(person.id) && !supportJob(person))
      .map(person => ({ person, bonus: contractOffer(state, person.id, 13).signingBonus }))
      .sort((left, right) => left.bonus - right.bonus)
      .slice(0, Math.max(0, required - employed))
    assert(employed + recruits.length >= required, `Insufficient ${role} staff for the film`)
    state = applyActions(state, recruits.map(({ person }) => ({ kind: 'signContract', talentId: person.id, termWeeks: 26 })))
  }
  return applyActions(state, [{
    kind: 'greenlight',
    production: { ...productionPayload(state), budget: { negative: 600_000, marketing: 0 } },
  }])
}

function expectSoundChangeRefused(state: GameState, productionId: string, adoptionId: string) {
  expect(() => applyActions(state, [{
    kind: 'setProductionTechnology', productionId, method: 'synchronized-dialogue', adoptionId,
  }])).toThrow(/filming|shooting|locked|already/i)
}

function releaseFilm(state: GameState, format: FilmFormat, adoptionId?: string) {
  state = greenlightFilm(state)
  const productionId = state.studio.activeProductions.at(-1)!.id
  if (format === 'sound') {
    assert(adoptionId)
    state = applyActions(state, [{
      kind: 'setProductionTechnology', productionId, method: 'synchronized-dialogue', adoptionId,
    }])
  }

  let setup: ProductionSetupRecord | null = null
  let shootingMethod: ReturnType<typeof productionTechnologyView> | null = null
  for (let week = 0; week < 40; week++) {
    const production = state.studio.activeProductions.find(film => film.id === productionId)
    if (!production) break

    const workflow = state.operations.workflows.find(row => row.productionId === productionId)!
    if ((format === 'ballroom' || format === 'ordinary') && production.remainingTicks === 6 &&
        workflow.bindings.stageFacilityId && !workflow.setup) {
      state = applyActions(state, [{
        kind: 'setProductionSetupRecipe', productionId, expectedPlanRevision: 0,
        recipeId: format === 'ballroom' ? 'ballroom-reveal-lighting-01' : 'ordinary-interior-01',
      }])
    }
    if (workflow.setup) setup = workflow.setup
    if (production.remainingTicks === 5) {
      shootingMethod = productionTechnologyView(state, productionId)
      if (format === 'silent' && adoptionId) expectSoundChangeRefused(state, productionId, adoptionId)
    }

    // Resolve the director call, scenery and take when each command becomes available.
    for (let remainingCommands = 4; remainingCommands > 0; remainingCommands--) {
      const command = productionBoard(state).cards.find(card => card.productionId === productionId)?.command
      if (!command) break
      const outcome = runProductionCommand(state, command)
      if (!outcome.ok) throw new Error(outcome.error)
      state = outcome.next
    }
    if (production.remainingTicks === 1) {
      state = applyActions(state, [{ kind: 'commitPictureToRelease', productionId }])
    }
    state = tick(state)
  }
  const film = state.studio.releasedFilms.find(result => result.productionId === productionId)
  assert(film, `Expected production ${productionId} to release`)
  return { state, film, setup, shootingMethod }
}

function prepareBallroom(state: GameState, stageFacilityId: string) {
  state = applyActions(state, [
    { kind: 'strikeSet', setId: 'set-0' },
    { kind: 'commissionSet', commission: { blueprintId: 'set-grand-ballroom', stageFacilityId } },
  ])
  return advanceTo(state, state.market.tick + 8)
}

function researchAccess(state: GameState, technologyId: TechnologyId) {
  const entry = technologyEntry(technologyId)
  state = applyActions(state, [{
    kind: 'placeFacility', placement: { blueprintId: 'research-laboratory', origin: { gx: 0, gy: 9 } },
  }])
  const laboratory = state.placement.facilities.find(site => site.blueprintId === 'research-laboratory')!
  state = advanceUntil(state, 25, current =>
    current.placement.facilities.some(site => site.id === laboratory.id && site.status === 'operational'))
  state = commitFacilityInstallation(state, {
    blueprintId: entry.instrumentBlueprintId, targetFacilityId: laboratory.facilityId,
  })
  state = advanceTo(state, entry.researchableWeek)

  const candidates = researchCandidates(state)
  const offers = laboratoryActionSpecs(state).flatMap(({ enabled, action }) => {
    if (!enabled || action.kind !== 'recruitScientist') return []
    const person = candidates.find(candidate => candidate.id === action.scientistId)!
    return [{ action, person, fit: scientistResearchRating(person, technologyId) }]
  })
  const hire = offers.sort((left, right) => right.fit - left.fit)[0]
  assert(hire, 'Expected an available scientist at the laboratory')
  state = applyActions(state, [hire.action])
  const seat = laboratoryActionSpecs(state).find(({ enabled, action }) =>
    enabled && action.kind === 'assignResearchScientist' &&
    action.scientistId === hire.person.id && action.technologyId === technologyId)
  assert(seat, 'The named scientist must be able to work on this technology')
  state = applyActions(state, [seat.action])

  const project = state.technology.projects.find(row =>
    row.studioId === state.hollywood!.playerStudioId && row.technologyId === technologyId)!
  expect(project.seats[0]!.researchRating).toBe(scientistResearchRating(hire.person, technologyId, 'actual'))
  state = applyActions(state, [{ kind: 'beginResearch', projectId: project.id, budgetPerWeek: 10_000 }])
  return advanceUntil(state, 152, current =>
    current.technology.projects.some(row => row.id === project.id && row.status === 'completed'))
}

function purchaseAccess(state: GameState, technologyId: TechnologyId) {
  const entry = technologyEntry(technologyId)
  state = advanceTo(state, entry.researchableWeek)
  state = applyActions(state, [{ kind: 'waitForTechnology', technologyId }])
  expect(() => applyActions(state, [{ kind: 'purchaseTechnology', technologyId }])).toThrow()
  state = advanceTo(state, entry.commercialWeek)
  return applyActions(state, [{ kind: 'purchaseTechnology', technologyId }])
}

function installOnStage(state: GameState, technologyId: TechnologyId, stageFacilityId: string) {
  const studioId = state.hollywood!.playerStudioId
  const post = state.operations.facilities.find(facility => facility.capability === 'post')!
  state = applyActions(state, [{
    kind: 'adoptTechnology', technologyId, stageFacilityId,
    ...(technologyId === 'synchronized-sound' ? { postFacilityId: post.id } : {}),
  }])
  const adoption = state.technology.adoptions.find(row =>
    row.studioId === studioId && row.technologyId === technologyId && row.stageFacilityId === stageFacilityId)!
  state = advanceUntil(state, 30, current =>
    current.technology.adoptions.some(row => row.id === adoption.id && row.operationalWeek !== null))
  state = reload(state)
  const installation = state.technology.adoptions.find(row => row.id === adoption.id)!
  assert(installation.operationalWeek !== null)
  expect(hasOperationalFacilityInstallation(state, stageFacilityId, technologyEntry(technologyId).stageInstallationId)).toBe(true)
  return { state, installation, operationalWeek: installation.operationalWeek }
}

function expectExistingFilmToStaySilent(state: GameState) {
  state = greenlightFilm(state)
  const productionId = state.studio.activeProductions[0]!.id
  state = advanceUntil(state, 12, current => current.studio.activeProductions[0]!.remainingTicks === 5)
  const locked = productionTechnologyView(state, productionId)
  expect(locked).toMatchObject({ locked: true, method: 'silent' })

  const occupiedStage = state.operations.workflows.find(row => row.productionId === productionId)!.bindings.stageFacilityId
  const availableStage = state.operations.facilities.find(facility =>
    facility.capability === 'soundstage' && facility.id !== occupiedStage)!
  const { state: installed, installation } = installOnStage(state, 'synchronized-sound', availableStage.id)
  expect(installed.studio.activeProductions.find(film => film.id === productionId)?.remainingTicks).toBe(5)
  expect(productionTechnologyView(installed, productionId)).toEqual(locked)
  expectSoundChangeRefused(installed, productionId, installation.id)
}

function acquireAndRelease(savedState: GameState, technologyId: TechnologyId, route: 'research' | 'purchase') {
  let state = reload(savedState)
  state = route === 'research' ? researchAccess(state, technologyId) : purchaseAccess(state, technologyId)
  const studioId = state.hollywood!.playerStudioId
  const access = state.technology.access.find(row => row.studioId === studioId && row.technologyId === technologyId)!
  const researchSpend = state.technology.projects.find(project =>
    project.studioId === studioId && project.technologyId === technologyId)?.expenditure ?? 0
  const stage = state.operations.facilities.find(facility => facility.capability === 'soundstage')!
  const sound = technologyId === 'synchronized-sound'

  // These controls run from the same save without advancing the route under comparison.
  if (sound) {
    expectExistingFilmToStaySilent(state)
  } else {
    expect(releaseFilm(state, 'ordinary').setup?.requiredUnits).toBe(1)
    expect(releaseFilm(prepareBallroom(state, stage.id), 'ballroom').setup?.requiredUnits).toBe(4)
  }

  const { state: installed, installation, operationalWeek } = installOnStage(state, technologyId, stage.id)
  if (sound) {
    const silentControl = releaseFilm(installed, 'silent', installation.id)
    expect(silentControl.shootingMethod).toMatchObject({ method: 'silent', locked: true })
  } else {
    expect(releaseFilm(installed, 'ordinary').setup?.requiredUnits).toBe(1)
  }

  const result = sound ? releaseFilm(installed, 'sound', installation.id) :
    releaseFilm(prepareBallroom(installed, stage.id), 'ballroom')
  if (sound) {
    expect(result.shootingMethod).toMatchObject({ method: 'synchronized-dialogue', locked: true })
  } else {
    expect(result.setup).toMatchObject({ route: 'lighting', requiredUnits: 2, equipmentAssetId: installation.equipmentAssetId })
  }
  const restored = reload(result.state)
  expect(restored.studio.releasedFilms.some(film => film.productionId === result.film.productionId)).toBe(true)
  return { access, installation, operationalWeek, releaseWeek: result.film.releaseTick, researchSpend }
}

it.each(['synchronized-sound', 'lighting-control-01'] as const)(
  'takes %s from staffed early research and from commercial purchase to a released film',
  technologyId => {
    const sound = technologyId === 'synchronized-sound'
    const common = advanceTo(foundStudio(), technologyEntry(technologyId).researchableWeek - 25)
    const early = acquireAndRelease(common, technologyId, 'research')
    const commercial = acquireAndRelease(common, technologyId, 'purchase')

    expect(early.access.accessCost).toBe(0)
    expect(early.researchSpend).toBeGreaterThan(0)
    expect(early.installation.equipmentCost).toBe(0)
    expect(early.installation.prototypeProjectId).not.toBeNull()
    expect(commercial.access.accessCost).toBe(sound ? 200_000 : 100_000)
    expect(commercial.researchSpend).toBe(0)
    expect(commercial.installation.equipmentCost).toBe(sound ? 300_000 : 200_000)
    expect(commercial.installation.prototypeProjectId).toBeNull()
    expect(early.installation.installationCost).toBe(commercial.installation.installationCost)
    expect(early.operationalWeek).toBeLessThan(commercial.operationalWeek)
    expect(early.releaseWeek).toBeLessThan(commercial.releaseWeek)
  }, 30_000,
)
