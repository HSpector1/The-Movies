import { describe, expect, it } from 'vitest'
import { applyActions, exportSave, importSave, makeSave, migrateToLive, migrateToV50, tick } from '../src/core/index.js'
import { namedPartActionRefusal, namedPartBoard, namedPartCredits } from '../src/core/namedParts.js'
import { employeeDevelopment } from '../src/core/employeeDevelopment.js'
import { filmCommittedCost } from '../src/core/receptionVerdict.js'
import type { GameState } from '../src/core/types.js'
import { advanceNamedPartProduction, namedPartOpening } from './helpers/named-part-film.js'
import { castingPackageReadModel } from '../src/core/castingPackageReadModel.js'
import { commissionFor } from './_m4Fixtures.js'
import { cameoRetained } from '../src/core/cameo.js'
import { backgroundCastingBoard } from '../src/core/backgroundCalls.js'
import { assignmentBlockedTalentIds, hiringMarketIds } from '../src/core/employment.js'

function reload(state: GameState) {
  return migrateToLive(importSave(exportSave(makeSave(state)))).state
}

function author(state: GameState, projectId: string) {
  return applyActions(state, [{ kind: 'authorNamedPart', projectId, characterName: 'Mara Vale' }])
}

function cast(state: GameState, projectId: string, talentId: string | null) {
  const board = namedPartBoard(state, projectId)
  return applyActions(state, [{ kind: 'chooseNamedPart', projectId, characterId: board.part!.characterId,
    talentId, expectedFee: board.candidates.find(row => row.talentId === talentId)?.fee ?? 0 }])
}

describe('script-authored small named characters', () => {
  it('allows an untouched screenplay or an explicit omission, without fees or invented credits', () => {
    const { state, projectId, production } = namedPartOpening()
    expect(namedPartBoard(state, projectId).part).toBeNull()
    expect(applyActions(state, [{ kind: 'greenlightScriptProject', production }]).namedParts).toBeUndefined()
    const authored = author(state, projectId)
    expect(castingPackageReadModel(authored).projects.find(row => row.projectId === projectId)!.readiness.blockers).toContainEqual(expect.objectContaining({ code: 'named-part', role: 'project' }))
    expect(() => applyActions(authored, [{ kind: 'greenlightScriptProject', production }])).toThrow(/cast|omit/i)
    const omitted = reload(cast(authored, projectId, null))
    const locked = reload(applyActions(omitted, [{ kind: 'greenlightScriptProject', production }]))
    expect(namedPartBoard(locked, projectId).part).toMatchObject({ characterName: 'Mara Vale', status: 'omitted', fee: 0, talentId: null })
    expect(namedPartCredits(locked)).toEqual([])
    expect(filmCommittedCost(locked, locked.studio.activeProductions[0]!.id)).toBe(filmCommittedCost(applyActions(state, [{ kind: 'greenlightScriptProject', production }]), locked.studio.activeProductions[0]!.id))
    expect(() => migrateToV50(makeSave(locked))).toThrow(/named/)
  })

  it('revalidates a real person and the reviewed fee, works a scheduled shoot and retains one paid character credit after release', () => {
    const { state, projectId, production, talentId } = namedPartOpening()
    const authored = author(state, projectId)
    const selected = cast(authored, projectId, talentId)
    const part = namedPartBoard(selected, projectId).part!
    expect(part.fee).toBeGreaterThan(0)
    expect(selected.studio.cash).toBe(authored.studio.cash)
    expect(namedPartBoard(selected, projectId, [talentId]).part?.refusal).toMatch(/already|principal/i)
    expect(() => applyActions(selected, [{ kind: 'greenlightScriptProject', production: { ...production, cast: { ...production.cast, support: talentId } } }])).toThrow(/already|principal/i)
    expect(() => cast(tick(selected), projectId, 'person-that-does-not-exist')).toThrow()
    expect(() => applyActions(tick(selected), [{ kind: 'greenlightScriptProject', production }])).toThrow(/review|week/i)
    // This four-week course ends just before the booked call. Work on other dates stays legal.
    const course = applyActions(selected, [{ kind: 'startActorTraining', talentId, facilityId: 'facility-soundstage-07', skill: 'comicTiming', expectedPrice: 4000 }])
    expect(namedPartBoard(course, projectId).part?.refusal).toBeNull()
    let filming = reload(applyActions(selected, [{ kind: 'greenlightScriptProject', production }]))
    const productionId = filming.studio.activeProductions[0]!.id
    expect(namedPartBoard(filming, projectId).part?.status).toBe('booked')
    expect(filming.ledger.filter(row => row.productionId === productionId && row.talentId === talentId).map(row => row.amount)).toEqual([-part.fee])
    for (let i = 0; i < 24 && filming.studio.activeProductions.length; i++) filming = advanceNamedPartProduction(filming, productionId)
    const released = reload(filming)
    expect(namedPartCredits(released)).toEqual([expect.objectContaining({ characterName: 'Mara Vale', characterId: part.characterId, talentId, productionId, workWeek: part.workWeek, fee: part.fee })])
    expect(namedPartBoard(released, projectId).part?.status).toBe('credited')
    expect(employeeDevelopment(released, released.talent).get(talentId)?.credits).toBe(1)
    expect(released.talent.find(person => person.id === talentId)!.workHistory.acting).toBe(state.talent.find(person => person.id === talentId)!.workHistory.acting! + 1)
    expect(released.studio.releasedFilms[0]!.participants!.cast.support.talentId).toBe(production.cast.support)
  })
  it('refuses a principal already working on another film and an actor employed by another studio', () => {
    const { state, production } = namedPartOpening()
    let filming = applyActions(state, [{ kind: 'greenlightScriptProject', production }])
    const commission = commissionFor(filming, 1, 0)
    filming = applyActions(filming, [{ kind: 'commissionOriginalScreenplay', screenplay: {
      writerId: commission.writerId, genre: commission.promise.genre, shape: commission.shape, promise: commission.promise,
    } }])
    const originalId = filming.scriptDevelopment.projects.at(-1)!.id
    filming = author(filming, originalId)
    expect(namedPartBoard(filming, originalId).canChoose).toBe(false)
    for (let i = 0; i < 8 && filming.scriptDevelopment.projects.find(row => row.id === originalId)!.status !== 'review'; i++) filming = tick(filming)
    filming = applyActions(filming, [{ kind: 'acceptScript', projectId: originalId }])
    const board = namedPartBoard(filming, originalId)
    const busy = board.candidates.find(row => row.talentId === production.cast.lead)!
    expect(busy.refusal).toMatch(/booked for other work/)
    expect(() => cast(filming, originalId, busy.talentId)).toThrow(busy.refusal!)
    const anotherStudio = filming.hollywood!.employment.find(row => row.studioId !== filming.hollywood!.playerStudioId && row.endedWeek === null && filming.talent.find(t => t.id === row.terms.talentId)?.role === 'actor')!
    expect(anotherStudio).toBeDefined()
    expect(board.candidates.some(row => row.talentId === anotherStudio.terms.talentId)).toBe(false)
    expect(() => cast(filming, originalId, anotherStudio.terms.talentId)).toThrow(/contracted adult/)
  })

  it('reserves only the agreed week, refunds unused pay after a missed call or cancellation, and awards no credit', () => {
    const { state, production, projectId, talentId } = namedPartOpening()
    const selected = cast(author(state, projectId), projectId, talentId)
    const booked = applyActions(selected, [{ kind: 'greenlightScriptProject', production }])
    const part = namedPartBoard(booked, projectId).part!
    const workWeek = part.workWeek!
    expect(assignmentBlockedTalentIds(booked, workWeek - 1, workWeek).has(talentId)).toBe(false)
    expect(assignmentBlockedTalentIds(booked, workWeek, workWeek + 1).has(talentId)).toBe(true)
    const cancelled = reload(applyActions(booked, [{ kind: 'cancel', productionId: part.productionId! }]))
    const amounts = (result: GameState) => result.ledger.filter(row => row.productionId === part.productionId && row.talentId === talentId).map(row => row.amount)
    expect(amounts(cancelled)).toEqual([-part.fee, part.refundable])
    expect(part.retained).toBe(cameoRetained(part.fee))
    expect(namedPartCredits(cancelled)).toEqual([])
    let missed = booked
    while (missed.market.tick <= workWeek) missed = tick(missed)
    expect(namedPartBoard(missed, projectId).part).toMatchObject({ status: 'cancelled', refusal: expect.stringContaining('No shooting take') })
    expect(amounts(reload(missed))).toEqual([-part.fee, part.refundable])
    expect(assignmentBlockedTalentIds(missed, workWeek, workWeek + 1).has(talentId)).toBe(false)
    for (let i = 0; i < 15 && missed.studio.activeProductions.length; i++) missed = advanceNamedPartProduction(missed, part.productionId!)
    expect(missed.studio.releasedFilms).toHaveLength(1)
    expect(namedPartCredits(reload(missed))).toEqual([])
  })

  it('excludes double billing, catches stale price and rejects tampered role, cost and credit on load', () => {
    const { state, production, projectId, talentId } = namedPartOpening()
    const authored = author(state, projectId)
    const board = namedPartBoard(authored, projectId)
    const actor = board.candidates.find(row => row.talentId === talentId)!
    const wrongQuote = { kind: 'chooseNamedPart' as const, projectId, characterId: board.part!.characterId, talentId, expectedFee: actor.fee + 1 }
    expect(namedPartActionRefusal(authored, wrongQuote)).toMatch(/fee changed/)
    expect(() => applyActions(authored, [wrongQuote])).toThrow(/fee changed/)
    let filmed = applyActions(cast(authored, projectId, talentId), [{ kind: 'greenlightScriptProject', production }])
    const productionId = filmed.studio.activeProductions[0]!.id
    while (filmed.studio.activeProductions[0]!.remainingTicks > 5) filmed = advanceNamedPartProduction(filmed, productionId)
    expect(backgroundCastingBoard(filmed, productionId).offers.some(row => row.talentId === talentId)).toBe(false)
    for (let i = 0; i < 15 && filmed.studio.activeProductions.length; i++) filmed = advanceNamedPartProduction(filmed, productionId)
    const original = filmed.namedParts![0]!
    expect(original.bookings[0]!.credit).toBeTruthy()
    for (const tamper of ['character', 'fee', 'person', 'release'] as const) {
      const altered = structuredClone(filmed)
      const role = altered.namedParts![0]!, booking = role.bookings[0]!
      if (tamper === 'character') role.characterId += '-new'
      if (tamper === 'fee') booking.fee += 500
      if (tamper === 'person') booking.credit!.talentId = production.cast.lead
      if (tamper === 'release') booking.credit!.releaseWeek--
      expect(() => reload(altered)).toThrow(/named screenplay part/i)
    }
  })
  it('rechecks the full greenlight cost, leaves the studio alone on refusal, and frees the employee booking on early release', () => {
    const { state, projectId, production, talentId } = namedPartOpening()
    const selected = cast(author(state, projectId), projectId, talentId)
    const fee = namedPartBoard(selected, projectId).part!.fee
    const costly = { ...production, budget: { negative: state.studio.cash - Math.floor(fee / 2), marketing: 0 } }
    expect(() => applyActions(selected, [{ kind: 'greenlightScriptProject', production: costly }])).toThrow(/cash|solvency|afford/i)
    expect(selected.studio.activeProductions).toHaveLength(0)
    expect(selected.ledger.filter(row => row.note?.startsWith('Named character '))).toHaveLength(0)
    const booked = applyActions(selected, [{ kind: 'greenlightScriptProject', production }])
    const ended = reload(applyActions(booked, [{ kind: 'releaseTalent', talentId }]))
    expect(namedPartBoard(ended, projectId).part).toMatchObject({ status: 'cancelled', refusal: 'The performer left studio employment.' })
    expect(ended.ledger.filter(row => row.note?.startsWith('Named character ')).map(row => row.amount)).toEqual([-fee, fee - cameoRetained(fee)])
    expect(namedPartCredits(ended)).toEqual([])
  })
  it('refuses to queue a dated actor call and keeps an explicitly omitted package queueable', () => {
    const opening = namedPartOpening()
    const { projectId, production, talentId } = opening
    const writerId = hiringMarketIds(opening.state).find(id => opening.state.talent.find(person => person.id === id)?.role === 'writer')!
    let studio = applyActions(opening.state, [{ kind: 'signContract', talentId: writerId, termWeeks: 104 }])
    studio = applyActions(studio, [
      { kind: 'commissionScript', project: commissionFor(studio, 1, 0) },
      { kind: 'commissionScript', project: commissionFor(studio, 2, 1) },
    ])
    const authored = author(studio, projectId)
    const selected = cast(authored, projectId, talentId)
    const ready = (s: GameState) => castingPackageReadModel(s).projects.find(project => project.projectId === projectId)!.readiness
    expect(ready(selected)).toMatchObject({ knownGatesClear: false, willQueue: false })
    expect(ready(selected).blockers.some(row => row.code === 'named-part')).toBe(true)
    expect(() => applyActions(selected, [{ kind: 'greenlightScriptProject', production }])).toThrow(/queue/)
    const omitted = cast(selected, projectId, null)
    expect(ready(omitted).willQueue).toBe(true)
    const queued = reload(applyActions(omitted, [{ kind: 'greenlightScriptProject', production }]))
    expect(queued.productionQueue.some(row => row.kind === 'greenlightScriptProject' && row.scriptProjectId === projectId)).toBe(true)
    expect(() => cast(queued, projectId, talentId)).toThrow(/queue/)
    expect(queued.ledger.some(row => row.note?.startsWith('Named character '))).toBe(false)
  })
})
