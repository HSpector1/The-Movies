import { expect, it } from 'vitest'
import { applyActions, exportSave, importSave, makeSave, migrateToLive, tick } from '../src/core/index.js'
import { actorTrainingBoard } from '../src/core/actorTraining.js'
import { lotRoadworkQuote } from '../src/core/lotRoadwork.js'
import { p13aResearchReady } from '../src/harness/p13a/fixtures.js'
import { commissionFor } from './_m4Fixtures.js'
import { shootingWeek } from './helpers/background-film.js'
import { staffCommutes, staffWalkRefusal } from '../src/core/staffCommutes.js'
import type { GameState } from '../src/core/types.js'
import { addSecondBuilderSite, builder, builderCommuteOpening, connectEastYard } from './helpers/staff-walks.js'

function recover(state: GameState) { return migrateToLive(importSave(exportSave(makeSave(state)))).state }

it('walks a genuinely employed Builder across a purchased lot, checkpoints real steps, and reaches the site by either route', () => {
  const source = connectEastYard(builderCommuteOpening())
  const row = staffCommutes(source).find(worker => worker.talentId === builder)!
  expect(row).toMatchObject({ assignmentKind: 'construction', facilityId: source.placement.facilities[0]!.facilityId, status: 'walking', lastWalk: null })
  expect(row.route.length).toBeGreaterThan(3)
  for (let i = 1; i < row.route.length; i++) expect(Math.abs(row.route[i]!.gx - row.route[i-1]!.gx) + Math.abs(row.route[i]!.gy - row.route[i-1]!.gy)).toBe(1)
  const step = { kind: 'walkToWork' as const, talentId: builder, from: row.current!, to: row.route[1]! }
  expect(staffWalkRefusal(source, step)).toBeNull()
  const walked = recover(applyActions(source, [step]))
  expect(walked.market.tick).toBe(source.market.tick)
  expect(walked.studio.cash).toBe(source.studio.cash)
  expect(walked.ledger).toEqual(source.ledger)
  expect(walked.placement).toEqual(source.placement)
  expect(staffCommutes(walked)[0]!.current).toEqual(step.to)
  expect(() => applyActions(walked, [step])).toThrow(/current|changed/i)
  const next = staffCommutes(walked)[0]!
  const arrived = recover(applyActions(walked, [{ ...step, from: next.current!, to: next.destination! }]))
  expect(staffCommutes(arrived)[0]).toMatchObject({ status: 'arrived', current: row.destination, lastWalk: { path: next.route } })
  const week = recover(tick(source))
  expect(staffCommutes(week)[0]).toMatchObject({ status: 'arrived', current: row.destination, lastWalk: { path: row.route } })
})

it('leaves an unreachable Builder at the original gate until a real paid footpath connects the purchased tract', () => {
  const opening = recover(builderCommuteOpening())
  const original = staffCommutes(opening)
  expect(staffCommutes(opening)).toBe(original)
  expect(original[0]).toMatchObject({ talentId: builder, current: { gx: 9, gy: 23 }, route: [], reason: expect.stringMatching(/no walkable route/i) })
  expect(opening).not.toHaveProperty('staffPositions')
  expect(tick(opening)).not.toHaveProperty('staffPositions')
  const draft = { surface: 'path' as const, from: { gx: 11, gy: 21 }, to: { gx: 12, gy: 21 } }
  const quoted = lotRoadworkQuote(opening, draft)
  expect(quoted).toMatchObject({ refusal: null, cost: 500 })
  const connected = recover(applyActions(opening, [{ kind: 'editLotRoute', ...draft, expectedCost: quoted.cost }]))
  const route = staffCommutes(connected)[0]!
  expect(route.route).toEqual(expect.arrayContaining([draft.from, draft.to]))
  expect(route.destination).toEqual({ gx: 28, gy: 8 })
  expect(connected.studio.cash).toBe(opening.studio.cash - 500)
  for (const to of [route.route[2]!, { gx: Number.MAX_SAFE_INTEGER, gy: 12 }]) {
    expect(() => applyActions(connected, [{ kind: 'walkToWork', talentId: builder, from: route.current!, to }])).toThrow(/next cell|entrance/i)
  }
  expect(staffWalkRefusal(connected, { talentId: 'unemployed-person', from: route.current!, to: draft.to })).toMatch(/no current physical assignment/i)
})

it.each(['en route', 'at work'])('plans a second genuine construction appointment from the last saved cell %s', phase => {
  const opening = addSecondBuilderSite(connectEastYard(builderCommuteOpening()))
  const first = staffCommutes(opening)[0]!
  const to = phase === 'en route' ? first.route[1]! : first.destination!
  const walked = recover(applyActions(opening, [{ kind: 'walkToWork', talentId: builder, from: first.current!, to }]))
  const reassigned = recover(applyActions(walked, [
    { kind: 'unassignConstructionBuilder', placementId: 1 },
    { kind: 'assignConstructionBuilder', placementId: 2, talentId: builder },
  ]))
  const second = staffCommutes(reassigned)[0]!
  expect(second).toMatchObject({ current: to, destination: { gx: 2, gy: 8 }, status: 'walking', assignmentId: reassigned.placement.facilities[1]!.projectId })
  expect(second.route[0]).toEqual(to)
  expect(second.lastWalk?.assignmentId).toBe(first.assignmentId)
  const advanced = recover(tick(reassigned))
  const arrived = staffCommutes(advanced)[0]!
  expect(arrived).toMatchObject({ current: second.destination, status: 'arrived', lastWalk: {
    from: to, to: second.destination, path: second.route, week: advanced.market.tick, assignmentId: second.assignmentId,
  } })
  expect(staffWalkRefusal(advanced, { talentId: builder, from: arrived.current!, to: arrived.current! })).toMatch(/already at the workplace/i)
})

it('requires a genuine facility, physical reservation and active work for writers, trainees, scientists and a shooting company', () => {
  const studio = connectEastYard(builderCommuteOpening())
  const writing = applyActions(studio, [{ kind: 'commissionScript', project: commissionFor(studio, 0, 0) }])
  const project = writing.scriptDevelopment.projects[0]!
  expect(staffCommutes(writing).filter(row => row.assignmentKind === 'writing').map(row => [row.talentId, row.facilityId]))
    .toEqual(project.writerIds.map(id => [id, project.reservation!.facilityId]))
  const training = actorTrainingBoard(studio)
  const trainee = training.actors[0]!
  const stage = training.facilities[0]!
  const booked = applyActions(studio, [{ kind: 'startActorTraining', talentId: trainee.talentId, facilityId: stage.facilityId,
    skill: 'comicTiming', expectedPrice: 4000 }])
  expect(staffCommutes(booked).find(row => row.talentId === trainee.talentId)).toMatchObject({ assignmentKind: 'training', facilityId: stage.facilityId })
  const research = p13aResearchReady()
  const study = research.technology!.projects[0]!
  expect(staffCommutes(research).filter(row => row.assignmentKind === 'research')).toEqual([])
  const funded = applyActions(research, [{ kind: 'beginResearch', projectId: study.id, budgetPerWeek: 10_000 }])
  expect(staffCommutes(funded).filter(row => row.assignmentKind === 'research')).toMatchObject([
    { talentId: study.seats[0]!.talentId, facilityId: study.seats[0]!.laboratoryFacilityId, assignmentId: study.id },
  ])
  const { s: shooting, film } = shootingWeek(true)
  const company = shooting.studio.activeProductions[0]!
  const shootingStaff = (state: GameState) => staffCommutes(state).filter(row => row.assignmentKind === 'production').map(row => row.talentId).sort()
  const peopleOnSet = [...company.craftIds, ...Object.values(company.cast)]
  expect(shootingStaff(shooting)).toEqual(peopleOnSet.sort())
  const called = applyActions(shooting, [{ kind: 'assignShootingDirector', directorId: company.directorId, productionId: film }])
  expect(shootingStaff(called)).toEqual([...peopleOnSet, company.directorId].sort())
  expect(staffCommutes(called).some(person => person.talentId === company.writerId)).toBe(false)
  expect(shootingStaff(applyActions(called, [{ kind: 'cancel', productionId: film }]))).toEqual([])
})

it('retains custom surveys and rejects fictitious or discontinuous saved journeys', () => {
  const studio = connectEastYard(builderCommuteOpening())
  const custom = { ...studio, property: { ...studio.property, structures: studio.property.structures.filter(body => body.id !== 'gate') } }
  expect(staffCommutes(custom)[0]).toMatchObject({ current: null, destination: null, status: 'blocked', route: [] })
  const route = staffCommutes(studio)[0]!
  const walked = applyActions(studio, [{ kind: 'walkToWork', talentId: builder, from: route.current!, to: route.destination! }])
  const duplicate = structuredClone(walked)
  duplicate.staffPositions!.push(duplicate.staffPositions![0]!)
  expect(() => recover(duplicate)).toThrow(/duplicated employee/i)
  const unknown = structuredClone(walked)
  unknown.staffPositions![0]!.lastWalk.assignmentId = 'fictional-job'
  expect(() => recover(unknown)).toThrow(/without recorded work/i)
  const jump = structuredClone(walked)
  jump.staffPositions![0]!.lastWalk.path.splice(1, 1)
  expect(() => recover(jump)).toThrow(/nonadjacent/i)
  const outside = structuredClone(walked)
  outside.staffPositions![0]!.lastWalk.path[1]!.gx = 999
  expect(() => recover(outside)).toThrow(/unowned/i)
})
