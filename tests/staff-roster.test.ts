import { describe, expect, it } from 'vitest'
import { applyActions, busyTalentIds, exportSave, freelancerMarketIds, hiringMarketView, importSave, makeSave,
  migrateToLive, prospectArrivalWeeks, staffJobTitle, tick, weeklyPayroll } from '../src/core/index.js'
import { maintainStudioSets, openLotStaffPool } from '../src/core/lotStaff.js'
import { syntheticRecord } from './helpers/p14c2a-fixtures.js'
import { industryManagedStudio } from './helpers/p16-fixtures.js'

describe('studio labor market', () => {
  it('lists every available unsigned person even if the studio cannot afford the bonus', () => {
    const state = industryManagedStudio('whole-free-agent-market', {})
    const unavailable = busyTalentIds(state)
    for (const contract of state.contracts) unavailable.add(contract.talentId)
    for (const interval of state.hollywood!.employment) {
      if (interval.endedWeek === null && interval.terms.endWeekExclusive > state.market.tick) {
        unavailable.add(interval.terms.talentId)
      }
    }
    const expected = state.talent.filter(person => !unavailable.has(person.id)).map(person => person.id)
    const rows = hiringMarketView(state)
    expect(rows.map(person => person.talentId).sort()).toEqual(expected.sort())
    expect(rows).toHaveLength(new Set(rows.map(row => row.talentId)).size)
    const emptyAccount = { ...state, studio: { ...state.studio, cash: 0 } }
    expect(hiringMarketView(emptyAccount)).toEqual(rows)
    expect(() => applyActions(emptyAccount, [{ kind: 'signContract', talentId: rows[0]!.talentId, termWeeks: 52 }]))
      .toThrow(/Insufficient cash/)
  })

  it('hires tradespeople at their listed terms and preserves identity, age and payroll through Save51', () => {
    let state = industryManagedStudio('lot-staff-contract', {})
    const applicants = hiringMarketView(state).filter(row => ['Cleaner', 'Builder'].includes(row.professionLabel))
    expect(applicants.map(row => row.professionLabel)).toEqual(['Cleaner', 'Cleaner', 'Builder', 'Builder'])
    expect(openLotStaffPool(state)).toBe(state)
    for (const title of ['Cleaner', 'Builder']) {
      const row = applicants.find(candidate => candidate.professionLabel === title)!
      const person = state.talent.find(candidate => candidate.id === row.talentId)!
      const offer = row.offers[0]!
      expect(freelancerMarketIds(state)).not.toContain(person.id)
      const payroll = weeklyPayroll(state)
      const cash = state.studio.cash
      state = applyActions(state, [{ kind: 'signContract', talentId: person.id, termWeeks: offer.termWeeks }])
      expect(state.studio.cash).toBe(cash - offer.signingBonus)
      expect(weeklyPayroll(state)).toBe(payroll + offer.weeklySalary)
      expect(hiringMarketView(state).some(candidate => candidate.talentId === person.id)).toBe(false)
      expect(() => applyActions(state, [{ kind: 'signContract', talentId: person.id, termWeeks: offer.termWeeks }])).toThrow()
      state = migrateToLive(importSave(exportSave(makeSave(state)))).state
      const employee = state.talent.find(candidate => candidate.id === person.id)!
      expect(staffJobTitle(employee)).toBe(title)
      expect(employee.age).toBe(person.age)
      expect(state.contracts.find(contract => contract.talentId === person.id)).toMatchObject({
        annualSalary: offer.annualSalary, termWeeks: offer.termWeeks, signingBonus: offer.signingBonus,
      })
    }
    const followingWeek = tick(state)
    expect(followingWeek.ledger.filter(row => row.kind === 'payroll').at(-1)?.amount).toBe(-weeklyPayroll(state))
    expect(openLotStaffPool(followingWeek)).toBe(followingWeek)
  })

  it('brings each depleted trade back to two available candidates at the next annual intake', () => {
    let state = industryManagedStudio('annual-studio-trades', {})
    const sign = (talentId: string) => ({ kind: 'signContract' as const, talentId, termWeeks: 104 })
    state = applyActions(state, [sign('lot-cleaner-01'), sign('lot-cleaner-02'), sign('lot-builder-01')])
    const applicants = () => hiringMarketView(state).filter(row => ['Builder', 'Cleaner'].includes(row.professionLabel))
    while (state.market.tick < 51) state = tick(state)
    expect(applicants().map(row => row.talentId)).toEqual(['lot-builder-02'])
    state = tick(state)
    const newIds = ['lot-cleaner-03', 'lot-cleaner-04', 'lot-builder-03']
    expect(applicants().map(row => row.talentId).sort()).toEqual(['lot-builder-02', ...newIds].sort())
    for (const id of newIds) expect(prospectArrivalWeeks(state).get(id)).toBe(52)
    expect(prospectArrivalWeeks(state).has('lot-builder-01')).toBe(false)
    state = migrateToLive(importSave(exportSave(makeSave(state)))).state
    expect(openLotStaffPool(state)).toBe(state)
    expect(state.contracts.filter(c => c.talentId.startsWith('lot-'))).toHaveLength(3)
    while (state.market.tick < 104) state = tick(state)
    expect(state.talent.filter(person => person.id.startsWith('lot-'))).toHaveLength(7)
  })

  it('replaces a retired worker once, preserving the original identity and every occupied ID', () => {
    const source = industryManagedStudio('lot-staff-turnover', {})
    const original = source.talent.find(person => person.id === 'lot-builder-01')!
    const record = syntheticRecord({ personId: original.id, profession: 'craft', status: 'retired', retiredWeek: 52 })
    const afterRetirement = { ...source, careerLifecycle: {
      ...source.careerLifecycle, records: [...source.careerLifecycle.records, record],
    } }
    const next = openLotStaffPool(afterRetirement)
    expect(next.talent).toHaveLength(source.talent.length + 1)
    expect(next.talent.find(person => person.id === original.id)).toBe(original)
    const replacement = next.talent.at(-1)!
    expect(replacement.id).toBe('lot-builder-03')
    expect(staffJobTitle(replacement)).toBe('Builder')
    expect(next.talentProvenance.rows.at(-1)?.personId).toBe(replacement.id)
    expect(openLotStaffPool(next)).toBe(next)
  })

  it('applies staff upkeep to the appropriate idle standing sets only while employed', () => {
    const source = industryManagedStudio('lot-staff-work', {})
    const worn = { ...source, sets: source.sets.map((set, index) => ({ ...set, condition: index ? 24 : 68 })) }
    expect(maintainStudioSets(worn)).toBe(worn.sets)
    const candidates = hiringMarketView(worn)
    const sign = (title: string) => ({ kind: 'signContract' as const,
      talentId: candidates.find(candidate => candidate.professionLabel === title)!.talentId, termWeeks: 52 })
    const cleaned = applyActions(worn, [sign('Cleaner')])
    const cleanerWork = maintainStudioSets(cleaned)
    expect(cleanerWork[0]!.condition).toBeGreaterThan(68)
    expect(cleanerWork[1]!.condition).toBe(24)
    const both = applyActions(cleaned, [sign('Builder')])
    expect(maintainStudioSets(both)[1]!.condition).toBeGreaterThan(24)
  })
})
