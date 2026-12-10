import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { beforeAll, expect, it } from 'vitest'
import { applyActions, beginFounding, exportCurrentState, generateWorld, importSave, migrateToLive, tick } from '../src/core/index.js'
import { beginFoundingHistoricalControl, FOUNDING_MINIMUMS, freelancerMarketIds, hiringMarketIds } from '../src/core/employment.js'
import { contractEndRefusal, retirementWindow } from '../src/core/careerLifecycle.js'
import { initializeHollywood } from '../src/core/hollywood.js'
import { recordFoundingFund } from '../src/core/foundingFunding.js'
import { playerOfferOptions, marketEligibility } from '../src/core/talentMarket.js'
import type { GameState } from '../src/core/types.js'

let aged: GameState
beforeAll(() => {
  aged = generateWorld('late-founding-working-generation')
  for (let week = 0; week < 120 * 52; week++) aged = tick(aged)
}, 60_000)

it('opens a 2040 studio with currently working-age applicants and keeps the actual earlier generation in its history', () => {
  const old = aged.talent[0]!
  expect(old.age).toBeGreaterThan(120)
  let state = beginFounding(aged)
  const applicants = state.founding!.applicantIds.map(id => state.talent.find(person => person.id === id)!)
  expect(applicants).toHaveLength(24)
  expect(applicants.every(person => person.age < retirementWindow(person.role)!.hard)).toBe(true)
  expect(state.talent.find(person => person.id === old.id)).toEqual(old)
  expect(beginFounding(aged).founding).toEqual(state.founding)
  expect(() => applyActions(state, [{ kind: 'signContract', talentId: old.id, termWeeks: 52 }])).toThrow(/career window|taking new work|retirement/i)
  for (const role of ['actor', 'director', 'writer', 'craft'] as const) {
    for (const person of applicants.filter(person => person.role === role).slice(0, FOUNDING_MINIMUMS[role])) {
      state = applyActions(state, [{ kind: 'signContract', talentId: person.id, termWeeks: 52 }])
    }
  }
  state = applyActions(state, [{ kind: 'foundStudio' }])
  const reopened = migrateToLive(importSave(exportCurrentState(state))).state
  expect(reopened.contracts).toEqual(state.contracts)
  expect(reopened.talentProvenance).toEqual(state.talentProvenance)
  expect(hiringMarketIds(reopened)).not.toContain(old.id)
  expect(freelancerMarketIds(reopened)).not.toContain(old.id)
})

it('repairs an older partial founding draft without changing paid applicants, past cash, employment or the founding fund', () => {
  const historical = beginFoundingHistoricalControl(aged)
  const paidId = historical.founding!.applicantIds[0]!
  const signed = applyActions(historical, [{ kind: 'signContract', talentId: paidId, termWeeks: 52 }])
  const operating = initializeHollywood(signed, 'migration')
  const oldDraft = { ...operating, foundingFunding: recordFoundingFund(operating, 'observed-open-draft') }
  const source = exportCurrentState(oldDraft)
  const restored = migrateToLive(importSave(source)).state
  expect(restored.founding!.applicantIds).toContain(paidId)
  expect(restored.founding!.applicantIds).toHaveLength(oldDraft.founding!.applicantIds.length)
  expect(restored.contracts).toEqual(oldDraft.contracts)
  expect(restored.foundingFunding).toEqual(oldDraft.foundingFunding)
  expect(restored.ledger).toEqual(oldDraft.ledger)
  expect(restored.hollywood!.employment).toEqual(oldDraft.hollywood!.employment)
  for (const id of restored.founding!.applicantIds.filter(id => id !== paidId)) {
    expect(restored.talent.find(person => person.id === id)!.age).toBeLessThan(80)
  }
  const repairedSave = exportCurrentState(restored)
  expect(exportCurrentState(migrateToLive(importSave(repairedSave)).state)).toBe(repairedSave)
})

it('opens the genuine 2041 Mac campaign with paid work and credits intact, without offering Buster Voss a new contract', () => {
  const fixture = new URL('./fixtures/bridge/genuine-projection87-runtime/outgoing87.library.json.gz', import.meta.url)
  const library = JSON.parse(gunzipSync(readFileSync(fixture)).toString('utf8'))
  const checkpoint = JSON.parse(gunzipSync(Buffer.from(library.workingCheckpointJson.data, 'base64')).toString('utf8'))
  const original = JSON.parse(checkpoint.currentSaveJson).state
  const restored = migrateToLive(importSave(checkpoint.currentSaveJson)).state
  expect(restored.market.tick).toBe(6301)
  expect(restored.talent.find(person => person.id === 't-act-14')).toMatchObject({ name: 'Buster Voss', age: 174 })
  expect(restored.careerLifecycle.records.find(record => record.personId === 't-act-14')).toMatchObject({
    status: 'announced', ageAtAnnouncement: 173, effectiveWeek: 6396,
  })
  expect(hiringMarketIds(restored)).not.toContain('t-act-14')
  expect(freelancerMarketIds(restored)).not.toContain('t-act-14')
  expect(marketEligibility(restored, 't-act-14').proposers).toEqual([])
  expect(playerOfferOptions(restored, 't-act-14')).toEqual([])
  expect(() => applyActions(restored, [{ kind: 'signContract', talentId: 't-act-14', termWeeks: 52 }])).toThrow(/no longer taking new employment/)
  // Carole Ravel is a paid, previously signed performer in the same old campaign.
  expect(restored.contracts.find(contract => contract.talentId === 't-act-02')!.endWeekExclusive).toBe(6396)
  expect(contractEndRefusal(restored, 't-act-02', restored.market.tick + 52)).toMatch(/no longer taking new employment/)
  expect(restored.contracts).toEqual(original.contracts)
  expect(restored.studio.releasedFilms).toEqual(original.studio.releasedFilms)
  expect(restored.television).toEqual(original.television)
  expect(restored.ledger).toEqual(original.ledger)
  expect(restored.hollywood!.employment).toEqual(original.hollywood.employment)
  let approachingExpiry = restored
  while (approachingExpiry.market.tick < 6384) approachingExpiry = tick(approachingExpiry)
  expect(() => applyActions(approachingExpiry, [{ kind: 'renewContract', talentId: 't-act-02', termWeeks: 52 }]))
    .toThrow(/no longer taking new employment/)
  expect(marketEligibility(approachingExpiry, 't-act-02').proposers).toEqual([])
})
