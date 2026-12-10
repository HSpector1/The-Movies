import { describe, expect, it } from 'vitest'
import { applyActions, crossoverTalentInput, tick } from '../src/core/index.js'
import { advanceNamedPartProduction, namedPartOpening } from './helpers/named-part-film.js'
import { BridgeSession } from '../bridge/session.ts'
import { BRIDGE_SCHEMA } from '../bridge/schema/bridge-schema.ts'
import { parseWireValue } from '../bridge/schema/runtime.ts'

describe('published Star title and recorded breakthrough', () => {
  it('recognizes the paid first crossing in the profile, roster and dated studio news, and removes only the news after four weeks', () => {
    const setup = namedPartOpening()
    let state = applyActions(setup.state, [
      { kind: 'createCustomTalent', talent: crossoverTalentInput('Inez Mercer', 30, 'stage', 70) },
    ])
    const actor = state.talent.find(person => person.name === 'Inez Mercer')!
    state = applyActions(state, [{ kind: 'signContract', talentId: actor.id, termWeeks: 52 }])
    const before = new BridgeSession(state, 'before-star').snapshot().snapshot.talent.talent
    expect(before.profiles.find(person => person.talentId === actor.id)).toMatchObject({
      starPower: 70, starRecognition: { title: null, firstBreakthrough: null },
    })
    expect(before.roster.recentStarBreakthroughs).toEqual([])
    state = applyActions(state, [{ kind: 'greenlightScriptProject', production: {
      ...setup.production, cast: { ...setup.production.cast, lead: actor.id },
    } }])
    const film = state.studio.activeProductions.find(row => row.cast.lead === actor.id)!
    for (let week = 0; week < 20 && state.studio.activeProductions.some(row => row.id === film.id); week++) {
      state = advanceNamedPartProduction(state, film.id)
    }
    const session = new BridgeSession(state, 'earned-star')
    const received = session.snapshot()
    parseWireValue(BRIDGE_SCHEMA.$defs.StudioBridgeSnapshotResponse, received)
    const published = received.snapshot.talent.talent
    const power = published.profiles.find(person => person.talentId === actor.id)!.starPower
    expect(power).toBeGreaterThan(70)
    expect(Math.round(power)).toBe(70)
    const breakthrough = { filmId: film.id, filmTitle: 'The Crimson Archipelago', week: 9, starPower: power }
    const recognition = { title: 'Star', firstBreakthrough: breakthrough }
    expect(published.profiles.find(person => person.talentId === actor.id)?.starRecognition).toEqual(recognition)
    expect(published.roster.rows.find(person => person.talentId === actor.id)?.starRecognition).toEqual(recognition)
    expect(published.roster.recentStarBreakthroughs).toContainEqual({ talentId: actor.id, name: actor.name, breakthrough })
    const restored = BridgeSession.fromSaveJson(session.exportSaveJson())
    expect(restored.snapshot().snapshot.talent.talent.roster.recentStarBreakthroughs).toEqual(published.roster.recentStarBreakthroughs)
    while (state.market.tick < breakthrough.week + 4) state = tick(state)
    const later = new BridgeSession(state, 'later').snapshot().snapshot.talent.talent
    expect(later.roster.recentStarBreakthroughs).toEqual([])
    expect(later.profiles.find(person => person.talentId === actor.id)?.starRecognition).toEqual(recognition)
  })
})
