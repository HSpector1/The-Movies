import { trailerEngagements } from './starTrailers.js'
import { connectedVehicleRoads, hasVehicleFrontage } from './lotAccess.js'
import { effectiveRoutes } from './lotRouteGrid.js'
import { hasOperationalFacilityInstallation } from './facilityEffects.js'
import { activeConstructionBuilder, bookedCompletionWeek, unassignConstructionBuilder, validateConstructionBuilderBookings } from './constructionBuilders.js'
import type { CarriedProductionAuthority } from './continuedScripts.js'
import type { RetirementWritingAuthority } from './retirementWriting.js'
import { liveRetirementWritingAuthority, type LiveWritingContext } from './liveRetirementWriting.js'
// ── Placement Core V12 (+ C1-M1a property state) ─────────────────────────────
// The single construction authority. One parcel map, one TUNING blueprint
// catalog, one pure legality query, one commit that re-runs that query before it
// charges anything, one weekly completion pass, and one weekly operating charge.
// This module is pure: no RNG, no wall clock, no I/O, no caller-owned mutation,
// and it consumes ZERO bytes of `state.rngState`.
//
// C1-M1a: LEGALITY CONSULTS STATE, NEVER CONSTANTS. Every geometry question here
// is asked of `state.property` — the bounds, roads, parcels, and structures the
// GameState carries — not of the module constants in `lot.ts`. A property with an
// extra parcel and wider bounds is answered correctly by this same code, which is
// what stops today's 28×26 lot from being permanent architecture.
//
// OCCUPANCY INCLUDES STRUCTURES (C1-M1a). The occupancy index a query consults is
// placed facilities UNION the property's authored structures, so nothing can ever
// be built on top of the Gate or a soundstage — a guarantee V12 got for free from
// the parcel map happening not to overlap them, and which is now enforced.
//
// One rule deliberately does NOT see structures: the CLEARANCE RING. It is a
// separation rule BETWEEN PLACEMENTS ("other placed facilities may not sit inside
// it"), which is exactly what its invariant asserts. Extending it to the authored
// bodies would newly reject 311 origins — 21 of them with fully buildable
// footprints — and this milestone is behavior-neutral by contract, so the
// authored bodies are grandfathered out of it exactly as founding placements are
// grandfathered out of move/demolish until the C2 Flip. The cell-occupancy rule
// and the severance walk both DO see structures, and both were verified neutral
// on the initial property before the change landed.
//
// THE RUNNER INVARIANT (CODE-MINING-LEDGER Entry 2, clean-room): `commitPlacement`
// calls `queryPlacement` itself and aborts on any rejection. There is exactly one
// implementation of legality and exactly one source of the charged cost — a caller
// (or a UI) can never supply either. A rejected commit returns the SAME state
// object by reference, so a refused build is provably byte-neutral.
//
// EVALUATE EVERY CELL (Entry 3): the query never fails fast. Every footprint cell
// gets its own verdict so a preview can paint green/red per cell, and `rejections`
// is the ordered set of every rule that failed. `primary` is the first rule in the
// binding order, which is why insufficient funds — always last — can never mask a
// domain failure.
//
// GHOSTS ARE REJECTED (Entry 2's cautionary tale): nothing here inserts a preview
// into simulation state. A preview is a pure query the UI runs per cursor move.
//
// ── MOVE & DEMOLISH V1 (C1-M3a) ──────────────────────────────────────────────
//
// Two destructive verbs, both FAIL-CLOSED: if the engine cannot PROVE a facility
// is idle, it refuses. There is no override, because the failure mode of getting
// this wrong is a dangling reservation — and a dangling facilityId does not
// degrade, it THROWS, out of `studioCalendar` and `scriptCapacityView`, taking a
// whole screen down with it.
//
// THE ENGAGEMENT SOURCES. `facilityEngagements` is the one predicate, and this is
// the exhaustive list of persisted holders of a `StudioFacility.id` it walks.
// Anything added to this engine that can hold a facility MUST be added here:
//
//   1. state.operations.workflows[].reservations[].facilityId
//      Production phase reservations. OPEN-ENDED — there is no dueWeek, and a
//      production blocked on capacity keeps its reservation indefinitely rather
//      than releasing it. Any reservation present is live.
//   2. state.operations.workflows[].shootingTask.soundstageFacilityId
//      A denormalized SECOND copy of the soundstage id, tied to (1) by an
//      operations invariant. Walked independently anyway: a guard that trusted
//      the invariant would leave this field dangling the day the two diverge.
//   3. state.scriptDevelopment.projects[].reservation.facilityId
//      A screenplay drafting or rewriting. One week; released by the tick's
//      script-completion step. Tested on the RESERVATION, not the status, so a
//      malformed state fails closed.
//   4. state.castingSessions.sessions[].reservation.facilityId
//      An audition session. One week; released by the tick's casting step. Same
//      reservation-not-status rule.
//   5. state.construction.projects[].facilityId
//      The retired V11 construction root. Provably empty under V12 and later, and
//      walked anyway so a migrated or forged save cannot slip past.
//
// NOT engagements, deliberately: `state.operations.facilities` (the registry the
// facility is being REMOVED from), and the placement's own record. An
// underConstruction site holds no engagement by definition — it has no capacity
// and nothing can reserve it — but it still goes through the identical check
// rather than being special-cased past it.
//
// WHAT IS EXCLUDED FROM BOTH VERBS: the placement standing on the legacy
// `expansion` parcel. That is the accepted Development & Casting Annex contract,
// whose retained read model, action, and V11 identities are load-bearing across
// the whole product; letting V1 move or delete it would put every one of those
// surfaces in an undefined state for no gameplay gain. Founding STRUCTURES are
// excluded by construction — both verbs take a placementId, and a structure is
// property with no placement record at all — and that is asserted rather than
// assumed.
//
// AND THE OTHER HALF OF THAT CONTRACT (C1-M8): nothing else may STAND there
// either. Excluding the Annex's ground from both verbs only froze what was
// already on it; the ground itself accepted any building the player carried or
// built onto it, and the world then refused to show what the engine had accepted.
// `RESERVED_PARCEL_BLUEPRINTS` states the rule where legality is decided, and the
// standing invariant it restores is: A PLACEMENT THE ENGINE ACCEPTS MUST COMPOSE
// A BODY — no ground may accept a building it will not show.
//
// CAPITAL IS STRICTLY LOSSY. A demolition refunds a fraction of the ORIGINAL
// capex, never more, so build-then-demolish always nets negative and there is no
// cycle a player can farm. The bound is enforced as an invariant, not a habit.

import { canAfford, economyEngaged, type Affordability } from './employment.js'
import { fnv1a64 } from './math.js'
import { supersedingOperationalBlueprintId } from './facilityEffects.js'
import { occupiedResourceSlots, resourceClaimsOf } from './occupancy.js'
import {
  annexCanonicalProductionIdCollision,
  assertStudioConstructionInvariants,
} from './construction.js'
import { persistedProductionIds } from './productionIdentity.js'
import {
  blueprintInstanceCount,
  evaluateBlueprintRequirements,
  blueprintAtInstanceLimitFor,
  blueprintNeededNow,
  effectiveBlueprintMaxInstances,
} from './blueprintRequirements.js'
import {
  LEGACY_EXPANSION_PARCEL_ID,
  cellKey,
  isOnLot,
  parcelAt,
  parcelById,
  parcelHasRoadFrontage,
  placementWouldSeverLot,
  propertyOf,
  propertyStructureCellKeys,
  structureCells,
} from './lot.js'
import {
  DEVELOPMENT_CASTING_ANNEX_BLUEPRINT,
  FACILITY_BLUEPRINTS,
  FACILITY_INSTALLATION_BLUEPRINTS,
  FACILITY_DEMOLITION_LEDGER_NOTE,
  FACILITY_DEMOLITION_REFUND_FRACTION,
  FACILITY_MOVE_COST,
  FACILITY_OPEX_LEDGER_NOTE,
  TUNING,
  isRestorationBlueprint,
} from './tuning.js'
import type {
  CreativeRole,
  FacilityBlueprint,
  GameState,
  LedgerEntry,
  LotCell,
  LotParcel,
  LotRect,
  PlacedFacility,
  PlacementCellVerdict,
  PlacementQuote,
  PlacementRejection,
  ProductionWorkflow,
  PlacementRequest,
  PlacementQueryOptions,
  PlacementMutationRefusal,
  FacilityMoveRequest,
  FacilityDemolitionRequest,
  PropertyState,
  FacilityEngagement,
  UnmetRequirement,
  StudioFacility,
  StudioOperations,
  StudioPlacement,
} from './types.js'
import { INITIAL_STUDIO_FACILITIES, foundingFacilitiesOf } from './operations.js'
import {
  conversionIncrementCharges,
  conversionIncrementChargedAtWeek,
  conversionQuote,
  conversionStandardOf,
  conversionTargetFacilityIds,
  isOfficeConversionBlueprint,
  offlineFacilityIds,
  placementOffline,
  standardRank,
} from './officeConversion.js'

/** The binding legality order. `primary` is the first entry present. */
export const PLACEMENT_REJECTION_ORDER: readonly PlacementRejection[] = [
  'unknownBlueprint',
  'offLot',
  'notOwned',
  'terrainUnbuildable',
  // C1-M8. A reservation is a permanent fact about the GROUND — true before
  // anything stands there and after it comes down — so it ranks with terrain and
  // above `occupied`, which is only ever true of one particular week.
  'groundReserved',
  'occupied',
  'clearanceRing',
  'noRoadAccess',
  'seversLot',
  // C1-M2. Both are studio-scope facts rather than site-scope ones, so they rank
  // below every geometry rule: when the cell under the cursor is also illegal,
  // "you cannot build HERE" is the more useful answer. Both outrank money under
  // the standing law that a domain failure never hides behind affordability.
  'requirementsUnmet',
  'instanceLimit',
  'insufficientFunds',
]

/**
 * GROUND HELD FOR AN AUTHORED CONTRACT (C1-M8) — parcel id → the ONE blueprint
 * that may be built on it.
 *
 * THE LAW IT ENFORCES: a placement the engine ACCEPTS must compose a body. No
 * ground may accept a building it will not show.
 *
 * The legacy `expansion` parcel is the Development & Casting Annex's own ground:
 * the retained V11 contract, its read model, its identities and its world place
 * all assume that a placement standing there IS the Annex (M1b: one owner per
 * ground). Everything downstream is built on that assumption — the composed world
 * DROPS any placement on this parcel because the `expansion` place already paints
 * that ground's lifecycle, and both destructive verbs refuse anything standing
 * there because the Annex contract is frozen until the C2 Flip.
 *
 * Until this milestone the assumption was enforced NOWHERE. A generic building
 * moved (or, at engine level, built) onto this parcel was accepted, and then had
 * no body, no verbs, no demolition and no way back, billed opex forever, and left
 * the Annex contract permanently unstartable — with no error anywhere. The rule is
 * now stated where legality is decided, so the assumption is a guarantee again.
 *
 * TWO THINGS ARE REFUSED, and both follow from the same fact:
 *   • any blueprint OTHER than the reserved one, at any cell of the parcel;
 *   • any MOVE onto the parcel, whatever the blueprint. The reserved ground holds
 *     the placement the CONTRACT ITSELF creates, and a second Annex-class building
 *     carried in from elsewhere is not that placement — it would take over the
 *     contract's ground and its read-model identity by relocation.
 *
 * What is deliberately NOT refused is the contract's own build: the retained
 * `startDevelopmentCastingAnnex` action and `studioConstructionView.canStart` both
 * go through `queryPlacement` with this exact blueprint at this exact parcel, and
 * they answer today exactly as they did before this rule existed.
 *
 * It is a MAP FROM PARCEL ID, not from coordinates: the reservation belongs to the
 * named ground the legacy contract owns, and a property whose parcels move (or
 * grow, per C1-M6a) carries its reservation with the parcel.
 */
export const RESERVED_PARCEL_BLUEPRINTS: ReadonlyMap<string, string> = new Map([
  [LEGACY_EXPANSION_PARCEL_ID, DEVELOPMENT_CASTING_ANNEX_BLUEPRINT.id],
])

/** The only blueprint that may be built on this parcel, or null when any may. */
export function parcelReservedBlueprintId(parcelId: string): string | null {
  return RESERVED_PARCEL_BLUEPRINTS.get(parcelId) ?? null
}

export function emptyStudioPlacement(): StudioPlacement {
  return { mode: 'legacy', nextPlacementId: 1, facilities: [] }
}

export function initialManagedStudioPlacement(): StudioPlacement {
  return { mode: 'managed', nextPlacementId: 1, facilities: [] }
}

export function blueprintById(blueprintId: string): FacilityBlueprint | null {
  for (const blueprint of FACILITY_BLUEPRINTS) {
    if (blueprint.id === blueprintId) return blueprint
  }
  return null
}

/**
 * The blueprint a capex row was written for, identified by its canonical ledger
 * note. This is how a DEMOLISHED facility is recognised: its placement record is
 * gone, and the note is the only thing in the surviving ledger row that names the
 * building rather than the project. The catalog invariant asserts notes are
 * unique so this can never be ambiguous.
 */
export function blueprintByLedgerNote(note: string): FacilityBlueprint | null {
  for (const blueprint of FACILITY_BLUEPRINTS) {
    if (blueprint.ledgerNote === note) return blueprint
  }
  return null
}

/**
 * The footprint's cells in fixed reading order (ascending gy, then gx). Flat grid:
 * no Z, no slopes, no rotation — the blueprint's rectangle is placed as authored.
 */
export function footprintCells(blueprint: FacilityBlueprint, origin: LotCell): LotCell[] {
  const cells: LotCell[] = []
  for (let dy = 0; dy < blueprint.footprint.depth; dy++) {
    for (let dx = 0; dx < blueprint.footprint.width; dx++) {
      cells.push({ gx: origin.gx + dx, gy: origin.gy + dy })
    }
  }
  return cells
}

/**
 * The PLACEMENT occupancy index — DERIVED from placed facilities on every read
 * and never persisted (CODE-MINING-LEDGER Entry 3's standing law). Membership
 * only; nothing iterates it, so its insertion order is never observable.
 *
 * This is the player-created half of occupancy. The clearance-ring rule consults
 * exactly this, because a clearance ring separates PLACEMENTS from each other.
 */
export function occupiedCellKeys(placement: StudioPlacement): ReadonlySet<string> {
  const keys = new Set<string>()
  for (const facility of placement.facilities) {
    for (const cell of facility.cells) keys.add(cellKey(cell))
  }
  return keys
}

/**
 * ALL occupied ground (C1-M1a): placed facilities UNION the property's authored
 * structures. This is what "is something standing on this cell?" means, and it is
 * what the per-cell `occupied` verdict and the severance walk consult.
 *
 * Also derived on every read, never persisted — the structures are already in the
 * property root, so storing their cells again would create a second authority for
 * the same fact.
 */
export function groundOccupiedCellKeys(
  property: PropertyState,
  placement: StudioPlacement,
): ReadonlySet<string> {
  const keys = new Set<string>(propertyStructureCellKeys(property))
  for (const facility of placement.facilities) {
    for (const cell of facility.cells) keys.add(cellKey(cell))
  }
  return keys
}

/** The StudioFacility one operational placement contributes. Fully derived. */
export function placedStudioFacility(placed: PlacedFacility): StudioFacility {
  const blueprint = blueprintById(placed.blueprintId)
  if (blueprint === null) {
    throw new Error(`placement: placed facility ${String(placed.id)} references unknown blueprint "${placed.blueprintId}"`)
  }
  return {
    id: placed.facilityId,
    // The bare base means "the canonical one" and takes the blueprint's name
    // verbatim; anything else is numbered by its placement id. A blueprint marked
    // `numberedInstances` never holds the bare base, so it is always numbered here
    // by the same one rule rather than by a second one.
    name:
      placed.facilityId === blueprint.facilityIdBase
        ? blueprint.name
        : `${blueprint.name} ${String(placed.id)}`,
    capability: blueprint.capability,
    capacity: blueprint.capacity,
  }
}

/**
 * The operational placed facilities in the exact order the weekly completion pass
 * appends them: ascending completion week, then ascending placement id. The
 * facility-set invariant compares `operations.facilities` against
 * INITIAL_STUDIO_FACILITIES followed by this list, index for index.
 */
export function operationalPlacedFacilities(placement: StudioPlacement): PlacedFacility[] {
  return placement.facilities
    .filter((facility) => facility.status === 'operational')
    .sort((a, b) => (a.completesWeek !== b.completesWeek ? a.completesWeek - b.completesWeek : a.id - b.id))
}

/**
 * The operational placements that belong in the SHARED-CAPACITY REGISTRY
 * (`operations.facilities`) — those whose blueprint actually provides slots.
 *
 * C1-M4 makes this distinction explicit. Until now every blueprint provided
 * capacity, so "operational" and "provides capacity" were the same set and the
 * registry law could be stated with either. The widened catalog holds buildings
 * whose effect is elsewhere entirely — a Development Office raises what a script
 * becomes, a Craft Services Annex lowers a fee — and those provide no shared slot
 * at all.
 *
 * Putting them in the registry would be a lie in two directions: the allocator
 * would scan a facility it can never place work in, and the calendar would show
 * the player a facility with no slots. So the registry keeps its exact meaning
 * — "what work can be scheduled into" — and the law it satisfies becomes MORE
 * precise rather than weaker. `operations.facilities` is still exactly
 * INITIAL_STUDIO_FACILITIES followed by this list, in this order.
 *
 * A capacity-0 building is in every other respect a real building: it occupies
 * ground, pays its weekly operating cost, can be moved, demolished, and refunded,
 * and satisfies a `facility` requirement for the next tier.
 */
export function capacityProvidingPlacedFacilities(placement: StudioPlacement): PlacedFacility[] {
  return operationalPlacedFacilities(placement).filter((placed) => {
    const blueprint = blueprintById(placed.blueprintId)
    return blueprint !== null && blueprint.capacity > 0
  })
}

/**
 * Σ weekly operating cost of every OPERATIONAL placed facility.
 *
 * P13B-S4 adds the ONE exception, and it is an exception about a STANDARD rather
 * than about a building: a body's own baseline opex is unconditional (it stands
 * whether or not anyone is working in it, including while it is closed for a
 * conversion), but a conversion's weekly INCREMENT is the price of working to a
 * standard — so it is charged only while the body is open and only for the
 * standard the body is actually at. A II conversion superseded by an operational
 * III charges nothing, and during II→III work neither increment lands.
 */
export function weeklyPlacementOperatingCost(placement: StudioPlacement): number {
  let total = 0
  for (const facility of placement.facilities) {
    if (facility.status !== 'operational') continue
    const blueprint = blueprintById(facility.blueprintId)
    if (blueprint === null) {
      throw new Error(`placement: operating cost references unknown blueprint "${facility.blueprintId}"`)
    }
    if (!conversionIncrementCharges(placement, facility)) continue
    total += blueprint.weeklyOperatingCost
  }
  return total
}

/**
 * The shared-capacity registry with conversion DOWNTIME applied: a body closed by
 * a `takesTargetOffline` installation offers zero slots, and gets its blueprint
 * capacity back the moment the work completes.
 *
 * Derivation, never a stored second truth — it is recomputed from the placement
 * records at the two moments the registry is written (commit and completion), and
 * the save validator proves the same derivation over the loaded file. Only bodies
 * a conversion has ever touched are considered, so every other registry entry is
 * returned byte-identical.
 */
export function withConversionDowntime(
  placement: StudioPlacement,
  operations: StudioOperations,
): StudioOperations {
  const touched = conversionTargetFacilityIds(placement)
  if (touched.size === 0) return operations
  let changed = false
  const facilities = operations.facilities.map((facility) => {
    if (!touched.has(facility.id)) return facility
    const capacity = placementOffline(placement, facility.id)
      ? 0
      : registryCapacityOf(placement, facility.id) ?? facility.capacity
    if (capacity === facility.capacity) return facility
    changed = true
    return { ...facility, capacity }
  })
  return changed ? { ...operations, facilities } : operations
}

/** The slots a body provides when it is OPEN: its blueprint's, or its founding truth's. */
function registryCapacityOf(placement: StudioPlacement, facilityId: string): number | null {
  const placed = placement.facilities.find(
    (candidate) => candidate.installation === undefined && candidate.facilityId === facilityId,
  )
  if (placed !== undefined) return blueprintById(placed.blueprintId)?.capacity ?? null
  return INITIAL_STUDIO_FACILITIES.find((facility) => facility.id === facilityId)?.capacity ?? null
}

/**
 * The regime a commit requires: managed operations AND managed placement AND an
 * engaged economy AND a founded studio. This is deliberately NOT a
 * `PlacementRejection` — the nine codes describe the placement itself, which is
 * what a build-mode preview asks about. Regime failures are caller errors: the
 * ACTION layer throws on them (like every other action), and the pure helper
 * returns the state unchanged so it can never half-apply.
 */
export function placementRegimeReady(state: GameState): boolean {
  return (
    state.placement.mode === 'managed' &&
    state.operations.mode === 'managed' &&
    state.founding === null &&
    economyEngaged(state)
  )
}

function distinctParcels(property: PropertyState, cells: readonly LotCell[]): LotParcel[] {
  const seen = new Set<string>()
  const parcels: LotParcel[] = []
  for (const cell of cells) {
    const parcel = parcelAt(property, cell)
    if (parcel === null || seen.has(parcel.id)) continue
    seen.add(parcel.id)
    parcels.push(parcel)
  }
  return parcels
}

/** The clearance cells around a footprint, in fixed reading order. */
export function clearanceRingCells(
  property: PropertyState,
  cells: readonly LotCell[],
  ring: number,
): LotCell[] {
  if (ring <= 0 || cells.length === 0) return []
  let x0 = Number.POSITIVE_INFINITY
  let y0 = Number.POSITIVE_INFINITY
  let x1 = Number.NEGATIVE_INFINITY
  let y1 = Number.NEGATIVE_INFINITY
  for (const cell of cells) {
    if (cell.gx < x0) x0 = cell.gx
    if (cell.gy < y0) y0 = cell.gy
    if (cell.gx > x1) x1 = cell.gx
    if (cell.gy > y1) y1 = cell.gy
  }
  const own = new Set(cells.map(cellKey))
  const out: LotCell[] = []
  for (let gy = y0 - ring; gy <= y1 + ring; gy++) {
    for (let gx = x0 - ring; gx <= x1 + ring; gx++) {
      const cell = { gx, gy }
      if (own.has(cellKey(cell)) || !isOnLot(property, cell)) continue
      out.push(cell)
    }
  }
  return out
}

function orderedRejections(found: ReadonlySet<PlacementRejection>): PlacementRejection[] {
  return PLACEMENT_REJECTION_ORDER.filter((code) => found.has(code))
}

/**
 * C1-M8 — is this request refused by the reservation on this parcel's ground?
 *
 * See `RESERVED_PARCEL_BLUEPRINTS` for the whole law. Unreserved ground answers
 * false for every request, which is every parcel but one.
 *
 * AN ORDERING THIS DELIBERATELY DEPENDS ON: `isMove` refuses EVERY move onto
 * reserved ground, the Annex's own placement included. That is not an oversight
 * and must not be "simplified" into an Annex exemption — the Annex standing on
 * that parcel is refused a move by `facilityMutationEligibility`'s
 * `foundingPlacement` rule long before any destination is quoted, so the only
 * mover this clause can ever actually see is a DIFFERENT building being carried
 * onto the contract's ground. If that eligibility rule ever relaxes, this clause
 * is what keeps a relocation from taking over the contract's ground and identity.
 */
function reservedAgainst(parcelId: string, blueprint: FacilityBlueprint, isMove: boolean): boolean {
  const reserved = parcelReservedBlueprintId(parcelId)
  if (reserved === null) return false
  return isMove || blueprint.id !== reserved
}

/**
 * Pure legality + price. NEVER throws on an illegal request — illegality is
 * reported, which is the whole point of a preview. (A malformed GameState is a
 * different matter and is caught by the invariant checker at the action, tick,
 * and save boundaries.)
 */
export function queryPlacement(
  state: GameState,
  request: PlacementRequest,
  options?: PlacementQueryOptions,
): PlacementQuote {
  const origin = { gx: request.origin.gx, gy: request.origin.gy }
  const blueprint = blueprintById(request.blueprintId)
  if (blueprint === null || blueprint.installationTargetCapability !== undefined) {
    return {
      ok: false,
      blueprintId: request.blueprintId,
      origin,
      parcelId: null,
      cells: [],
      cellLegality: [],
      cost: 0,
      weeklyOperatingCost: 0,
      buildWeeks: 0,
      completesOnWeek: state.market.tick,
      capability: null,
      capacityDelta: 0,
      rejections: ['unknownBlueprint'],
      primary: 'unknownBlueprint',
      unmetRequirements: [],
      instanceCount: 0,
      maxInstances: null,
    }
  }
  return quoteForBlueprint(state, blueprint, origin, options)
}

/**
 * Judge and price ONE blueprint at ONE origin. This is where every rule actually
 * lives; `queryPlacement` is the catalog-resolving entry in front of it.
 *
 * The split is not a convenience. Resolving an id and judging an entry are two
 * different jobs, and separating them means the rule engine can be exercised
 * against a blueprint the shipped catalog does not contain — which is the only
 * way to prove the requirement and instance-limit law before C1-M4 authors
 * catalog content that would exercise it.
 *
 * THE RUNNER INVARIANT IS UNAFFECTED. `commitPlacement` calls `queryPlacement`,
 * never this, so the only blueprints that can ever be charged for are the ones
 * the catalog contains. A caller reaching this directly gets a pure quote and no
 * way to spend a penny against it.
 */
export function quoteForBlueprint(
  state: GameState,
  blueprint: FacilityBlueprint,
  requestOrigin: LotCell,
  options?: PlacementQueryOptions,
): PlacementQuote {
  const origin = { gx: requestOrigin.gx, gy: requestOrigin.gy }
  const property = propertyOf(state)
  // C1-M3a. `movingPlacementId` is ONE concept, not two flags, and everything it
  // changes follows from the single fact that this is a relocation of something
  // the studio already owns rather than a new build:
  //
  //   • the mover's own cells leave the occupancy index, so a building may
  //     overlap its old footprint — a one-cell nudge is the commonest move there
  //     is, and it would otherwise collide with itself;
  //   • `requirementsUnmet` and `instanceLimit` do not apply. Both ask "may the
  //     studio ADD one of these?", and a move adds nothing. A blueprint that has
  //     since been gated behind a certificate, or whose allowance is now full
  //     BECAUSE this very building occupies it, must not trap what you own where
  //     it stands;
  //   • money is priced at FACILITY_MOVE_COST, not capex. You are not buying the
  //     building again. This keeps ONE rule true for both verbs — a caller
  //     charges `quote.cost` — so the fee path is exercised today at zero and a
  //     future fee needs no new code.
  //
  // It is threaded as an id the engine resolves ITSELF, never a caller-supplied
  // occupancy set: a caller that could hand in occupancy could hand in an empty
  // one and legalise anything.
  const moving =
    options?.movingPlacementId === undefined
      ? null
      : (state.placement.facilities.find(
          (placed) => placed.id === options.movingPlacementId,
        ) ?? null)
  const effectivePlacement: StudioPlacement =
    moving === null
      ? state.placement
      : {
          ...state.placement,
          facilities: state.placement.facilities.filter((placed) => placed.id !== moving.id),
        }
  const isMove = moving !== null
  const chargedCost = isMove ? FACILITY_MOVE_COST : blueprint.capex
  const cells = footprintCells(blueprint, origin)
  // Ground occupancy (placements AND authored structures) answers "is a body
  // standing here?"; placement occupancy alone answers "is another PLACEMENT too
  // close?". See the module header for why the clearance ring keeps the narrower
  // input.
  const occupied = groundOccupiedCellKeys(property, effectivePlacement)
  const modified = state.lotRoadwork ? effectiveRoutes(state, state.property).grid : null
  const placementOccupied = occupiedCellKeys(effectivePlacement)
  const found = new Set<PlacementRejection>()

  // Per-cell legality, in the binding per-cell order. Every cell is evaluated.
  const cellLegality: PlacementCellVerdict[] = cells.map((cell) => {
    let rejection: PlacementRejection | null = null
    if (!isOnLot(property, cell)) {
      rejection = 'offLot'
    } else {
      const parcel = parcelAt(property, cell)
      if (parcel === null) rejection = 'notOwned'
      else if (parcel.terrain !== 'buildable') rejection = 'terrainUnbuildable'
      // C1-M8 — ground an authored contract holds. Asked PER CELL, not of the
      // origin's parcel: a footprint that only overlaps the reserved ground would
      // still occupy it, and would still leave the contract unable to build.
      else if (reservedAgainst(parcel.id, blueprint, isMove)) rejection = 'groundReserved'
      else if (occupied.has(cellKey(cell)) || modified?.has(cellKey(cell))) rejection = 'occupied'
    }
    if (rejection !== null) found.add(rejection)
    return { cell, ok: rejection === null, rejection }
  })

  // Clearance ring — other placed facilities may not sit inside it.
  for (const cell of clearanceRingCells(property, cells, blueprint.clearanceRing)) {
    if (placementOccupied.has(cellKey(cell))) {
      found.add('clearanceRing')
      break
    }
  }

  // Road access is a property of the SITE: at least one owning parcel must front
  // a road. A footprint on no owned parcel at all trivially has no frontage.
  if (blueprint.requiresRoadAccess) {
    const parcels = distinctParcels(property, cells)
    const connected = modified ? connectedVehicleRoads(property, modified) : null
    if (!parcels.some((parcel) => connected ? hasVehicleFrontage(parcel, connected) : parcelHasRoadFrontage(property, parcel))) {
      found.add('noRoadAccess')
    }
  }

  // The perimeter walk. Always evaluated; never short-circuited.
  if (placementWouldSeverLot(property, occupied, cells)) found.add('seversLot')

  // C1-M2 — is this building unlocked at all, and is there room in its allowance?
  // Both are evaluated on EVERY query, exactly like the geometry rules: a preview
  // that only computes availability when geometry happens to pass cannot tell a
  // player why a catalog entry is greyed out before they pick a site.
  const availability = isMove
    ? { available: true, unmet: [] }
    : evaluateBlueprintRequirements(state, blueprint, FACILITY_BLUEPRINTS)
  if (!availability.available) found.add('requirementsUnmet')
  if (!isMove && blueprintAtInstanceLimitFor(state, blueprint)) {
    found.add('instanceLimit')
  }

  // Money LAST — a domain failure always outranks affordability.
  //
  // C1-M8: and only when there is money to find. `canAfford` is the SOLVENCY GATE
  // for a voluntary commitment — "cash after this transaction must be ≥ 0" — and
  // a studio already in the red fails it for every amount, zero included. A move
  // costs FACILITY_MOVE_COST, which is 0: it commits nothing, so there is nothing
  // for the gate to judge, and a studio was being told "the studio cannot cover
  // the capital cost this week" beside a quote reading MOVE COST $0. A zero-cost
  // mutation is not a commitment; the gate binds the moment a fee exists, and the
  // one charging rule for both verbs is unchanged.
  if (chargedCost > 0 && !canAfford(state, chargedCost).ok) found.add('insufficientFunds')

  const rejections = orderedRejections(found)
  const originParcel = parcelAt(property, origin)
  return {
    ok: rejections.length === 0,
    blueprintId: blueprint.id,
    origin,
    parcelId: originParcel === null ? null : originParcel.id,
    cells,
    cellLegality,
    cost: chargedCost,
    weeklyOperatingCost: blueprint.weeklyOperatingCost,
    buildWeeks: blueprint.buildWeeks,
    completesOnWeek: state.market.tick + blueprint.buildWeeks,
    capability: blueprint.capability,
    capacityDelta: blueprint.capacity,
    rejections,
    primary: rejections[0] ?? null,
    unmetRequirements: availability.unmet,
    instanceCount: blueprintInstanceCount(state.placement, blueprint.id),
    maxInstances: effectiveBlueprintMaxInstances(state, blueprint),
  }
}

function deriveIdentity(
  base: string,
  placementId: number,
  taken: ReadonlySet<string>,
  // C2a-M2: a blueprint whose instances are ALWAYS numbered never takes the bare
  // base, even when it is free. See `FacilityBlueprint.numberedInstances` — a
  // third soundstage called "Soundstage" beside "Soundstage 7" and "Soundstage 12"
  // reads as a missing number, not as a name. Absent on every C1 blueprint, so
  // every existing identity is derived exactly as before.
  alwaysNumbered = false,
): string {
  return alwaysNumbered || taken.has(base) ? `${base}-${String(placementId)}` : base
}

/** Every facility id already spoken for, from both live authorities. */
function takenFacilityIds(state: GameState): ReadonlySet<string> {
  const taken = new Set<string>()
  for (const facility of state.operations.facilities) taken.add(facility.id)
  for (const placed of state.placement.facilities) taken.add(placed.facilityId)
  return taken
}

/** Every construction project id already spoken for, ledger included (law 20). */
function takenProjectIds(state: GameState): ReadonlySet<string> {
  const taken = new Set<string>()
  for (const entry of state.ledger) {
    if (entry.kind === 'constructionCapex') taken.add(entry.constructionProjectId)
  }
  for (const placed of state.placement.facilities) taken.add(placed.projectId)
  for (const project of state.construction.projects) taken.add(project.id)
  return taken
}

/**
 * Commit a placement. Re-queries internally, returns the SAME state by reference
 * on any rejection, and charges the cost the query computed — never a caller's.
 */
export function commitPlacement(state: GameState, request: PlacementRequest): GameState {
  if (!placementRegimeReady(state)) return state
  const quote = queryPlacement(state, request)
  if (!quote.ok) return state
  const blueprint = blueprintById(quote.blueprintId)
  if (blueprint === null) return state

  const id = state.placement.nextPlacementId
  const parcel = parcelAt(propertyOf(state), quote.origin)
  if (parcel === null) return state // unreachable: an ok quote owns its origin

  const numbered = blueprint.numberedInstances === true
  const facilityId = deriveIdentity(
    blueprint.facilityIdBase,
    id,
    takenFacilityIds(state),
    numbered,
  )
  const projectId = deriveIdentity(blueprint.projectIdBase, id, takenProjectIds(state), numbered)
  const placed: PlacedFacility = {
    id,
    blueprintId: blueprint.id,
    parcelId: parcel.id,
    origin: quote.origin,
    cells: quote.cells,
    facilityId,
    projectId,
    status: 'underConstruction',
    placedWeek: state.market.tick,
    completesWeek: quote.completesOnWeek,
    // P13B-S6: the leaf is REQUIRED at V26 and null until a cancellation writes it.
    cancellation: null,
  }
  const entry: LedgerEntry = {
    week: state.market.tick,
    kind: 'constructionCapex',
    amount: -quote.cost,
    constructionProjectId: projectId,
    note: blueprint.ledgerNote,
  }

  return {
    ...state,
    studio: { ...state.studio, cash: state.studio.cash - quote.cost },
    ledger: [...state.ledger, entry],
    placement: {
      ...state.placement,
      nextPlacementId: id + 1,
      // Stored in ascending id order — ids are monotonic, so appending preserves it.
      facilities: [...state.placement.facilities, placed],
    },
  }
}

/**
 * The next placement identity for one blueprint: the reserved id and the canonical
 * facility/project names derived from it. Exported because P13B-S6's restoration
 * job is committed by the cancellation authority rather than by a player quote, and
 * a second copy of the identity rule is a second chance to mint a colliding id.
 */
export function reservePlacementIdentity(
  state: GameState,
  blueprint: FacilityBlueprint,
): { id: number; facilityId: string; projectId: string } {
  const id = state.placement.nextPlacementId
  const numbered = blueprint.numberedInstances === true
  return {
    id,
    facilityId: deriveIdentity(blueprint.facilityIdBase, id, takenFacilityIds(state), numbered),
    projectId: deriveIdentity(blueprint.projectIdBase, id, takenProjectIds(state), numbered),
  }
}

export const FACILITY_INSTALLATION_BLUEPRINT_IDS = FACILITY_INSTALLATION_BLUEPRINTS.map((blueprint) => blueprint.id)

export type FacilityInstallationRequest = { blueprintId: string; targetFacilityId: string }
export type FacilityInstallationRefusal =
  | 'regimeNotReady' | 'unknownInstallation' | 'unknownTarget' | 'incompatibleTarget'
  | 'targetHasNoBody' | 'alreadyInstalled' | 'targetEngaged' | 'requirementsUnmet' | 'insufficientFunds'
  // P13B-S4: the target already works to this standard or better. A conversion is
  // the one installation whose legality depends on what the body ALREADY is, so it
  // needs a refusal that says that rather than `alreadyInstalled`, which is about
  // this blueprint's own record.
  | 'standardAlreadyMet'
export type FacilityInstallationQuote = {
  ok: boolean
  blueprintId: string
  targetFacilityId: string
  cost: number
  buildWeeks: number
  completesOnWeek: number
  weeklyOperatingCost: number
  components: readonly { label: string; cost: number; weeks: number }[]
  rejections: FacilityInstallationRefusal[]
  holders: FacilityEngagement[]
  unmetRequirements: UnmetRequirement[]
}

/** The exact body owns the ground; module records borrow its location only. */
function installationTargetBody(state: GameState, facilityId: string): { origin: LotCell; parcelId: string } | null {
  const placed = state.placement.facilities.find((candidate) => candidate.installation === undefined && candidate.facilityId === facilityId)
  if (placed !== undefined) return { origin: placed.origin, parcelId: placed.parcelId }
  const structure = propertyOf(state).structures.find((candidate) => candidate.providesFacilityIds.includes(facilityId))
  return structure === undefined ? null : { origin: structure.origin, parcelId: structure.id }
}

/** One P09 query owns compatibility, reservations and the complete committed price. */
export function queryFacilityInstallation(state: GameState, request: FacilityInstallationRequest): FacilityInstallationQuote {
  const blueprint = blueprintById(request.blueprintId)
  const target = state.operations.facilities.find((facility) => facility.id === request.targetFacilityId)
  const rejections: FacilityInstallationRefusal[] = []
  if (!placementRegimeReady(state)) rejections.push('regimeNotReady')
  if (blueprint?.installationTargetCapability === undefined) rejections.push('unknownInstallation')
  // Restoration is the cost of a cancellation (P13B-S6), never work to order: a restoration record
  // no receipt names would fail the V26 one-receipt law at the next save, so the quote refuses it
  // here, which the plan queue already treats as permanent (stabilization 2026-10-22 review).
  else if (isRestorationBlueprint(request.blueprintId)) rejections.push('unknownInstallation')
  if (target === undefined) rejections.push('unknownTarget')
  else if (blueprint?.installationTargetCapability !== target.capability) rejections.push('incompatibleTarget')
  if (installationTargetBody(state, request.targetFacilityId) === null) rejections.push('targetHasNoBody')
  // P13B-S6: a CANCELLED record installed nothing — it is the receipt for work that
  // was stopped — so it never makes the same blueprint "already installed" on that
  // body. The restart the plan requires is a new placement quoted at full price.
  if (state.placement.facilities.some((placed) => placed.installation?.targetFacilityId === request.targetFacilityId &&
    placed.blueprintId === request.blueprintId && placed.status !== 'cancelled')) {
    rejections.push('alreadyInstalled')
  }
  // A standing idle set is compatible with adaptation; live work and set construction are not.
  // Completed modules keep a destruction hold but do not prevent a different module's work.
  const holders = facilityEngagements(state, request.targetFacilityId).filter((held) => {
    if (held.kind === 'set') {
      const set = state.sets.find((candidate) => candidate.id === held.holderId)
      if (set?.status === 'standing') return false
    }
    if (held.kind === 'installation') {
      // P13B-S6: a RESTORATION holds its body exactly as S4's conversions do — it
      // closes the building while it runs, so a restart on that target waits for it
      // to finish. A CANCELLED record holds nothing (it never installed anything),
      // which is what makes that later restart lawful at all.
      return state.placement.facilities.some((placed) => placed.projectId === held.holderId && placed.status === 'underConstruction')
    }
    if (held.kind === 'research') {
      return state.technology.projects.some((project) => project.id === held.holderId && project.status === 'active')
    }
    return true
  })
  if (holders.length > 0) rejections.push('targetEngaged')
  const availability = blueprint === null ? null : evaluateBlueprintRequirements(state, blueprint, FACILITY_BLUEPRINTS)
  const unmet = availability?.unmet.slice() ?? []
  const prerequisite = blueprint?.requiresTargetInstallationId
  if (prerequisite && !hasOperationalFacilityInstallation(state, request.targetFacilityId, prerequisite)) {
    unmet.push({ requirement: { kind: 'facility', blueprintId: prerequisite }, notYetAttainable: false,
      reason: `Install the ${blueprintById(prerequisite)!.name} on this exact stage first.` })
  }
  if (unmet.length) rejections.push('requirementsUnmet')
  // P13B-S4: an Office conversion's PRICE depends on the standard the body starts
  // from, so the live quote asks the conversion authority for it. Its SCOPE never
  // moves — the single authored component keeps its label whatever the source is,
  // which is what lets a plan queued ahead of its predecessor still describe the
  // same piece of work when it is finally admitted.
  const conversion =
    blueprint !== null && isOfficeConversionBlueprint(blueprint.id) && target?.capability === blueprint.installationTargetCapability
      ? conversionQuote(state, blueprint.id, request.targetFacilityId)
      : null
  if (conversion !== null && standardRank(conversion.fromStandard) >= standardRank(conversion.toStandard)) {
    rejections.push('standardAlreadyMet')
  }
  const cost = conversion?.cost ?? blueprint?.capex ?? 0
  const buildWeeks = conversion?.buildWeeks ?? blueprint?.buildWeeks ?? 0
  const authoredComponents = blueprint?.installationComponents ?? []
  const components = conversion === null
    ? authoredComponents
    : authoredComponents.map((component) => ({ ...component, cost: conversion.cost, weeks: conversion.buildWeeks }))
  if (!canAfford(state, cost).ok) rejections.push('insufficientFunds')
  return {
    ok: rejections.length === 0, blueprintId: request.blueprintId, targetFacilityId: request.targetFacilityId,
    cost, buildWeeks, completesOnWeek: state.market.tick + buildWeeks,
    weeklyOperatingCost: blueprint?.weeklyOperatingCost ?? 0,
    components, rejections, holders, unmetRequirements: unmet,
  }
}

/** Atomic P09 physical-work commit; a refused or stale request is byte-neutral. */
export function commitFacilityInstallation(state: GameState, request: FacilityInstallationRequest): GameState {
  const quote = queryFacilityInstallation(state, request)
  if (!quote.ok) return state
  const blueprint = blueprintById(request.blueprintId)!
  const body = installationTargetBody(state, request.targetFacilityId)!
  const id = state.placement.nextPlacementId
  const placed: PlacedFacility = {
    id, blueprintId: blueprint.id, origin: { ...body.origin }, parcelId: body.parcelId, cells: [],
    facilityId: deriveIdentity(blueprint.facilityIdBase, id, takenFacilityIds(state)),
    projectId: deriveIdentity(blueprint.projectIdBase, id, takenProjectIds(state)),
    placedWeek: state.market.tick, completesWeek: quote.completesOnWeek, status: 'underConstruction',
    installation: { targetFacilityId: request.targetFacilityId },
    cancellation: null,
  }
  const placement: StudioPlacement = {
    ...state.placement, nextPlacementId: id + 1, facilities: [...state.placement.facilities, placed],
  }
  return {
    ...state,
    studio: { ...state.studio, cash: state.studio.cash - quote.cost },
    ledger: [...state.ledger, { week: state.market.tick, kind: 'constructionCapex', amount: -quote.cost,
      constructionProjectId: placed.projectId, note: blueprint.ledgerNote }],
    placement,
    // P13B-S4: a job that CLOSES its body takes its slots out of the shared
    // registry the moment it starts. Work already inside is never evicted — the
    // commit could not have got here, because an occupied body is `targetEngaged`.
    // Every other installation returns operations byte-identical.
    operations: withConversionDowntime(placement, state.operations),
  }
}

// ── P13B-S3 — the P09 quote fingerprint ──────────────────────────────────────
// THE QUESTION IT ANSWERS: "is this the quote that was approved?" — so it covers
// exactly the SCOPE and PRICE facts (blueprint, the exact target, cost, build
// weeks, weekly operating cost, the component list) and DELIBERATELY excludes the
// completion week, which moves every single week without anything real changing.
// Pure and dependency-free: a 64-bit FNV-1a fold over one canonically-ordered
// JSON string. The core owns no crypto and takes no package for a digest whose
// only job is equality. P14A.1 promoted the fold itself to `math.ts` when the
// market draft digest became its second caller; the law here is unchanged.

/** The scope/price facts a fingerprint covers. `target` is the exact thing the quote is FOR. */
export type PhysicalQuoteFacts = {
  kind: 'placement' | 'installation'
  blueprintId: string
  /** A facility id, a plan id (an installation on a body that is itself only planned), or `gx,gy`. */
  target: string
  cost: number
  buildWeeks: number
  weeklyOperatingCost: number
  components: readonly { label: string; cost: number; weeks: number }[]
}

export function physicalQuoteFingerprint(facts: PhysicalQuoteFacts): string {
  // Key order is fixed by construction, so JSON.stringify is canonical here.
  return fnv1a64(
    JSON.stringify([
      facts.kind,
      facts.blueprintId,
      facts.target,
      facts.cost,
      facts.buildWeeks,
      facts.weeklyOperatingCost,
      facts.components.map((component) => [component.label, component.cost, component.weeks]),
    ]),
  );
}

export function installationQuoteFingerprint(quote: FacilityInstallationQuote): string {
  return physicalQuoteFingerprint({
    kind: 'installation',
    blueprintId: quote.blueprintId,
    target: quote.targetFacilityId,
    cost: quote.cost,
    buildWeeks: quote.buildWeeks,
    weeklyOperatingCost: quote.weeklyOperatingCost,
    components: quote.components,
  });
}

export function placementQuoteFingerprint(quote: PlacementQuote): string {
  return physicalQuoteFingerprint({
    kind: 'placement',
    blueprintId: quote.blueprintId,
    target: `${String(quote.origin.gx)},${String(quote.origin.gy)}`,
    cost: quote.cost,
    buildWeeks: quote.buildWeeks,
    weeklyOperatingCost: quote.weeklyOperatingCost,
    // A body's price is one line; installation components belong to modules.
    components: [],
  });
}

/** Sequential phase disclosure derives from the one committed P09 completion clock. */
export function facilityInstallationPhase(placed: PlacedFacility, currentWeek: number): string | null {
  if (placed.installation === undefined) return null
  if (placed.status === 'operational') return 'Operational'
  if (placed.status === 'cancelled') return 'Cancelled'
  const blueprint = blueprintById(placed.blueprintId)
  let elapsed = Math.max(0, currentWeek - placed.placedWeek)
  for (const component of blueprint?.installationComponents ?? []) {
    if (component.weeks === 0) continue
    if (elapsed < component.weeks) return component.label
    elapsed -= component.weeks
  }
  return 'Awaiting completion'
}

export type PlacementCompletion = {
  placement: StudioPlacement
  operations: StudioOperations
  completed: PlacedFacility[]
}

/**
 * The weekly completion pass. Runs BEFORE any capacity aggregation, exactly where
 * the V11 Annex completion ran: a site occupies land and contributes ZERO capacity
 * until this flips it (Entry 3's "capacity gated on is_active, not existence").
 * Completions within a week are applied in ascending placement id.
 */
export function completeDuePlacements(
  placement: StudioPlacement,
  operations: StudioOperations,
  arrivalWeek: number,
): PlacementCompletion {
  if (placement.mode !== 'managed' || placement.facilities.length === 0) {
    return { placement, operations, completed: [] }
  }
  const due = placement.facilities
    .filter((facility) => facility.status === 'underConstruction' && facility.completesWeek <= arrivalWeek)
    .sort((a, b) => a.id - b.id)
  if (due.length === 0) return { placement, operations, completed: [] }

  if (operations.mode !== 'managed') {
    throw new Error('tick: a placed facility cannot complete outside managed operations')
  }
  const facilities = [...operations.facilities]
  const completedIds = new Set<number>()
  const completed: PlacedFacility[] = []
  for (const facility of due) {
    if (facility.completesWeek < arrivalWeek) {
      throw new Error(
        `tick: placed facility ${String(facility.id)} missed its committed completion week ${String(facility.completesWeek)}`,
      )
    }
    if (facilities.some((existing) => existing.id === facility.facilityId)) {
      throw new Error(
        `tick: placed facility ${String(facility.id)} found its reserved facility id "${facility.facilityId}" already in use`,
      )
    }
    const completedFacility: PlacedFacility = { ...facility, status: 'operational' }
    completedIds.add(facility.id)
    completed.push(completedFacility)
    // C1-M4: only a capacity-providing building joins the shared-capacity
    // registry. An effect-only building completes exactly like any other — it
    // becomes operational, starts paying opex, and starts having its effect —
    // it simply has no slot to offer the allocator.
    const blueprint = blueprintById(completedFacility.blueprintId)
    if (blueprint !== null && blueprint.capacity > 0) {
      facilities.push(placedStudioFacility(completedFacility))
    }
  }

  const nextPlacement: StudioPlacement = {
    ...placement,
    facilities: placement.facilities.map((facility) =>
      completedIds.has(facility.id) ? { ...facility, status: 'operational' } : facility,
    ),
  }
  return {
    placement: nextPlacement,
    // P13B-S4: a completing conversion REOPENS its body — the same one derivation
    // the commit closed it with, so the slots that come back are exactly the ones
    // that went away and nothing else in the registry moves.
    operations: withConversionDowntime(nextPlacement, { ...operations, facilities }),
    completed,
  }
}

// ── Move & Demolish V1 (C1-M3a) ──────────────────────────────────────────────

/**
 * Every live claim on a facility, in a fixed source order (production, shooting
 * task, screenplay, casting, legacy construction) and, within a source, in state
 * order. Deterministic, so a refusal reads the same on every replay.
 *
 * This is THE predicate. The module header lists the five persisted holders it
 * walks and why each one is there; anything that can hold a facility must be
 * added to both. It is exported so the UI can explain a refusal without
 * re-deriving it and drifting.
 */
export function facilityEngagements(
  state: GameState,
  facilityId: string,
): FacilityEngagement[] {
  const holders: FacilityEngagement[] = trailerEngagements(state, facilityId)

  // C2a-M0: the five sources listed in this module's header ARE
  // `occupiedResourceSlots`' five roots, walked in the same fixed order. This
  // predicate keeps its own vocabulary — a refusal has to read as a sentence about
  // a person — and drops its private copy of the list, so a sixth holder is taught
  // once and every guard learns it at the same moment.
  for (const held of resourceClaimsOf(occupiedResourceSlots(state))) {
    if (held.facilityId !== facilityId) continue
    switch (held.owner) {
      case 'installation':
        // A whole-building job holds every slot but is one named engagement.
        if (!holders.some((holder) => holder.kind === 'installation' && holder.holderId === held.ownerId)) {
          holders.push({ kind: 'installation', facilityId, holderId: held.ownerId,
            activity: held.installation.status === 'underConstruction' ? 'physical installation work' : 'installed equipment attached to this facility' })
        }
        break
      case 'research':
        holders.push({ kind: 'research', facilityId, holderId: held.ownerId,
          activity: held.research.status === 'active' ? 'research' : 'a retained research project for this Laboratory' })
        break
      case 'production':
        holders.push({
          kind: 'production',
          facilityId,
          holderId: held.ownerId,
          // C2a-M2: a production's SET claim names no facility slot and never
          // reaches here for a real facility id — its `facilityId` is the stage
          // the picture already holds through its own reservation, which the
          // reservation arm has already reported.
          activity: held.kind === 'set' ? 'shooting' : held.phase,
        })
        break
      case 'shootingTask':
        holders.push({
          kind: 'shootingTask',
          facilityId,
          holderId: held.ownerId,
          activity: 'shooting',
        })
        break
      case 'screenplay':
        holders.push({
          kind: 'screenplay',
          facilityId,
          holderId: held.ownerId,
          activity:
            held.status === 'rewriting' ? 'rewriting a screenplay' : 'drafting a screenplay',
        })
        break
      case 'castingSession':
        holders.push({
          kind: 'castingSession',
          facilityId,
          holderId: held.ownerId,
          activity: 'auditioning',
        })
        break
      case 'legacyConstructionProject':
        holders.push({
          kind: 'legacyConstructionProject',
          facilityId,
          holderId: held.ownerId,
          activity: 'construction',
        })
        break
      // C2a-M2. Two sentences, because they are two different refusals: a stage
      // cannot be demolished while a set stands on it ("strike the set first"),
      // and a scenery shop cannot be demolished while its crew is building one.
      case 'set':
        holders.push({
          kind: 'set',
          facilityId,
          holderId: held.ownerId,
          activity:
            held.kind === 'mount'
              ? held.set.status === 'under-construction'
                ? 'a set going up on this stage'
                : 'a set standing on this stage'
              : 'building a set',
        })
        break
      // P18: a live television season's work-block hold is one named engagement per slot.
      case 'actorTraining':
        holders.push({ kind: 'actorTraining', facilityId, holderId: held.ownerId, activity: 'private actor training' })
        break
      case 'tvSeason':
        holders.push({
          kind: 'tvSeason',
          facilityId,
          holderId: held.ownerId,
          activity: held.kind === 'set' ? 'shooting a television season' : `television ${held.block}`,
        })
        break
    }
  }

  return holders
}

/**
 * The eligibility both verbs share, in a fixed order so the reported reason is
 * the most fundamental one true of the request.
 */
function facilityMutationEligibility(
  state: GameState,
  placementId: number,
): { refusal: PlacementMutationRefusal } | { placed: PlacedFacility } {
  if (!placementRegimeReady(state)) return { refusal: { code: 'regimeNotReady' } }

  const placed = state.placement.facilities.find((candidate) => candidate.id === placementId)
  if (placed === undefined) return { refusal: { code: 'unknownPlacement', placementId } }

  // The legacy Annex contract is excluded from both verbs until the C2 Flip —
  // see the module header for why. Founding STRUCTURES need no check here: they
  // are property and own no placement record, so no placementId can name one.
  if (placed.parcelId === LEGACY_EXPANSION_PARCEL_ID) {
    return {
      refusal: { code: 'foundingPlacement', placementId, parcelId: placed.parcelId },
    }
  }

  // FAIL-CLOSED. An underConstruction site cannot hold an engagement, and is
  // still asked, because "it cannot happen" is exactly the assumption that stops
  // being true without anyone noticing.
  const holders = facilityEngagements(state, placed.facilityId)
  // Core has no physical-installation cancellation/disposition law. Keep its
  // durable capex/opex proof and the exact target attached until that law exists.
  if (placed.installation !== undefined) holders.push({
    kind: 'installation', facilityId: placed.facilityId, holderId: placed.projectId,
    activity: 'installed equipment retained on its exact facility',
  })
  if (holders.length > 0) {
    return {
      refusal: {
        code: 'facilityEngaged',
        placementId,
        facilityId: placed.facilityId,
        holders,
      },
    }
  }

  return { placed }
}

/** Why this facility cannot be moved to that origin, or null if it can. */
export function facilityMoveRefusal(
  state: GameState,
  request: FacilityMoveRequest,
): PlacementMutationRefusal | null {
  const eligibility = facilityMutationEligibility(state, request.placementId)
  if ('refusal' in eligibility) return eligibility.refusal
  const { placed } = eligibility

  const blueprint = blueprintById(placed.blueprintId)
  if (blueprint === null) {
    return { code: 'unknownPlacement', placementId: request.placementId }
  }

  // ONE legality authority, asked about the destination with this placement's own
  // cells excluded. Nothing here re-implements a rule.
  const quote = quoteForBlueprint(state, blueprint, request.origin, {
    movingPlacementId: placed.id,
  })
  if (!quote.ok) {
    return { code: 'illegalDestination', placementId: request.placementId, quote }
  }
  return null
}

/**
 * Relocate a placed facility. Byte-neutral on refusal: the SAME state object
 * comes back by reference, exactly as a refused `commitPlacement` does.
 *
 * IDENTITY IS PRESERVED. Same placement id, facilityId, projectId, status,
 * placedWeek, and completesWeek — only the ground changes. That is what makes a
 * move safe against every correlation the invariants enforce: the capex row still
 * matches its placement, an operational facility keeps its entry in
 * `operations.facilities` at the same index, and any reservation that named it
 * still names the same thing. A move is a change of address, not a rebuild.
 */
export function moveFacility(state: GameState, request: FacilityMoveRequest): GameState {
  if (facilityMoveRefusal(state, request) !== null) return state
  const placed = state.placement.facilities.find(
    (candidate) => candidate.id === request.placementId,
  )
  if (placed === undefined) return state // unreachable: the refusal probe passed
  const blueprint = blueprintById(placed.blueprintId)
  if (blueprint === null) return state // unreachable: same
  const quote = quoteForBlueprint(state, blueprint, request.origin, {
    movingPlacementId: placed.id,
  })
  if (!quote.ok) return state // unreachable: same
  const property = propertyOf(state)
  const parcel = parcelAt(property, quote.origin)
  if (parcel === null) return state // unreachable: an ok quote owns its origin

  const moved: PlacedFacility = {
    ...placed,
    parcelId: parcel.id,
    origin: quote.origin,
    cells: quote.cells,
  }
  // Installation records (cancelled history included) carry their body's address; the
  // invariants require it to agree with the body, so the address moves with it (FAC-04).
  const carried = (candidate: PlacedFacility): PlacedFacility =>
    candidate.installation?.targetFacilityId === placed.facilityId
      ? { ...candidate, parcelId: parcel.id, origin: quote.origin }
      : candidate

  // The fee is charged from the quote, never from a caller. It has no ledger kind
  // yet, so a nonzero fee would move cash with no row and break the cash
  // reconciliation (L-34): the catalog invariant holds FACILITY_MOVE_COST at 0
  // until a move-fee kind exists at a save version that admits it.
  return {
    ...state,
    studio: { ...state.studio, cash: state.studio.cash - quote.cost },
    placement: {
      ...state.placement,
      // Rebuilt in place, so ascending-id order is preserved by construction.
      facilities: state.placement.facilities.map((candidate) =>
        candidate.id === moved.id ? moved : carried(candidate),
      ),
    },
  }
}

/** The depreciated credit a demolition returns for a blueprint. */
export function facilityDemolitionRefund(blueprint: FacilityBlueprint): number {
  return Math.round(blueprint.capex * FACILITY_DEMOLITION_REFUND_FRACTION)
}

/** Why this facility cannot be demolished, or null if it can. */
export function facilityDemolitionRefusal(
  state: GameState,
  request: FacilityDemolitionRequest,
): PlacementMutationRefusal | null {
  const eligibility = facilityMutationEligibility(state, request.placementId)
  if ('refusal' in eligibility) return eligibility.refusal
  const { placed } = eligibility
  // Demolition removes the record. Anything that still names it would dangle and the next
  // tick would refuse the world: an installation record on this body in ANY status (a
  // cancelled job is retained history with its own capex and refund rows; FAC-04). A
  // started physical plan that built this body does NOT hold it (Owner ruling 14B): the
  // plan validator accepts its demolished placement through this demolition's refund row,
  // the way the operating-cost history already reads a demolished facility (FAC-05).
  const holders: FacilityEngagement[] = []
  for (const record of state.placement.facilities) {
    if (record.installation?.targetFacilityId !== placed.facilityId) continue
    holders.push({ kind: 'installation', facilityId: placed.facilityId, holderId: record.projectId,
      activity: record.status === 'cancelled' ? 'cancelled installation history retained on this facility' : 'installed equipment attached to this facility' })
  }
  if (holders.length === 0) return null
  return { code: 'facilityEngaged', placementId: request.placementId, facilityId: placed.facilityId, holders }
}

/**
 * Demolish a placed facility. Byte-neutral on refusal, like every other verb.
 *
 * The placement record is REMOVED, and its `StudioFacility` leaves
 * `operations.facilities` when it had one. The engagement guard is what makes
 * that safe: nothing can be holding it, so nothing is left dangling.
 *
 * `nextPlacementId` is deliberately untouched. Ids are monotonic and never
 * reused, so a demolition can never hand a fresh building the identity of a dead
 * one — which is also what keeps the capex row that survives it unambiguous.
 *
 * A site demolished mid-construction is the same operation with no facility to
 * withdraw: it never became one, so there is nothing to remove and nothing that
 * could have reserved it.
 */
export function demolishFacility(
  state: GameState,
  request: FacilityDemolitionRequest,
): GameState {
  if (facilityDemolitionRefusal(state, request) !== null) return state
  if (activeConstructionBuilder(state, request.placementId)) state = unassignConstructionBuilder(state, request.placementId)
  const placed = state.placement.facilities.find(
    (candidate) => candidate.id === request.placementId,
  )
  if (placed === undefined) return state // unreachable: the refusal probe passed
  // L-34 (Owner ruling 11A): a fraction of the capital this project was actually
  // charged, never of a since-retuned catalog price (which could even exceed it).
  const capex = state.ledger.find((row) => row.kind === 'constructionCapex' && row.constructionProjectId === placed.projectId)
  if (capex === undefined) throw new Error(`demolishFacility: placement ${String(placed.id)} has no construction capex row`)
  const refund = Math.round(-capex.amount * FACILITY_DEMOLITION_REFUND_FRACTION)
  const entry: LedgerEntry = {
    week: state.market.tick,
    kind: 'facilityDemolitionRefund',
    amount: refund,
    constructionProjectId: placed.projectId,
    note: FACILITY_DEMOLITION_LEDGER_NOTE,
  }

  const operations: StudioOperations =
    placed.status === 'operational'
      ? {
          ...state.operations,
          facilities: state.operations.facilities.filter(
            (facility) => facility.id !== placed.facilityId,
          ),
        }
      : state.operations

  return {
    ...state,
    studio: { ...state.studio, cash: state.studio.cash + refund },
    ledger: [...state.ledger, entry],
    operations,
    placement: {
      ...state.placement,
      // nextPlacementId is NOT rolled back: ids are never reused.
      facilities: state.placement.facilities.filter((candidate) => candidate.id !== placed.id),
    },
  }
}

// ── invariants ───────────────────────────────────────────────────────────────

function invariant(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(`placement invariant: ${message}`)
}

/**
 * The C1-M1a property laws. Invariants are EXTENDED, never weakened: everything
 * V12 asserted still holds, and the property root it never had now has to be
 * internally coherent too.
 *
 * Three groups:
 *   1. BOUNDS SANITY — a property has a positive integral grid, and every road
 *      and parcel rectangle is well-formed and inside it. Ground the engine
 *      cannot address is not ground.
 *   2. STRUCTURE GEOMETRY INTEGRITY — every structure has a positive integral
 *      footprint that lies wholly on the property, and no two structures overlap.
 *      (The related law "no structure overlaps a PLACEMENT" is what makes
 *      occupancy trustworthy — a forged save cannot stand a placement inside the
 *      Gate — but it is asserted separately at the END of the placement suite so
 *      it cannot preempt an existing V12 verdict about that same placement.)
 *   3. PROVIDES-LINKS INTEGRITY — every `providesFacilityIds` entry names a real
 *      `INITIAL_STUDIO_FACILITIES` facility, and no facility is claimed by two
 *      structures. A facility has exactly one home.
 *
 * Deliberately NOT asserted: that structures never overlap parcels. That is true
 * of the initial property and is the reason C1-M1a's occupancy change was
 * verdict-neutral, so it is proved directly in the neutrality tests — but making
 * it a law would forbid a future property that grades a parcel over demolished
 * ground, which is precisely the kind of cap this milestone exists to remove.
 */
/**
 * C1-M2 — the AUTHORED CATALOG's own coherence.
 *
 * This checks TUNING data, not savegame data, and that distinction is the point.
 * A blueprint with `maxInstances: 0` or a `date` requirement at week −5 is an
 * authoring mistake, and M4 is about to author a lot of these; catching it at
 * every action, tick, and save boundary is how it gets caught on the first run
 * rather than in a playtest.
 *
 * Deliberately NOT asserted: that existing placements respect `maxInstances`. A
 * blueprint is TUNING and a placement stores only its `blueprintId` — the standing
 * law is that a catalog correction can never invalidate history that already
 * happened (see `FacilityBlueprint`). If M4 tightens an allowance, saves that
 * predate the tightening must keep loading; the limit binds the NEXT build, which
 * is exactly where `queryPlacement` enforces it.
 */
function assertBlueprintCatalogInvariants(): void {
  // C1-M3a. THE LAW THAT MAKES REFUND FARMING IMPOSSIBLE: a demolition can never
  // return the whole capital sum. Asserted here rather than trusted, so no future
  // tuning pass can turn build-and-demolish into an income stream by editing one
  // number. The move fee is bounded for the same reason in the other direction —
  // a negative fee would pay a player to shuffle buildings.
  invariant(
    Number.isFinite(FACILITY_DEMOLITION_REFUND_FRACTION) &&
      FACILITY_DEMOLITION_REFUND_FRACTION >= 0 &&
      FACILITY_DEMOLITION_REFUND_FRACTION < 1,
    'the demolition refund fraction must be at least 0 and strictly below 1',
  )
  // L-34: a move fee has no ledger kind, so a nonzero one would take cash with no row
  // and every later save would fail the cash reconciliation. Refused here by name
  // until the kind exists (a new ledger kind is a save-version change).
  invariant(
    FACILITY_MOVE_COST === 0,
    'the facility move cost must be 0 until a move fee has its own ledger row',
  )

  const ids = new Set<string>()
  const ledgerNotes = new Set<string>()
  for (const blueprint of FACILITY_BLUEPRINTS) {
    const label = `blueprint "${blueprint.id}"`
    invariant(blueprint.id.length > 0, 'blueprint id must be non-empty')
    invariant(!ids.has(blueprint.id), `duplicate ${label}`)
    ids.add(blueprint.id)
    // C1-M3a: the ledger note is how a DEMOLISHED facility is identified after
    // its placement record is gone, so two blueprints sharing one would make a
    // surviving capex row ambiguous about what it built.
    invariant(blueprint.ledgerNote.length > 0, `${label} ledger note must be non-empty`)
    invariant(
      !ledgerNotes.has(blueprint.ledgerNote),
      `${label} shares its ledger note with another blueprint`,
    )
    ledgerNotes.add(blueprint.ledgerNote)
    invariant(
      blueprint.capex > 0,
      `${label} capex must be positive so its demolition refund is strictly lossy`,
    )

    // C1-M4 — BOUNDED TERMS. Every authored number a catalog entry carries has a
    // stated range, checked at every action, tick, and save boundary. M4 widens
    // this catalog from one entry to seven; the cost of a typo in a price or a
    // footprint is a save that validates and a game that is quietly wrong, so
    // the ranges are asserted rather than trusted to review.
    invariant(
      Number.isInteger(blueprint.capex),
      `${label} capex must be a whole number of dollars`,
    )
    invariant(
      Number.isInteger(blueprint.buildWeeks) && blueprint.buildWeeks >= 1,
      `${label} buildWeeks must be a positive whole number of weeks`,
    )
    invariant(
      Number.isInteger(blueprint.weeklyOperatingCost) && blueprint.weeklyOperatingCost >= 0,
      `${label} weeklyOperatingCost must be a non-negative whole number of dollars`,
    )
    invariant(
      Number.isInteger(blueprint.capacity) && blueprint.capacity >= 0,
      `${label} capacity must be a non-negative whole number of slots`,
    )
    invariant(
      Number.isInteger(blueprint.footprint.width) &&
        Number.isInteger(blueprint.footprint.depth) &&
        blueprint.footprint.width >= 1 &&
        blueprint.footprint.depth >= 1,
      `${label} footprint must be at least one cell in each direction`,
    )
    invariant(
      Number.isInteger(blueprint.clearanceRing) && blueprint.clearanceRing >= 0,
      `${label} clearanceRing must be a non-negative whole number of cells`,
    )
    invariant(
      blueprint.name.length > 0 && blueprint.facilityIdBase.length > 0 &&
        blueprint.projectIdBase.length > 0,
      `${label} must carry a name and both identity bases`,
    )

    // C1-M4 — NO DECORATIVE BLUEPRINTS, enforced at the one place every entry
    // must pass through. An entry that changes nothing has nothing to say here,
    // so the emptiness surfaces at authoring time rather than in a playtest.
    invariant(
      blueprint.effectSummary.trim().length > 0,
      `${label} must say what it does for the player`,
    )
    invariant(
      blueprint.effectSummary.trim().endsWith('.'),
      `${label} effect summary must be a complete sentence`,
    )

    if (blueprint.installationTargetCapability !== undefined) {
      invariant(blueprint.capacity === 0, `${label} installed module must not duplicate body capacity`)
      invariant(blueprint.capability === blueprint.installationTargetCapability,
        `${label} installation capability disagrees with target`)
      const components = blueprint.installationComponents ?? []
      invariant(components.length > 0 && components.every((component) => component.label.length > 0 &&
        Number.isInteger(component.cost) && component.cost >= 0 && Number.isInteger(component.weeks) && component.weeks >= 0),
      `${label} must disclose authored installation components`)
      invariant(components.reduce((sum, component) => sum + component.cost, 0) === blueprint.capex,
        `${label} installation component costs must reconcile with capex`)
      invariant(components.reduce((sum, component) => sum + component.weeks, 0) === blueprint.buildWeeks,
        `${label} sequential installation weeks must reconcile with completion`)
    }

    if (blueprint.maxInstances !== undefined) {
      invariant(
        Number.isInteger(blueprint.maxInstances) && blueprint.maxInstances >= 1,
        `${label} maxInstances must be an integer of at least 1 when present`,
      )
    }

    invariant(Array.isArray(blueprint.requires), `${label} requires must be a list`)
    for (const requirement of blueprint.requires) {
      switch (requirement.kind) {
        case 'date':
          invariant(
            Number.isInteger(requirement.week) && requirement.week >= 0,
            `${label} date requirement week must be a non-negative integer`,
          )
          break
        case 'facility':
          invariant(
            requirement.blueprintId.length > 0,
            `${label} facility requirement must name a blueprint`,
          )
          // A blueprint that requires itself can never be built, and the first
          // one would have to exist before it could exist.
          invariant(
            requirement.blueprintId !== blueprint.id,
            `${label} cannot require itself`,
          )
          break
        case 'structure':
          invariant(
            requirement.structureId.length > 0,
            `${label} structure requirement must name a structure`,
          )
          break
        case 'rank':
          invariant(requirement.tier.length > 0, `${label} rank requirement must name a tier`)
          break
        case 'certificate':
          invariant(
            requirement.certificateId.length > 0,
            `${label} certificate requirement must name a certificate`,
          )
          break
        case 'award':
          invariant(requirement.awardId.length > 0, `${label} award requirement must name an award`)
          break
        case 'research':
          invariant(requirement.packId.length > 0, `${label} research requirement must name a pack`)
          break
        case 'landZone':
          invariant(requirement.zoneId.length > 0, `${label} landZone requirement must name a zone`)
          break
        default:
          invariant(
            false,
            `${label} carries unknown requirement kind ${JSON.stringify(
              (requirement as { kind: unknown }).kind,
            )}`,
          )
      }
    }
  }
}

export function assertPropertyInvariants(property: PropertyState): void {
  invariant(
    Number.isInteger(property.bounds.width) &&
      Number.isInteger(property.bounds.depth) &&
      property.bounds.width > 0 &&
      property.bounds.depth > 0,
    'property bounds must be positive integers',
  )

  const withinBounds = (rect: LotRect): boolean =>
    Number.isInteger(rect.x0) &&
    Number.isInteger(rect.y0) &&
    Number.isInteger(rect.x1) &&
    Number.isInteger(rect.y1) &&
    rect.x0 >= 0 &&
    rect.y0 >= 0 &&
    rect.x0 <= rect.x1 &&
    rect.y0 <= rect.y1 &&
    rect.x1 < property.bounds.width &&
    rect.y1 < property.bounds.depth

  for (let index = 0; index < property.roads.length; index++) {
    invariant(
      withinBounds(property.roads[index]!),
      `property road ${String(index)} is not a well-formed rectangle inside the property bounds`,
    )
  }

  const parcelIds = new Set<string>()
  for (const parcel of property.parcels) {
    invariant(parcel.id.length > 0, 'property parcel id must be non-empty')
    invariant(!parcelIds.has(parcel.id), `duplicate property parcel id "${parcel.id}"`)
    parcelIds.add(parcel.id)
    invariant(
      withinBounds(parcel.rect),
      `property parcel "${parcel.id}" is not a well-formed rectangle inside the property bounds`,
    )
  }

  const structureIds = new Set<string>()
  const structureCellOwner = new Map<string, string>()
  const providedBy = new Map<string, string>()
  const knownFacilityIds = new Set(INITIAL_STUDIO_FACILITIES.map((facility) => facility.id))
  for (const structure of property.structures) {
    const label = `property structure "${structure.id}"`
    invariant(structure.id.length > 0, 'property structure id must be non-empty')
    invariant(!structureIds.has(structure.id), `duplicate property structure id "${structure.id}"`)
    structureIds.add(structure.id)
    invariant(
      structure.role === 'landmark' || structure.role === 'founding',
      `${label} has unknown role ${String(structure.role)}`,
    )
    invariant(
      Number.isInteger(structure.footprint.width) &&
        Number.isInteger(structure.footprint.depth) &&
        structure.footprint.width > 0 &&
        structure.footprint.depth > 0,
      `${label} must have a positive integral footprint`,
    )
    invariant(
      Number.isInteger(structure.origin.gx) && Number.isInteger(structure.origin.gy),
      `${label} origin must be integral`,
    )
    for (const cell of structureCells(structure)) {
      invariant(isOnLot(property, cell), `${label} extends beyond the property bounds`)
      const key = cellKey(cell)
      const otherStructure = structureCellOwner.get(key)
      invariant(
        otherStructure === undefined,
        `${label} overlaps property structure "${String(otherStructure)}"`,
      )
      structureCellOwner.set(key, structure.id)
    }
    for (const facilityId of structure.providesFacilityIds) {
      invariant(
        knownFacilityIds.has(facilityId),
        `${label} provides unknown facility "${facilityId}"`,
      )
      const owner = providedBy.get(facilityId)
      invariant(
        owner === undefined,
        `facility "${facilityId}" is provided by both "${String(owner)}" and "${structure.id}"`,
      )
      providedBy.set(facilityId, structure.id)
    }
  }
}

/** The opex a week SHOULD have been charged, from the durable placement record. */
export function expectedWeeklyOperatingCostAt(
  placement: StudioPlacement,
  // C1-M3a: the ledger is now REQUIRED to answer this. Before demolition existed,
  // the live placement array was a complete record of every facility that had ever
  // operated, so a past week's expected charge could be recomputed from it alone.
  // Removing a placement retroactively rewrote that history and made every
  // historical opex row look forged.
  //
  // The ledger is the durable accounting record and already holds everything
  // needed: the capex row gives the week the building started and, through its
  // canonical note, WHICH blueprint it was; the refund row gives the week it
  // stopped. Builder bookings supply its revised opening where named labor shortened construction.
  ledger: readonly LedgerEntry[],
  week: number,
): number {
  return expectedOperatingCostFromHistory(placement, demolishedFacilityHistory(ledger, placement), cancellationWeeksFromLedger(ledger), week)
}

/** The week each cancelled installation stopped, by project id: its `constructionRefund` row
 * (P13B-S6 writes exactly one per cancelled project, at the cancel week). The frozen save eras
 * validate records whose cancellation receipt V26 strips, so the reconstruction reads the
 * ledger, as it reads demolitions (stabilization 2026-10-22, L-06). */
function cancellationWeeksFromLedger(ledger: readonly LedgerEntry[]): ReadonlyMap<string, number> {
  const weeks = new Map<string, number>()
  for (const entry of ledger) {
    if (entry.kind !== 'constructionRefund' || entry.constructionProjectId === undefined) continue
    if (!weeks.has(entry.constructionProjectId)) weeks.set(entry.constructionProjectId, entry.week)
  }
  return weeks
}

/** A validation pass reuses its derived history; no persisted or global cache. */
function expectedOperatingCostFromHistory(
  placement: StudioPlacement,
  demolishedHistory: ReturnType<typeof demolishedFacilityHistory>,
  cancelledAt: ReadonlyMap<string, number>,
  week: number,
): number {
  let total = 0
  for (const facility of placement.facilities) {
    if (facility.completesWeek > week) continue
    // P13B-S6: a CANCELLED record never opened, so it never paid an operating cost —
    // in any week, including the ones after the completion week its stopped work
    // would have arrived at. The live weekly charge reads `status`; this historical
    // reconstruction must read the same fact or the two disagree the moment the
    // calendar walks past a cancelled job's committed completion week.
    if (facility.status === 'cancelled') continue
    const blueprint = blueprintById(facility.blueprintId)
    if (blueprint === null) continue
    // P13B-S4: the same standard law the live charge obeys, asked of that week —
    // a conversion increment is charged only while its body was open and only for
    // the standard the body was actually at.
    if (!conversionIncrementChargedAtWeek(placement, facility, week, cancelledAt)) continue
    total += blueprint.weeklyOperatingCost
  }
  for (const demolished of demolishedHistory) {
    // Charged for every week it was operational, and never again from the week it
    // came down — a facility demolished in week D pays nothing for D, because the
    // tick that charges week D reads a placement array it has already left.
    if (demolished.completesWeek > week) continue
    if (week >= demolished.demolishedWeek) continue
    total += demolished.blueprint.weeklyOperatingCost
  }
  return total
}

/**
 * Recover each demolished facility from its capital and refund rows. A named Builder's
 * retained booking supplies the revised opening when a project finished early.
 *
 * A refund row whose capex row is missing or unrecognisable is SKIPPED here and
 * caught loudly by the correlation invariant; this function's job is arithmetic,
 * not accusation.
 */
export function demolishedFacilityHistory(
  ledger: readonly LedgerEntry[],
  placement?: StudioPlacement,
): { projectId: string; blueprint: FacilityBlueprint; completesWeek: number; demolishedWeek: number }[] {
  const capexByProjectId = new Map<string, LedgerEntry>()
  for (const entry of ledger) {
    if (entry.kind === 'constructionCapex') capexByProjectId.set(entry.constructionProjectId, entry)
  }
  const out: {
    projectId: string
    blueprint: FacilityBlueprint
    completesWeek: number
    demolishedWeek: number
  }[] = []
  for (const entry of ledger) {
    if (entry.kind !== 'facilityDemolitionRefund') continue
    const capex = capexByProjectId.get(entry.constructionProjectId)
    if (capex === undefined) continue
    const blueprint = blueprintByLedgerNote(capex.note)
    if (blueprint === null) continue
    const booking = placement?.builderBookings?.filter(b => b.projectId === entry.constructionProjectId).at(-1)
    out.push({
      projectId: entry.constructionProjectId,
      blueprint,
      completesWeek: booking ? bookedCompletionWeek(booking) : capex.week + blueprint.buildWeeks,
      demolishedWeek: entry.week,
    })
  }
  return out
}

/**
 * The V12 whole-state authority. Owns the placement root, the construction/opex
 * ledger correlations, and the exact operational facility set; delegates the
 * shared cash, script, and casting law to the construction checker under its
 * placement policy, which is also what proves the V11 construction root has
 * genuinely retired (empty projects, vacant parcel).
 */
export function assertLiveStudioPlacementInvariants(state: GameState, options?: { facilityPolicy?: 'placement-v12' | 'configured' }, writingContext?: LiveWritingContext): void {
  assertStudioPlacementInvariants(state, { ...options, retirementWriting: liveRetirementWritingAuthority(state, writingContext) })
}

export function assertStudioPlacementInvariants(
  state: GameState,
  // The committed facilities observatory projects arbitrary counterfactual
  // capacity, so it keeps its explicit `configured` escape hatch: every placement
  // law below still runs, only the exact operational facility SET is delegated to
  // the generic capacity check. Every live surface uses the default.
  options?: { carriedProduction?: CarriedProductionAuthority | undefined; facilityPolicy?: 'placement-v12' | 'configured'; retirementWriting?: RetirementWritingAuthority | undefined; professionAtWeek?: ((personId: string, week: number) => CreativeRole | undefined) | undefined },
): void {
  const configured = (options?.facilityPolicy ?? 'placement-v12') === 'configured'
  const { placement, operations } = state
  if (placement === undefined || placement === null) {
    throw new Error('placement invariant: state.placement is missing')
  }
  // The authored catalog's own coherence, before anything is evaluated against it.
  assertBlueprintCatalogInvariants()
  const property = propertyOf(state)
  // The property's OWN coherence, first: it is the ground every placement law
  // below is evaluated against, so a malformed property must not be allowed to
  // produce a confusing downstream verdict. These laws cannot fire on a
  // well-formed property, so they never preempt an existing V12 diagnostic. The
  // one law that could — a structure overlapping a PLACEMENT — is deliberately
  // deferred to the end of this function, after every V12 placement law has had
  // its say, so C1-M1a adds diagnostics without reordering them.
  assertPropertyInvariants(property)
  invariant(
    placement.mode === operations.mode,
    'placement mode must equal operations mode',
  )
  invariant(
    Number.isInteger(placement.nextPlacementId) && placement.nextPlacementId >= 1,
    'nextPlacementId must be a positive integer',
  )

  const capexRows = state.ledger.filter((entry) => entry.kind === 'constructionCapex')
  const opexRows = state.ledger.filter((entry) => entry.kind === 'facilityOpex')

  if (placement.mode === 'legacy') {
    invariant(placement.facilities.length === 0, 'legacy mode must have no placed facilities')
    invariant(placement.nextPlacementId === 1, 'legacy mode must not have reserved any id')
    invariant(capexRows.length === 0, 'legacy mode cannot have construction capex')
    invariant(opexRows.length === 0, 'legacy mode cannot have facility operating cost')
    assertStudioConstructionInvariants(state, {
      retirementWriting: options?.retirementWriting,
    carriedProduction: options?.carriedProduction,
      professionAtWeek: options?.professionAtWeek,
      facilityPolicy: 'placement-v12',
      ...(configured ? {} : { expectedFacilities: [], foundingFacilities: foundingFacilitiesOf(property) }),
    })
    return
  }

  invariant(placement.mode === 'managed', `unknown placement mode ${String(placement.mode)}`)

  const facilityIds = new Set<string>()
  const projectIds = new Set<string>()
  const cellOwner = new Map<string, number>()
  let previousId = 0
  for (const placed of placement.facilities) {
    const label = `placed facility ${String(placed.id)}`
    invariant(Number.isInteger(placed.id) && placed.id >= 1, `${label} id must be a positive integer`)
    invariant(placed.id > previousId, `${label} breaks ascending placement id order`)
    previousId = placed.id
    invariant(placed.id < placement.nextPlacementId, `${label} id is not reserved by nextPlacementId`)

    const blueprint = blueprintById(placed.blueprintId)
    invariant(blueprint !== null, `${label} references unknown blueprint "${placed.blueprintId}"`)

    invariant(
      Number.isInteger(placed.origin.gx) && Number.isInteger(placed.origin.gy),
      `${label} origin must be integral`,
    )
    invariant(
      (placed.installation !== undefined) === (blueprint.installationTargetCapability !== undefined),
      `${label} physical job arm disagrees with its blueprint`,
    )
    if (placed.installation !== undefined) {
      const targetFacilityId = placed.installation.targetFacilityId
      if (blueprint.requiresTargetInstallationId) invariant(
        hasOperationalFacilityInstallation(state, targetFacilityId, blueprint.requiresTargetInstallationId, placed.placedWeek),
        `${label} lacks its prerequisite fit-out on the same body at commitment`)
      const target = operations.facilities.find((facility) => facility.id === targetFacilityId)
      const body = installationTargetBody(state, targetFacilityId)
      // P13B-S4 — THE CONVERSION LAWS, stated first so a forged conversion is
      // diagnosed as a conversion rather than as a generic installation. A
      // conversion is a claim about a STANDARD, and a standard is meaningless
      // without exactly one real development body under it.
      const conversionStandard = conversionStandardOf(placed.blueprintId)
      if (conversionStandard !== null) {
        invariant(body !== null, `${label} conversion names no body: missing body "${targetFacilityId}"`)
        invariant(target !== undefined && target.capability === 'development-casting',
          `${label} conversion must target a development body`)
        // Two operational conversions of one standard on one body would let a
        // studio be charged twice for a standard it bought once, and would make
        // "what standard is this body" answerable two ways.
        invariant(
          placed.status !== 'operational' ||
            placement.facilities.filter((candidate) =>
              candidate.status === 'operational' &&
              candidate.installation?.targetFacilityId === targetFacilityId &&
              conversionStandardOf(candidate.blueprintId) === conversionStandard).length === 1,
          `${label} is a duplicate conversion to the same standard on one body`,
        )
      }
      invariant(target !== undefined && target.capability === blueprint.installationTargetCapability,
        `${label} installation has no compatible operational target`)
      invariant(body !== null && body.parcelId === placed.parcelId && body.origin.gx === placed.origin.gx && body.origin.gy === placed.origin.gy,
        `${label} installation location disagrees with its exact target body`)
      invariant(placed.cells.length === 0, `${label} installation must not occupy a second body`)
      if (isRestorationBlueprint(placed.blueprintId)) {
        // A restoration is the cost of EACH cancellation (P13B-S6), so a body cancelled twice
        // lawfully carries two completed restorations; at most one is ever in flight (L-07).
        invariant(placement.facilities.filter((candidate) => candidate.blueprintId === placed.blueprintId &&
          candidate.installation?.targetFacilityId === targetFacilityId && candidate.status === 'underConstruction').length <= 1,
        `${label} duplicates a restoration in flight on the same target`)
      } else {
        // P13B-S6: cancelled records are not installations on this body — a restart
        // after a cancellation is lawfully the same blueprint on the same target.
        invariant(placed.status === 'cancelled' || placement.facilities.filter((candidate) => candidate.blueprintId === placed.blueprintId &&
          candidate.installation?.targetFacilityId === targetFacilityId && candidate.status !== 'cancelled').length === 1,
        `${label} duplicates an installation on the same target`)
      }
    } else {
      const expectedCells = footprintCells(blueprint, placed.origin)
      invariant(
        placed.cells.length === expectedCells.length &&
          placed.cells.every(
            (cell, index) => cell.gx === expectedCells[index]!.gx && cell.gy === expectedCells[index]!.gy,
          ),
        `${label} cells disagree with its blueprint footprint at its origin`,
      )

      const originParcel = parcelAt(property, placed.origin)
      invariant(originParcel !== null, `${label} origin is not on an owned parcel`)
      invariant(placed.parcelId === originParcel.id, `${label} parcelId disagrees with its origin`)
      invariant(
        parcelById(property, placed.parcelId) !== null,
        `${label} references unknown parcel "${placed.parcelId}"`,
      )

      for (const cell of placed.cells) {
        const parcel = parcelAt(property, cell)
        invariant(parcel !== null, `${label} occupies unowned ground`)
        invariant(parcel.terrain === 'buildable', `${label} occupies unbuildable terrain`)
        const key = cellKey(cell)
        const owner = cellOwner.get(key)
        invariant(owner === undefined, `${label} overlaps placed facility ${String(owner)}`)
        cellOwner.set(key, placed.id)
      }

      if (blueprint.requiresRoadAccess) {
        invariant(
          distinctParcels(property, placed.cells).some((parcel) =>
            parcelHasRoadFrontage(property, parcel),
          ),
          `${label} requires road access its site does not have`,
        )
      }
    }

    invariant(
      Number.isInteger(placed.placedWeek) && placed.placedWeek >= 0 && placed.placedWeek <= state.market.tick,
      `${label} placedWeek must be a non-negative integer at or before the current week`,
    )
    // L-34 (Owner ruling 11A): the span is the COMMITTED build time, recorded on this
    // record when the work was quoted. It is never re-read against the live catalog, so a
    // retuned `buildWeeks` (or conversion duration) never refuses work committed before it.
    const span = placed.completesWeek - placed.placedWeek
    invariant(
      Number.isSafeInteger(span) && span >= 1,
      `${label} completesWeek must be at least one whole week after placedWeek`,
    )
    invariant(
      placed.status === 'underConstruction' || placed.status === 'operational' || placed.status === 'cancelled',
      `${label} has unknown status ${String(placed.status)}`,
    )
    // P13B-S6: a CANCELLED record is out of the completion clock's reach forever —
    // its work stopped at its receipt's week and the calendar walking past its
    // committed completion week changes nothing about it. Its own law (one receipt,
    // one refund row, the restoration it owed) is the V26 cancellation validator's.
    invariant(
      placed.status === 'cancelled' ||
        (placed.status === 'operational') === (placed.completesWeek <= state.market.tick),
      `${label} status disagrees with its committed completion week`,
    )

    invariant(
      placed.facilityId === blueprint.facilityIdBase ||
        placed.facilityId === `${blueprint.facilityIdBase}-${String(placed.id)}`,
      `${label} facilityId is not a canonical identity for its blueprint`,
    )
    invariant(
      placed.projectId === blueprint.projectIdBase ||
        placed.projectId === `${blueprint.projectIdBase}-${String(placed.id)}`,
      `${label} projectId is not a canonical identity for its blueprint`,
    )
    // Law 20: a placement's identities are reserved against the longest-lived
    // identity authority. Persisted production history (active, released, ledger,
    // and canceled traces) may never already own one of them.
    for (const [label2, id] of [
      ['parcel', placed.parcelId],
      ['project', placed.projectId],
      ['facility', placed.facilityId],
    ] as const) {
      invariant(
        !persistedProductionIds(state).has(id),
        `canonical Annex id ${JSON.stringify(id)} collides with persisted production history (${label2})`,
      )
    }
    invariant(!facilityIds.has(placed.facilityId), `duplicate placed facility id "${placed.facilityId}"`)
    invariant(!projectIds.has(placed.projectId), `duplicate placement project id "${placed.projectId}"`)
    facilityIds.add(placed.facilityId)
    projectIds.add(placed.projectId)
  }

  // C1-M1a: no placement may stand where an authored structure already stands.
  // Under V12 this was true only by luck — the parcel map happened not to overlap
  // any building, so `notOwned`/`terrainUnbuildable` caught every such forgery
  // first. Now it is a law in its own right, and it holds even if a future
  // property grades a parcel next to a body. It runs AFTER every V12 placement
  // law so a forged save that is also off-parcel still reports the V12 verdict it
  // always reported; this can only ever ADD a rejection, never relabel one.
  const structureCellOwner = new Map<string, string>()
  for (const structure of property.structures) {
    for (const cell of structureCells(structure)) structureCellOwner.set(cellKey(cell), structure.id)
  }
  for (const placed of placement.facilities) {
    for (const cell of placed.cells) {
      const standing = structureCellOwner.get(cellKey(cell))
      invariant(
        standing === undefined,
        `placed facility ${String(placed.id)} overlaps property structure "${String(standing)}"`,
      )
    }
  }

  // C1-M8: no placement stands on ground an authored contract holds, unless it IS
  // that contract's building. THE STANDING INVARIANT: a placement the engine
  // accepts must compose a body, and the composed world will not show a generic
  // building on the Annex's own pad — so a save that carries one is not a state
  // this engine may run. It is a load-time refusal rather than a silent repair:
  // such a save was written by a build that predates the query rule (or was
  // forged), and half-loading it is exactly the eaten-building state this law
  // exists to make unreachable.
  //
  // Like the structure-overlap law above it, this runs AFTER every V12 placement
  // law so it can only ever ADD a verdict, never relabel one, and it is asked PER
  // CELL because a footprint that merely overlaps the reserved ground occupies it
  // just as completely.
  for (const placed of placement.facilities) {
    for (const cell of placed.cells) {
      // An unowned cell is already the V12 law's business, above.
      const parcel = parcelAt(property, cell)
      if (parcel === null) continue
      const reserved = parcelReservedBlueprintId(parcel.id)
      invariant(
        reserved === null || placed.blueprintId === reserved,
        `placed facility ${String(placed.id)} stands on ground reserved for the studio's Annex contract`,
      )
    }
  }

  // Clearance rings hold between distinct placements, so a forged save cannot
  // recreate a configuration the query would have refused.
  for (const placed of placement.facilities) {
    const blueprint = blueprintById(placed.blueprintId)!
    for (const cell of clearanceRingCells(property, placed.cells, blueprint.clearanceRing)) {
      const owner = cellOwner.get(cellKey(cell))
      invariant(
        owner === undefined || owner === placed.id,
        `placed facility ${String(placed.id)} violates its clearance ring against ${String(owner)}`,
      )
    }
  }

  // Every capital row corresponds to exactly one placement, at its exact week (the
  // row itself is the committed price, L-34) — OR, since C1-M3a, to exactly one demolition refund
  // that ended it. Those are the only two possibilities, and the correlation is
  // proved in BOTH directions: a capex row whose building is gone must have been
  // refunded, and a refund must name a real prior capex row. Neither a silently
  // vanished placement nor a forged credit can survive this.
  const refundRows = state.ledger.filter((entry) => entry.kind === 'facilityDemolitionRefund')
  const capexByProjectId = new Map<string, LedgerEntry>()
  const refundByProjectId = new Map<string, LedgerEntry>()
  for (const entry of refundRows) {
    invariant(
      !refundByProjectId.has(entry.constructionProjectId),
      `demolition refund "${entry.constructionProjectId}" is credited more than once`,
    )
    refundByProjectId.set(entry.constructionProjectId, entry)
  }

  const byProjectId = new Map(placement.facilities.map((placed) => [placed.projectId, placed]))
  const chargedProjects = new Set<string>()
  for (const entry of capexRows) {
    invariant(
      !chargedProjects.has(entry.constructionProjectId),
      `construction capex "${entry.constructionProjectId}" is charged more than once`,
    )
    chargedProjects.add(entry.constructionProjectId)
    capexByProjectId.set(entry.constructionProjectId, entry)

    const placed = byProjectId.get(entry.constructionProjectId)
    const refund = refundByProjectId.get(entry.constructionProjectId)
    invariant(
      placed !== undefined || refund !== undefined,
      `construction capex "${entry.constructionProjectId}" has no placed facility and no demolition refund`,
    )
    // A building cannot be both standing and refunded. This is the rule that
    // makes refund farming impossible to express in state, not merely hard to do.
    invariant(
      placed === undefined || refund === undefined,
      `construction capex "${entry.constructionProjectId}" was refunded while its facility still stands`,
    )
    if (placed === undefined) continue

    const blueprint = blueprintById(placed.blueprintId)!
    invariant(entry.week === placed.placedWeek, 'construction capex week must equal placedWeek')
    // L-34 (Owner ruling 11A): this row IS the committed price. It is never compared
    // with the live catalog, so retuning a capex (or a conversion price) never refuses
    // work committed before it; what it must be is a real charge. Every record that
    // restates the price is reconciled against THIS row: the cancellation receipt (V26
    // validator), the demolition refund below and the studio's cash.
    invariant(
      Number.isSafeInteger(entry.amount) && entry.amount < 0,
      'construction capex amount must be a negative whole-dollar charge',
    )
    invariant(entry.note === blueprint.ledgerNote, 'construction capex note is not canonical')
  }
  for (const placed of placement.facilities) {
    invariant(
      chargedProjects.has(placed.projectId),
      `placed facility ${String(placed.id)} has no construction capex row`,
    )
  }

  // The other direction: every refund is backed by a real capital event, as a
  // whole-dollar credit below that row, no earlier than the spend and no later than now.
  for (const entry of refundRows) {
    const label = `demolition refund "${entry.constructionProjectId}"`
    const capex = capexByProjectId.get(entry.constructionProjectId)
    invariant(capex !== undefined, `${label} has no construction capex row`)
    const blueprint = blueprintByLedgerNote(capex.note)
    invariant(blueprint !== null, `${label} refunds a project whose blueprint is unknown`)
    invariant(entry.note === FACILITY_DEMOLITION_LEDGER_NOTE, `${label} note is not canonical`)
    // L-34 (Owner ruling 11A): reconciled against the COMMITTED capex row, never the live
    // refund fraction or capex, so a retune never refuses a refund already paid. Strictly
    // lossy, restated where the money actually moves: the credit is a whole-dollar fraction
    // strictly below what was spent, so no build/demolish cycle can profit.
    invariant(
      Number.isSafeInteger(entry.amount) && entry.amount < -capex.amount,
      `${label} amount is not the depreciated fraction of its capital cost: a whole-dollar credit strictly below the committed capital`,
    )
    invariant(
      Number.isInteger(entry.week) && entry.week >= capex.week && entry.week <= state.market.tick,
      `${label} week must fall between its capital spend and the current week`,
    )
  }

  // Operating cost is one aggregated row per week, and its amount is provable
  // from the durable placement record. Weeks with no row are legal: a migrated
  // V11 history predates the charge entirely.
  const opexWeeks = new Set<number>()
  validateConstructionBuilderBookings(state)
  const demolishedHistory = demolishedFacilityHistory(state.ledger, placement)
  const cancelledAt = cancellationWeeksFromLedger(state.ledger)
  for (const entry of opexRows) {
    invariant(
      Number.isInteger(entry.week) && entry.week >= 0 && entry.week < state.market.tick + 1,
      'facility operating cost week must be a non-negative integer no later than the current week',
    )
    invariant(!opexWeeks.has(entry.week), `week ${String(entry.week)} has more than one facility operating cost row`)
    opexWeeks.add(entry.week)
    invariant(entry.note === FACILITY_OPEX_LEDGER_NOTE, 'facility operating cost note is not canonical')
    const expected = expectedOperatingCostFromHistory(placement, demolishedHistory, cancelledAt, entry.week)
    invariant(
      expected > 0 && entry.amount === -expected,
      `facility operating cost at week ${String(entry.week)} disagrees with the operational facilities of that week`,
    )
  }

  // A placed facility is appended only AFTER allocations on its completing
  // advance. A save may not retroactively move work that started before that
  // visible-week boundary onto the new facility. Ported verbatim in intent from
  // the V11 Annex law and generalized to every operational placement.
  for (const placed of placement.facilities) {
    if (placed.status !== 'operational') continue
    const availableWeek = placed.completesWeek
    for (const workflow of operations.workflows) {
      if (!workflow.reservations.some((reservation) => reservation.facilityId === placed.facilityId)) {
        continue
      }
      const production = state.studio.activeProductions.find(
        (candidate) => candidate.id === workflow.productionId,
      )
      const elapsedProgress =
        production === undefined
          ? Number.POSITIVE_INFINITY
          : TUNING.PRODUCTION_TICKS - production.remainingTicks
      const productionDebits = state.ledger.filter(
        (entry) => entry.kind === 'production' && entry.productionId === workflow.productionId,
      )
      // `startTick` is reservation-time evidence only for workflows that actually
      // claim a placed facility. Bound its relation to the stored countdown here
      // so a forged save cannot move that clock forward to launder a
      // pre-completion allocation.
      invariant(
        production !== undefined &&
          Number.isInteger(production.startTick) &&
          production.startTick >= 0 &&
          production.startTick <= state.market.tick,
        `production "${workflow.productionId}" has an invalid or future startTick`,
      )
      invariant(
        Number.isInteger(production.remainingTicks) &&
          production.remainingTicks >= 1 &&
          production.remainingTicks <= TUNING.PRODUCTION_TICKS,
        `production "${workflow.productionId}" has an invalid remainingTicks`,
      )
      invariant(
        elapsedProgress <= state.market.tick - production.startTick,
        `production "${workflow.productionId}" advanced farther than its startTick permits`,
      )
      invariant(
        productionDebits.length === 1 && productionDebits[0]!.week === production.startTick,
        `production "${workflow.productionId}" placed-facility reservation disagrees with its authoritative greenlight week`,
      )
      // P09 W1 correction: the reservation-time evidence depends on WHEN a
      // capability is acquired. Development & Casting is taken in the
      // development phase at greenlight and sticky-retained (the V11 Annex law,
      // verbatim); a soundstage is taken at rehearsal entry and stamped
      // (`bindings.heldSinceWeek`) — a picture greenlit while its stage was still
      // rising legitimately holds it from the stamp, never from the greenlight
      // week. A capability whose acquisition week is not persisted (post) has no
      // evidence to judge and is not judged here — recorded as a P09 deferred
      // item, not silently laundered.
      const evidenceWeek = placedReservationEvidenceWeek(workflow, placed.facilityId, productionDebits[0]!.week)
      if (evidenceWeek !== null) {
        invariant(
          evidenceWeek >= availableWeek,
          `production "${workflow.productionId}" cannot reserve ${
            placed.blueprintId === DEVELOPMENT_CASTING_ANNEX_BLUEPRINT.id
              ? 'the Annex'
              : (blueprintById(placed.blueprintId)?.name ?? placed.facilityId)
          } before Week ${String(availableWeek)}`,
        )
      }
    }
    for (const screenplay of state.scriptDevelopment.projects) {
      if (screenplay.reservation?.facilityId !== placed.facilityId) continue
      const reservationWeek =
        screenplay.status === 'drafting'
          ? screenplay.commissionedWeek
          : screenplay.status === 'rewriting' && screenplay.dueWeek !== null
            ? screenplay.dueWeek - 1
            : -1
      invariant(
        reservationWeek >= availableWeek,
        `screenplay "${screenplay.id}" cannot reserve the Annex before Week ${String(availableWeek)}`,
      )
    }
    for (const session of state.castingSessions.sessions) {
      if (session.reservation?.facilityId !== placed.facilityId) continue
      invariant(
        session.startedWeek >= availableWeek,
        `casting session "${session.id}" cannot reserve the Annex before Week ${String(availableWeek)}`,
      )
    }
  }

  assertStudioConstructionInvariants(state, {
    retirementWriting: options?.retirementWriting,
    carriedProduction: options?.carriedProduction,
    professionAtWeek: options?.professionAtWeek,
    facilityPolicy: 'placement-v12',
    // P13B-S4: the bodies a conversion has CLOSED. The registry law stays exact —
    // a zero-capacity entry is legal exactly for these ids and for no other.
    offlineFacilityIds: offlineFacilityIds(placement),
    ...(configured
      ? {}
      : {
          foundingFacilities: foundingFacilitiesOf(property),
          expectedFacilities:
            capacityProvidingPlacedFacilities(placement).map(placedStudioFacility),
        }),
  })
}

/**
 * The week a production's reservation of ONE placed facility can be evidenced
 * to have begun, or null when the engine does not persist it:
 *   • development-casting → the greenlight week (acquired in the development
 *     phase, sticky-retained across later phases);
 *   • soundstage → `bindings.heldSinceWeek` when the binding names this facility,
 *     else the greenlight week (a soundstage reservation without a stamp is
 *     judged conservatively);
 *   • anything else → null (no persisted acquisition week).
 */
function placedReservationEvidenceWeek(
  workflow: ProductionWorkflow,
  facilityId: string,
  greenlightWeek: number,
): number | null {
  const reservation = workflow.reservations.find((entry) => entry.facilityId === facilityId)
  if (reservation === undefined) return null
  switch (reservation.capability) {
    case 'development-casting':
      return greenlightWeek
    case 'soundstage':
      return workflow.bindings.stageFacilityId === facilityId && workflow.bindings.heldSinceWeek !== null
        ? workflow.bindings.heldSinceWeek
        : greenlightWeek
    default:
      return null
  }
}

// ── read model ───────────────────────────────────────────────────────────────

/**
 * The legacy Annex request: the `development-casting-annex` blueprint at the
 * origin of the legacy expansion parcel. This is the ONE definition the retained
 * `startDevelopmentCastingAnnex` action and its read model both use, which is why
 * V12 has no second copy of the Annex's legality.
 */
export function legacyAnnexPlacementRequest(property: PropertyState): PlacementRequest {
  const parcel = parcelById(property, LEGACY_EXPANSION_PARCEL_ID)
  if (parcel === null) {
    throw new Error('placement: the legacy expansion parcel is missing from the lot')
  }
  return {
    blueprintId: DEVELOPMENT_CASTING_ANNEX_BLUEPRINT.id,
    origin: { gx: parcel.rect.x0, gy: parcel.rect.y0 },
  }
}

/**
 * P09 §16 (property-driven law): the legacy Annex shortcut is an ENDOWED-lot
 * affordance — it exists exactly when the property carries the reserved legacy
 * expansion parcel. A bare lot has no such parcel, so the shortcut is simply not
 * offered there (the Build catalogue is the one construction path), and the read
 * model must say so rather than throw.
 */
export function legacyAnnexOffered(property: PropertyState): boolean {
  return parcelById(property, LEGACY_EXPANSION_PARCEL_ID) !== null
}

function legacyAnnexPlacementRequestOrNull(property: PropertyState): PlacementRequest | null {
  const parcel = parcelById(property, LEGACY_EXPANSION_PARCEL_ID)
  if (parcel === null) return null
  return {
    blueprintId: DEVELOPMENT_CASTING_ANNEX_BLUEPRINT.id,
    origin: { gx: parcel.rect.x0, gy: parcel.rect.y0 },
  }
}

/** The Annex-class placement standing on the legacy expansion parcel, if any. */
export function legacyAnnexPlacement(placement: StudioPlacement): PlacedFacility | null {
  for (const placed of placement.facilities) {
    if (
      placed.blueprintId === DEVELOPMENT_CASTING_ANNEX_BLUEPRINT.id &&
      placed.parcelId === LEGACY_EXPANSION_PARCEL_ID
    ) {
      return placed
    }
  }
  return null
}

/**
 * The retained Development & Casting Annex read model, now a PROJECTION over the
 * placement root. Its shape is unchanged so every accepted surface built on it
 * keeps working; its truth comes from the one authority. `projectId`/`facilityId`
 * widen to `string` because a second Annex-class placement takes a suffixed
 * identity — the legacy-parcel placement still reports the exact V11 identities.
 */
export type StudioConstructionView = {
  mode: 'legacy' | 'managed'
  status: 'legacy' | 'vacant' | 'building' | 'operational'
  parcelId: string | null
  projectId: string | null
  facilityId: string | null
  name: string
  capex: number
  durationWeeks: number
  currentWeek: number
  cash: number
  cashAfter: number
  affordability: Affordability
  canStart: boolean
  startedWeek: number | null
  dueWeek: number | null
  completedWeek: number | null
  completedAdvances: number
  remainingAdvances: number
  currentDevelopmentCastingCapacity: number
  completedCapacityGain: 0 | 1
  consequence: string
}

export function studioConstructionView(
  state: GameState,
  // The committed facilities observatory projects arbitrary counterfactual
  // capacity and therefore keeps its explicit `configured` policy, exactly as it
  // did under V11. Every live surface uses the default: the full V12 authority.
  options?: { facilityPolicy?: 'placement-v12' | 'configured' },
): StudioConstructionView {
  assertLiveStudioPlacementInvariants(state, {
    facilityPolicy: options?.facilityPolicy ?? 'placement-v12',
  })
  const blueprint = DEVELOPMENT_CASTING_ANNEX_BLUEPRINT
  const placed = legacyAnnexPlacement(state.placement)
  const status =
    state.placement.mode === 'legacy'
      ? 'legacy'
      : placed === null
        ? 'vacant'
        : placed.status === 'underConstruction'
          ? 'building'
          : 'operational'
  const plannedDuration = placed ? placed.completesWeek - placed.placedWeek : blueprint.buildWeeks
  const completedAdvances =
    placed === null
      ? 0
      : placed.status === 'operational'
        ? plannedDuration
        : Math.max(0, Math.min(plannedDuration, state.market.tick - placed.placedWeek))
  const remainingAdvances =
    placed === null || placed.status === 'operational'
      ? 0
      : Math.max(0, Math.min(blueprint.buildWeeks, placed.completesWeek - state.market.tick))
  const affordability = canAfford(state, blueprint.capex)
  const currentDevelopmentCastingCapacity = state.operations.facilities
    .filter((facility) => facility.capability === 'development-casting')
    .reduce((sum, facility) => sum + facility.capacity, 0)
  // P09 §16: on a lot without the reserved legacy parcel the shortcut is not
  // offered at all — never a thrown snapshot, never a phantom parcel id.
  const property = propertyOf(state)
  const annexRequest = legacyAnnexPlacementRequestOrNull(property)
  const offered = annexRequest !== null

  return {
    mode: state.placement.mode,
    status,
    parcelId: state.placement.mode === 'managed' && offered ? LEGACY_EXPANSION_PARCEL_ID : null,
    projectId: placed?.projectId ?? null,
    facilityId: placed?.facilityId ?? null,
    name: blueprint.name,
    capex: blueprint.capex,
    durationWeeks: plannedDuration,
    currentWeek: state.market.tick,
    cash: state.studio.cash,
    cashAfter: state.studio.cash - blueprint.capex,
    affordability,
    canStart:
      annexRequest !== null &&
      placementRegimeReady(state) &&
      annexCanonicalProductionIdCollision(state) === null &&
      queryPlacement(state, annexRequest).ok,
    startedWeek: placed?.placedWeek ?? null,
    dueWeek: placed?.completesWeek ?? null,
    completedWeek: placed === null || placed.status !== 'operational' ? null : placed.completesWeek,
    completedAdvances,
    remainingAdvances,
    currentDevelopmentCastingCapacity,
    completedCapacityGain: status === 'operational' ? 1 : 0,
    consequence:
      status === 'legacy'
        ? 'Studio Development becomes available after managed studio operations are activated.'
        : status === 'vacant' && !offered
          ? 'This lot has no reserved Annex parcel. Development & Casting capacity is built from the Build catalogue.'
          : status === 'vacant'
          ? 'Build one additional shared Development & Casting slot. This does not raise the production ceiling or guarantee another release.'
          : status === 'building'
            ? 'Construction is committed. The Annex becomes available after the completing weekly advance; no work is reallocated during that advance.'
            : 'The Annex is operational and contributes one shared Development & Casting slot.',
  }
}

export type PlacementParcelView = {
  id: string
  label: string
  terrain: LotParcel['terrain']
  rect: LotParcel['rect']
  roadFrontage: boolean
  occupiedCells: number
  placedFacilityIds: number[]
}

export type PlacedFacilityView = {
  id: number
  blueprintId: string
  name: string
  facilityId: string
  parcelId: string
  origin: LotCell
  cells: LotCell[]
  /**
   * P13B-S6: the LOT view keeps the two-value law. Only an INSTALLATION can be
   * cancelled and this view carries bodies alone, so the third value is
   * unreachable here — asserted in the mapping below rather than assumed.
   */
  status: Exclude<PlacedFacility['status'], 'cancelled'>
  placedWeek: number
  completesWeek: number
  weeksRemaining: number
  weeklyOperatingCost: number
}

export type PlacementCatalogView = {
  blueprintId: string
  name: string
  capability: FacilityBlueprint['capability']
  capacity: number
  footprint: FacilityBlueprint['footprint']
  clearanceRing: number
  requiresRoadAccess: boolean
  buildWeeks: number
  cost: number
  weeklyOperatingCost: number
  affordable: boolean
  /**
   * C1-M2 — the catalog's unlock surface, which C1-M5 renders.
   *
   * `available` and `unmet` answer "is this greyed out, and what do I tell the
   * player?" WITHOUT a site: a catalog list has no origin under a cursor, so it
   * can never get its answer from a placement quote. `unmet[].reason` is the copy
   * to show, in authored order.
   */
  available: boolean
  unmet: UnmetRequirement[]
  /** Placements of this blueprint that already stand, in any status. */
  instanceCount: number
  /** The authored allowance, or null when unlimited. */
  maxInstances: number | null
  /** True when the allowance is used up — a distinct, separately worded lock. */
  atInstanceLimit: boolean
  /**
   * C1-M8 — the OPERATIONAL blueprint that makes building this one add nothing,
   * or null. The effects authority's own answer (`supersedingOperationalBlueprintId`),
   * carried so a catalog can qualify an effect sentence that is true in general
   * and worthless right now: a Development Office II still adds +4 EST, but not
   * to a studio whose Office III is already standing.
   *
   * It is NOT a lock. A superseded entry stays buildable — the player may have a
   * reason — it simply stops promising something it would not deliver.
   */
  supersededBy: string | null
  /**
   * P09 §10.3 — the ONE row a bare lot must build next (its founding office while
   * none is committed). A sorting/tagging fact from the engine, never an unlock.
   */
  neededNow: boolean
  /**
   * True when the entry is buildable somewhere in principle right now: unlocked,
   * within its allowance, and affordable. It deliberately says nothing about
   * whether a legal SITE exists — that is a per-origin question and belongs to
   * `queryPlacement`. A catalog that claimed otherwise would be guessing.
   */
  buildable: boolean
}

export type StudioPlacementView = {
  mode: StudioPlacement['mode']
  currentWeek: number
  cash: number
  buildEnabled: boolean
  lotWidth: number
  lotDepth: number
  parcels: PlacementParcelView[]
  placements: PlacedFacilityView[]
  catalog: PlacementCatalogView[]
  weeklyOperatingCost: number
}

/**
 * The one snapshot a build-mode surface needs. It re-derives everything from
 * state; nothing here is stored, and no preview lives in simulation state.
 */
export function studioPlacementView(state: GameState): StudioPlacementView {
  const property = propertyOf(state)
  const edited = state.lotRoadwork ? effectiveRoutes(state, state.property).grid : null
  const connected = edited ? connectedVehicleRoads(property, edited) : null
  const parcels: PlacementParcelView[] = property.parcels.map((parcel) => {
    const ids: number[] = []
    let cells = 0
    for (const placed of state.placement.facilities) {
      let touches = false
      for (const cell of placed.cells) {
        const inside =
          cell.gx >= parcel.rect.x0 &&
          cell.gx <= parcel.rect.x1 &&
          cell.gy >= parcel.rect.y0 &&
          cell.gy <= parcel.rect.y1
        if (inside) {
          cells++
          touches = true
        }
      }
      if (touches) ids.push(placed.id)
    }
    return {
      id: parcel.id,
      label: parcel.label,
      terrain: parcel.terrain,
      rect: parcel.rect,
      roadFrontage: connected ? hasVehicleFrontage(parcel, connected) : parcelHasRoadFrontage(property, parcel),
      occupiedCells: cells,
      placedFacilityIds: ids,
    }
  })

  const placements: PlacedFacilityView[] = state.placement.facilities.filter((placed) => placed.installation === undefined).map((placed) => {
    const blueprint = blueprintById(placed.blueprintId)
    if (blueprint === null) {
      throw new Error(`placement view: unknown blueprint "${placed.blueprintId}"`)
    }
    if (placed.status === 'cancelled') {
      throw new Error(`placement view: placed facility ${String(placed.id)} is a cancelled body, which no verb can produce`)
    }
    return {
      id: placed.id,
      blueprintId: placed.blueprintId,
      name: placedStudioFacility(placed).name,
      facilityId: placed.facilityId,
      parcelId: placed.parcelId,
      origin: placed.origin,
      cells: placed.cells,
      status: placed.status,
      placedWeek: placed.placedWeek,
      completesWeek: placed.completesWeek,
      weeksRemaining:
        placed.status === 'operational' ? 0 : Math.max(0, placed.completesWeek - state.market.tick),
      weeklyOperatingCost: blueprint.weeklyOperatingCost,
    }
  })

  return {
    mode: state.placement.mode,
    currentWeek: state.market.tick,
    cash: state.studio.cash,
    buildEnabled: placementRegimeReady(state),
    lotWidth: property.bounds.width,
    lotDepth: property.bounds.depth,
    parcels,
    placements,
    catalog: FACILITY_BLUEPRINTS.filter((blueprint) => blueprint.installationTargetCapability === undefined).map((blueprint) => {
      const availability = evaluateBlueprintRequirements(state, blueprint, FACILITY_BLUEPRINTS)
      const atLimit = blueprintAtInstanceLimitFor(state, blueprint)
      const affordable = canAfford(state, blueprint.capex).ok
      return {
        blueprintId: blueprint.id,
        name: blueprint.name,
        capability: blueprint.capability,
        capacity: blueprint.capacity,
        footprint: blueprint.footprint,
        clearanceRing: blueprint.clearanceRing,
        requiresRoadAccess: blueprint.requiresRoadAccess,
        buildWeeks: blueprint.buildWeeks,
        cost: blueprint.capex,
        weeklyOperatingCost: blueprint.weeklyOperatingCost,
        affordable,
        available: availability.available,
        unmet: availability.unmet,
        instanceCount: blueprintInstanceCount(state.placement, blueprint.id),
        maxInstances: effectiveBlueprintMaxInstances(state, blueprint),
        atInstanceLimit: atLimit,
        supersededBy: supersedingOperationalBlueprintId(state, blueprint.id),
        buildable: availability.available && !atLimit && affordable,
        neededNow: blueprintNeededNow(state, blueprint),
      }
    }),
    weeklyOperatingCost: weeklyPlacementOperatingCost(state.placement),
  }
}
