import { expect, it } from 'vitest'
import { applyActions } from '../src/core/actions.js'
import { validateActorTraining } from '../src/core/actorTrainingSave.js'
import { actorTrainingBoard, actorTrainingPreview } from '../src/core/actorTraining.js'
import { returnWeek } from '../src/core/castingPackageReadModel.js'
import { assignmentBlockedTalentIds } from '../src/core/employment.js'
import { exportCurrentState, importSave, migrateToLive, migrateToV50 } from '../src/core/save.js'
import { tick } from '../src/core/tick.js'
import { commissionAction, greenlightWith, request, seasonRoute, withCash } from './helpers/p18-route.js'
import { facilityEngagements, queryPlacement } from '../src/core/placement.js'
import { studioCalendar } from '../src/core/studioCalendar.js'

it('reserves the actor and stage, charges once, and reports retained practice after four worked weeks', () => {
  let state = seasonRoute().state
  const actor = state.talent.find(person => person.id === seasonRoute().roster.cast.lead)!
  const stage = actorTrainingBoard(state).facilities.find(row => row.freeSlots > 0)!
  const draft = { talentId: actor.id, facilityId: stage.facilityId, skill: 'comicTiming' } as const
  const preview = actorTrainingPreview(state, draft)
  expect(preview.refusal).toBeNull()
  const start = { kind: 'startActorTraining', ...draft, expectedPrice: preview.price } as const
  const cash = state.studio.cash
  state = applyActions(state, [start])
  expect(state.studio.cash).toBe(cash - 4_000)
  expect(returnWeek(state, actor.id)).toBe(state.market.tick + 4)
  expect(assignmentBlockedTalentIds(state).has(actor.id)).toBe(true)
  expect(() => applyActions(state, [start])).toThrow()
  expect(actorTrainingBoard(state).facilities.find(row => row.facilityId === stage.facilityId)?.freeSlots).toBe(stage.freeSlots - 1)
  state = tick(tick(state))
  state = migrateToLive(importSave(exportCurrentState(state))).state
  expect(state.actorTraining![0]).toMatchObject({ status: 'active', workedWeeks: 2 })
  expect(state.talent.find(person => person.id === actor.id)!.skills.acting).toEqual(actor.skills.acting)
  state = tick(tick(state))
  state = migrateToLive(importSave(exportCurrentState(state))).state
  const course = state.actorTraining![0]!
  const result = state.talent.find(person => person.id === actor.id)!
  expect(course).toMatchObject({ status: 'completed', workedWeeks: 4 })
  expect(result.skills.acting.comicTiming!.actual - actor.skills.acting.comicTiming!.actual).toBeGreaterThan(0)
  expect(result.skills.acting.comicTiming!.actual - actor.skills.acting.comicTiming!.actual).toBeLessThanOrEqual(2)
  expect(result.workHistory).toEqual(actor.workHistory)
  expect(result.fame).toBe(actor.fame)
  expect(assignmentBlockedTalentIds(state).has(actor.id)).toBe(false)
  expect(actorTrainingBoard(state).courses[0]).toMatchObject({ skill: 'comicTiming', skillLabel: 'Comic timing', status: 'completed' })
})

it('shows real refusals and refunds only unused weeks, then offers the actor and stage again', () => {
  const route = seasonRoute()
  const source = route.state
  const actor = route.roster.cast.lead
  const [stage] = actorTrainingBoard(source).facilities.filter(site => site.freeSlots === 1)
  const draft = { talentId: actor, facilityId: stage!.facilityId, skill: 'dialogueDelivery' } as const
  const start = { kind: 'startActorTraining', ...draft, expectedPrice: 4_000 } as const
  expect(actorTrainingPreview(source, { ...draft, talentId: route.roster.writerId }).refusal).toMatch(/adult actor/)
  expect(actorTrainingPreview(source, { ...draft, facilityId: 'missing' }).refusal).toMatch(/working soundstage/)
  expect(actorTrainingPreview({ ...source, studio: { ...source.studio, cash: 3_999 } }, draft).refusal).toMatch(/Insufficient cash/)
  const youth = { ...source, talent: source.talent.map(p => p.id === actor ? { ...p, age: 17 } : p) }
  expect(actorTrainingPreview(youth, draft).refusal).toMatch(/adult actor/)
  expect(() => applyActions(source, [{ ...start, expectedPrice: 3_999 }])).toThrow(/quote/)
  const short = { ...source, contracts: source.contracts.map(row => row.talentId === actor ? { ...row, endWeekExclusive: source.market.tick + 3 } : row) }
  expect(actorTrainingPreview(short, draft).refusal).toMatch(/contract covering all four/)
  const freeAgent = source.talent.find(p => p.role === 'actor' && !source.contracts.some(c => c.talentId === p.id))!
  expect(actorTrainingPreview(source, { ...draft, talentId: freeAgent.id }).refusal).toMatch(/contract/)
  let state = applyActions(source, [start])
  expect(actorTrainingPreview(state, { ...draft, talentId: route.roster.cast.support }).refusal).toContain('is training here')
  expect(() => applyActions(state, [{ kind: 'releaseTalent', talentId: actor }])).toThrow(/Cancel the active training course/)
  expect(() => greenlightWith(state, route.roster)).toThrow(/engaged|busy|seated|assigned|available/i)
  expect(() => applyActions(state, [commissionAction(request(route))])).toThrow(/engaged|busy|seated|assigned|available/i)
  const immediate = applyActions(state, [{ kind: 'cancelActorTraining', courseId: state.actorTraining![0]!.id }])
  expect(immediate.studio.cash).toBe(source.studio.cash)
  expect(actorTrainingPreview(immediate, draft).refusal).toBeNull()
  state = tick(tick(state))
  const before = state
  const stop = { kind: 'cancelActorTraining', courseId: state.actorTraining![0]!.id } as const
  state = applyActions(state, [stop])
  expect(state.studio.cash - before.studio.cash).toBe(2_000)
  expect(state.ledger.filter(row => row.kind === 'actorTraining').map(row => row.amount)).toEqual([-4_000, 2_000])
  expect(state.talent).toEqual(before.talent)
  expect(actorTrainingBoard(state).courses[0]).toMatchObject({ status: 'cancelled', workedWeeks: 2, refundPaid: 2_000, scoutedAfter: null })
  expect(() => applyActions(state, [stop])).toThrow()
  expect(actorTrainingPreview(state, draft).refusal).toBeNull()
  expect(() => applyActions(state, [{ kind: 'releaseTalent', talentId: actor }])).not.toThrow()
  expect(migrateToLive(importSave(exportCurrentState(state))).state.actorTraining).toEqual(state.actorTraining)
})

it('reserves real completed instruction across focus changes under the rolling annual limit', () => {
  let state = seasonRoute().state
  const facility = actorTrainingBoard(state).facilities.find(site => site.freeSlots)!
  const actor = seasonRoute().roster.cast.lead
  const draft = { facilityId: facility.facilityId, talentId: actor, skill: 'comicTiming' } as const
  const start = (s: typeof state) => applyActions(s, [{ kind: 'startActorTraining', ...draft, expectedPrice: 4_000 }])
  const stop = (s: typeof state) => applyActions(s, [{ kind: 'cancelActorTraining', courseId: s.actorTraining!.at(-1)!.id }])
  const opening = state.market.tick
  state = stop(start(state))
  state = stop(tick(start(state)))
  state = start(state)
  for (let week = 0; week < 4; week++) state = tick(state)
  expect(actorTrainingPreview(state, { ...draft, skill: 'emotionalRange' }).refusal).toContain('both training cycles')
  while (state.market.tick < opening + 52) state = tick(state)
  expect(actorTrainingPreview(state, { ...draft, skill: 'emotionalRange' }).refusal).toBeNull()
  expect(migrateToLive(importSave(exportCurrentState(state))).state.actorTraining).toEqual(state.actorTraining)
})

it('holds the last physical stages against film rehearsal until cancellation or course completion', () => {
  const route = seasonRoute()
  const picture = greenlightWith(route.state, route.crews[0]!)
  let state = picture.state
  for (let i = 0; i < 12 && state.operations.workflows.find(w => w.productionId === picture.productionId)?.phase !== 'preProduction'; i++) state = tick(state)
  expect(state.operations.workflows.find(w => w.productionId === picture.productionId)?.phase).toBe('preProduction')
  const actors = [route.roster.cast.lead, route.roster.cast.antagonist, route.roster.cast.support]
  let seat = 0
  for (const stage of actorTrainingBoard(state).facilities) for (let i = 0; i < stage.freeSlots; i++) {
    state = applyActions(state, [{ kind: 'startActorTraining', talentId: actors[seat++]!, facilityId: stage.facilityId, skill: 'comicTiming', expectedPrice: 4_000 }])
  }
  expect(seat).toBeGreaterThan(0)
  state = tick(tick(state))
  const waiting = state.operations.workflows.find(w => w.productionId === picture.productionId)!
  expect(waiting.reservations.some(row => row.capability === 'soundstage')).toBe(false)
  expect(actorTrainingBoard(state).facilities.every(s => s.freeSlots === 0)).toBe(true)
  expect(studioCalendar(state).facilities.flatMap(site => site.slots).filter(s => s.occupant?.owner === 'training')).toHaveLength(seat)
  state = applyActions(state, [{ kind: 'cancelActorTraining', courseId: state.actorTraining![0]!.id }])
  for (let i = 0; i < 3 && !state.operations.workflows.find(w => w.productionId === picture.productionId)!.reservations.some(r => r.capability === 'soundstage'); i++)state = tick(state)
  const nowFilming = state.operations.workflows.find(w => w.productionId === picture.productionId)!
  const held = nowFilming.reservations.find(r => r.capability === 'soundstage')!
  expect(held).toBeDefined()
  const refusal = actorTrainingPreview(state, { talentId: route.roster.cast.lead, facilityId: held.facilityId, skill: 'comicTiming' }).refusal
  expect(refusal).toMatch(/Reserved for film/)
  expect(migrateToLive(importSave(exportCurrentState(state))).state.actorTraining).toEqual(state.actorTraining)
})

it('protects a purchased stage from removal during a course and retains past training after demolition', () => {
  let state = seasonRoute().state
  const options = { blueprintId: 'stage-standard', origin: { gx: 0, gy: 0 } }
  let found = false
  for (let y = 0; y < state.property.bounds.depth && !found; y++)for (let x = 0; x < state.property.bounds.width && !found; x++) {
    options.origin = { gx: x, gy: y }
    found = queryPlacement(state, options).ok
  }
  expect(found).toBe(true)
  state = applyActions(state, [{ kind: 'placeFacility', placement: options }])
  const stage = state.placement.facilities.at(-1)!
  for (let i = 0; i < 60 && !state.operations.facilities.some(f => f.id === stage.facilityId); i++)state = tick(state)
  const person = actorTrainingBoard(state).actors.find(actor => !actorTrainingPreview(state, { talentId: actor.talentId, facilityId: stage.facilityId, skill: 'screenPresence' }).refusal)!
  state = applyActions(state, [{ kind: 'startActorTraining', talentId: person.talentId, facilityId: stage.facilityId, skill: 'screenPresence', expectedPrice: 4_000 }])
  const remove = { kind: 'demolishFacility', demolition: { placementId: stage.id } } as const
  expect(facilityEngagements(state, stage.facilityId)).toContainEqual(expect.objectContaining({ kind: 'actorTraining' }))
  expect(() => applyActions(state, [remove])).toThrow()
  for (let i = 0; i < 4; i++)state = tick(state)
  state = applyActions(state, [remove])
  expect(migrateToLive(importSave(exportCurrentState(state))).state.actorTraining).toEqual(state.actorTraining)
  expect(actorTrainingBoard(state).courses[0]!.facilityName).toBeTruthy()
})

it('enforces signed television holds and admits a trainee only when the real stage is free', () => {
  const route = seasonRoute()
  let state = applyActions(route.state, [commissionAction(request(route))])
  const seasonId = state.television!.seasons[0]!.seasonId
  for (let i = 0; i < 25 && !state.television!.seasons[0]!.reservations.some(row => row.capability === 'soundstage'); i++)state = tick(state)
  const held = state.television!.seasons[0]!.reservations.find(row => row.capability === 'soundstage')!
  expect(held).toBeDefined()
  const draft = { talentId: route.crews[0]!.cast.lead, facilityId: held.facilityId, skill: 'emotionalRange' } as const
  expect(actorTrainingPreview(state, draft).refusal).toMatch(/Reserved for television/)
  state = applyActions(state, [{ kind: 'cancelTvSeason', seasonId }])
  expect(actorTrainingPreview(state, draft).refusal).toBeNull()
})

it('preserves absent historical data and refuses duplicate fees, forged work and a downgrade with recorded training', () => {
  let state = seasonRoute().state
  expect(migrateToLive(importSave(exportCurrentState(state))).state).not.toHaveProperty('actorTraining')
  const facility = actorTrainingBoard(state).facilities.find(row => row.freeSlots)!
  const draft = { talentId: seasonRoute().roster.cast.lead, facilityId: facility.facilityId, skill: 'actingTechnique' } as const
  state = applyActions(state, [{ kind: 'startActorTraining', ...draft, expectedPrice: 4_000 }])
  expect(() => migrateToV50(importSave(exportCurrentState(state)))).toThrow(/adult actor training/)
  const uncharged = { ...state, ledger: state.ledger.filter(row => row.kind !== 'actorTraining') }
  expect(() => validateActorTraining(uncharged)).toThrow(/tuition/)
  expect(() => exportCurrentState(uncharged)).toThrow()
  const duplicate = { ...state, ledger: [...state.ledger, state.ledger.at(-1)!] }
  expect(() => validateActorTraining(duplicate)).toThrow(/duplicate payment/)
  expect(() => exportCurrentState(duplicate)).toThrow()
  const missingStage = structuredClone(state)
  for (const building of missingStage.property.structures) {
    if (building.providesFacilityIds) building.providesFacilityIds = building.providesFacilityIds.filter(id => id !== facility.facilityId)
  }
  missingStage.placement.facilities = missingStage.placement.facilities.filter(row => row.facilityId !== facility.facilityId)
  expect(() => validateActorTraining(missingStage)).toThrow(/actor, contract or stage slot/)
  const falseProgress = structuredClone(state)
  falseProgress.actorTraining![0]!.workedWeeks++
  expect(() => exportCurrentState(falseProgress)).toThrow(/progress/)
  for (let i = 0; i < 4; i++)state = tick(state)
  const original = state.actorTraining![0]!.result!
  expect(original).toBeTruthy()
  const forged = structuredClone(state)
  forged.actorTraining![0]!.result!.ovrAfter = 99
  expect(() => exportCurrentState(forged)).toThrow(/craft or scouting change/)
  const after = tick(state)
  expect(after.actorTraining).toEqual(state.actorTraining)
  expect(after.ledger.filter(row => row.kind === 'actorTraining')).toHaveLength(1)
})

it('records a completed course at the actor’s ceiling and releases the seat without inflating the scouting estimate', () => {
  const source = seasonRoute().state
  const actorId = seasonRoute().roster.cast.lead
  const person = source.talent.find(row => row.id === actorId)!
  const skill = 'dialogueDelivery'
  const acting = { ...person.ceilings.acting, [skill]: person.skills.acting[skill]!.actual }
  const scenario = { ...source, talent: source.talent.map(row => row.id === actorId ? { ...person, ceilings: { ...person.ceilings, acting } } : row) }
  const facility = actorTrainingBoard(scenario).facilities.find(f => f.freeSlots)!
  let state = applyActions(scenario, [{ kind: 'startActorTraining', talentId: actorId, facilityId: facility.facilityId, skill, expectedPrice: 4_000 }])
  for (let i = 0; i < 4; i++)state = tick(state)
  const receipt = actorTrainingBoard(state).courses[0]!
  expect(receipt.status).toBe('completed')
  expect(receipt.scoutedBefore).toBe(receipt.scoutedAfter)
  expect(receipt.ovrBefore).toBe(receipt.ovrAfter)
  expect(receipt).not.toHaveProperty('actualBefore')
  expect(receipt).not.toHaveProperty('craftGain')
  expect(state.talent.find(row => row.id === actorId)!.skills.acting[skill]).toEqual(person.skills.acting[skill])
})

it('refunds unused weeks before a studio closes and does not award the unfinished course', () => {
  const route = seasonRoute()
  // The existing P18 closure fixture funds its studio before booking. Cash and a matching row are kept together.
  let state = route.state
  const drain = Math.ceil(state.studio.cash) + 1
  state = {
    ...state, studio: { ...state.studio, cash: state.studio.cash - drain },
    ledger: [...state.ledger, { week: state.market.tick, kind: 'publicity', amount: -drain, note: 'training closure scenario' }]
  }
  const player = state.hollywood!.playerStudioId
  for (let i = 0; i < 80; i++) {
    const condition = state.corporateCondition.studios.find(row => row.studioId === player)?.condition
    if (condition?.stage === 'distress' && condition.distressWeeks === 25) break
    state = tick(state)
  }
  expect(state.corporateCondition.studios.find(row => row.studioId === player)?.condition).toMatchObject({ stage: 'distress', distressWeeks: 25 })
  state = withCash(state, 4_000)
  const stage = actorTrainingBoard(state).facilities.find(row => row.freeSlots)!
  state = applyActions(state, [{ kind: 'startActorTraining', talentId: route.roster.cast.lead, facilityId: stage.facilityId, skill: 'actingTechnique', expectedPrice: 4_000 }])
  state = tick(state)
  expect(state.studioClosure.closures.some(row => row.studioId === player)).toBe(true)
  expect(actorTrainingBoard(state).courses[0]).toMatchObject({ status: 'cancelled', workedWeeks: 1, refundPaid: 3_000, scoutedAfter: null })
  expect(state.ledger.filter(row => row.kind === 'actorTraining').map(row => row.amount)).toEqual([-4_000, 3_000])
  expect(migrateToLive(importSave(exportCurrentState(state))).state.actorTraining).toEqual(state.actorTraining)
})
