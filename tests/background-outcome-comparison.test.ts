import { expect, it } from 'vitest'
import { applyActions, exportSave, importSave, makeSave, migrateToLive, tick } from '../src/core/index.js'
import { contractOffer, weeklySalary } from '../src/core/employment.js'
import { criticBand } from '../src/core/receptionVerdict.js'
import { roleOVR } from '../src/core/talentSummary.js'
import type { FilmShape, GameState } from '../src/core/types.js'
import { backgroundProspect, releaseFilm, shootingWeek } from './helpers/background-film.js'
import { greenlightPayload } from './helpers/p16-fixtures.js'

function terms(state: GameState) {
  const actor = state.talent.find(t => t.id === backgroundProspect)!
  const offer = contractOffer(state, actor.id, 52)
  return { acting: roleOVR(actor, 'acting'), starPower: actor.fame, weeklyAsk: weeklySalary(offer.annualSalary) }
}

it('a stronger release gives the same former background actor a different lead career and renewal ask', () => {
  const { s, film } = shootingWeek()
  const booked = applyActions(s, [{ kind:'bookBackgroundActor', productionId:film, talentId:backgroundProspect }])
  const first = releaseFilm(tick(booked), film)
  expect(first.backgroundCalls?.[0]?.credit).toMatchObject({ filmTitle:'Song of the Meridian' })
  const save = exportSave(makeSave(first))
  const before = terms(first)
  function releaseWith(shape: FilmShape) {
    const state = migrateToLive(importSave(save)).state
    expect(terms(state)).toEqual(before)
    const concept = state.concepts.find(c => c.title === 'Fires of Locomotive')!
    const company = state.studio.releasedFilms[0]!.participants!
    const production = {
      ...greenlightPayload(state, concept), shape, budget: { negative:5_000_000, marketing:1_000_000 },
      writerId:company.writer.talentId, directorId:company.director.talentId, craftIds:company.craft.map(t => t.talentId),
      cast: { lead:backgroundProspect, antagonist:company.cast.antagonist.talentId, support:company.cast.support.talentId },
    }
    const greenlit = applyActions(state, [{ kind:'greenlight', production }])
    const id = greenlit.studio.activeProductions[0]!.id
    const released = releaseFilm(greenlit, id)
    const result = released.studio.releasedFilms.find(f => f.productionId === id)!
    const event = released.careerEvents.find(e => e.talentId === backgroundProspect && e.filmId === id)!
    expect(event).toMatchObject({ role:'lead', discipline:'acting', ovrBefore:before.acting, starPowerBefore:before.starPower })
    return { result, event, terms:terms(released) }
  }
  const weaker = releaseWith({ opening:'immediateAction', midpoint:'escalation', ending:'triumph' })
  const stronger = releaseWith({ opening:'mysteryHook', midpoint:'revelation', ending:'bittersweet' })
  expect(stronger.result.releaseTick).toBe(weaker.result.releaseTick)
  const identities = (result: typeof stronger.result) => {
    const { writer, director, cast, craft } = result.participants!
    return [writer, director, cast.lead, cast.antagonist, cast.support, ...craft].map(person => person.talentId)
  }
  expect(identities(stronger.result)).toEqual(identities(weaker.result))
  expect(criticBand(weaker.result.criticScore)).toBe('flop')
  expect(criticBand(stronger.result.criticScore)).toBe('hit')
  expect(stronger.event.audienceScore).toBeGreaterThan(weaker.event.audienceScore)
  expect(stronger.result.boxOffice.total).toBeGreaterThan(weaker.result.boxOffice.total)
  expect(stronger.terms.acting).toBeGreaterThan(weaker.terms.acting)
  expect(stronger.terms.starPower).toBeGreaterThan(weaker.terms.starPower)
  expect(stronger.terms.weeklyAsk).toBeGreaterThan(weaker.terms.weeklyAsk)
})
