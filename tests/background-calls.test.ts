import { describe, expect, it } from 'vitest'
import { applyActions, exportSave, importSave, makeSave, migrateToLive, migrateToV50, tick } from '../src/core/index.js'
import { backgroundCastingBoard } from '../src/core/backgroundCalls.js'
import { backgroundFilm, backgroundProspect as extra, releaseFilm as release, shootingWeek as route } from './helpers/background-film.js'
import { busyTalentIds, contractOffer } from '../src/core/employment.js'
import { employeeDevelopment } from '../src/core/employeeDevelopment.js'
import { filmCommittedCost } from '../src/core/receptionVerdict.js'
import { greenlightPayload } from './helpers/p16-fixtures.js'
import type { GameState } from '../src/core/types.js'

const book = (s: GameState, film: string) => applyActions(s,[{kind:'bookBackgroundActor', productionId:film, talentId:extra}])
const reload = (s: GameState) => migrateToLive(importSave(exportSave(makeSave(s)))).state
describe('background calls',()=>{
  it('books a real paid non-principal, verifies a shooting week and awards a separate acting credit only upon release',()=>{
    const {s,film}=route()
    const offer=backgroundCastingBoard(s,film).offers.find(o=>o.talentId===extra)!
    expect(offer.fee).toBe(250)
    const booked=book(s,film)
    expect(booked.studio.cash).toBe(s.studio.cash-250)
    expect(()=>book(booked,film)).toThrow()
    expect(()=>migrateToV50(makeSave(booked))).toThrow(/background/i)
    const worked=tick(reload(booked))
    expect(worked.backgroundCalls![0]).toMatchObject({status:'performed',credit:null})
    const before=worked.talent.find(t=>t.id===extra)!
    const final=reload(release(worked,film))
    const after=final.talent.find(t=>t.id===extra)!
    const credit=final.backgroundCalls![0]!.credit!
    expect(credit.filmTitle).toBe(s.concepts[0]!.title)
    expect(employeeDevelopment(final,[after]).get(extra)).toMatchObject({credits:1, recorded:1, change:credit.actingAfter-credit.actingBefore})
    expect(employeeDevelopment(worked,[before]).get(extra)?.credits).toBe(0)
    expect(after.workHistory.acting).toBe(before.workHistory.acting+1)
    expect(credit.genreExperienceAfter).toBeGreaterThan(credit.genreExperienceBefore)
    expect(final.studio.releasedFilms[0]!.participants!.cast.support.talentId).not.toBe(extra)
    const without=release(tick(s),film)
    expect(final.studio.releasedFilms[0]!.criticScore).toBe(without.studio.releasedFilms[0]!.criticScore)
    expect(final.studio.releasedFilms[0]!.boxOffice).toEqual(without.studio.releasedFilms[0]!.boxOffice)
    expect(filmCommittedCost(final,film)).toBe(filmCommittedCost(without,film) + 250)
    expect(typeof without.backgroundCalls).toBe('undefined')
  })
  it('refunds an unworked call once for manual cancellation, project cancellation, or employee release',()=>{
    const {s,film}=route()
    const booked=book(s,film)
    for (const action of [
      {kind:'cancelBackgroundCall' as const,callId:booked.backgroundCalls![0]!.id},
      {kind:'cancel' as const,productionId:film},
      {kind:'releaseTalent' as const,talentId:extra},
    ]) {
      const result=reload(applyActions(booked,[action]))
      expect(result.backgroundCalls![0]).toMatchObject({status:'cancelled', credit:null})
      expect(result.ledger.filter(r=>r.productionId===film && r.talentId===extra).map(r=>r.amount)).toEqual([-250,250])
      expect(()=>applyActions(result,[{kind:'cancelBackgroundCall',callId:result.backgroundCalls![0]!.id}])).toThrow()
    }
    const cancelledAfterWork=reload(applyActions(tick(booked),[{kind:'cancel',productionId:film}]))
    expect(cancelledAfterWork.backgroundCalls![0]).toMatchObject({status:'performed',credit:null})
    expect(cancelledAfterWork.ledger.filter(r=>r.productionId===film && r.talentId===extra).map(r=>r.amount)).toEqual([-250])
  })
})


it('the hiring decision for the next movie remains the studio’s: a newcomer can later be explicitly cast in support', () => {
  const {s,film} = route()
  const released = release(tick(book(s,film)), film)
  const principal = released.studio.releasedFilms[0]!.participants!
  const next = greenlightPayload(released, released.concepts[1]!)
  const withSupport = applyActions(released, [{kind:'greenlight', production:{
    ...next, writerId:principal.writer.talentId, directorId:principal.director.talentId,
    craftIds:principal.craft.map(c => c.talentId),
    cast:{lead:principal.cast.lead.talentId, antagonist:principal.cast.antagonist.talentId, support:extra},
  }}])
  const final = reload(release(withSupport,withSupport.studio.activeProductions[0]!.id))
  expect(final.studio.releasedFilms[1]!.participants!.cast.support.talentId).toBe(extra)
  expect(final.careerEvents.filter(e => e.talentId === extra).map(e => e.role)).toEqual(['support'])
  expect(final.backgroundCalls).toEqual(released.backgroundCalls)
  const leadChoice = greenlightPayload(final,final.concepts[2]!)
  const lead = applyActions(final,[{kind:'greenlight',production:{
    ...leadChoice, writerId:principal.writer.talentId, directorId:principal.director.talentId, craftIds:principal.craft.map(c => c.talentId),
    cast:{lead:extra, antagonist:principal.cast.antagonist.talentId, support:principal.cast.support.talentId},
  }}])
  const established = reload(release(lead,lead.studio.activeProductions[0]!.id))
  expect(established.careerEvents.filter(e => e.talentId === extra).map(e => e.role)).toEqual(['support','lead'])
  expect(contractOffer(established,extra,52).annualSalary).toBeGreaterThan(contractOffer(s,extra,52).annualSalary)
  expect(established.contracts.find(c => c.talentId === extra)?.annualSalary).toBe(s.contracts.find(c => c.talentId === extra)?.annualSalary)
})

it('offers only shooting calls, excludes principals and unsigned people, and frees the actor after a held managed shoot', () => {
  const start = backgroundFilm()
  expect(backgroundCastingBoard(start.state,start.film).reason).toMatch(/reaches shooting/)
  const {s,film} = route(true)
  const performer = s.studio.activeProductions[0]!.cast.lead
  expect(() => applyActions(s,[{kind:'bookBackgroundActor',productionId:film,talentId:performer}])).toThrow()
  expect(() => applyActions(s,[{kind:'bookBackgroundActor',productionId:film,talentId:'intake-0-drama'}])).toThrow()
  const booked = book(s,film)
  expect(busyTalentIds(booked).has(extra)).toBe(true)
  const held = reload(tick(booked))
  expect(held.backgroundCalls![0]).toMatchObject({status:'cancelled', cancelReason:'shootMissed', credit:null})
  expect(busyTalentIds(held).has(extra)).toBe(false)
  expect(filmCommittedCost(held,film)).toBe(filmCommittedCost(s,film))
  expect(backgroundCastingBoard(held,film).offers.some(o => o.talentId === extra && !o.refusal)).toBe(true)
})
it('rejects a forged released title, orphaned fee, or invented principal credit on import', () => {
  const {s,film} = route()
  const completed = release(tick(book(s,film)),film)
  const copy = () => structuredClone(completed)
  const wrongTitle = copy()
  wrongTitle.backgroundCalls![0]!.credit!.filmTitle = 'Fictional film'
  expect(() => reload(wrongTitle)).toThrow(/background/i)
  const orphan = copy()
  delete orphan.backgroundCalls
  expect(() => reload(orphan)).toThrow(/background/i)
  const invalid = copy()
  invalid.backgroundCalls![0]!.talentId = invalid.studio.releasedFilms[0]!.participants!.cast.lead.talentId
  expect(() => reload(invalid)).toThrow(/background/i)
})
