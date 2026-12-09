import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { applyActions, exportCurrentState, importSave, makeSave, migrateToLive, migrateToV50, queryPlacement, tick, type GameState } from '../src/core/index.js'
import { landOffers } from '../src/core/landMarket.js'
import { propertyOf } from '../src/core/lot.js'
import { lotFootpathRects, lotRoadworkQuote, lotWorksiteAccess, type LotRouteDraft } from '../src/core/lotRoadwork.js'
import { studioPlacementView } from '../src/core/placement.js'
import { foundedBareLot } from './helpers/lot-roadwork.js'

function request(surface: LotRouteDraft['surface'], startX: number, startY: number, endX = startX, endY = startY): LotRouteDraft {
  return { surface, from: { gx: startX, gy: startY }, to: { gx: endX, gy: endY } }
}
function build(state: GameState, draft: LotRouteDraft) {
  const reviewed = lotRoadworkQuote(state, draft)
  expect(reviewed.refusal).toBeNull()
  return applyActions(state, [{ kind: 'editLotRoute', ...draft, expectedCost: reviewed.cost }])
}
function recover(state: GameState) { return migrateToLive(importSave(exportCurrentState(state))).state }
function buy(state: GameState, label: string) {
  const offer = landOffers(state).find(offer => offer.label === label)!
  expect(offer.canBuy).toBe(true)
  return applyActions(state, [{ kind: 'purchaseLandParcel', parcelId: offer.parcelId, expectedPrice: offer.price }])
}
function existingStudio() {
  const save = readFileSync(new URL('../ui/e2e/world-first-scenery-load-in-v1/week-30-nights-of-watchtower-stage-7-ready.save.json', import.meta.url), 'utf8')
  return migrateToLive(importSave(save)).state
}
describe('player-built lot roads and paths', () => {
  it('pays once for a working detour, keeps the gate and follows the new route after saving', () => {
    const start = foundedBareLot()
    const detour = request('road', 20, 21, 20, 23), removal = request('clear', 21, 22, 23, 22)
    const path = request('path', 19, 23, 15, 23)
    const original = lotWorksiteAccess(start).find(site => site.id === 'admin')!
    expect(original.route).toContainEqual({ gx: 21, gy: 22 })
    expect(lotRoadworkQuote(start, removal).refusal).toMatch(/detour/i)
    expect(lotRoadworkQuote(start, detour)).toMatchObject({ cost: 3000, refusal: null, cashAfter: start.studio.cash - 3000 })
    expect(() => applyActions(start, [{ kind: 'editLotRoute', ...detour, expectedCost: 2999 }])).toThrow(/cost changed/)
    const paved = build(start, detour)
    expect(lotRoadworkQuote(paved, detour).refusal).toMatch(/no surface changes/i)
    expect(() => applyActions(paved, [{ kind: 'editLotRoute', ...detour, expectedCost: 3000 }])).toThrow()
    expect(lotRoadworkQuote(paved, removal)).toMatchObject({ cost: 300, accessChanges: expect.arrayContaining([{ id: 'admin', label: 'Administration', before: 16, after: 16 }]) })
    const finished = recover(build(build(paved, removal), path))
    const updated = lotWorksiteAccess(finished).find(site => site.id === 'admin')!
    expect(updated.route).not.toEqual(original.route)
    expect(updated.route).not.toContainEqual({ gx: 21, gy: 22 })
    expect(updated.route?.some(cell => lotFootpathRects(finished).some(rect => cell.gy === rect.y0 && cell.gx >= rect.x0 && cell.gx <= rect.x1))).toBe(true)
    expect(lotFootpathRects(finished)).toEqual([{ x0: 15, y0: 23, x1: 19, y1: 23 }])
    expect(finished.property.structures).toEqual(start.property.structures)
    expect(finished.studio.cash).toBe(start.studio.cash - 4550)
    expect(finished.ledger.filter(row => row.kind === 'lotRoadwork').map(row => row.amount)).toEqual([-3000, -300, -1250])
    expect(() => migrateToV50(makeSave(finished))).toThrow(/roadwork/)
  })
  it('admits a real facility only when vehicles reach its parcel and protects the completed site', () => {
    const start = existingStudio()
    const connection = request('road', 10, 21, 14, 21), footpath = request('path', 21, 6), road = request('road', 21, 6)
    const placement = { blueprintId: 'research-laboratory', origin: { gx: 24, gy: 2 } }
    expect(lotRoadworkQuote(start, connection)).toMatchObject({ cost: 2000, changedCells: [{ gx: 11, gy: 21 }, { gx: 12, gy: 21 }] })
    const connected = build(start, connection)
    const walking = build(connected, footpath)
    expect(lotWorksiteAccess(walking).find(site => site.id === 'stage-a')?.route).not.toBeNull()
    expect(queryPlacement(walking, placement).rejections).toContain('noRoadAccess')
    expect(studioPlacementView(walking).parcels.find(parcel => parcel.id === 'north-back-lot')?.roadFrontage).toBe(false)
    const serving = build(walking, road)
    expect(queryPlacement(serving, placement)).toMatchObject({ ok: true, parcelId: 'north-back-lot' })
    let built = recover(applyActions(serving, [{ kind: 'placeFacility', placement }]))
    const lab = built.placement.facilities.find(site => site.blueprintId === placement.blueprintId)!
    expect(lotRoadworkQuote(built, request('road', 24, 2)).refusal).toMatch(/building|construction site/i)
    expect(lotRoadworkQuote(built, request('clear', 21, 6)).refusal).toMatch(/access|frontage/i)
    expect(lotWorksiteAccess(built).find(site => site.id === lab.facilityId)).toMatchObject({ label: 'Research Laboratory', route: expect.any(Array) })
    while (built.market.tick < lab.completesWeek) built = tick(built)
    const ready = recover(built)
    expect(ready.placement.facilities.find(site => site.id === lab.id)?.status).toBe('operational')
    const expanded = recover(buy(ready, 'East Yard'))
    expect(landOffers(expanded).find(site => site.label === 'Outer East Yard')?.canBuy).toBe(true)
    expect(propertyOf(expanded).roads).toContainEqual(expect.objectContaining({ y0: 6, x0: 21, x1: 21 }))
    expect(expanded.lotRoadwork).toEqual(serving.lotRoadwork)
  })
  it('keeps owned boundaries and rejects protected ground, diagonal and unsafe coordinates and unaffordable work', () => {
    const start = foundedBareLot(), quote = (draft: LotRouteDraft) => lotRoadworkQuote(start, draft)
    const detour = request('road', 20, 21, 20, 23)
    for (const invalid of [request('road', 0.5, 0), request('road', -1, 4, 1, 4), request('road', 1, 1, Number.MAX_SAFE_INTEGER, 1), request('path', 4, 6, 5, 7)]) {
      expect(quote(invalid)).toMatchObject({ cost: 0, cells: [], changedCells: [], cashAfter: start.studio.cash, refusal: expect.any(String) })
    }
    expect(quote(request('path', 0, 0)).refusal).toMatch(/join|reserved|building/i)
    const poor = { ...start, studio: { ...start.studio, cash: 125 } }
    expect(lotRoadworkQuote(poor, detour)).toMatchObject({ cost: 3000, cashAfter: -2875, refusal: expect.stringMatching(/cash/i) })
    const expanded = recover(buy(buy(build(start, detour), 'East Yard'), 'South Backlot'))
    const east = landOffers(expanded).find(offer => offer.label === 'East Yard')!
    const south = landOffers(expanded).find(offer => offer.label === 'South Backlot')!
    const corner = request('road', east.rect.x0, south.rect.y0 - 1, east.rect.x0, south.rect.y0 + 1)
    expect(lotRoadworkQuote(expanded, corner).refusal).toMatch(/does not own/)
    const historic = existingStudio()
    expect(lotRoadworkQuote(historic, request('path', 21, 16)).refusal).toMatch(/protected|building/)
    expect(lotRoadworkQuote(historic, request('road', 7, 15)).refusal).toMatch(/reserved|building/)
  })
  it('retains a custom survey and rejects missing, falsified or disconnected paid edits', () => {
    const start = foundedBareLot()
    const custom = { ...start, property: { ...start.property, bounds: { ...start.property.bounds, width: start.property.bounds.width + 1 } } }
    const edited = build(recover(custom), request('road', 20, 21, 20, 23))
    expect(recover(edited).property).toEqual(custom.property)
    expect(landOffers(edited).every(site => !site.canBuy)).toBe(true)
    const forged = structuredClone(edited)
    forged.lotRoadwork![0]!.from = { gx: 0, gy: 0 }
    forged.lotRoadwork![0]!.to = { gx: 2, gy: 0 }
    forged.ledger.at(-1)!.note = 'Lot road #1 (0,0) to (2,0)'
    expect(() => recover(forged)).toThrow(/network|occupied|protected|gate/)
    expect(() => recover({ ...edited, ledger: edited.ledger.slice(0, -1) })).toThrow(/charge/)
    const mispriced = structuredClone(edited)
    mispriced.ledger.at(-1)!.amount += 1
    expect(() => recover(mispriced)).toThrow(/amount|receipt/)
    const missing = structuredClone(edited)
    delete missing.lotRoadwork
    expect(() => recover(missing)).toThrow(/without its route/)
  })
})
