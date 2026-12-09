import { describe, expect, it } from 'vitest'
import { employeeDevelopment } from '../src/core/employeeDevelopment.js'
import { applyActions } from '../src/core/actions.js'
import { castingOutreachBoard } from '../src/core/castingOutreach.js'
import { exportCurrentState, importSave, migrateToLive, migrateToP17 } from '../src/core/save.js'
import { nextStudioDecision } from '../src/core/scriptReadModel.js'
import { assignmentBlockedTalentIds } from '../src/core/employment.js'
import { tick } from '../src/core/tick.js'
import type { GameState } from '../src/core/types.js'
import { freePackage } from './_m4Fixtures.js'
import { crossoverOutreachOpening } from './helpers/crossover-outreach.js'

const reopen = (state: GameState) => migrateToLive(importSave(exportCurrentState(state))).state

describe('adult crossover casting outreach', () => {
  it('checks a real named part without a hire or hold, refuses duplicate contact and keeps closed history', () => {
    const { state, projectId, artist } = crossoverOutreachOpening()
    expect(reopen(state).castingOutreach).toBeUndefined()
    const board = castingOutreachBoard(state, projectId, 'support')
    expect(board.projects).toContainEqual(expect.objectContaining({ projectId }))
    expect(board.candidates).toContainEqual(expect.objectContaining({ talentId: artist.id, inviteRefusal: null }))
    expect(board.candidates.some(row => row.talentId.startsWith('intake-'))).toBe(true)
    const invite = { kind: 'inviteCrossover', projectId, slot: 'support', talentId: artist.id } as const
    expect(() => applyActions(state, [{ ...invite, projectId: 'missing' }])).toThrow(/ready screenplay/i)
    expect(() => applyActions(state, [{ ...invite, talentId: 'intake-0-comedy' }])).toThrow(/adult crossover/i)
    const checking = applyActions(state, [invite])
    const contact = castingOutreachBoard(checking).contacts[0]!
    expect(contact.status).toBe('checking')
    expect(contact.result).toBeNull()
    expect(contact.commitmentLabel).toBeNull()
    expect(contact).not.toHaveProperty('outsideThroughWeek')
    expect(assignmentBlockedTalentIds(checking).has(artist.id)).toBe(false)
    expect(checking.contracts).toEqual(state.contracts)
    expect(checking.studio.cash).toBe(state.studio.cash)
    expect(checking.talent.find(person => person.id === artist.id)).toEqual(artist)
    expect(() => applyActions(checking, [invite])).toThrow()
    expect(() => applyActions(checking, [{ ...invite, slot: 'lead' }])).toThrow(/casting office/i)
    const closed = reopen(applyActions(checking, [{ kind: 'closeCrossoverContact', contactId: contact.id }]))
    expect(castingOutreachBoard(tick(closed)).contacts[0]?.status).toBe('closed')
    expect(() => migrateToP17(importSave(exportCurrentState(closed)))).toThrow(/outreach/i)
  })

  it('resolves a personal reply, honors outside dates and records one role-specific self-tape before ordinary hiring and casting', () => {
    const { state, projectId, artist } = crossoverOutreachOpening()
    const versions = (['lead', 'antagonist', 'support'] as const).map(slot => {
      const offered = applyActions(state, [{ kind: 'inviteCrossover', projectId, slot, talentId: artist.id }])
      const replied = reopen(tick(offered))
      return { slot, replied, contact: castingOutreachBoard(replied).contacts[0]! }
    })
    expect(versions.some(({ contact }) => contact.status === 'declined')).toBe(true)
    const { slot, replied, contact } = versions.find(row => row.contact.status === 'interested')!
    expect(contact.responseWeek).toBe(state.market.tick + 1)
    expect(contact.commitmentLabel).toMatch(/tour/)
    const testAction = { kind: 'requestCrossoverAudition', contactId: contact.id } as const
    let available = replied
    while (available.market.tick < contact.availableWeek!) {
      expect(() => applyActions(available, [testAction])).toThrow()
      available = tick(available)
    }
    const testing = applyActions(available, [testAction])
    expect(castingOutreachBoard(testing).contacts[0]?.status).toBe('testing')
    expect(() => applyActions(testing, [testAction])).toThrow()
    const tested = reopen(tick(testing))
    const result = castingOutreachBoard(tested).contacts[0]!
    expect(result.status).toBe('tested')
    expect(result.result).toMatchObject({ talentId: artist.id })
    expect(result.result!.low).toBeLessThanOrEqual(result.result!.estimate)
    expect(result.result!.high).toBeGreaterThanOrEqual(result.result!.estimate)
    expect(tested.talent.find(person => person.id === artist.id)?.fame).toBe(artist.fame)
    const signed = applyActions(tested, [{ kind: 'signContract', talentId: artist.id, termWeeks: 104 }])
    const film = freePackage(signed, projectId)
    const packageWithArtist = { ...film, cast: { ...film.cast, [slot]: artist.id } }
    if (Object.values(packageWithArtist.cast).filter(id => id === artist.id).length > 1) throw new Error('fixture selected this actor twice')
    const shooting = applyActions(signed, [{ kind: 'greenlightScriptProject', production: packageWithArtist }])
    expect(shooting.studio.activeProductions.at(-1)!.cast[slot]).toBe(artist.id)
    expect(castingOutreachBoard(reopen(shooting)).contacts[0]?.result).toEqual(result.result)
    const productionId = shooting.studio.activeProductions.at(-1)!.id
    let released = shooting
    for (let i = 0; i < 20 && !released.studio.releasedFilms.some(film => film.productionId === productionId); i++) {
      const decision = nextStudioDecision(released)
      if (decision?.kind === 'productionOperation') released = applyActions(released, [decision.command])
      if (decision?.kind === 'releaseReview') released = applyActions(released, [{ kind: 'commitPictureToRelease', productionId }])
      released = tick(released, { develop: true })
    }
    const releasedFilm = released.studio.releasedFilms.find(film => film.productionId === productionId)!
    expect(releasedFilm.participants?.cast[slot].talentId).toBe(artist.id)
    expect(employeeDevelopment(released, [artist]).get(artist.id)).toMatchObject({ credits: 1, recorded: 1 })
    expect(released.careerEvents.some(event => event.talentId === artist.id && event.filmId === productionId && event.role === slot)).toBe(true)
    expect(castingOutreachBoard(reopen(released)).contacts[0]?.result).toEqual(result.result)
  })
  it('preserves the old evidence when a person signs elsewhere or the script has moved beyond casting', () => {
    const { state, projectId, artist } = crossoverOutreachOpening()
    const pending = applyActions(state, [{ kind: 'inviteCrossover', projectId, slot: 'support', talentId: artist.id }])
    const hired = applyActions(pending, [{ kind: 'signContract', talentId: artist.id, termWeeks: 104 }])
    const unavailable = reopen(tick(hired))
    const receipt = castingOutreachBoard(unavailable).contacts[0]!
    expect(receipt.status).toBe('unavailable')
    expect(receipt.responseWeek).toBeNull()
    expect(receipt.result).toBeNull()
    expect(castingOutreachBoard(unavailable).candidates.find(person => person.talentId === artist.id)).toBeUndefined()
    expect(() => applyActions(unavailable, [{ kind: 'requestCrossoverAudition', contactId: receipt.id }])).toThrow()
    const shooting = applyActions(pending, [{ kind: 'greenlightScriptProject', production: freePackage(pending, projectId) }])
    expect(castingOutreachBoard(reopen(tick(shooting))).contacts[0]?.status).toBe('unavailable')
    const missing = { ...unavailable, talent: unavailable.talent.filter(person => person.id !== artist.id) }
    expect(castingOutreachBoard(missing).contacts[0]?.name).toBe('Performer unavailable')
  })

  it('keeps a known outside booking across a studio contract, then frees the performer on the published date', () => {
    const { state, projectId, artist } = crossoverOutreachOpening()
    const pending = applyActions(state, [{ kind: 'inviteCrossover', projectId, slot: 'support', talentId: artist.id }])
    const replied = tick(pending)
    const contact = castingOutreachBoard(replied).contacts[0]!
    expect(contact.availableWeek).toBeGreaterThan(replied.market.tick)
    const signed = applyActions(replied, [{ kind: 'signContract', talentId: artist.id, termWeeks: 104 }])
    const production = freePackage(signed, projectId)
    production.cast.support = artist.id
    expect(assignmentBlockedTalentIds(signed).has(artist.id)).toBe(true)
    expect(() => applyActions(signed, [{ kind: 'greenlightScriptProject', production }])).toThrow()
    let available = signed
    while (available.market.tick < contact.availableWeek!) available = tick(available)
    expect(assignmentBlockedTalentIds(available).has(artist.id)).toBe(false)
    const greenlit = applyActions(available, [{ kind: 'greenlightScriptProject', production }])
    expect(greenlit.studio.activeProductions.at(-1)?.cast.support).toBe(artist.id)
  })

  it('rejects inconsistent dates and duplicate invitations when reloading a save', () => {
    const { state, projectId, artist } = crossoverOutreachOpening()
    const checking = applyActions(state, [{ kind: 'inviteCrossover', projectId, slot: 'lead', talentId: artist.id }])
    const saved = JSON.parse(exportCurrentState(checking))
    const row = saved.state.castingOutreach[0]
    row.outsideThroughWeek += 1
    expect(() => importSave(JSON.stringify(saved))).toThrow(/outside commitment/)
    row.outsideThroughWeek -= 1
    saved.state.castingOutreach.push({ ...row, id: 'outreach-2' })
    expect(() => importSave(JSON.stringify(saved))).toThrow(/duplicate invitation/)
  })

})
