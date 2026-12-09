import { canAfford } from './employment.js'
import { BARE_LOT_PROPERTY, INITIAL_PROPERTY } from './lot.js'
import { placementRegimeReady } from './placement.js'
import { closedWeekOf } from './operatingState.js'
import type { GameState, LotParcel, LotRect, PropertyState } from './types.js'

export type LandOffer = {
  parcelId: string
  label: string
  price: number
  rect: LotRect
  width: number
  depth: number
  buildableCells: number
  boundsAfter: PropertyState['bounds']
  owned: boolean
  canBuy: boolean
  reason: string | null
}

type Tract = { parcelId: string; label: string; price: number; rect: LotRect; road: LotRect; prerequisite?: string }

function survey(property: PropertyState) {
  const bare = property.parcels.some((parcel) => parcel.id === 'north-yard')
  const base = bare ? BARE_LOT_PROPERTY : INITIAL_PROPERTY
  const { width, depth } = base.bounds
  const avenue = base.roads[1]!
  const boulevard = base.roads[0]!
  const eastTract = (offset: number): LotRect => ({
    x0: width + offset, x1: width + offset + 11, y0: avenue.y1 + 1, y1: avenue.y1 + 8,
  })
  const tracts: Tract[] = [
    { parcelId: 'land-east-yard', label: 'East Yard', price: 240_000, rect: eastTract(0),
      road: { ...avenue, x0: avenue.x1 + 1, x1: width + 11 } },
    { parcelId: 'land-south-backlot', label: 'South Backlot', price: 300_000,
      rect: { x0: boulevard.x1 + 1, x1: boulevard.x1 + 12, y0: depth, y1: depth + 9 },
      road: { ...boulevard, y0: depth, y1: depth + 9 } },
    { parcelId: 'land-outer-east-yard', label: 'Outer East Yard', price: 288_000, rect: eastTract(12),
      road: { ...avenue, x0: width + 12, x1: width + 23 }, prerequisite: 'land-east-yard' },
  ]
  return { base, tracts }
}

function boundsAfter(property: PropertyState, tract: Tract) {
  return { width: Math.max(property.bounds.width, tract.rect.x1 + 1),
    depth: Math.max(property.bounds.depth, tract.rect.y1 + 1) }
}

function addTract(property: PropertyState, tract: Tract): PropertyState {
  const parcel: LotParcel = { id: tract.parcelId, label: tract.label, rect: { ...tract.rect }, terrain: 'buildable', ownedFromStart: false }
  return { ...property, bounds: boundsAfter(property, tract), roads: [...property.roads, { ...tract.road }],
    parcels: [...property.parcels, parcel] }
}

function sameRect(a: LotRect, b: LotRect): boolean {
  return a.x0 === b.x0 && a.y0 === b.y0 && a.x1 === b.x1 && a.y1 === b.y1
}

// A saved custom map can still be played. The three authored surveys apply only to the two
// mapped street networks, so an offer can never shrink an existing map or sell occupied ground.
function matchesSurvey(property: PropertyState, surveyed: PropertyState): boolean {
  return property.bounds.width === surveyed.bounds.width && property.bounds.depth === surveyed.bounds.depth &&
    property.roads.length === surveyed.roads.length && surveyed.roads.every((road, i) => sameRect(road, property.roads[i]!)) &&
    property.parcels.length === surveyed.parcels.length && surveyed.parcels.every((parcel, i) => {
      const actual = property.parcels[i]!
      return actual.id === parcel.id && actual.terrain === parcel.terrain && actual.ownedFromStart === parcel.ownedFromStart &&
        sameRect(actual.rect, parcel.rect) && (actual.ownedFromStart || actual.label === parcel.label)
    })
}

function ledgerSite(tract: Tract): string { return `Purchased ${tract.label} [${tract.parcelId}]` }

function replaySurvey(state: Pick<GameState, 'property' | 'ledger' | 'market'>) {
  const { base, tracts } = survey(state.property)
  let expected = base
  const bought = new Set<string>()
  for (const row of state.ledger) {
    if (row.kind !== 'landPurchase') continue
    const tract = tracts.find((site) => ledgerSite(site) === row.note)
    if (!tract || row.amount !== -tract.price || row.week > state.market.tick || bought.has(tract.parcelId) ||
      (tract.prerequisite && !bought.has(tract.prerequisite))) throw new Error('Land purchase receipt does not match a unique available survey at its listed price.')
    expected = addTract(expected, tract)
    bought.add(tract.parcelId)
  }
  return { tracts, bought, expected }
}

export function validateLandPurchases(state: GameState): void {
  // Historic map authors could choose any parcel ID. A from-start parcel with a
  // colliding name remains theirs and can never be claimed as a new land purchase.
  if (!state.ledger.some((row) => row.kind === 'landPurchase')) {
    const unproven = state.property.parcels.find((parcel) => !parcel.ownedFromStart)
    if (unproven) throw new Error(unproven.id + '.ownedFromStart must be true without land purchase receipts.')
    return
  }
  const { expected } = replaySurvey(state)
  if (!matchesSurvey(state.property, expected)) throw new Error('Purchased land, connected roads and property bounds must match their land purchase receipts.')
}

/** Ground inside the original perimeter plus only the purchased sites and their roads. */
export function ownedLandRects(state: GameState): LotRect[] {
  const { tracts, bought } = replaySurvey(state)
  const bounds = bought.size === 0 ? state.property.bounds : survey(state.property).base.bounds
  const original = { x0: 0, y0: 0, x1: bounds.width - 1, y1: bounds.depth - 1 }
  return [original, ...tracts.filter((tract) => bought.has(tract.parcelId))
    .flatMap((tract) => [{ ...tract.rect }, { ...tract.road }])]
}

export function landOffers(state: GameState): LandOffer[] {
  const { tracts, bought, expected } = replaySurvey(state)
  const mapped = matchesSurvey(state.property, expected)
  const closed = state.hollywood !== null && closedWeekOf(state).has(state.hollywood.playerStudioId)
  return tracts.map((tract) => {
    const owned = bought.has(tract.parcelId)
    const funds = canAfford(state, tract.price)
    const reason = owned ? 'Already owned.' : !mapped ? 'This property has no matching land survey.'
      : closed || !placementRegimeReady(state) ? 'An operating, founded studio with managed construction is required.'
      : tract.prerequisite && !bought.has(tract.prerequisite) ? 'Buy East Yard first to connect its road.'
      : !funds.ok ? funds.reason : null
    const { x0, x1, y0, y1 } = tract.rect
    const width = x1 - x0 + 1
    const depth = y1 - y0 + 1
    return { parcelId: tract.parcelId, label: tract.label, price: tract.price, rect: { ...tract.rect }, width, depth,
      buildableCells: width * depth, boundsAfter: boundsAfter(state.property, tract), owned, canBuy: reason === null, reason }
  })
}

export function purchaseLandParcel(state: GameState, parcelId: string, expectedPrice: number): GameState {
  const offer = landOffers(state).find((site) => site.parcelId === parcelId)
  if (!offer) throw new Error('Unknown land survey.')
  if (!offer.canBuy) throw new Error(offer.reason!)
  if (offer.price !== expectedPrice) throw new Error('The reviewed land price has changed. Review the current survey.')
  const tract = survey(state.property).tracts.find((site) => site.parcelId === parcelId)!
  return { ...state, studio: { ...state.studio, cash: state.studio.cash - tract.price }, property: addTract(state.property, tract),
    ledger: [...state.ledger, { kind: 'landPurchase', week: state.market.tick, amount: -tract.price, note: ledgerSite(tract) }] }
}

/** The survey underneath player circulation. Retain a custom enclosed lot and never promote it to a saleable tract. */
export function roadworkSurvey(state:GameState) {
  const {tracts,bought,expected}=replaySurvey(state)
  const original=bought.size ? survey(state.property).base : state.property
  return {original,tracts: matchesSurvey(state.property,expected)
    ? tracts.map(tract=>({...tract,receiptNote:ledgerSite(tract)})) : []}
}
