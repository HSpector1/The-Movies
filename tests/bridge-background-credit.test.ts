import { expect, it } from 'vitest'
import { applyActions, tick } from '../src/core/index.js'
import { peopleProjection } from '../bridge/people.ts'
import { BridgeSession } from '../bridge/session.js'
import { PROTOCOL_VERSION, SCHEMA_ID } from '../bridge/protocol.js'
import { backgroundProspect, releaseFilm, shootingWeek } from './helpers/background-film.js'

it('the published industry filmography links the named performer and film in both directions', () => {
  const {s,film} = shootingWeek()
  const released = releaseFilm(tick(applyActions(s,[{kind:'bookBackgroundActor',productionId:film,talentId:backgroundProspect}])),film)
  const session = new BridgeSession(released,'background-credits')
  function page(view: 'film' | 'person', targetId: string) {
    const response = session.industry({protocolVersion:PROTOCOL_VERSION,schemaId:SCHEMA_ID,type:'industryQuery', sessionId:session.sessionId,
      expectedStateRevision:session.stateRevision, requestId:'read-' + view, view, targetId, page:0,pageSize:24,lane:'audienceAwareness',period:'all'})
    if (!('films' in response)) throw new Error(JSON.stringify(response))
    return response
  }
  expect(page('film',film).credits).toContainEqual(expect.objectContaining({ talentId:backgroundProspect, role:'Background performer' }))
  const profile = peopleProjection(released).profiles.find(p => p.talentId === backgroundProspect)!
  expect(profile.career.rows).toContainEqual(expect.objectContaining({ filmId:film, roleLabel:'Background performer' }))
  expect(profile.career.creditsWithoutEvents).toBe(0)
  const person = page('person',backgroundProspect)
  expect(person.films.map(f => f.filmId)).toEqual([film])
  expect(person.people[0]?.creditCount).toBe(1)
})
