import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { applyActions, backgroundCastingBoard, tick } from '../src/core/index.js'
import { contractOffer, hiringMarketIds, weeklyPayroll, weeklySalary } from '../src/core/employment.js'
import { exportCurrentState, importSave, migrateToLive } from '../src/core/save.js'
import { nextStudioDecision } from '../src/core/scriptReadModel.js'
import type { GameState } from '../src/core/types.js'
import { freePackage } from '../tests/_m4Fixtures.js'

const input = 'tests/fixtures/bridge/genuine-projection88-runtime/outgoing88.library.json.gz'
const library = JSON.parse(gunzipSync(readFileSync(input)).toString('utf8'))
const record = library.records.find((r: { id: string }) => r.id === library.activeCampaignId)
assert(record)
assert.equal(record.label, 'Actors at work')
const raw = gunzipSync(Buffer.from(record.checkpointJson.data, 'base64'))
assert.equal(createHash('sha256').update(raw).digest('hex'), record.checkpointJson.sha256)
const checkpoint = JSON.parse(raw.toString('utf8'))
let state = migrateToLive(importSave(checkpoint.currentSaveJson)).state
assert.equal(state.market.tick, 6295)

const review = state.scriptDevelopment.projects.find(p => p.status === 'review')!
state = applyActions(state, [{ kind: 'acceptScript', projectId: review.id }])
const first = state.scriptDevelopment.projects.find(p => p.status === 'ready' && p.writerId !== review.writerId)!
for (const id of [first.id, review.id]) {
  state = applyActions(state, [{ kind: 'greenlightScriptProject', production: freePackage(state, id) }])
}
const [iron, cartel] = state.studio.activeProductions.map(p => p.id)
assert(iron && cartel)
const roundTrip = (s: GameState) => migrateToLive(importSave(exportCurrentState(s))).state
const operations = (s: GameState) => {
  for (let i = 0; i < 8; i++) {
    const decision = nextStudioDecision(s)
    if (decision?.kind !== 'productionOperation') break
    s = applyActions(s, [decision.command])
  }
  for (const p of s.studio.activeProductions) {
    if (p.remainingTicks === 1) s = applyActions(s, [{ kind: 'commitPictureToRelease', productionId: p.id }])
  }
  return s
}
while (state.market.tick < 6299) state = tick(operations(state))
const gary = 'intake-121-drama'
const loretta = 'person-cohort-6240-actor-3'
const available = (s: GameState, film: string) => backgroundCastingBoard(s, film).offers.filter(o => !o.refusal)
for (const id of [iron, cartel]) assert.deepEqual(available(state, id).map(o => [o.talentId, o.name]), [[gary, 'Gary Vance']])

const book = (s: GameState, productionId: string, talentId: string) =>
  applyActions(s, [{ kind: 'bookBackgroundActor', productionId, talentId }])
state = book(state, iron, gary)
const shortage = backgroundCastingBoard(state, cartel).offers.find(o => o.talentId === gary)
assert.equal(shortage?.refusal, 'Already booked for work.')
assert.deepEqual(available(state, cartel), [])
assert.throws(() => book(state, cartel, gary), /Already booked for work/)
const control = roundTrip(state)
const actor = state.talent.find(p => p.id === loretta)!
assert(hiringMarketIds(state).includes(loretta))
assert.equal(actor.name, 'Loretta Cabral')
assert.equal(actor.age, 24)
const ask = contractOffer(state, loretta, 52)
const salary = weeklySalary(ask.annualSalary)
state = applyActions(state, [{ kind: 'signContract', talentId: loretta, termWeeks: 52 }])
assert.deepEqual(available(state, cartel).map(o => o.talentId), [loretta])
state = roundTrip(book(state, cartel, loretta))
const fees = state.ledger.filter(r => r.week === 6299 && /Background day call/.test(r.note ?? ''))
assert.deepEqual(fees.map(r => [r.productionId, r.talentId, r.amount]), [[iron, gary, -250], [cartel, loretta, -250]])
const bonuses = state.ledger.filter(r => r.talentId === loretta && r.kind === 'signingBonus')
assert.deepEqual(bonuses.map(r => r.amount), [-ask.signingBonus])
assert.equal(control.studio.cash - state.studio.cash, ask.signingBonus + 250)
assert.equal(weeklyPayroll(state) - weeklyPayroll(control), salary)
function completeBothTakes(s: GameState) {
  s = operations(s)
  const tasks = s.operations.workflows.filter(w => [iron, cartel].includes(w.productionId)).map(w => w.shootingTask!)
  assert.equal(tasks.length, 2)
  assert(tasks.every(t => t.status === 'scheduled'))
  assert.equal(new Set(tasks.map(t => t.soundstageFacilityId)).size, 2)
  return tick(s)
}
// The Mac player chose the alternate two-year offer for the same eligible performer.
const secondOffer = contractOffer(control, loretta, 104)
const twoYears = applyActions(control, [{ kind: 'signContract', talentId: loretta, termWeeks: 104 }])
const secondCall = book(twoYears, cartel, loretta)
assert.equal(control.studio.cash - secondCall.studio.cash, secondOffer.signingBonus + 250)
const twoYearWeek = completeBothTakes(secondCall)
const baseline = completeBothTakes(control)
state = completeBothTakes(state)
const charge = (s: GameState) => s.ledger.filter(r => r.kind === 'payroll' && r.week === 6299).reduce((total, r) => total - r.amount, 0)
const withHirePayroll = charge(state)
const noHirePayroll = charge(baseline)
assert.equal(withHirePayroll - noHirePayroll, salary)
const twoYearPayroll = charge(twoYearWeek)
assert.equal(twoYearPayroll - noHirePayroll, weeklySalary(secondOffer.annualSalary))
assert.equal(state.market.tick, 6300)
assert.deepEqual(state.backgroundCalls?.map(c => [c.productionId, c.status, c.credit]), [
  [iron, 'performed', null], [cartel, 'performed', null],
])
for (let i = 0; i < 12 && state.studio.activeProductions.length; i++) state = tick(operations(state))
const restored = roundTrip(state)
const calls = restored.backgroundCalls!
assert.deepEqual(calls.map(c => [c.productionId, c.talentId, c.week, c.credit?.filmTitle, c.credit?.releaseWeek]), [
  [iron, gary, 6299, 'The Iron Insurgent', 6303], [cartel, loretta, 6299, 'The Wayward Cartel', 6303],
])
assert.equal(restored.ledger.filter(r => /Background day call/.test(r.note ?? '')).length, 2)
console.log(JSON.stringify({ week: restored.market.tick, shortage: shortage.refusal, ask, salary,
  noHirePayroll, withHirePayroll, twoYearTerms: secondOffer, twoYearPayroll,
  dayFees: fees, credits: calls.map(c => ({ id: c.talentId, ...c.credit })) }, null, 2))
