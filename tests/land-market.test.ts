import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { applyActions, beginFounding, contractOffer, exportSave, FOUNDING_MINIMUMS, generateWorld, importSave,
  makeSave, migrateToLive, migrateToV50, queryPlacement, tick, type GameState } from '../src/core/index.js'
import { landOffers, ownedLandRects } from '../src/core/landMarket.js'
import { industryManagedStudio } from './helpers/p16-fixtures.js'

function studio(regime: 'endowed' | 'bare-lot') {
  if (regime === 'endowed') return industryManagedStudio('expanded-land', {})
  let game = beginFounding(generateWorld('expanded-bare-land', { regime }))
  for (const role of ['actor', 'director', 'writer', 'craft'] as const) {
    const people = game.talent.filter(person => game.founding!.applicantIds.includes(person.id) && person.role === role)
      .sort((a,b) => contractOffer(game, a.id, 104).annualSalary - contractOffer(game,b.id,104).annualSalary)
    for (const person of people.slice(0, FOUNDING_MINIMUMS[role])) {
      game = applyActions(game,[{ kind:'signContract', talentId: person.id, termWeeks:104 }])
    }
  }
  return applyActions(game, [{ kind: 'foundStudio' }, { kind: 'activateStudioOperations' },
    { kind: 'activateScriptDevelopment' }, { kind: 'activateCastingSessions' }])
}
const buy = (state: GameState, id: string, price?: number) => applyActions(state, [{kind:'purchaseLandParcel', parcelId:id,
  expectedPrice:price ?? landOffers(state).find(offer => offer.parcelId === id)!.price }])
const recover = (state: GameState) => migrateToLive(importSave(exportSave(makeSave(state)))).state

describe.each(['endowed','bare-lot'] as const)('%s land market', regime => {
  it('adds only the surveyed ground and roads, accepts either early site, and preserves cash and geometry through reload', () => {
    const start = studio(regime)
    const [east, south, outer] = landOffers(start)
    expect([east!.canBuy,south!.canBuy,outer!.canBuy]).toEqual([true,true,false])
    const site = (gx:number,gy:number) => ({blueprintId:'research-laboratory', origin:{gx,gy}})
    expect(queryPlacement(start, site(east!.rect.x0,east!.rect.y0)).ok).toBe(false)
    expect(() => buy(start,outer!.parcelId)).toThrow(/East Yard first/)
    const southern = recover(buy(start,south!.parcelId))
    expect(southern.property.bounds.width).toBe(start.property.bounds.width)
    const full = recover(buy(buy(southern,east!.parcelId),outer!.parcelId))
    expect(full.property.bounds).toEqual({width:start.property.bounds.width+24, depth:start.property.bounds.depth+10})
    expect(ownedLandRects(full)).toHaveLength(7)
    expect(ownedLandRects(full).some(rect => rect.x0 <= outer!.rect.x0 && rect.x1 >= outer!.rect.x0 &&
      rect.y0 <= south!.rect.y0 && rect.y1 >= south!.rect.y0)).toBe(false)
    expect(full.studio.cash).toBe(start.studio.cash-east!.price-south!.price-outer!.price)
    expect(full.property.structures).toEqual(start.property.structures)
    expect(full.property.parcels.slice(0,start.property.parcels.length)).toEqual(start.property.parcels)
    expect(landOffers(full).every(offer => offer.owned && !offer.canBuy)).toBe(true)
    expect(queryPlacement(full,site(outer!.rect.x0, south!.rect.y0)).cellLegality[0]?.rejection).toBe('notOwned')
    expect(queryPlacement(full,site(outer!.rect.x0,outer!.rect.y0)).parcelId).toBe(outer!.parcelId)
    expect(() => buy(full,south!.parcelId)).toThrow(/owned/)
    expect(() => migrateToV50(makeSave(full))).toThrow(/purchased land/)
  })
})

it('builds a laboratory on purchased ground with a paid Builder and retains it at the expanded address', () => {
  let state = studio('endowed')
  const east = landOffers(state)[0]!
  const origin = {gx:east.rect.x0,gy:east.rect.y0}
  state = buy(state,east.parcelId)
  const request = {blueprintId:'research-laboratory', origin}
  expect(queryPlacement(state, request).ok).toBe(true)
  state = applyActions(state,[{kind:'signContract',talentId:'lot-builder-01',termWeeks:52},
    {kind:'placeFacility',placement:request},{kind:'assignConstructionBuilder',placementId:1,talentId:'lot-builder-01'}])
  const due = state.placement.facilities[0]!.completesWeek
  while (state.market.tick < due) state = tick(state)
  const opened = recover(state)
  expect(opened.placement.facilities[0]).toMatchObject({blueprintId:'research-laboratory',origin,parcelId:east.parcelId,status:'operational'})
  expect(opened.ledger.filter(row => row.kind === 'landPurchase')).toHaveLength(1)
})

it('refuses insufficient cash, stale quotes and falsified receipts or geometry', () => {
  const start=studio('endowed')
  const east=landOffers(start)[0]!
  expect(() => buy({...start,studio:{...start.studio,cash:east.price-1}},east.parcelId)).toThrow(/Insufficient cash/)
  expect(() => buy(start,east.parcelId,east.price+1)).toThrow(/reviewed land price/)
  const purchased=buy(start,east.parcelId)
  const errors = [
    {...purchased,ledger:start.ledger,studio:start.studio},
    {...purchased,property:{...purchased.property,roads:start.property.roads}},
    {...purchased,property:{...purchased.property,parcels:purchased.property.parcels.map(p => p.id === east.parcelId ? {...p,ownedFromStart:true} : p)}},
  ]
  for (const forged of errors) expect(() => recover(forged)).toThrow(/land purchase receipts/i)
})


it('buys land after opening a genuine V13 player campaign with its existing placements, cash and road network', () => {
  const old = readFileSync(new URL('../ui/e2e/world-first-scenery-load-in-v1/week-30-nights-of-watchtower-stage-7-ready.save.json', import.meta.url), 'utf8')
  const start = migrateToLive(importSave(old)).state
  const east = landOffers(start)[0]!
  expect(start.market.tick).toBe(30)
  expect(east.canBuy).toBe(true)
  const expanded = recover(buy(start, east.parcelId))
  expect(expanded.studio.cash).toBe(start.studio.cash - east.price)
  expect(expanded.placement.facilities).toEqual(start.placement.facilities)
  expect(expanded.ledger.at(-1)).toMatchObject({kind:'landPurchase', week:30, amount:-east.price})
})
