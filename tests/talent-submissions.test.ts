import { expect, it } from 'vitest'
import { freePackage } from './_m4Fixtures.js'
import { applyActions } from '../src/core/actions.js'
import { contractOffer, hiringMarketIds } from '../src/core/employment.js'
import { exportCurrentState, importSave, migrateToLive } from '../src/core/save.js'
import { talentSubmissionsBoard } from '../src/core/talentSubmissions.js'
import { tick } from '../src/core/tick.js'
import type { GameState } from '../src/core/types.js'
import { crossoverOutreachOpening } from './helpers/crossover-outreach.js'

const reopen = (state: GameState) => migrateToLive(importSave(exportCurrentState(state))).state

it('receives one identifiable adult applicant per intake across years, and reopening cannot duplicate a dismissed application', () => {
  let { state } = crossoverOutreachOpening()
  const first = talentSubmissionsBoard(state).submissions[0]!
  expect(first).toMatchObject({ source: 'performer', status: 'available', receivedWeek: 1, fit: null, slot: null })
  expect(hiringMarketIds(state)).toContain(first.talentId)
  state = reopen(applyActions(state, [{ kind: 'dismissTalentSubmission', submissionId: first.id }]))
  expect(talentSubmissionsBoard(state).submissions[0]!.status).toBe('dismissed')
  expect(() => applyActions(state, [{ kind: 'dismissTalentSubmission', submissionId: first.id }])).toThrow()
  while (state.market.tick < 106) state = tick(state)
  const all = talentSubmissionsBoard(reopen(state)).submissions
  expect(all.filter(row => row.source === 'performer').map(row => row.receivedWeek).sort((a, b) => a - b)).toEqual([1, 53, 105])
  expect(new Set(all.map(row => row.talentId)).size).toBe(all.length)
  expect(all.every(row => state.talent.find(person => person.id === row.talentId)!.age >= 18)).toBe(true)
  expect(all.find(row => row.id === first.id)!.status).toBe('dismissed')
})

it('spends a casting-office week on a real part, supplies dated representative evidence, and uses the regular employment offer', () => {
  let { state, projectId, artist } = crossoverOutreachOpening()
  const request = { kind: 'requestTalentRecommendation', projectId, slot: 'support' } as const
  expect(() => applyActions(state, [{ ...request, projectId: 'missing-project' }])).toThrow(/screenplay/)
  const requested = applyActions(state, [request])
  expect(requested.studio.cash).toBe(state.studio.cash)
  expect(talentSubmissionsBoard(requested).requests[0]!.status).toBe('searching')
  expect(() => applyActions(requested, [request])).toThrow()
  expect(() => applyActions(requested, [{ kind: 'inviteCrossover', projectId, slot: 'support', talentId: artist.id }])).toThrow(/office/)
  state = tick(reopen(requested))
  const board = talentSubmissionsBoard(state)
  expect(board.requests[0]!.status).toBe('recommended')
  const row = board.submissions.find(row => row.source === 'representative')!
  expect(row).toMatchObject({ projectId, slot: 'support', receivedWeek: state.market.tick, status: 'available', signedWeek: null })
  expect(row.fit).toBeGreaterThan(0)
  expect(row.genreRating).toBeGreaterThan(0)
  expect(new Set(board.submissions.map(row => row.talentId)).size).toBe(board.submissions.length)
  expect(hiringMarketIds(state)).toContain(row.talentId)
  const quoted = contractOffer(state, row.talentId, 52)
  const offer = { kind: 'signContract', talentId: row.talentId, termWeeks: 52 } as const
  expect(() => applyActions({ ...state, studio: { ...state.studio, cash: 0 } }, [offer])).toThrow()
  const hired = reopen(applyActions(state, [offer]))
  expect(hired.studio.cash).toBe(state.studio.cash - quoted.signingBonus)
  expect(talentSubmissionsBoard(hired).submissions.find(item => item.id === row.id)).toMatchObject({ status: 'signed', signedWeek: state.market.tick })
  expect(() => applyActions(hired, [request])).toThrow()
  const released = reopen(applyActions(hired, [{ kind: 'releaseTalent', talentId: row.talentId }]))
  expect(talentSubmissionsBoard(released).submissions.find(item => item.id === row.id)!.status).toBe('signed')
})


it('closes a recommendation if its screenplay enters production during the search and never attaches an actor by itself', () => {
  const { state, projectId, artist } = crossoverOutreachOpening()
  const request = { kind: 'requestTalentRecommendation', projectId, slot: 'lead' } as const
  const invite = { kind: 'inviteCrossover', projectId, slot: 'lead', talentId: artist.id } as const
  const checking = applyActions(state, [invite])
  expect(() => applyActions(checking, [request])).toThrow(/office/)
  const cleared = applyActions(checking, [{ kind: 'closeCrossoverContact', contactId: checking.castingOutreach![0]!.id }])
  expect(() => applyActions(cleared, [request])).toThrow(/office/)
  const searching = applyActions(state, [request])
  const cast = freePackage(searching, projectId)
  const inProduction = applyActions(searching, [{ kind: 'greenlightScriptProject', production: cast }])
  const closed = reopen(tick(inProduction))
  expect(talentSubmissionsBoard(closed).requests[0]!).toMatchObject({ status: 'unavailable', submissionId: null, completedWeek: state.market.tick + 1 })
  expect(talentSubmissionsBoard(closed).submissions.some(row => row.source === 'representative')).toBe(false)
  expect(closed.studio.activeProductions[0]!.cast).toEqual(cast.cast)
})

it('refuses forged links and duplicate applicants, preserving the original general submission when a search resolves', () => {
  const { state, projectId } = crossoverOutreachOpening()
  const recommended = tick(applyActions(state, [{ kind: 'requestTalentRecommendation', projectId, slot: 'antagonist' }]))
  const broken = JSON.parse(exportCurrentState(recommended))
  const inbox = broken.state.talentSubmissions
  inbox.submissions.push({ ...inbox.submissions[0] })
  expect(() => importSave(JSON.stringify(broken))).toThrow(/applicant|submission/)
  inbox.submissions.pop()
  inbox.requests[0].submissionId = inbox.submissions[0].id
  expect(() => importSave(JSON.stringify(broken))).toThrow(/recommendation|applicant/)
  const rows = talentSubmissionsBoard(reopen(recommended)).submissions
  expect(rows.map(row => row.source)).toEqual(['representative', 'performer'])
  expect(rows[1]!.projectId).toBeNull()
})


it('files a no-match response when all available actors are actually signed, then refuses another search for that same brief', () => {
  const opening = crossoverOutreachOpening()
  let state = opening.state
  const available = new Set(hiringMarketIds(state))
  const actors = state.talent.filter(person => person.role === 'actor' && available.has(person.id))
  expect(actors.length).toBeGreaterThan(0)
  for (const person of actors) {
    state = applyActions(state, [{ kind: 'signContract', talentId: person.id, termWeeks: 52 }])
  }
  const search = { kind: 'requestTalentRecommendation', projectId: opening.projectId, slot: 'support' } as const
  const response = reopen(tick(applyActions(state, [search])))
  expect(talentSubmissionsBoard(response).requests[0]).toMatchObject({ status: 'noMatch', submissionId: null })
  expect(response.talent.length).toBe(state.talent.length)
  expect(response.talentSubmissions!.submissions).toEqual(state.talentSubmissions!.submissions)
  expect(() => applyActions(response, [search])).toThrow(/already/)
})
