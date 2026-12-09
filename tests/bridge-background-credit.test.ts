import { campaignDate } from '../src/core/calendar.js'
import { expect, it } from 'vitest'
import { applyActions, tick, makeSave, exportSave, importSave, migrateToLive } from '../src/core/index.js'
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

it('opens one production, commits the exact reviewed call and restores its withdrawal after a saved session reload', () => {
  const {s,film} = shootingWeek(true)
  let session = new BridgeSession(s,'background-native')
  const page = () => {
    const response = session.industry({protocolVersion:PROTOCOL_VERSION,schemaId:SCHEMA_ID,type:'industryQuery',view:'featuredAppearances',targetId:film,
      sessionId:session.sessionId,expectedStateRevision:session.stateRevision,requestId:'read-background',page:0,pageSize:12,lane:'recent',period:'all'})
    if (!('featuredAppearances' in response) || !response.featuredAppearances) throw new Error(JSON.stringify(response))
    return response.featuredAppearances
  }
  const submit = (id:string) => session.command({protocolVersion:PROTOCOL_VERSION,schemaId:SCHEMA_ID,type:'submitIntent',commandId:'accept-' + session.stateRevision+'-'+id,
    expectedStateRevision:session.stateRevision,sessionId:session.sessionId,payload:{intentId:id}})
  const before = page()
  const choice = before.backgroundFilms![0]!.options.find(o => o.label.includes(s.talent.find(t=>t.id===backgroundProspect)!.name))!
  expect(choice).toMatchObject({kind:'backgroundCallAction',confirmation:'required',productionId:film})
  expect(choice.detail).toContain(campaignDate(s.market.tick).label)
  expect(before.guests).toEqual([])
  expect(session.gameState.studio.cash).toBe(s.studio.cash)
  expect(submit(choice.intentId).accepted).toBe(true)
  expect(session.gameState.studio.cash).toBe(s.studio.cash-250)
  session = new BridgeSession(migrateToLive(importSave(exportSave(makeSave(session.gameState)))).state,'restored-background-native')
  expect(submit(choice.intentId).accepted).toBe(false)
  const booked = page().backgroundFilms![0]!
  expect(booked.detail).toContain(campaignDate(s.market.tick).label)
  expect(booked.detail).toContain('Call booked')
  expect(booked.options).toHaveLength(1)
  expect(submit(booked.options[0]!.intentId).accepted).toBe(true)
  expect(session.gameState.studio.cash).toBe(s.studio.cash)
  expect(session.gameState.backgroundCalls![0]).toMatchObject({status:'cancelled',cancelReason:'withdrawn'})
})
