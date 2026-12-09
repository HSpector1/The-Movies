import { describe, expect, it } from 'vitest'
import { applyActions, busyTalentIds, exportSave, importSave, makeSave, migrateToLive, migrateToV50,
  studioCalendar, tick, weeklyPayroll, type GameState } from '../src/core/index.js'
import { constructionBuilderOffers, activeConstructionBuilder, observedConstructionDeadline } from '../src/core/constructionBuilders.js'
import { closureDue } from '../src/core/corporateConditionLive.js'
import { closeStudio } from '../src/core/studioClosure.js'
import { withCash } from './contracts/_contractFixtures.js'
import { drainPlayer } from './helpers/p15b-live.js'
import { maintainStudioSets } from '../src/core/lotStaff.js'
import { industryManagedStudio } from './helpers/p16-fixtures.js'

const builder = 'lot-builder-01'
function studio() {
  return applyActions(industryManagedStudio('named-construction-builder', {}), [
    { kind: 'signContract', talentId: builder, termWeeks: 52 },
    { kind: 'placeFacility', placement: { blueprintId: 'development-casting-annex', origin: { gx: 0, gy: 9 } } },
    { kind: 'placeFacility', placement: { blueprintId: 'development-casting-annex', origin: { gx: 15, gy: 16 } } },
  ])
}
const assign = (state: GameState, placementId = 1) => applyActions(state, [{ kind: 'assignConstructionBuilder', placementId, talentId: builder }])
const unassign = (state: GameState) => applyActions(state, [{ kind: 'unassignConstructionBuilder', placementId: 1 }])
const recover = (state: GameState) => migrateToLive(importSave(exportSave(makeSave(state)))).state
function advance(state: GameState, weeks: number) {
  while (weeks-- > 0) state = tick(state)
  return state
}

describe('named construction Builders', () => {
  it('changes the calendar, then opens and operates the exact funded project on its revised date', () => {
    const source = studio()
    const sites = source.placement.facilities
    expect(sites).toHaveLength(2)
    expect(source.placement.builderBookings).toBeUndefined()
    const quote = constructionBuilderOffers(source, 1)[0]!
    expect(quote).toMatchObject({ talentId: builder, refusal: null, currentCompletionWeek: 13, projectedCompletionWeek: 7,
      assignedWeek: 0, throughWeekExclusive: 6, capexPaid: 780000 })
    expect(quote.weeklyWage).toBeGreaterThan(0)
    const booked = assign(source)
    expect(booked.studio.cash).toBe(source.studio.cash)
    expect(booked.ledger).toBe(source.ledger)
    expect(weeklyPayroll(booked)).toBe(weeklyPayroll(source))
    expect(busyTalentIds(booked).has(builder)).toBe(true)
    expect(() => assign(booked, 2)).toThrow(/assigned|booked/)
    expect(() => assign(booked)).toThrow(/assigned|booked/)
    expect(() => applyActions(booked, [{ kind: 'assignConstructionBuilder', placementId: 2, talentId: 'lot-cleaner-01' }])).toThrow()
    expect(studioCalendar(booked).commitments.filter(c => c.kind === 'constructionCompletion').map(c => c.week)).toEqual([7,13])
    const restored = recover(advance(booked, 3))
    const opened = advance(restored, 4)
    expect(opened.placement.facilities.map(s => s.status)).toEqual(['operational','underConstruction'])
    expect(activeConstructionBuilder(opened, 1)).toBeNull()
    expect(opened.studioHistory?.rows.some(e => e.kind === 'facilityCompleted' && e.week === 7)).toBe(true)
    const charged = tick(opened)
    expect(charged.ledger.filter(e => e.kind === 'facilityOpex').at(-1)?.week).toBe(7)
    const demolished = applyActions(charged, [{ kind: 'demolishFacility', demolition: { placementId: 1 } }])
    expect(exportSave(makeSave(recover(demolished)))).toEqual(exportSave(makeSave(demolished)))
    expect(recover(tick(demolished)).placement.facilities).toHaveLength(1)
    expect(() => migrateToV50(makeSave(demolished))).toThrow(/Builder|builder/)
    expect(advance(source, 7).placement.facilities.every(s => s.status === 'underConstruction')).toBe(true)
  })

  it('returns a Builder to repair or another site and retains only the completed acceleration after release', () => {
    const booked = assign(studio())
    const worn = { ...booked, sets: booked.sets.map(set => ({ ...set, condition: 20 })) }
    expect(maintainStudioSets(worn)).toBe(worn.sets)
    const pulled = unassign(advance(booked, 2))
    expect(pulled.placement.facilities[0]!.completesWeek).toBe(11)
    expect(maintainStudioSets({ ...pulled, sets:worn.sets })[0]!.condition).toBeGreaterThan(20)
    const rebooked = assign(pulled, 2)
    const released = applyActions(advance(rebooked,1), [{ kind: 'releaseTalent', talentId:builder }])
    expect(released.placement.facilities.map(p => p.completesWeek)).toEqual([11,12])
    expect(exportSave(makeSave(recover(released)))).toBe(exportSave(makeSave(released)))
    expect(advance(released, 8).placement.facilities.map(p => p.status)).toEqual(['operational','underConstruction'])
    const demolition = applyActions(booked, [{ kind: 'demolishFacility', demolition: { placementId: 1 } }])
    expect(constructionBuilderOffers(recover(demolition),2)[0]?.refusal).toBeNull()
  })

  it('quotes only paid weeks near contract expiry and does not run Builder payroll beyond the contract', () => {
    const signed = applyActions(industryManagedStudio('construction-expiring-builder', {}), [
      { kind: 'signContract', talentId: builder, termWeeks: 52 },
    ])
    const lateSite = applyActions(advance(signed, 50), [{ kind: 'startDevelopmentCastingAnnex' }])
    const offer = constructionBuilderOffers(lateSite, 1)[0]!
    expect(offer).toMatchObject({ throughWeekExclusive: 52, projectedCompletionWeek: 61, currentCompletionWeek: 63 })
    const booked = assign(lateSite)
    const expired = advance(booked, 2)
    expect(activeConstructionBuilder(expired, 1)).toBeNull()
    expect(expired.contracts.some(c => c.talentId === builder)).toBe(false)
    expect(recover(expired).placement.facilities[0]?.completesWeek).toBe(61)
    expect(advance(expired, 9).placement.facilities[0]?.status).toBe('operational')
  })

  it('ends future Builder work when the studio actually closes and its employment authority releases everyone', () => {
    // Keep the real insolvency decision deferred as in the browser. Use a balanced test funding entry to
    // put one still-building site on that boundary, then let the actual closure producer settle it.
    const initial = industryManagedStudio('construction-owner-closure', {})
    const owner = initial.hollywood!.playerStudioId
    let pending = drainPlayer(initial, initial.studio.cash + 1)
    for (let i = 0; i < 80 && !closureDue(pending, owner); i++) pending = tick(pending, { deferPlayerClosure: true })
    expect(closureDue(pending, owner)).toBe(true)
    const funded = withCash(pending, 3000000)
    const site = applyActions(funded, [
      { kind: 'signContract', talentId: builder, termWeeks: 52 }, { kind: 'startDevelopmentCastingAnnex' },
    ])
    const booked = assign(site)
    const insolvent = drainPlayer(booked, Math.ceil(booked.studio.cash) + 1)
    const due = tick(insolvent, { deferPlayerClosure: true })
    const event = due.corporateCondition.events.find(e => e.studioId === owner && e.to === 'closed')!
    const closed = closeStudio(due, owner, event.eventId)
    expect(closed.placement.builderBookings?.[0]?.endedWeek).toBe(due.market.tick)
    expect(closed.placement.facilities[0]!.completesWeek).toBe(site.placement.facilities[0]!.completesWeek - 1)
    expect(closed.contracts).toHaveLength(0)
    expect(recover(closed).placement).toEqual(closed.placement)
  })

  it('can validate a captured facility schedule across assignments without rewriting old observations', () => {
    const source = studio()
    const assigned = assign(advance(source, 1))
    const returned = unassign(advance(assigned, 2))
    const rebooked = assign(advance(returned, 1))
    const check = (week: number, previouslyObserved: number) => observedConstructionDeadline(rebooked.placement, 1, week, previouslyObserved, 8)
    expect(check(0, 13)).toBe(true)
    expect(check(2, 7)).toBe(true)
    expect(check(3, 11)).toBe(true)
    expect(check(4, 8)).toBe(true)
    expect(check(0, 8)).toBe(false)
    expect(check(2, 11)).toBe(false)
    expect(check(5, 11)).toBe(false)
  })

  it('rejects forged time, labor conflicts, historical false bookings and deadline edits at the import boundary', () => {
    const booked = assign(studio())
    const save = makeSave(booked)
    const data = () => JSON.parse(exportSave(save))
    for (const tamper of [
      (raw: typeof booked) => { raw.placement.builderBookings![0]!.throughWeekExclusive = 12 },
      (raw: typeof booked) => { raw.placement.builderBookings![0]!.talentId = 'lot-builder-02' },
      (raw: typeof booked) => { raw.placement.builderBookings!.push({...raw.placement.builderBookings![0]!}) },
      (raw: typeof booked) => { raw.placement.facilities[0]!.completesWeek += 1 },
    ]) {
      const altered = data()
      tamper(altered.state)
      expect(() => importSave(JSON.stringify(altered))).toThrow()
    }
  })
})
