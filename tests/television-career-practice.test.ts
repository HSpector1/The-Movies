import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { expect, it } from 'vitest'
import { applyActions } from '../src/core/actions.js'
import { employeeDevelopment } from '../src/core/employeeDevelopment.js'
import { offerForTalent } from '../src/core/employment.js'
import { commitPictureToReleaseRefusal } from '../src/core/releaseAuthority.js'
import { exportCurrentState, importSave, migrateToLive } from '../src/core/save.js'
import { roleOVR } from '../src/core/talentSummary.js'
import { tick } from '../src/core/tick.js'
import { recordTvDeliveryPractice, tvCreditPractice } from '../src/core/tvCareerPractice.js'
import { tvPilotOffers } from '../src/core/tvPilot.js'
import type { GameState } from '../src/core/types.js'
import { commissioned, greenlightWith, request, seasonRoute, tickUntil } from './helpers/p18-route.js'

function reload(state: GameState) { return migrateToLive(importSave(exportCurrentState(state))).state }

function firstDelivery(state: GameState) {
  for (let week = 0; week < 26; week++) {
    const next = tick(state, { develop: true })
    if (next.television!.seasons[0]!.status === 'delivered') return { before: state, after: next }
    state = next
  }
  throw new Error('No delivery in the expected window.')
}

it('awards actual role-specific work once on delivery and carries the scouted change into the next contract quote', () => {
  const live = commissioned(seasonRoute())
  const { before, after } = firstDelivery(live)
  const season = after.television!.seasons[0]!
  const workUnits = { writer: 3, director: 6, lead: 5, antagonist: 5, support: 5, craft: 7 }
  const unchanged = tick(applyActions(before, [{ kind: 'cancelTvSeason', seasonId: season.seasonId }]), { develop: true })
  expect(unchanged.television!.seasons[0]?.practice).toBeUndefined()
  let higherAsk = false
  for (const credit of season.credits) {
    const original = unchanged.talent.find(person => person.id === credit.talentId)!
    const developed = after.talent.find(person => person.id === credit.talentId)!
    const practice = tvCreditPractice(after.television, season.seasonId, credit.talentId)!
    expect(practice).toMatchObject({ workUnits: workUnits[credit.role], returningRole: false })
    expect(practice.skills).toHaveLength(2)
    expect(tvCreditPractice(before.television, season.seasonId, credit.talentId)).toBeNull()
    expect(practice.ovrBefore).toBe(roleOVR(original, practice.discipline))
    expect(practice.ovrAfter).toBe(roleOVR(developed, practice.discipline))
    for (const skill of practice.skills) {
      const start = original.skills[practice.discipline][skill.key]!
      const finish = developed.skills[practice.discipline][skill.key]!
      expect(finish.actual - start.actual).toBeGreaterThanOrEqual(0)
      expect(finish.actual - start.actual).toBeLessThanOrEqual(3)
      expect(finish.actual).toBeLessThanOrEqual(developed.ceilings[practice.discipline][skill.key]!)
      expect(skill.before).toBe(Math.round(start.perceived))
      expect(skill.after).toBe(Math.round(finish.perceived))
    }
    expect(developed.workHistory).toEqual(original.workHistory)
    expect(developed.genreExperience).toEqual(original.genreExperience)
    expect(developed.fame).toBe(original.fame)
    const offer = (person: typeof developed) => offerForTalent(after.seed, person, 104, after.market.tick).annualSalary
    higherAsk ||= offer(developed) > offer(original)
    const oldReport = employeeDevelopment(unchanged, [original]).get(original.id)!
    const report = employeeDevelopment(after, [developed]).get(developed.id)!
    expect(report.credits).toBe(oldReport.credits + 1)
    expect(report.recorded).toBe(oldReport.recorded + 1)
    expect(report.change).toBe(oldReport.change + practice.ovrAfter - practice.ovrBefore)
  }
  expect(higherAsk).toBe(true)
  expect(after.contracts).toEqual(unchanged.contracts)
  const restored = reload(after)
  expect(restored.television).toEqual(after.television)
  expect(recordTvDeliveryPractice(restored.television, season.seasonId, restored.talent).talent).toBe(restored.talent)
  expect(tick(restored).television!.seasons[0]!.practice).toEqual(season.practice)
})

it('retains old delivered and already-running commissions without granting retrospective skill or measurement', () => {
  const path = new URL('./fixtures/bridge/genuine-projection84-runtime/outgoing84.library.json.gz', import.meta.url)
  const bytes = gunzipSync(readFileSync(path)).toString('utf8')
  const working = JSON.parse(bytes).workingCheckpointJson
  const checkpoint = JSON.parse(gunzipSync(Buffer.from(working.data, 'base64')).toString('utf8'))
  const saved = migrateToLive(importSave(checkpoint.currentSaveJson)).state
  const oldPilot = saved.television!.seasons[0]!
  const oldFirstSeason = saved.television!.seasons[1]!
  expect(oldPilot.status).toBe('delivered')
  expect(saved.television!.practiceFromSeasonId).toBeUndefined()
  const delivered = tickUntil(saved, state => state.television!.seasons[1]!.status === 'delivered', 24, 'legacy delivery')
  const lead = delivered.talent.find(person => person.id === oldFirstSeason.roster.cast.lead)!
  for (const season of reload(delivered).television!.seasons) {
    expect(tvCreditPractice(delivered.television, season.seasonId, lead.id)).toBeNull()
  }
  const report = employeeDevelopment(delivered, [lead]).get(lead.id)!
  expect(report.credits - report.recorded).toBeGreaterThanOrEqual(2)
  expect(report.incomplete).toBe(true)
})

it('starts practice with the next new commission and recognizes only a returning performer in the same part', () => {
  const route = seasonRoute()
  const draft = request(route)
  let state = applyActions(route.state, [{ kind: 'pitchTvPilot', commission: draft }])
  state = applyActions(state, [{ kind: 'acceptTvPilot', pitchId: tvPilotOffers(state).pitches[0]!.pitchId }])
  // The outgoing root stored no practice marker. Its five-unit pilot still earns its signed credit.
  delete state.television!.practiceFromSeasonId
  delete state.television!.airingFromSeasonId
  state = reload(state)
  const pilot = state.television!.seasons[0]!
  const opening = state.rights.licences.find(row => row.id === pilot.distributionLicenceId)!.endWeekExclusive
  state = tickUntil(state, current => current.market.tick === opening, 24, 'licence expiry')
  const cast = draft.roster.cast
  const roster = { ...draft.roster, cast: { lead: cast.support, antagonist: cast.antagonist, support: cast.lead } }
  state = applyActions(state, [{ kind: 'orderFirstTvSeason', pilotSeasonId: pilot.seasonId, roster }])
  const first = state.television!.seasons[1]!
  expect(state.television!.practiceFromSeasonId).toBe(first.seasonId)
  state = reload(tickUntil(state, current => current.television!.seasons[1]!.status === 'delivered', 20, 'first season'))
  expect(tvCreditPractice(state.television, pilot.seasonId, cast.lead)).toBeNull()
  expect(tvCreditPractice(state.television, first.seasonId, cast.lead)).toMatchObject({ returningRole: false })
  expect(tvCreditPractice(state.television, first.seasonId, cast.support)).toMatchObject({ returningRole: false })
  expect(tvCreditPractice(state.television, first.seasonId, cast.antagonist)).toMatchObject({ returningRole: true })
})

it('records a capped participant’s professional work even when neither skill can rise', () => {
  const { before } = firstDelivery(commissioned(seasonRoute()))
  const season = before.television!.seasons[0]!
  const lead = before.talent.find(person => person.id === season.roster.cast.lead)!
  const acting = { ...lead.ceilings.acting }
  for (const key of ['actingTechnique', 'screenPresence']) acting[key] = lead.skills.acting[key]!.actual
  const capped = { ...lead, ceilings: { ...lead.ceilings, acting } }
  const scenario = { ...before, talent: before.talent.map(person => person.id === lead.id ? capped : person) }
  const after = tick(scenario)
  const practice = tvCreditPractice(after.television, season.seasonId, lead.id)!
  expect(practice.workUnits).toBe(5)
  expect(practice.ovrAfter).toBe(practice.ovrBefore)
  expect(practice.skills.every(skill => skill.before === skill.after)).toBe(true)
  expect(after.talent.find(person => person.id === lead.id)!.skills.acting).toEqual(lead.skills.acting)
})

it('rejects incorrect participant, work, skill or growth records and practice on an undelivered master', () => {
  const live = commissioned(seasonRoute())
  const delivered = firstDelivery(live).after
  for (const edit of [
    (state: GameState) => { state.television!.seasons[0]!.practice!.pop() },
    (state: GameState) => { state.television!.seasons[0]!.practice![0]!.workUnits++ },
    (state: GameState) => { state.television!.seasons[0]!.practice![0]!.skills[0]!.key = 'editing' },
    (state: GameState) => { state.television!.seasons[0]!.practice![0]!.skills[0]!.actualAfter += 6 },
    (state: GameState) => { state.television!.seasons[0]!.practice![0]!.ovrAfter = 99 },
    (state: GameState) => { state.television!.practiceFromSeasonId = 'nonexistent' },
  ]) {
    const changed = structuredClone(delivered)
    edit(changed)
    expect(() => reload(changed)).toThrow(/TV practice/)
  }
  const prematurelyCredited = structuredClone(live)
  prematurelyCredited.television!.seasons[0]!.practice = delivered.television!.seasons[0]!.practice!
  expect(() => reload(prematurelyCredited)).toThrow(/delivered TV work/)
})

it('preserves both theatrical and television career effects across a release and delivery in the same tick', () => {
  const route = seasonRoute()
  const film = greenlightWith(route.state, route.crews[0]!)
  let state = film.state
  for (let i = 0; i < 32 && commitPictureToReleaseRefusal(state, film.productionId); i++) {
    const task = () => state.operations.workflows.find(w => w.productionId === film.productionId)?.shootingTask?.status
    if (task() === 'unassigned') state = applyActions(state, [{ kind: 'assignShootingDirector', productionId: film.productionId, directorId: route.crews[0]!.directorId }])
    if (task() === 'blocked') state = applyActions(state, [{ kind: 'clearSceneryLoadIn', productionId: film.productionId }])
    if (task() === 'ready') state = applyActions(state, [{ kind: 'scheduleShootingTake', productionId: film.productionId }])
    state = tick(state, { develop: true })
  }
  expect(commitPictureToReleaseRefusal(state, film.productionId)).toBeNull()
  const live = commissioned({ ...route, state })
  const { before, after: onlyTelevision } = firstDelivery(live)
  const release = { kind: 'commitPictureToRelease', productionId: film.productionId } as const
  const both = tick(applyActions(before, [release]), { develop: true })
  const season = both.television!.seasons[0]!
  const onlyFilm = tick(applyActions(before, [{ kind: 'cancelTvSeason', seasonId: season.seasonId }, release]), { develop: true })
  expect(both.studio.releasedFilms.find(row => row.productionId === film.productionId)?.releaseTick).toBe(both.market.tick - 1)
  expect(season.deliveredWeek).toBe(both.market.tick)
  expect(season.practice).toEqual(onlyTelevision.television!.seasons[0]!.practice)
  const released = both.careerEvents.filter(row => row.filmId === film.productionId)
  expect(released.length).toBeGreaterThan(0)
  for (const member of released) {
    expect(both.talent.find(person => person.id === member.talentId)).toEqual(onlyFilm.talent.find(person => person.id === member.talentId))
  }
  for (const member of season.credits) {
    expect(both.talent.find(person => person.id === member.talentId)).toEqual(onlyTelevision.talent.find(person => person.id === member.talentId))
  }
}, 120_000)
