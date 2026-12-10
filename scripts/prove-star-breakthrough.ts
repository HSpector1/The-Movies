import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { applyActions, exportSave, makeSave, tick } from '../src/core/index.js'
import { activeContract, weeklyPayroll, weeklySalary } from '../src/core/employment.js'
import { BridgeSession } from '../bridge/session.ts'
import { starBreakthroughOpening } from '../tests/helpers/star-breakthrough.js'
import type { GameState } from '../src/core/types.js'

const { state, talentId, productionId, title } = starBreakthroughOpening()
const starPower = (s: GameState) => s.talent.find(talent => talent.id === talentId)!.fame
assert.equal(starPower(state), 70)
assert.equal(state.market.tick, 9)
const signed = activeContract(state, talentId)!
assert.equal(signed.annualSalary, 1_236_920)
const committed = applyActions(state, [{ kind: 'commitPictureToRelease', productionId }])
const next = tick(committed, { develop: true })
const released = next.studio.releasedFilms.find(film => film.productionId === productionId)!
assert.equal(released.releaseTick, 9)
assert.equal(released.participants?.cast.lead.talentId, talentId)
assert(starPower(next) > 70)
const earned = exportSave(makeSave(next))
const session = BridgeSession.fromSaveJson(earned, 'earned-star-reopened')
const profile = session.snapshot().snapshot.talent.talent.profiles.find(p => p.talentId === talentId)!
assert.equal(profile.name, 'Inez Mercer')
assert.equal(profile.starPower, starPower(next))
assert.equal(profile.starRecognition?.title, 'Star')
assert.equal(profile.starRecognition?.firstBreakthrough?.filmId, productionId)
assert.equal(profile.employment.status, 'contracted')
assert(profile.career.rows.some(row => row.filmId === productionId && row.filmTitle === title && row.roleLabel === 'Lead'))
const files = { 'before-release-review': exportSave(makeSave(state)), 'before-crossing': exportSave(makeSave(committed)), 'after-crossing': earned }
const hashes = Object.fromEntries(Object.entries(files).map(([name, bytes]) => [name, createHash('sha256').update(bytes).digest('hex')]))
console.log(JSON.stringify({ talentId, title, role: 'Lead', productionId, releaseWeek: released.releaseTick,
  before: starPower(state), after: profile.starPower, salary: signed.annualSalary, weeklySalary: weeklySalary(signed.annualSalary),
  weeklyPayroll: weeklyPayroll(session.gameState), bonus: signed.signingBonus, hashes }, null, 2))
const directory = process.env.STAR_PROOF_OUTPUT_DIR
if (directory) {
  mkdirSync(directory, { recursive: true })
  for (const [name, bytes] of Object.entries(files)) writeFileSync(join(directory, name + '.save.json'), bytes)
}
