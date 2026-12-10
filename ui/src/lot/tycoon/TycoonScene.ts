// ── TycoonScene — the Studio Lot as a navigable isometric property ────────────
//
// This scene replaces the fixed painted district (`../hollywood/HollywoodScene.ts`,
// retained behind its flag as rollback) with the thing the Owner's ruling asked for: a
// studio you look at from above, move a camera over, and click parts of.
//
// What it owns
//   • the whole graded property on a 28×26 isometric grid (`./world.ts`), with all nine
//     addressable places present as physical footprints, plus roads, plaza, aprons, the
//     Annex parcel and the Scenery & Service yard;
//   • a true tycoon camera — absolute zoom 0.32…1.90 at the cursor, drag / WASD / arrow
//     / edge pan, named framings, and three LOD bands;
//   • the SAME host-facing event and command surface Operation Hollywood established, so
//     every existing panel, verb and retained workspace keeps working unchanged.
//
// What it does NOT own: any simulation rule. It reads a `StudioLotSnapshot` and paints.
// No route timer, tween or update() tick advances a task, a production or a build
// (shift law 2). Every scene handler accepts only events whose native target is the game
// canvas (shift law 7), so over-canvas React chrome always wins its own clicks.

import Phaser from 'phaser'
import { confirmedStaffPath, staffWalkFrame } from './staffWalk.ts'
import type {
  BuildingId,
  LotCellPoint,
  LotGridRect,
  LotParcelState,
  LotPersonState,
  LotPlacedFacilityState,
  LotPlacementProjection,
  LotPresenceProjection,
  ProductionOperationsState,
  StudioLotSnapshot,
} from '../snapshot/StudioLotSnapshot'
import { buildingLabelFor, placedBuildingId } from '../snapshot/StudioLotSnapshot'
import {
  LEGACY_ANNEX_PARCEL_ID,
  composeWorldBuildings,
  worldBounds,
  worldBuildingById,
  worldBuildingByPlaceId,
  type WorldBuilding,
} from './buildings.ts'
import {
  presenceOccupantCounts,
  presenceStands,
  type PresencePersonHome,
  type PresenceStand,
} from './presence.ts'
import {
  PLAYBACK_DURATION_MS,
  PLAYBACK_WITNESSED_BEAT_SPEED_CEILING,
  personPositionAt,
  playbackFinished,
} from './playback.ts'
import { operationalAnnexWorkContext } from '../snapshot/annexWork.ts'
import { gateHiringCandidateContext } from '../snapshot/gateHiring.ts'
import {
  activeProductionCompanyContexts,
  lotPeopleForCompanyPresentation,
} from '../snapshot/productionCompany.ts'
import { sceneryLoadInContext } from '../snapshot/sceneryLoadIn.ts'
import { lotAmbientGrounds } from '../snapshot/ambientGrounding.ts'
import {
  THEATER_MAX_FREIGHT_ELEMENTS,
  lotBodyTheaterStates,
  lotCallBoard,
  lotSceneryHauls,
  theaterCallBoardLines,
  type LotBodyTheaterState,
  type LotCallBoardPlacard,
  type LotSceneryHaul,
} from '../snapshot/weekTheater.ts'
import { stage7ProductionDetailContext } from '../snapshot/stage7Production.ts'
import { TILE_H, TILE_W, gridToScreen, screenToGrid } from '../scene/iso.ts'
import { Rng } from '../scene/rng.ts'
import {
  ROLE_ATLAS_DECODED_BYTES,
  ROLE_ATLAS_FRAME_COUNT,
  ROLE_ATLAS_FRAME_HEIGHT,
  ROLE_ATLAS_FRAME_WIDTH,
  ROLE_ATLAS_RENDER_SCALE,
  directionFromDelta,
  isRoleAtlasRuntimeManifest,
  roleAtlasFrame,
  type RoleAtlasDirection,
  type RoleAtlasRole,
  type RoleAtlasRuntimeManifest,
} from '../hollywood/roleAtlas.ts'
import type {
  HollywoodEvent,
  HollywoodFailureReason,
  HollywoodGateVisitorPresentation,
  HollywoodPerformance,
} from '../hollywood/HollywoodScene.ts'
import {
  lotChromeWithSetLines,
  lotSetDressings,
  lotSetWorkByBuilding,
} from '../snapshot/setDressing.ts'
import { WARM as C } from './palette.ts'
import {
  AUTHORED_STAGE_A_KEY,
  AUTHORED_STAGE_B_KEY,
  FALLBACK_PEOPLE_BYTES,
  TYCOON_BUILDING_TEX,
  TYCOON_PROP_TEX,
  bakeBlueprintTexture,
  bakeTycoonTextures,
  pointStageAtAuthored,
} from './assets.ts'
import {
  AMBIENT_ROUTES,
  ANNEX_PLACE_ID,
  APRONS,
  CAMERA_FRAMINGS,
  LOT_D,
  LOT_W,
  DIRECTOR_ROUTE,
  FOCUS_COMFORT_MARGIN_PX,
  GHOST_FILL_ALPHA,
  GROUND_SCORCH_THRESHOLD,
  GROUND_VERGE_BONUS,
  backlotDressing,
  gridNoise,
  groundDryness,
  GUIDANCE_MARKER_ALPHA_STATIC,
  GUIDANCE_MARKER_FILL_ALPHA,
  GUIDANCE_MARKER_PULSE_MS,
  GUIDANCE_MARKER_SPREAD,
  guidanceMarkerAlpha,
  chromeStrokeWidth,
  EXPANSION_PADS,
  GATE_PLACE_ID,
  PARKING,
  PATHS,
  PERSON_HOME,
  PERSON_HOME_JITTER,
  PLAZA,
  PUBLICITY_PLACE_ID,
  ROADS,
  SERVICE_YARD_PLACE_ID,
  STAGE_7_PLACE_ID,
  YARD_PADS,
  YARD_REGION,
  ZOOM_MAX,
  ZOOM_MIN,
  blueprintPresentation,
  clampZoom,
  establishedDressing,
  landscaping,
  lodBandFor,
  panCentreIntoView,
  personHomeSlotOffset,
  reframedZoom,
  type AmbientGroundName,
  type CameraFraming,
  type GridPoint,
  type GroundKind,
  type LodBand,
  type Rect,
  type WorldBox,
} from './world.ts'

const hw = TILE_W / 2
const hh = TILE_H / 2

/**
 * Three reading distances, crisp and hysteresis-free (code-mining ledger entry 4):
 *
 *   institution — silhouettes and status COLOUR only, no text at all.
 *   operations  — the default whole-property framing: names, status badges, people at
 *                 work, nameplate on the selected person only.
 *   people      — nameplates on every named person; badges step aside.
 *
 * Both boundaries are fit-relative and live in ./world.ts, so they can be checked without
 * a renderer. Chrome is counter-scaled to a constant SCREEN size inside its bands, so a
 * label never shrinks below legibility — it disappears instead.
 */

const FONT_SERIF = 'Georgia, "Iowan Old Style", "Times New Roman", serif'
const FONT_SANS = 'Avenir, "Helvetica Neue", Arial, sans-serif'

/** The lit wall plane runs down-right at atan(hh/hw); painted signage lies along it. */
const WALL_ANGLE_DEG = (Math.atan2(hh, hw) * 180) / Math.PI

const ROLE_ATLAS_MANIFEST_URL = '/lot/hollywood/role-atlas-v1.json'
const ROLE_ATLAS_IMAGE_URL = '/lot/hollywood/role-atlas-v1.png'
const ROLE_ATLAS_CACHE_KEY = 'hollywood-role-atlas-manifest-v1'
const ROLE_ATLAS_TEXTURE_KEY = 'hollywood-role-atlas-v1'

const PERFORMANCE_WARMUP_FRAMES = 120
const PERFORMANCE_SAMPLE_FRAMES = 240
const SCENERY_SWEEP_DURATION_MS = 1_200
const ROUTE_SEGMENT_MS = 1_100
/** How long a selection's bring-into-view glide takes. Pan only — zoom never moves. */
const FOCUS_PAN_MS = 520
/**
 * World-space headroom above a footprint's ground quad when framing it. A building's
 * painted mass and its counter-scaled sign both stand above the tiles it occupies.
 */
const FOOTPRINT_HEADROOM = 120
/** How faint the body being carried stands while its ghost is live (C1-M3b). */
const CARRIED_BODY_ALPHA = 0.42
const SELECTED_PERSON_TINT = 0xffe6a0
const SELECTED_COMPANY_TINT = 0xbfe3d6
const OTHER_COMPANY_ALPHA = 0.72

/**
 * How far beyond the graded property the ground render texture reaches, in world px
 * (C2a-M5x, 00H priorities 7-8).
 *
 * Was 320 × 200 — just enough to hide the diamond's edge. The frame at the
 * whole-property framing is ~3,460 × 2,140 world px, so the four triangles the diamond
 * cannot reach were a THIRD of the picture and every one of them was flat sand. These
 * margins carry the hills, the groves and the public street instead. The cost is render
 * texture area, not display objects: the surround is baked into the SAME single
 * `tier:ground` texture as the tiles, so this pass adds zero objects and zero draw calls.
 */
const GROUND_MARGIN_X = 500
const GROUND_MARGIN_Y = 380

/** Blend two packed 0xRRGGBB colours. The surround's only colour arithmetic. */
function mixRgb(from: number, to: number, t: number): number {
  const lerp = (a: number, b: number): number => Math.round(a + (b - a) * t)
  return (
    (lerp((from >> 16) & 0xff, (to >> 16) & 0xff) << 16) |
    (lerp((from >> 8) & 0xff, (to >> 8) & 0xff) << 8) |
    lerp(from & 0xff, to & 0xff)
  )
}

const DEPTH = {
  ground: -1_000_000,
  /** Parcel hit areas sit BELOW every building, so a building always wins an overlap. */
  parcelZone: 0.05,
  buildingZoneBase: 0.5,
  yardZone: 0.2,
  worldOverlay: 200_000,
  /** The build-mode ghost paints above world overlays but below the selection ring. */
  placementPreview: 400_000,
  selection: 700_000,
  label: 900_000,
  nameplate: 950_000,
  flash: 960_000,
} as const

/**
 * The legacy fixed Annex parcel. Its ground is already owned by the `expansion` place
 * and painted by `paintExpansion`, so the generic placement layer stands off it — one
 * piece of ground, one owner (shift law 10).
 */
const ANNEX_PARCEL_ID = LEGACY_ANNEX_PARCEL_ID

/**
 * Ghost verdict colours. Deliberately NOT the status-lamp greens/reds: a preview is
 * chrome over the world, so it reads at full saturation against the warm palette.
 * Colour is never the only channel — the caption states the verdict in words and the
 * Build button's own enabled-state carries it into the DOM.
 */
const PREVIEW_OK = 0x5fd08a
const PREVIEW_BAD = 0xe2604f
/** How tall the ghost's massing hint stands, in screen px at zoom 1. */
const PREVIEW_MASS_HEIGHT = 54

type Point = { x: number; y: number }

/**
 * The build-mode ghost, handed down from the host. It is PURE PRESENTATION and it is
 * never derived here: `ok` and every per-cell verdict come from the Engine's own
 * `queryPlacement`, which the host runs once per draft revision. Nothing in this shape
 * enters simulation state — Entry 2's cautionary tale about donor ghosts living as real
 * world elements is the reason the preview is its own UI-only layer.
 */
export type TycoonPlacementPreview = {
  blueprintId: string
  /** The parcel the ghost is bounded to, or null when it roams (a move, C1-M3b). */
  parcelId: string | null
  origin: LotCellPoint
  cells: { gx: number; gy: number; ok: boolean }[]
  ok: boolean
  /** One short caption painted with the ghost: the quote, or the primary rejection. */
  caption: string
}

/** The bounded build flow the world is currently inside, or null. */
export type TycoonBuildMode = {
  /**
   * The parcel the flow is bounded to, or NULL when the ghost roams (C1-M3b).
   *
   * A BUILD is chosen from one parcel's catalog and its ghost is clamped inside that
   * parcel. A MOVE is a building the player already owns, carried; where it may land is
   * the quote's question, not a parcel's, so its ghost is clamped only to the property.
   */
  parcelId: string | null
  footprint: { width: number; depth: number }
  /**
   * C1-M3b: the placement being RE-SITED, or absent for a new build.
   *
   * The world uses it for ONE presentation job — marking the body the player is holding,
   * so a move reads as picking this building up rather than buying another one. It
   * decides no legality; the host's quote already carries it to the engine.
   */
  movingPlacementId?: number
}

export type TycoonEvent =
  | HollywoodEvent
  /** A physical place was activated: the host runs the exact same verb the DOM list runs. */
  | { type: 'building'; buildingId: BuildingId }
  /** A parcel of the studio's own ground was activated. */
  | { type: 'parcel'; parcelId: string }
  /** A build-mode origin was pointed at. Presentation intent only; it commits nothing. */
  | { type: 'build-origin'; parcelId: string | null; origin: LotCellPoint }

export type TycoonSceneData = {
  snapshot: StudioLotSnapshot
  onEvent: (event: TycoonEvent) => void
  reducedMotion?: boolean
}

/**
 * One addressable body's runtime objects.
 *
 * `label` / `badge` / `chip` are NULL for a facility the studio built (C1-M1b): a placed
 * facility already carries its own single caption, painted by `paintPlacementLabel` from
 * the same truth, and stacking a second name-and-status pile over it would be two pieces
 * of chrome saying one thing. Everything that makes it ADDRESSABLE — the hit area, the
 * silhouette, the selection ring, the footprint the camera frames — is identical to an
 * authored body's, because being addressable is the whole point of the milestone.
 */
type BuildingView = {
  place: WorldBuilding
  sprite: Phaser.GameObjects.Sprite | null
  zone: Phaser.GameObjects.Zone
  label: Phaser.GameObjects.Text | null
  badge: Phaser.GameObjects.Text | null
  /** Status COLOUR, readable at every zoom including the institution band. */
  chip: Phaser.GameObjects.Arc | null
  sign: Phaser.GameObjects.Text | null
  lamp: Phaser.GameObjects.Arc | null
  /** World Y the counter-scaled chrome stack is laid out from. */
  chromeBaseY: number
  /** Screen-space silhouette used for the hit area and the selection ring. */
  silhouette: Point[]
  /** Screen-space ground diamond. */
  footprint: Point[]
  /** What the view was built from — a placed body is rebuilt when this changes. */
  signature: string
}

type StaffCommute = NonNullable<StudioLotSnapshot['staffCommutes']>[number]
type EmployeeMovement = { path: LotCellPoint[]; elapsed: number }

function cellCentre(cell: LotCellPoint): GridPoint {
  return { gx: cell.gx + 0.5, gy: cell.gy + 0.5 }
}

type RuntimePerson = {
  fact: LotPersonState
  sprite: Phaser.GameObjects.Sprite
  label: Phaser.GameObjects.Text
  homeSlot: number
  direction: RoleAtlasDirection
}

type AmbientActor = {
  sprite: Phaser.GameObjects.Sprite
  role: RoleAtlasRole
  direction: RoleAtlasDirection
  a: GridPoint
  b: GridPoint
  phase: number
  speed: number
  /** The authoritative fact this patrol stands on (C2a-M5, §4.2 / `00C`.6). */
  ground: AmbientGroundName
}


/**
 * One inert dressing prop and the cell it stands on (C1-M6b).
 *
 * The cell is the whole reason this record exists: a prop is presentation with no identity
 * and no state, but it still has to be able to STEP ASIDE when the studio builds where it
 * stands, and stepping aside is the only thing this is ever asked.
 */
type DressingProp = {
  sprite: Phaser.GameObjects.Sprite
  gx: number
  gy: number
  yielded?: boolean
}

type CosmeticRoute = { productionId: string; personId: string; elapsed: number }
type CosmeticSceneryLoadIn = { productionId: string; title: string; elapsed: number }

/**
 * One week of the engine's beat timeline, being played as presentation time.
 *
 * `week` is the projection's own week, so a snapshot that moves the studio on ends the
 * playback rather than replaying an old week's commute over new truth (law 3).
 */
type PresencePlayback = { week: number; elapsed: number }

export class TycoonScene extends Phaser.Scene {
  private snapshot!: StudioLotSnapshot
  private emitEvent!: (event: TycoonEvent) => void

  private buildings = new Map<BuildingId, BuildingView>()
  /**
   * WHICH bodies stand on the property, composed from the snapshot (C1-M1b).
   *
   * Recomputed only when a snapshot arrives. Before M1b this was `WORLD_PLACES`, a
   * closed set of nine the renderer authored; the engine owns the property now, so the
   * world's building set is state and a facility the studio built is one of them.
   */
  private worldBuildings: WorldBuilding[] = []
  /** The addressable grid this property covers. 28×26 is a STARTING point, not a cap. */
  private lotW = LOT_W
  private lotD = LOT_D
  private runtimePeople = new Map<string, RuntimePerson>()
  private ambientActors: AmbientActor[] = []
  private gateVisitor: { presentation: HollywoodGateVisitorPresentation; sprite: Phaser.GameObjects.Sprite } | null = null
  private requestedGateVisitor: HollywoodGateVisitorPresentation | null = null
  private establishedProps: Phaser.GameObjects.Sprite[] = []
  private stageCars: Phaser.GameObjects.Sprite[] = []
  /** Every dressing prop with the CELL it stands on, so it can yield to a real body. */
  private dressingProps: DressingProp[] = []

  private selectionGraphics: Phaser.GameObjects.Graphics | null = null
  private sceneryGraphics: Phaser.GameObjects.Graphics | null = null
  private activityGraphics: Phaser.GameObjects.Graphics | null = null
  private expansionGraphics: Phaser.GameObjects.Graphics | null = null
  private expansionLabel: Phaser.GameObjects.Text | null = null
  private yardZone: Phaser.GameObjects.Zone | null = null
  private flash: Phaser.GameObjects.Rectangle | null = null

  // ── Build Mode V1 ───────────────────────────────────────────────────────────
  /** Latest placement truth, delivered on the snapshot. Never authored here. */
  private placement: LotPlacementProjection | null = null
  private parcelZones = new Map<string, Phaser.GameObjects.Zone>()
  private parcelGraphics: Phaser.GameObjects.Graphics | null = null
  private siteGraphics: Phaser.GameObjects.Graphics | null = null
  private placementSprites = new Map<number, Phaser.GameObjects.Sprite>()
  private placementLabels = new Map<number, Phaser.GameObjects.Text>()
  /**
   * C2a-M2 §3.1/§4.2 — what each BODY says about the sets on it, this week.
   *
   * Derived from the snapshot by `../snapshot/setDressing.ts` and cached here for one
   * paint, because two chrome channels read it: the founding bodies' badge stack and the
   * placed bodies' single caption. Class A — a pure function of the settled week, so it
   * repaints identically on load, after a batch and mid-playback, and it starts no
   * ceremony and consumes no transition.
   */
  private setDressingLines = new Map<BuildingId, string[]>()
  private previewGraphics: Phaser.GameObjects.Graphics | null = null
  /** The hazard outline under the body being carried. ONE layer for the whole world. */
  private carriedGraphics: Phaser.GameObjects.Graphics | null = null
  private previewLabel: Phaser.GameObjects.Text | null = null
  private preview: TycoonPlacementPreview | null = null
  private buildMode: TycoonBuildMode | null = null
  private selectedParcelId: string | null = null
  /** Last origin reported to the host, so a mouse crossing one cell emits once. */
  private lastHoverOrigin: LotCellPoint | null = null

  private selectedPersonId: string | null = null
  private selectedPlaceId: string | null = null
  /**
   * The body the pointer is over, or null (C2a-M5x, 00H priority 5).
   *
   * Presentation only: it raises a name and a status sentence and nothing else. No verb
   * reads it, nothing is committed by it, and it is cleared when the body it names is
   * disposed so a rebuilt world can never leave a pill floating over nothing.
   */
  private hoveredBuildingId: BuildingId | null = null
  private selectedProductionId: string | null = null
  private selectedCompanyProductionId: string | null = null
  private expansionStatus: 'legacy' | 'vacant' | 'building' | 'operational' = 'legacy'

  private cosmeticRoute: CosmeticRoute | null = null
  private cosmeticSceneryLoadIn: CosmeticSceneryLoadIn | null = null

  // ── Presence on the Lot V1 ─────────────────────────────────────────────────
  /** Latest presence truth, delivered on the snapshot. Never authored here. */
  private presence: LotPresenceProjection | null = null
  /** This week's stands, recomputed only when a snapshot arrives — never per frame. */
  private staffLocations = new Map<string, StaffCommute>()
  private walkingStaff = new Map<string, EmployeeMovement>()
  private presenceStandsById = new Map<string, PresenceStand>()
  /** How many people the engine says are at each authored place this week. */
  private presenceOccupants = new Map<BuildingId, number>()
  private presencePlacementOccupants = new Map<number, number>()
  private presencePlayback: PresencePlayback | null = null
  /** The one ground cue under every waiting queue. One object, not one per person. */
  private presenceGraphics: Phaser.GameObjects.Graphics | null = null

  // ── Studio Week Theater V1 (C2a-M5, §4.2) ──────────────────────────────────
  /** The whole plant's ground layer: freight, aprons, and the marks a body wears. */
  private theaterGraphics: Phaser.GameObjects.Graphics | null = null
  /**
   * One crew cluster per job the engine's week theater publishes (C2a-M5x).
   * Keyed by subject, so a week that changes what is happening moves people rather
   * than churning objects, and a week that ends a job takes its crew off the lot.
   */
  private theaterCrews = new Map<string, Phaser.GameObjects.Sprite>()
  /** One Call Board placard per contended body. Reused across repaints. */
  private callBoards = new Map<string, Phaser.GameObjects.Text>()
  /**
   * The week's projection, DERIVED ONCE per snapshot.
   *
   * The same law `recomputePresence` states: a projection recomputed sixty times a
   * second would be a renderer pretending to own a simulation. The paint below runs
   * per frame while a week is playing (the freight has to cross its leg), so what it
   * reads has to be a cached VALUE, not a fresh derivation.
   */
  private theaterBodies: LotBodyTheaterState[] = []
  private theaterHauls: LotSceneryHaul[] = []
  private theaterBoards: LotCallBoardPlacard[] = []
  /**
   * Which authoritative facts are true this week, for the grounded ambient patrols
   * (§4.2, `00C`.6). `null` means this studio publishes no authority to ground
   * against — a legacy world — and every patrol keeps its shipped behaviour.
   */
  private ambientGrounds: Set<AmbientGroundName> | null = null

  // ── Guidance World Marker V1 (M-D) ─────────────────────────────────────────
  /**
   * ONE object for the whole property, exactly like the presence queue cue: the world
   * marks at most one building at any time, so a second layer could only ever be a
   * second marker. Presentation only — it paints where the HOST says the picture's next
   * step points, decides no step, and completes no work (shift law 2).
   */
  private guidanceGraphics: Phaser.GameObjects.Graphics | null = null
  /** The building the host last named. Renderer state; never read off the snapshot. */
  private guidanceTarget: BuildingId | null = null
  /** Where the marker is in its slow breath. Reset when the target changes. */
  private guidanceElapsed = 0

  private reducedMotion = false
  /**
   * Living Turn V1's pace (§4.1). 1 is the shipped week exactly; the loop only ever
   * sets 1, 2 or 4. Presentation-only: it scales the beat clock and is read by
   * nothing else in this scene or anywhere below it.
   */
  private playbackSpeed = 1
  private inputSuspended = false
  private roleAtlasActive = false
  private roleAtlasManifest: RoleAtlasRuntimeManifest | null = null
  private authoredStages: string[] = []

  private dragging = false
  private dragMoved = false
  private dragStart: Point = { x: 0, y: 0 }
  private scrollStart: Point = { x: 0, y: 0 }
  private pointerScreen: Point | null = null
  private wasd: Record<'up' | 'down' | 'left' | 'right', Phaser.Input.Keyboard.Key> | null = null
  private cursors: Phaser.Types.Input.Keyboard.CursorKeys | null = null
  private lodBand: LodBand = 'operations'
  /**
   * The framing the camera is holding: its zoom RELATIVE to the whole-property fit, plus
   * the world point at the centre of the viewport. Recorded every frame so a resize can
   * restore the same framing without depending on Phaser's own resize listener order.
   */
  private framing: { ratio: number; centre: Point } | null = null
  /** A centre to re-apply once Phaser has resized the camera itself. */
  private pendingReframeCentre: Point | null = null
  /** Zoom the on-canvas chrome was last counter-scaled for. */
  private chromeZoom = 1
  private fitCache: { w: number; h: number; zoom: number } | null = null

  private frameSamples: number[] = []
  private updateSamples: number[] = []
  private drawCallSamples: number[] = []
  private currentFrameDrawCalls = 0
  private drawPipelines: Phaser.Renderer.WebGL.WebGLPipeline[] = []
  private performanceWarmupFramesRemaining = PERFORMANCE_WARMUP_FRAMES
  private capturePerformanceFrame = false
  private worstFrameMs = 0
  private worstUpdateMs = 0
  private worldTextureBytes = 0

  private failureReported = false
  private failureStateApplied = false
  private retryFailurePauseAtCreate = false

  // ── lifecycle ───────────────────────────────────────────────────────────────

  init(data: TycoonSceneData): void {
    this.snapshot = data.snapshot
    this.emitEvent = data.onEvent
    this.reducedMotion = data.reducedMotion === true
  }

  preload(): void {
    const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/'
    // The people atlas is shipped art shared with the retained plate renderer. A failed
    // fetch is survivable: the procedural fallback silhouettes are always baked.
    this.load.json(ROLE_ATLAS_CACHE_KEY, ROLE_ATLAS_MANIFEST_URL)
    this.load.spritesheet(ROLE_ATLAS_TEXTURE_KEY, ROLE_ATLAS_IMAGE_URL, {
      frameWidth: ROLE_ATLAS_FRAME_WIDTH,
      frameHeight: ROLE_ATLAS_FRAME_HEIGHT,
    })
    this.load.image(AUTHORED_STAGE_A_KEY, `${base}lot/b-stage-a-h2.png`)
    this.load.image(AUTHORED_STAGE_B_KEY, `${base}lot/b-stage-b.png`)
  }

  create(): void {
    if (this.failureReported) {
      if (this.retryFailurePauseAtCreate) {
        this.retryFailurePauseAtCreate = false
        this.scene.pause()
      }
      return
    }
    try {
      bakeTycoonTextures(this)
      this.adoptAuthoredStages()
      this.roleAtlasActive = this.hasValidRoleAtlas()
      // WHAT stands here, and WHERE, is the engine's answer — read it before the first
      // tile is painted, because the ground bake itself lays a plinth under every body.
      this.adoptWorldGeometry()

      this.buildGround()
      this.buildBuildings()
      this.buildDressing()
      this.buildOverlays()
      this.buildPeople()
      this.buildAmbientLife()

      this.bindCamera()
      this.bindInput()
      this.measureWorldTextures()
      this.resetPerformanceTelemetry()
      this.bindDrawCallTelemetry()

      this.events.on(Phaser.Scenes.Events.PAUSE, this.clearPublicityVisual, this)
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        this.clearPublicityVisual()
        this.events.off(Phaser.Scenes.Events.PAUSE, this.clearPublicityVisual, this)
        // The Call Board's placards are the only text objects this scene creates
        // outside `syncBuildingViews`, so they are the only ones it has to bury.
        for (const board of this.callBoards.values()) board.destroy()
        this.callBoards.clear()
      })

      this.applySnapshot(this.snapshot)
      // Phaser is still CREATING here, so `scene.isActive()` is false and the transition
      // arm of applySnapshot deliberately declines to run. Paint current truth directly,
      // or the world's first frame would show construction defaults instead of facts.
      this.paintFromSnapshot()
      this.applyCameraPreset('overview')
      this.setReducedMotion(this.reducedMotion)
      this.emitEvent({ type: 'ready' })
    } catch {
      // Scene setup runs after the React lazy-import promise resolved, so a throw here
      // is otherwise unobservable. Convert it into the one presentation-only signal.
      this.reportFailure('scene-create-failed')
    }
  }

  private reportFailure(reason: HollywoodFailureReason): void {
    if (this.failureReported) return
    this.failureReported = true
    this.applyFailedPresentationState()
    this.emitEvent({ type: 'failure', reason })
  }

  /** View-owned failures (notably WebGL context loss) make this generation inert. */
  failClosedFromHost(): void {
    this.failureReported = true
    this.retryFailurePauseAtCreate = true
    this.applyFailedPresentationState()
  }

  private applyFailedPresentationState(): void {
    if (this.failureStateApplied) return
    this.failureStateApplied = true
    this.setInputSuspended(true)
    this.clearPublicityVisual()
    this.discardGateVisitor()
    this.clearPlaceSelection()
    this.clearParcelSelection()
    this.setBuildMode(null)
    this.setGuidanceTarget(null)
    this.scene.setVisible(false)
    this.scene.pause()
  }

  private adoptAuthoredStages(): void {
    const adopt = (stageKey: string, authoredKey: string): void => {
      if (!this.textures.exists(authoredKey)) return
      const source = this.textures.get(authoredKey).getSourceImage()
      if (!source || source.width !== 512) return
      pointStageAtAuthored(stageKey, authoredKey, source.height)
      this.authoredStages.push(authoredKey)
    }
    adopt('tw-stage-a', AUTHORED_STAGE_A_KEY)
    adopt('tw-stage-b', AUTHORED_STAGE_B_KEY)
  }

  private hasValidRoleAtlas(): boolean {
    this.roleAtlasManifest = null
    const candidate = this.cache.json.get(ROLE_ATLAS_CACHE_KEY) as unknown
    if (!isRoleAtlasRuntimeManifest(candidate) || !this.textures.exists(ROLE_ATLAS_TEXTURE_KEY)) {
      return false
    }
    const texture = this.textures.get(ROLE_ATLAS_TEXTURE_KEY)
    const source = texture.getSourceImage()
    if (source.width !== candidate.width || source.height !== candidate.height) return false
    if (source.width * source.height * 4 !== ROLE_ATLAS_DECODED_BYTES) return false
    for (let index = 0; index < ROLE_ATLAS_FRAME_COUNT; index++) {
      if (!texture.has(String(index))) return false
    }
    this.roleAtlasManifest = candidate
    return true
  }

  /**
   * Adopt the property the snapshot describes (C1-M1b).
   *
   * ONE seam, called at create and on every accepted snapshot. It replaces the composed
   * building set and the addressable bounds; it paints nothing, so it is safe to run
   * before the world exists and again after every replacement.
   */
  private adoptWorldGeometry(): void {
    const bounds = worldBounds(this.snapshot)
    this.lotW = bounds.width
    this.lotD = bounds.depth
    this.worldBuildings = composeWorldBuildings(this.snapshot)
    // A body cannot be painted from a texture that has not been baked yet.
    this.ensureBlueprintTextures()
  }

  /** One composed body by id, over the world the scene is actually painting. */
  private buildingFor(id: BuildingId): WorldBuilding | null {
    return worldBuildingById(this.worldBuildings, id)
  }

  /**
   * Make sure the body a placed blueprint wears actually exists (C1-M5).
   *
   * The founding set is baked at create; a blueprint's art is baked the FIRST time a
   * studio stands one on the property, and never before. A world nobody has built in
   * therefore costs exactly what it always did — which is what keeps the Week-0
   * decoded-bytes figure where it is pinned, without anyone re-pinning it.
   *
   * The telemetry total is re-measured when a bake happens, so the panel reports the
   * texture memory the world is really holding rather than the figure it had at boot.
   */
  private ensureBlueprintTextures(): void {
    let baked = false
    for (const building of this.worldBuildings) {
      if (building.role !== 'placed' || building.texKey === '') continue
      if (bakeBlueprintTexture(this, building.texKey)) baked = true
    }
    if (baked) this.measureWorldTextures()
  }

  // ── geometry helpers ────────────────────────────────────────────────────────

  private world(gx: number, gy: number): Point {
    return gridToScreen(gx, gy)
  }

  /** Painter's-algorithm depth from the front-most grid corner. */
  private depthAt(gx: number, gy: number, bias = 0): number {
    return (gx + gy) * 16 + bias
  }

  private footprintPoints(place: WorldBuilding): Point[] {
    const { gx, gy, fw, fd } = place
    return [
      this.world(gx, gy),
      this.world(gx + fw, gy),
      this.world(gx + fw, gy + fd),
      this.world(gx, gy + fd),
    ]
  }

  /**
   * The visible box silhouette: ground-left → ground-front → ground-right → top-right →
   * top-back → top-left. Used both as the pointer hit area and as the selection ring, so
   * what a player can click is exactly what a player can see (shift law 11).
   */
  private silhouettePoints(place: WorldBuilding, height: number): Point[] {
    const [back, right, front, left] = this.footprintPoints(place)
    const up = (p: Point): Point => ({ x: p.x, y: p.y - height })
    return [left, front, right, up(right), up(back), up(left)]
  }

  private spriteHeight(texKey: string, fw: number, fd: number): number {
    const meta = TYCOON_BUILDING_TEX[texKey]
    if (!meta) return 60
    const image = this.textures.get(meta.key).getSourceImage()
    // texH = (fw+fd)*hh + wallHeight + roofHeadroom
    return Math.max(24, image.height - (fw + fd) * hh)
  }

  // ── ground ──────────────────────────────────────────────────────────────────

  private rasterizeGround(): GroundKind[][] {
    const rng = new Rng(`${this.snapshot.sceneSeed}:tycoon-ground`)
    const grid: GroundKind[][] = []
    for (let gy = 0; gy < this.lotD; gy++) {
      grid[gy] = []
      for (let gx = 0; gx < this.lotW; gx++) {
        grid[gy][gx] = rng.chance(0.24) ? 'tw-t-lawn2' : 'tw-t-lawn'
      }
    }
    const paint = (rects: readonly Rect[], key: GroundKind, lineKey?: GroundKind): void => {
      for (const r of rects) {
        const midX = Math.round((r.x0 + r.x1) / 2)
        const midY = Math.round((r.y0 + r.y1) / 2)
        for (let gy = r.y0; gy <= r.y1; gy++) {
          for (let gx = r.x0; gx <= r.x1; gx++) {
            if (gx < 0 || gy < 0 || gx >= this.lotW || gy >= this.lotD) continue
            const onMid = lineKey !== undefined && (gx === midX || gy === midY)
            grid[gy][gx] = onMid ? lineKey : key
          }
        }
      }
    }
    paint(EXPANSION_PADS, 'tw-t-dirt')
    paint(YARD_PADS, 'tw-t-gravel')
    paint(PARKING, 'tw-t-apron')
    paint(PLAZA, 'tw-t-plaza')
    paint(PATHS, 'tw-t-path')
    paint(this.snapshot.property?.roads ?? ROADS, 'tw-t-road', 'tw-t-road-line')
    paint(APRONS, 'tw-t-apron')
    paint(this.snapshot.property?.footpaths ?? [], 'tw-t-path')
    this.scorchGround(grid)
    return grid
  }

  /**
   * The ochre pass over the finished zoning (C1-M6b).
   *
   * Two effects, one rule: a GRASS cell is repainted as the dry tone when the coordinate
   * hash says it is a scorch blotch, and a grass cell that touches traffic — a road, an
   * apron, the parking, the plaza — is a great deal more likely to be, because that is
   * where a lot is actually worn. Nothing else is touched: paving, roads, the graded
   * annex pad and the yard gravel all keep the exact tone their zoning gave them, so the
   * circulation a player reads legality from is unchanged.
   *
   * `groundDryness` is a pure function of the cell, so this is deterministic without
   * consuming any RNG at all — two paints of the same snapshot are byte-identical.
   */
  private scorchGround(grid: GroundKind[][]): void {
    const grass = (kind: GroundKind | undefined): boolean =>
      kind === 'tw-t-lawn' || kind === 'tw-t-lawn2'
    const traffic = (gx: number, gy: number): boolean => {
      const kind = grid[gy]?.[gx]
      return (
        kind === 'tw-t-road' ||
        kind === 'tw-t-road-line' ||
        kind === 'tw-t-apron' ||
        kind === 'tw-t-plaza' ||
        kind === 'tw-t-path'
      )
    }
    for (let gy = 0; gy < this.lotD; gy++) {
      for (let gx = 0; gx < this.lotW; gx++) {
        if (!grass(grid[gy]?.[gx])) continue
        const verge =
          traffic(gx - 1, gy) || traffic(gx + 1, gy) || traffic(gx, gy - 1) || traffic(gx, gy + 1)
        const dryness = groundDryness(gx, gy) + (verge ? GROUND_VERGE_BONUS : 0)
        if (dryness >= GROUND_SCORCH_THRESHOLD) grid[gy]![gx] = 'tw-t-lawn-dry'
      }
    }
  }

  private ownsGroundCell(gx: number, gy: number): boolean {
    const rects = this.snapshot.property?.ownedLandRects
    if (!rects) return gx >= 0 && gy >= 0 && gx < this.lotW && gy < this.lotD
    return rects.some(r => gx >= r.x0 && gx <= r.x1 && gy >= r.y0 && gy <= r.y1)
  }

  private buildGround(): void {
    const kinds = this.rasterizeGround()
    const corners = [
      this.world(0, 0),
      this.world(this.lotW, 0),
      this.world(this.lotW, this.lotD),
      this.world(0, this.lotD),
    ]
    const minX = Math.min(...corners.map((c) => c.x)) - hw - GROUND_MARGIN_X
    const minY = Math.min(...corners.map((c) => c.y)) - GROUND_MARGIN_Y
    const maxX = Math.max(...corners.map((c) => c.x)) + hw + GROUND_MARGIN_X
    const maxY = Math.max(...corners.map((c) => c.y)) + TILE_H + GROUND_MARGIN_Y

    const rt = this.add.renderTexture(minX, minY, maxX - minX, maxY - minY)
    rt.setOrigin(0, 0).setDepth(DEPTH.ground).setName('tier:ground')

    // The dry scrub the property was graded out of, so the lot sits in a landscape.
    const surround = this.make.graphics({ x: 0, y: 0 })
    surround.fillStyle(C.surround, 1)
    surround.fillRect(0, 0, maxX - minX, maxY - minY)
    surround.fillStyle(C.surroundEdge, 0.5)
    for (let i = 0; i < 26; i++) {
      const rng = new Rng(`${this.snapshot.sceneSeed}:scrub:${i}`)
      surround.fillEllipse(
        rng.range(0, maxX - minX),
        rng.range(0, maxY - minY),
        rng.range(60, 220),
        rng.range(24, 70),
      )
    }
    this.drawSurroundLandscape(surround, minX, minY, maxX - minX, maxY - minY)
    rt.beginDraw()
    rt.batchDraw(surround, 0, 0)
    rt.endDraw()
    surround.destroy()

    rt.beginDraw()
    for (let gy = 0; gy < this.lotD; gy++) {
      for (let gx = 0; gx < this.lotW; gx++) {
        if (!this.ownsGroundCell(gx, gy)) continue
        const s = this.world(gx + 0.5, gy + 0.5)
        rt.batchDraw(kinds[gy][gx], s.x - minX - hw, s.y - minY)
      }
    }
    rt.endDraw()

    // Plinths, drop shadows and the perimeter wall are baked into the ground so they
    // cost no display object and can never sort between a building and its own footing.
    const decals = this.make.graphics({ x: 0, y: 0 })
    this.drawGroundWear(decals, kinds, minX, minY)
    this.drawPerimeter(decals, minX, minY)
    for (const place of this.worldBuildings) {
      if (place.texKey === '') continue
      const pts = this.footprintPoints(place).map((p) => ({ x: p.x - minX, y: p.y - minY }))
      const grow = (k: number): Point[] => {
        const cx = (pts[0].x + pts[2].x) / 2
        const cy = (pts[0].y + pts[2].y) / 2
        return pts.map((p) => ({ x: cx + (p.x - cx) * k, y: cy + (p.y - cy) * k }))
      }
      // Soft drop shadow, thrown to the lower right by the upper-left key light.
      // C1-M6b DEEPENED these: the ground came up ~8 points of lightness in the ochre
      // shift, and the contact shadow is the single cue that keeps a body from floating
      // on it. Readability wins over warmth wherever the two disagree.
      for (const [k, a, dx, dy] of [
        [1.16, 0.13, 26, 13],
        [1.08, 0.17, 18, 9],
        [1.02, 0.21, 11, 6],
      ] as const) {
        decals.fillStyle(C.shadow, a)
        const s = grow(k).map((p) => ({ x: p.x + dx, y: p.y + dy }))
        decals.beginPath()
        decals.moveTo(s[0].x, s[0].y)
        for (let i = 1; i < s.length; i++) decals.lineTo(s[i].x, s[i].y)
        decals.closePath()
        decals.fillPath()
      }
      // foundation slab
      const slab = grow(1.05)
      decals.fillStyle(C.plaza, 1)
      decals.beginPath()
      decals.moveTo(slab[0].x, slab[0].y)
      for (let i = 1; i < slab.length; i++) decals.lineTo(slab[i].x, slab[i].y)
      decals.closePath()
      decals.fillPath()
      // A warm dark kerb, not the old pale one: over ochre ground a pale edge on a pale
      // slab disappears, and the slab is what tells a player where a body's ground ends.
      decals.lineStyle(1.75, C.shadow, 0.45)
      decals.strokePath()
    }
    rt.beginDraw()
    rt.batchDraw(decals, 0, 0)
    rt.endDraw()
    decals.destroy()
  }

  /**
   * THE WORLD BEYOND THE WALL (C2a-M5x, 00H priorities 7 "significantly greater
   * environmental density" and 8 "clear 1940s Hollywood character").
   *
   * A 2:1 isometric diamond in a 16:9 frame leaves four triangles the property can
   * never reach — roughly a third of the picture — and until this pass all four were
   * one flat sand fill. That is what the Owner saw as "a small green diamond in a
   * beige void". They carry a landscape now, painted in the SAME grid the studio
   * stands in so the perspective is one world:
   *
   *   • the ridge line the valley sits under, three bands deep, each paler than the
   *     one in front of it (atmospheric perspective — the surround must never compete
   *     with the studio, which is why every tone here is hazier than its equivalent
   *     inside the wall);
   *   • the orange groves 1948 Los Angeles is still mostly made of, in planted rows
   *     that run with the grid, filling the two upper wedges;
   *   • the PUBLIC STREET the Studio Gate opens onto, with sidewalks, a centre line,
   *     parked cars and a picture billboard on the far verge — and the neighbourhood
   *     of stucco-and-terracotta bungalows behind it.
   *
   * COST: zero display objects, zero draw calls, zero decoded texture bytes. Every
   * stroke here is baked into the one `tier:ground` render texture with the tiles, the
   * plinths and the perimeter wall. The only price is render-texture area, paid once at
   * create (GROUND_MARGIN_X / _Y).
   *
   * DETERMINISM: `gridNoise` only — a pure function of the coordinate. No `Math.random`,
   * no clock, and no consumed RNG stream, so two paints of one snapshot are identical.
   */
  private drawSurroundLandscape(
    g: Phaser.GameObjects.Graphics,
    minX: number,
    minY: number,
    w: number,
    h: number,
  ): void {
    const at = (gx: number, gy: number, z = 0): Point => {
      const p = this.world(gx, gy)
      return { x: p.x - minX, y: p.y - minY - z }
    }
    const fill = (pts: Point[], colour: number, alpha = 1): void => {
      g.fillStyle(colour, alpha)
      g.beginPath()
      g.moveTo(pts[0].x, pts[0].y)
      for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y)
      g.closePath()
      g.fillPath()
    }
    /** One ground quad in grid space, so the surround shares the studio's perspective. */
    const quad = (
      gx0: number,
      gy0: number,
      gx1: number,
      gy1: number,
      colour: number,
      alpha = 1,
    ): void => {
      fill([at(gx0, gy0), at(gx1, gy0), at(gx1, gy1), at(gx0, gy1)], colour, alpha)
    }
    /** True when a point is anywhere near the texture, so off-frame work is skipped. */
    const near = (p: Point): boolean =>
      p.x > -220 && p.x < w + 220 && p.y > -220 && p.y < h + 220

    // ── the hills ─────────────────────────────────────────────────────────────
    // Three ridges across the top of the frame, above the property's north corner
    // (which sits at local y = GROUND_MARGIN_Y). Back to front, dark to darker.
    const ridge = (baseY: number, amp: number, colour: number, salt: number): void => {
      const step = 74
      const pts: Point[] = [{ x: -60, y: baseY + 420 }]
      for (let x = -60; x <= w + 60; x += step) {
        const k = Math.round(x / step)
        const coarse = gridNoise(Math.floor(k / 4), salt, salt)
        const fine = gridNoise(k, salt + 7, salt + 3)
        pts.push({ x, y: baseY - coarse * amp * 1.5 - fine * amp * 0.5 })
      }
      pts.push({ x: w + 60, y: baseY + 420 })
      fill(pts, colour)
    }
    // The three baselines are TIGHT and low on purpose. The property's own north corner
    // sits at local y = GROUND_MARGIN_Y, and at the whole-property framing everything
    // above roughly 0.7 of that is behind the top bar — so a generously spaced range
    // would have put two of its three ridges where nobody can see them. Layered into
    // the visible sliver instead, which is also what a real distant range looks like.
    ridge(GROUND_MARGIN_Y * 0.79, 30, C.hillFar, 401)
    ridge(GROUND_MARGIN_Y * 0.89, 24, C.hillMid, 409)
    ridge(GROUND_MARGIN_Y * 0.97, 18, C.hillNear, 419)
    // Scrub and a ridge line of trees, so the range is a hillside not a paper cut-out.
    for (let i = 0; i < 110; i++) {
      const x = gridNoise(i, 431) * (w + 120) - 60
      const y = GROUND_MARGIN_Y * 0.97 - gridNoise(i, 433) * 26
      g.fillStyle(C.hillScrub, 0.55)
      g.fillEllipse(x, y, 18 + gridNoise(i, 437) * 22, 7 + gridNoise(i, 439) * 7)
    }
    for (let i = 0; i < 46; i++) {
      const x = gridNoise(i, 441) * (w + 120) - 60
      const y = GROUND_MARGIN_Y * 0.9 - gridNoise(i, 443) * 18
      const r = 5 + gridNoise(i, 447) * 5
      g.fillStyle(C.groveDark, 0.8)
      g.fillEllipse(x, y - r, r * 1.7, r * 1.5)
    }

    // ── the groves ────────────────────────────────────────────────────────────
    // Planted rows running with the grid: the two upper wedges the diamond cannot
    // reach are agriculture, not void. Rows are dirt-then-canopy so they read as
    // cultivated ground rather than scattered bushes.
    const groveRow = (
      gxFrom: number,
      gxTo: number,
      gy: number,
      salt: number,
    ): void => {
      const a = at(gxFrom, gy - 0.34)
      const b = at(gxTo, gy + 0.34)
      if (!near(a) && !near(b)) return
      quad(gxFrom, gy - 0.34, gxTo, gy + 0.34, C.groveRow, 0.55)
      for (let gx = gxFrom; gx <= gxTo; gx += 0.92) {
        const n = gridNoise(Math.round(gx * 8), salt)
        const p = at(gx, gy + (n - 0.5) * 0.24)
        if (!near(p)) continue
        const r = 15 + gridNoise(Math.round(gx * 8), salt + 1) * 7
        g.fillStyle(C.groveDark, 0.9)
        g.fillEllipse(p.x + 2, p.y + 3, r * 1.9, r * 1.0)
        g.fillStyle(C.grove, 1)
        g.fillEllipse(p.x, p.y - 3, r * 1.8, r * 0.94)
        g.fillStyle(C.hillFar, 0.16)
        g.fillEllipse(p.x - r * 0.4, p.y - 7, r * 0.8, r * 0.4)
      }
    }
    // west of the property (the upper-left wedge)
    for (let gy = -8; gy <= this.lotD + 9; gy += 1.5) groveRow(-9.5, -1.6, gy, 601 + gy)
    // north of the property (the upper-right wedge)
    for (let gx = -8; gx <= this.lotW + 9; gx += 1.5) {
      const a = at(gx, -9.5)
      const b = at(gx, -1.6)
      if (!near(a) && !near(b)) continue
      quad(gx - 0.34, -9.5, gx + 0.34, -1.6, C.groveRow, 0.55)
      for (let gy = -9.5; gy <= -1.6; gy += 0.92) {
        const p = at(gx + (gridNoise(Math.round(gy * 8), 701 + gx) - 0.5) * 0.24, gy)
        if (!near(p)) continue
        const r = 15 + gridNoise(Math.round(gy * 8), 703 + gx) * 7
        g.fillStyle(C.groveDark, 0.9)
        g.fillEllipse(p.x + 2, p.y + 3, r * 1.9, r * 1.0)
        g.fillStyle(C.grove, 1)
        g.fillEllipse(p.x, p.y - 3, r * 1.8, r * 0.94)
      }
    }

    // ── the public street the Gate opens onto ─────────────────────────────────
    // Outside the gy = lotD edge (lower-left on screen) and the gx = lotW edge
    // (lower-right), meeting at the property's south corner exactly as two blocks of
    // a street grid do.
    const streetRun = (
      along: 'gx' | 'gy',
      offset: number,
      from: number,
      to: number,
    ): void => {
      const band = (n0: number, n1: number, colour: number, alpha = 1): void => {
        if (along === 'gx') quad(from, offset + n0, to, offset + n1, colour, alpha)
        else quad(offset + n0, from, offset + n1, to, colour, alpha)
      }
      band(1.2, 1.9, C.sidewalk)
      band(1.9, 4.5, C.street)
      band(4.5, 5.2, C.sidewalk)
      // kerb shadow on the up-sun side, and the painted centre line in dashes
      band(1.86, 2.02, C.streetEdge, 0.45)
      for (let t = from; t < to; t += 2.2) {
        const t1 = Math.min(to, t + 1.15)
        if (along === 'gx') quad(t, offset + 3.14, t1, offset + 3.26, C.streetLine, 0.7)
        else quad(offset + 3.14, t, offset + 3.26, t1, C.streetLine, 0.7)
      }
    }
    streetRun('gx', this.lotD, -13, this.lotW + 13)
    streetRun('gy', this.lotW, -13, this.lotD + 13)

    // ── the neighbourhood over the wall ───────────────────────────────────────
    // Stucco-and-terracotta bungalows, drawn with the same upper-left key light and
    // the same value ladder as the studio's own bodies, only hazier.
    const bungalow = (gx: number, gy: number, fw: number, fd: number, salt: number): void => {
      const p = at(gx, gy)
      if (!near(p)) return
      const H = 24 + Math.round(gridNoise(salt, 811) * 12)
      const rise = 14 + Math.round(gridNoise(salt, 813) * 8)
      // contact shadow, then two wall faces, then a hip roof
      fill(
        [at(gx - 0.1, gy - 0.1), at(gx + fw + 0.2, gy - 0.1), at(gx + fw + 0.2, gy + fd + 0.2), at(gx - 0.1, gy + fd + 0.2)],
        C.shadow,
        0.16,
      )
      fill(
        [at(gx, gy + fd), at(gx + fw, gy + fd), at(gx + fw, gy + fd, H), at(gx, gy + fd, H)],
        C.neighbourWall,
      )
      fill(
        [at(gx + fw, gy), at(gx + fw, gy + fd), at(gx + fw, gy + fd, H), at(gx + fw, gy, H)],
        C.neighbourWallShade,
      )
      // A hip roof: two trapezoids to a ridge, two triangular hips at the ends. The
      // ridge is the family badge every body in this world wears (palette §roofs).
      const ridgeY = H + rise
      const cy = gy + fd / 2
      const r0 = gx + fw * 0.2
      const r1 = gx + fw * 0.8
      const eaves = 0.16
      fill(
        [at(gx - eaves, gy - eaves, H), at(gx + fw + eaves, gy - eaves, H), at(r1, cy, ridgeY), at(r0, cy, ridgeY)],
        C.neighbourRoofDark,
      )
      fill([at(gx + fw + eaves, gy - eaves, H), at(gx + fw + eaves, gy + fd + eaves, H), at(r1, cy, ridgeY)], C.neighbourRoofDark)
      fill([at(gx - eaves, gy - eaves, H), at(gx - eaves, gy + fd + eaves, H), at(r0, cy, ridgeY)], C.neighbourRoof)
      fill(
        [at(gx - eaves, gy + fd + eaves, H), at(gx + fw + eaves, gy + fd + eaves, H), at(r1, cy, ridgeY), at(r0, cy, ridgeY)],
        C.neighbourRoof,
      )
      // one lit window on the street face
      fill(
        [
          at(gx + fw * 0.34, gy + fd, H * 0.28),
          at(gx + fw * 0.62, gy + fd, H * 0.28),
          at(gx + fw * 0.62, gy + fd, H * 0.72),
          at(gx + fw * 0.34, gy + fd, H * 0.72),
        ],
        C.glassDeep,
        0.7,
      )
    }
    /** A hedge or a garden tree in a front yard — what makes a block read as lived in. */
    const yardTree = (gx: number, gy: number, salt: number): void => {
      const p = at(gx, gy)
      if (!near(p)) return
      const r = 13 + gridNoise(salt, 821) * 8
      g.fillStyle(C.shadow, 0.14)
      g.fillEllipse(p.x + 5, p.y + 3, r * 1.8, r * 0.7)
      g.fillStyle(C.groveDark, 1)
      g.fillEllipse(p.x + 2, p.y - r * 0.7, r * 1.5, r * 1.15)
      g.fillStyle(C.grove, 1)
      g.fillEllipse(p.x - 1, p.y - r * 0.95, r * 1.3, r * 1.0)
    }
    for (let gx = -14; gx < this.lotW + 14; gx += 2.7) {
      const salt = Math.round(gx * 4) + 900
      bungalow(gx, this.lotD + 6.1, 1.8 + gridNoise(salt, 831) * 0.6, 1.6, salt)
      yardTree(gx + 2.2, this.lotD + 5.7, salt + 1)
      if (gridNoise(salt, 841) > 0.36) bungalow(gx + 0.8, this.lotD + 9.0, 2.0, 1.7, salt + 2)
      if (gridNoise(salt, 845) > 0.55) bungalow(gx - 0.4, this.lotD + 11.6, 2.2, 1.8, salt + 3)
    }
    for (let gy = -14; gy < this.lotD + 14; gy += 2.7) {
      const salt = Math.round(gy * 4) + 1_100
      bungalow(this.lotW + 6.1, gy, 1.6, 1.8 + gridNoise(salt, 833) * 0.6, salt)
      yardTree(this.lotW + 5.7, gy + 2.2, salt + 1)
      if (gridNoise(salt, 843) > 0.36) bungalow(this.lotW + 9.0, gy + 0.8, 1.7, 2.0, salt + 2)
      if (gridNoise(salt, 847) > 0.55) bungalow(this.lotW + 11.6, gy - 0.4, 1.8, 2.2, salt + 3)
    }

    // ── traffic on the public street ──────────────────────────────────────────
    // Period sedans, drawn as bodies rather than sprites so they cost nothing. They
    // stand on PUBLIC ground and are never addressable: nothing outside the wall is.
    const parkedCar = (gx: number, gy: number, along: 'gx' | 'gy', salt: number): void => {
      const p = at(gx, gy)
      if (!near(p)) return
      // A car is ~0.8 of a tile, not one and a half. The first cut of this drew them at
      // 1.5 tiles in near-black and, once the street was busy enough to read as a street,
      // they merged into slabs of shadow — the exact "black blob" failure this milestone
      // spent the rest of its budget removing from the apron.
      const L = 0.82
      const W = 0.4
      const box = (z0: number, z1: number, shrink: number, colour: number): void => {
        const a = shrink * L * 0.5
        const b = shrink * W * 0.5
        const [x0, y0, x1, y1] =
          along === 'gx'
            ? [gx - L / 2 + a, gy - W / 2 + b, gx + L / 2 - a, gy + W / 2 - b]
            : [gx - W / 2 + b, gy - L / 2 + a, gx + W / 2 - b, gy + L / 2 - a]
        fill([at(x0, y1, z0), at(x1, y1, z0), at(x1, y1, z1), at(x0, y1, z1)], colour)
        fill([at(x1, y0, z0), at(x1, y1, z0), at(x1, y1, z1), at(x1, y0, z1)], colour)
        fill([at(x0, y0, z1), at(x1, y0, z1), at(x1, y1, z1), at(x0, y1, z1)], colour)
      }
      // Never the near-black of a real 1948 sedan: on public ground, at this size, value
      // has to stay inside the surround's own band or the street reads as a hole.
      const tone = gridNoise(salt, 851)
      const body = tone > 0.66 ? C.vanBody : tone > 0.33 ? C.truckBody : C.neighbourWallShade
      fill(
        [at(gx - 0.5, gy - 0.3), at(gx + 0.5, gy - 0.3), at(gx + 0.5, gy + 0.3), at(gx - 0.5, gy + 0.3)],
        C.shadow,
        0.14,
      )
      box(0, 9, 0, body)
      box(9, 15, 0.4, mixRgb(body, 0xffffff, 0.16))
      g.fillStyle(C.carTrim, 0.6)
      g.fillEllipse(p.x, p.y - 11, 7, 3)
    }
    for (let gx = -12; gx < this.lotW + 12; gx += 3.1) {
      if (gridNoise(Math.round(gx * 2), 861) < 0.34) continue
      parkedCar(gx, this.lotD + 2.35, 'gx', Math.round(gx * 2) + 861)
    }
    for (let gx = -12; gx < this.lotW + 12; gx += 3.7) {
      if (gridNoise(Math.round(gx * 2), 863) < 0.62) continue
      parkedCar(gx + 1.4, this.lotD + 4.05, 'gx', Math.round(gx * 2) + 863)
    }
    for (let gy = -12; gy < this.lotD + 12; gy += 3.1) {
      if (gridNoise(Math.round(gy * 2), 871) < 0.34) continue
      parkedCar(this.lotW + 2.35, gy, 'gy', Math.round(gy * 2) + 871)
    }
    for (let gy = -12; gy < this.lotD + 12; gy += 3.7) {
      if (gridNoise(Math.round(gy * 2), 873) < 0.62) continue
      parkedCar(this.lotW + 4.05, gy + 1.4, 'gy', Math.round(gy * 2) + 873)
    }

    // ── the picture billboard on the gate approach ────────────────────────────
    // A 1948 studio advertises on its own street corner. Abstract poster composition:
    // this is world art, and the scene never paints a word it was not given.
    const billboard = (gx: number, gy: number): void => {
      const p = at(gx, gy)
      if (!near(p)) return
      const H = 96
      const face = 74
      for (const dx of [-1.05, 1.05]) {
        fill(
          [at(gx + dx - 0.07, gy, 0), at(gx + dx + 0.07, gy, 0), at(gx + dx + 0.07, gy, H), at(gx + dx - 0.07, gy, H)],
          C.billboardFrame,
        )
      }
      fill(
        [at(gx - 1.5, gy, H), at(gx + 1.5, gy, H), at(gx + 1.5, gy, H + face), at(gx - 1.5, gy, H + face)],
        C.billboardFace,
      )
      fill(
        [at(gx - 1.34, gy, H + 10), at(gx + 0.1, gy, H + 10), at(gx + 0.1, gy, H + face - 12), at(gx - 1.34, gy, H + face - 12)],
        C.billboardInk,
        0.85,
      )
      for (let i = 0; i < 4; i++) {
        const z = H + face - 20 - i * 11
        fill(
          [at(gx + 0.3, gy, z), at(gx + 1.32, gy, z), at(gx + 1.32, gy, z + 6), at(gx + 0.3, gy, z + 6)],
          C.billboardFrame,
          0.55,
        )
      }
      fill(
        [at(gx - 1.5, gy, H + face), at(gx + 1.5, gy, H + face), at(gx + 1.5, gy, H + face + 6), at(gx - 1.5, gy, H + face + 6)],
        C.billboardFrame,
      )
    }
    billboard(5.4, this.lotD + 5.5)
    billboard(this.lotW + 5.5, 17.6)

    // ── palms along the public sidewalk ───────────────────────────────────────
    // The one silhouette that says Los Angeles at any zoom, on ground the studio does
    // not own, so it costs no prop and breaks no placement law.
    const streetPalm = (gx: number, gy: number, salt: number): void => {
      const p = at(gx, gy)
      if (!near(p)) return
      const H = 86 + gridNoise(salt, 881) * 34
      g.fillStyle(C.shadow, 0.16)
      g.fillEllipse(p.x + 6, p.y + 2, 26, 9)
      g.lineStyle(5, C.trunk, 1)
      g.beginPath()
      g.moveTo(p.x, p.y)
      g.lineTo(p.x - 4, p.y - H * 0.55)
      g.lineTo(p.x + 3, p.y - H)
      g.strokePath()
      for (let i = 0; i < 7; i++) {
        const a = (Math.PI * 2 * i) / 7 - Math.PI / 2 + gridNoise(salt, 883) * 0.4
        g.lineStyle(4, Math.cos(a) < 0 ? C.frond : C.frondDark, 1)
        g.beginPath()
        g.moveTo(p.x + 3, p.y - H)
        g.lineTo(p.x + 3 + Math.cos(a) * 14, p.y - H + Math.sin(a) * 9 - 6)
        g.lineTo(p.x + 3 + Math.cos(a) * 27, p.y - H + Math.sin(a) * 17)
        g.strokePath()
      }
    }
    for (let gx = -12; gx < this.lotW + 13; gx += 2.4) {
      streetPalm(gx, this.lotD + 1.55, Math.round(gx * 2) + 891)
      if (gridNoise(Math.round(gx * 2), 893) > 0.5) {
        streetPalm(gx + 1.2, this.lotD + 5.0, Math.round(gx * 2) + 895)
      }
    }
    for (let gy = -12; gy < this.lotD + 13; gy += 2.4) {
      streetPalm(this.lotW + 1.55, gy, Math.round(gy * 2) + 897)
      if (gridNoise(Math.round(gy * 2), 899) > 0.5) {
        streetPalm(this.lotW + 5.0, gy + 1.2, Math.round(gy * 2) + 901)
      }
    }
  }

  /**
   * GROUND WEAR (C1-M6b) — where the studio's own traffic has worn the property.
   *
   * Baked into the ground render texture with the plinths and the wall, so the whole pass
   * costs zero display objects, zero draw calls and nothing per frame. Two marks, both
   * derived from the finished zoning rather than authored by hand, so they follow the road
   * network instead of duplicating it:
   *
   *   • a SHOULDER SCUFF where a road, apron or plaza cell meets ground that is not
   *     paved — the crumbling edge every unkerbed studio road has;
   *   • a WORN CROSSING where two pieces of circulation meet, which is where a lot's
   *     traffic actually concentrates.
   *
   * Both are pure functions of the cell (`gridNoise`), never of a clock or an RNG stream,
   * so the bake is identical on every paint of the same snapshot.
   */
  private drawGroundWear(
    g: Phaser.GameObjects.Graphics,
    kinds: GroundKind[][],
    minX: number,
    minY: number,
  ): void {
    const paved = (gx: number, gy: number): boolean => {
      const kind = kinds[gy]?.[gx]
      return (
        kind === 'tw-t-road' ||
        kind === 'tw-t-road-line' ||
        kind === 'tw-t-apron' ||
        kind === 'tw-t-plaza'
      )
    }
    for (let gy = 0; gy < this.lotD; gy++) {
      for (let gx = 0; gx < this.lotW; gx++) {
        if (!paved(gx, gy)) continue
        const open =
          (paved(gx - 1, gy) ? 0 : 1) +
          (paved(gx + 1, gy) ? 0 : 1) +
          (paved(gx, gy - 1) ? 0 : 1) +
          (paved(gx, gy + 1) ? 0 : 1)
        if (open === 0) continue
        const centre = this.world(gx + 0.5, gy + 0.5)
        const x = centre.x - minX
        const y = centre.y - minY
        // the scuff itself: two warm-dark smudges spanning the paving edge
        const spin = gridNoise(gx, gy, 71)
        g.fillStyle(C.shadow, 0.055 + open * 0.02)
        g.fillEllipse(x + (spin - 0.5) * 26, y + (gridNoise(gx, gy, 73) - 0.5) * 12, 74, 34)
        g.fillStyle(C.dirtEdge, 0.07 + open * 0.015)
        g.fillEllipse(x + (gridNoise(gx, gy, 79) - 0.5) * 30, y + (spin - 0.5) * 14, 52, 24)
      }
    }
  }

  /**
   * The studio wall. A tycoon property has to have an EDGE — without one the graded lot
   * dissolves into the surrounding scrub and the player never reads "this is mine".
   *
   * Back edges (gy = 0 and gx = 0) get a full stucco wall with terracotta coping; the two
   * camera-facing edges get a low kerb and hedge, so the wall never occludes the world.
   */
  private drawPerimeter(g: Phaser.GameObjects.Graphics, minX: number, minY: number): void {
    const at = (gx: number, gy: number, z = 0): Point => {
      const p = this.world(gx, gy)
      return { x: p.x - minX, y: p.y - minY - z }
    }
    const band = (a: Point, b: Point, height: number, face: number, cap: number): void => {
      const pts = [a, b, { x: b.x, y: b.y - height }, { x: a.x, y: a.y - height }]
      g.fillStyle(face, 1)
      g.beginPath()
      g.moveTo(pts[0].x, pts[0].y)
      for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y)
      g.closePath()
      g.fillPath()
      g.lineStyle(3, cap, 1)
      g.beginPath()
      g.moveTo(a.x, a.y - height)
      g.lineTo(b.x, b.y - height)
      g.strokePath()
    }
    // An expanded property has an irregular perimeter. Draw only exposed
    // edges; the shared seam between purchased ground and its road stays open.
    if (this.snapshot.property?.ownedLandRects) {
      const edge = (gx: number, gy: number, x1: number, y1: number) =>
        band(at(gx, gy), at(x1, y1), 10, C.hedgeDark, C.hedge)
      for (let gy = 0; gy < this.lotD; gy++) {
        for (let gx = 0; gx < this.lotW; gx++) {
          if (!this.ownsGroundCell(gx, gy)) continue
          if (!this.ownsGroundCell(gx - 1, gy)) edge(gx, gy, gx, gy + 1)
          if (!this.ownsGroundCell(gx + 1, gy)) edge(gx + 1, gy, gx + 1, gy + 1)
          if (!this.ownsGroundCell(gx, gy - 1)) edge(gx, gy, gx + 1, gy)
          if (!this.ownsGroundCell(gx, gy + 1)) edge(gx, gy + 1, gx + 1, gy + 1)
        }
      }
      return
    }
    // The two back walls, lit and shaded by the same upper-left key light as everything.
    band(at(0, 0), at(this.lotW, 0), 30, C.creamShade, C.terracotta)
    band(at(0, this.lotD), at(0, 0), 30, 0xdccbaa, C.terracotta)
    // Front edges: a kerb and a clipped hedge, low enough to see over.
    band(at(this.lotW, 0), at(this.lotW, this.lotD), 13, C.hedgeDark, C.hedge)
    band(at(this.lotW, this.lotD), at(0, this.lotD), 13, C.hedgeDark, C.hedge)

    // ── C2a-M5x (00H priority 8): the wall a studio actually has ──────────────
    // A flat extruded band reads as a fence; a 1948 studio wall reads as PIERS with
    // stucco panels between them. Piers every four tiles on all four edges, standing
    // proud of the wall and capped in the same terracotta, so the property line is a
    // built thing at institution zoom instead of a drawn line. The boulevard (gx 9-10)
    // is deliberately skipped on the south edge: that is where the Gate stands and a
    // wall across it would be a lie about the way in.
    const pier = (gx: number, gy: number, height: number, along: 'gx' | 'gy'): void => {
      const halfA = 0.34
      const halfB = 0.2
      const [ax, ay, bx, by] =
        along === 'gx'
          ? [gx - halfA, gy - halfB, gx + halfA, gy + halfB]
          : [gx - halfB, gy - halfA, gx + halfB, gy + halfA]
      const p = (x: number, y: number, z: number): Point => {
        const w = this.world(x, y)
        return { x: w.x - minX, y: w.y - minY - z }
      }
      const face = (pts: Point[], colour: number): void => {
        g.fillStyle(colour, 1)
        g.beginPath()
        g.moveTo(pts[0].x, pts[0].y)
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y)
        g.closePath()
        g.fillPath()
      }
      face([p(ax, by, 0), p(bx, by, 0), p(bx, by, height), p(ax, by, height)], C.cream)
      face([p(bx, ay, 0), p(bx, by, 0), p(bx, by, height), p(bx, ay, height)], C.creamShade)
      face(
        [p(ax, ay, height), p(bx, ay, height), p(bx, by, height), p(ax, by, height)],
        C.terracotta,
      )
      face(
        [
          p(ax, ay, height + 5),
          p(bx, ay, height + 5),
          p(bx, by, height + 5),
          p(ax, by, height + 5),
        ],
        C.terracottaDark,
      )
    }
    for (let gx = 0; gx <= this.lotW; gx += 4) {
      pier(gx, 0, 40, 'gx')
      // the south edge, minus the boulevard the Gate stands on
      if (gx < 8 || gx > 11) pier(gx, this.lotD, 24, 'gx')
    }
    for (let gy = 0; gy <= this.lotD; gy += 4) {
      pier(0, gy, 40, 'gy')
      pier(this.lotW, gy, 24, 'gy')
    }
    // A pale kerb inside the whole boundary reads the property line at institution zoom.
    g.lineStyle(2.5, C.plaza, 0.75)
    g.beginPath()
    g.moveTo(at(0, 0).x, at(0, 0).y)
    g.lineTo(at(this.lotW, 0).x, at(this.lotW, 0).y)
    g.lineTo(at(this.lotW, this.lotD).x, at(this.lotW, this.lotD).y)
    g.lineTo(at(0, this.lotD).x, at(0, this.lotD).y)
    g.closePath()
    g.strokePath()
  }

  // ── buildings ───────────────────────────────────────────────────────────────

  private buildBuildings(): void {
    this.syncBuildingViews()
  }

  /** What a view was built from. A body whose geometry or dress changed is rebuilt. */
  private static viewSignature(place: WorldBuilding): string {
    return [
      place.role,
      place.texKey,
      place.status ?? '-',
      String(place.gx),
      String(place.gy),
      String(place.fw),
      String(place.fd),
    ].join('|')
  }

  /**
   * Reconcile one runtime view per composed body (C1-M1b).
   *
   * Before M1b this ran ONCE over nine authored places and never ran again, which is
   * precisely why a facility a player built had no hit area, no selection ring and no
   * camera target: the world's building set was fixed at create. It is state now, so
   * this runs on every accepted snapshot — creating a view for a body that appeared,
   * destroying one for a body that is gone, and rebuilding one whose footprint or
   * dress changed. A body whose signature is unchanged is left completely alone, which
   * is what keeps a Week-0 repaint free of any object churn at all.
   */
  private syncBuildingViews(): void {
    const live = new Set<BuildingId>()
    for (const place of this.worldBuildings) {
      live.add(place.buildingId)
      const signature = TycoonScene.viewSignature(place)
      const existing = this.buildings.get(place.buildingId)
      if (existing !== undefined && existing.signature === signature) {
        // Same body, same ground: keep every object, adopt the fresh record.
        existing.place = place
        continue
      }
      if (existing !== undefined) this.disposeBuildingView(place.buildingId)
      this.buildings.set(place.buildingId, this.createBuildingView(place, signature))
    }
    for (const id of [...this.buildings.keys()]) {
      if (!live.has(id)) this.disposeBuildingView(id)
    }
  }

  private disposeBuildingView(id: BuildingId): void {
    const view = this.buildings.get(id)
    if (view === undefined) return
    view.sprite?.destroy()
    view.zone.destroy()
    view.label?.destroy()
    view.badge?.destroy()
    view.chip?.destroy()
    view.sign?.destroy()
    view.lamp?.destroy()
    this.buildings.delete(id)
    if (this.hoveredBuildingId === id) this.hoveredBuildingId = null
    if (this.selectedPlaceId === view.place.placeId) this.clearPlaceSelection()
    if (this.guidanceTarget === id) this.setGuidanceTarget(null)
  }

  private createBuildingView(place: WorldBuilding, signature: string): BuildingView {
    // A facility the studio BUILT keeps its body and its caption in the placement layer,
    // which paints both from the same weekly truth (construction frame, then sprite).
    // Everything below that makes a body ADDRESSABLE is built for it exactly as for an
    // authored one — that is the whole of "first-class" (C1-M1b).
    const placed = place.role === 'placed'
    const meta = place.texKey === '' ? null : TYCOON_BUILDING_TEX[place.texKey]
    // What a player can click is exactly what a player can see (shift law 11). A
    // BUILDING SITE is a graded pad with hoarding round it, so its hit area is its
    // ground; the finished facility's is the silhouette its body actually casts.
    const standing = !placed || place.status === 'operational'
    const height =
      place.texKey === '' || !standing ? 0 : this.spriteHeight(place.texKey, place.fw, place.fd)
    const footprint = this.footprintPoints(place)
    const silhouette = this.silhouettePoints(place, height)
    const frontDepth = this.depthAt(place.gx + place.fw, place.gy + place.fd, 4)

    let sprite: Phaser.GameObjects.Sprite | null = null
    if (meta && !placed) {
      const anchor = this.world(place.gx + place.fw / 2, place.gy + place.fd / 2)
      sprite = this.add
        .sprite(anchor.x, anchor.y, meta.key)
        .setOrigin(meta.originX, meta.originY)
        .setDepth(frontDepth)
        .setName(`building:${place.buildingId}`)
    }

    // Hit areas live in a dedicated low band ordered by footprint depth: front-most
    // building wins where silhouettes overlap, and every person, visitor and yard
    // marker sits above them, so a person is never swallowed by the place behind them.
    const zoneDepth =
      DEPTH.buildingZoneBase + ((place.gx + place.gy) / (this.lotW + this.lotD)) * 0.4
    const shape = new Phaser.Geom.Polygon(silhouette.map((p) => ({ x: p.x, y: p.y })))
    const zone = this.add
      .zone(0, 0, 1, 1)
      .setOrigin(0)
      .setDepth(zoneDepth)
      .setName(`hit:${place.buildingId}`)
    zone.setInteractive(shape, Phaser.Geom.Polygon.Contains)
    if (zone.input) zone.input.cursor = 'pointer'
    zone.on('pointerover', () => {
      if (this.inputSuspended) return
      if (this.selectedPlaceId === null) this.drawSelectionRing(place, false)
      // C2a-M5x: pointing at a body is how its name and its status sentence are ASKED
      // for. Nothing else about the world changes — this is a chrome channel, not a
      // selection, and it commits nothing.
      this.hoveredBuildingId = place.buildingId
      this.applyChromeVisibility()
    })
    zone.on('pointerout', () => {
      if (this.selectedPlaceId === null) this.selectionGraphics?.clear()
      if (this.hoveredBuildingId === place.buildingId) {
        this.hoveredBuildingId = null
        this.applyChromeVisibility()
      }
    })
    zone.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (!this.isCanvasPointer(pointer) || this.dragMoved) return
      pointer.event.stopPropagation?.()
      // The record is re-read at activation time: scene state is never authority.
      this.activatePlace(this.buildingFor(place.buildingId) ?? place)
    })

    const top = this.world(place.gx + place.fw / 2, place.gy + place.fd / 2)
    // Chrome is a stack laid out from one base line, re-measured whenever the counter
    // scale changes, so a name and its status can never collide at any zoom.
    const chromeBaseY = top.y - height - 30
    let label: Phaser.GameObjects.Text | null = null
    let badge: Phaser.GameObjects.Text | null = null
    let chip: Phaser.GameObjects.Arc | null = null
    if (!placed) {
      label = this.add
        .text(top.x, chromeBaseY, buildingLabelFor(place.buildingId, this.snapshot.property) ?? '', {
          fontFamily: FONT_SANS,
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#f6ebd2',
          backgroundColor: '#241d14dd',
          padding: { x: 8, y: 4 },
        })
        .setOrigin(0.5, 1)
        .setDepth(DEPTH.label)
        .setName(`label:${place.buildingId}`)
      badge = this.add
        .text(top.x, chromeBaseY + 3, '', {
          fontFamily: FONT_SANS,
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#f6ebd2',
          backgroundColor: '#3f6a4add',
          padding: { x: 7, y: 3 },
        })
        // Grows DOWNWARD from the base line; the name grows upward from it.
        .setOrigin(0.5, 0)
        .setDepth(DEPTH.label)
        .setVisible(false)
        .setName(`badge:${place.buildingId}`)
      badge.setData('want', false)
      chip = this.add
        .circle(top.x, chromeBaseY - 34, 7, C.lampAvailable, 1)
        .setStrokeStyle(2.5, 0x241d14, 0.85)
        .setDepth(DEPTH.label)
        .setVisible(false)
        .setName(`chip:${place.buildingId}`)
      chip.setData('status', false)
      const inv = 1 / this.chromeZoom
      if (this.chromeZoom !== 1) {
        label.setScale(inv)
        badge.setScale(inv)
        chip.setScale(inv)
      }
    }

    const sign = meta === null || placed ? null : this.buildWallSign(place, height)
    const lamp =
      place.buildingId === 'stage-a' || place.buildingId === 'stage-b'
        ? this.buildStageLamp(place)
        : null

    return {
      place,
      sprite,
      zone,
      label,
      badge,
      chip,
      sign,
      lamp,
      chromeBaseY,
      silhouette,
      footprint,
      signature,
    }
  }

  /**
   * Painted signage on the lit wall. Graphics cannot draw text, so the bake lays down a
   * dark sign FIELD and this lays the studio's own lettering onto it, rotated onto the
   * wall plane and slightly foreshortened.
   */
  private buildWallSign(place: WorldBuilding, height: number): Phaser.GameObjects.Text | null {
    // Height of the sign band as a fraction of the drawn sprite height, tuned per
    // building so the lettering lands on its painted field (and, for the two authored
    // stage images, on their blank upper wall).
    //
    // THE FRACTION IS OF THE WHOLE SPRITE, NOT OF THE WALL, which is why C1-M6b had to
    // re-tune three of them: Development gained a chimney, Casting a hip and a portico and
    // Scenery & Post a saw-tooth roof, every one of which needed more headroom in the bake,
    // and a taller texture moved the same fraction UP off its painted field and onto the
    // roof. Each value below is `signFieldCentre × wallHeight ÷ (wallHeight + headroom)`
    // for its own bake, so the lettering lands where it was painted to land.
    const zFrac: Partial<Record<BuildingId, number>> = {
      admin: 0.34,
      writers: 0.436,
      casting: 0.462,
      post: 0.564,
      theater: 0.39,
      'stage-a': 0.56,
      'stage-b': 0.6,
      gate: 0.7,
    }
    const frac = zFrac[place.buildingId]
    if (frac === undefined) return null
    const anchor = this.world(place.gx + place.fw / 2, place.gy + place.fd)
    const size = place.fw >= 4 ? 21 : 15
    const text =
      place.buildingId === 'gate' ? this.snapshot.studioName.toUpperCase() : place.label
    return this.add
      .text(anchor.x, anchor.y - height * frac, text, {
        fontFamily: FONT_SANS,
        fontSize: `${size}px`,
        fontStyle: 'bold',
        color: '#f2e2bd',
      })
      .setOrigin(0.5, 0.5)
      // Squash then rotate onto the 2:1 wall plane: the lettering lies on the wall
      // instead of floating in front of it.
      .setScale(1, 0.86)
      .setAngle(WALL_ANGLE_DEG)
      .setDepth(this.depthAt(place.gx + place.fw, place.gy + place.fd, 5))
      .setName(`sign:${place.buildingId}`)
  }

  private buildStageLamp(place: WorldBuilding): Phaser.GameObjects.Arc {
    const anchor = place.anchors.lamp ?? { gx: place.gx, gy: place.gy + place.fd }
    const p = this.world(anchor.gx, anchor.gy)
    return this.add
      .circle(p.x, p.y - 96, 9, C.lampAvailable, 1)
      .setStrokeStyle(3, C.lampGlass, 0.8)
      .setDepth(this.depthAt(place.gx + place.fw, place.gy + place.fd, 6))
      .setName(`lamp:${place.buildingId}`)
  }

  // ── dressing ────────────────────────────────────────────────────────────────

  private placeProp(spec: { texKey: string; gx: number; gy: number; jitter?: number }, index: number): Phaser.GameObjects.Sprite | null {
    const meta = TYCOON_PROP_TEX[spec.texKey]
    if (!meta) return null
    const rng = new Rng(`${this.snapshot.sceneSeed}:prop:${index}:${spec.texKey}`)
    const j = spec.jitter ?? 0
    const gx = spec.gx + (j === 0 ? 0 : rng.range(-j, j))
    const gy = spec.gy + (j === 0 ? 0 : rng.range(-j, j))
    const p = this.world(gx, gy)
    const sprite = this.add
      .sprite(p.x, p.y, meta.key)
      .setOrigin(meta.originX, meta.originY)
      .setDepth(this.depthAt(gx, gy, 6))
    // Which CELL this prop stands on, so the yield pass can ask whether a real body has
    // since been built over it. Dressing never enters occupancy — it only steps aside.
    this.dressingProps.push({ sprite, gx: Math.floor(gx), gy: Math.floor(gy) })
    return sprite
  }

  private buildDressing(): void {
    landscaping().forEach((spec, index) => this.placeProp(spec, index))
    // C1-M6b backlot dressing: standing gear, fencing and dry planting on ground the
    // parcel map does not offer for building (see `backlotDressing`).
    backlotDressing().forEach((spec, index) => this.placeProp(spec, 3000 + index))
    establishedDressing().forEach((spec, index) => {
      const sprite = this.placeProp(spec, 1000 + index)
      if (sprite) {
        sprite.setVisible(false)
        this.establishedProps.push(sprite)
      }
    })
    // Two studio cars on the boulevard: the lot is a place people arrive at.
    for (const [i, at] of [
      { gx: 10.2, gy: 20.4 },
      { gx: 8.7, gy: 22.6 },
    ].entries()) {
      const sprite = this.placeProp({ texKey: 'tw-car', gx: at.gx, gy: at.gy }, 2000 + i)
      if (sprite) this.stageCars.push(sprite)
    }
  }

  /**
   * DRESSING YIELDS TO A REAL BODY (C1-M6b).
   *
   * A prop may never make a player believe ground is taken, and it may never sit on top of
   * a building the studio actually paid for. Both are the same rule, and this is it: any
   * dressing whose cell is covered by a placed facility — under construction or
   * operational — stops painting until that facility is gone.
   *
   * The new backlot inventory is authored onto ground no parcel offers, so in practice
   * this catches exactly the LEGACY landscaping that predates the rule (the water tower on
   * the north back lot, the back-lot cars, the two hedges on the stage pads). It decides
   * nothing: occupancy is read from the Engine's own placement projection, and a prop that
   * yields still occupies no cell in any answer the engine gives.
   */
  private yieldDressingToBodies(): void {
    if (this.dressingProps.length === 0) return
    const taken = new Set<string>()
    for (const placed of this.placement?.placements ?? []) {
      for (const cell of placed.cells) taken.add(`${String(cell.gx)}:${String(cell.gy)}`)
    }
    for (const prop of this.dressingProps) {
      const covered = taken.has(`${String(prop.gx)}:${String(prop.gy)}`)
      if (prop.yielded === covered) continue
      prop.yielded = covered
      // An established-dressing prop is hidden for its own reasons; never turn one back on.
      if (covered) prop.sprite.setVisible(false)
      else if (!this.establishedProps.includes(prop.sprite)) prop.sprite.setVisible(true)
    }
  }

  // ── overlays ────────────────────────────────────────────────────────────────

  private buildOverlays(): void {
    this.selectionGraphics = this.add.graphics().setDepth(DEPTH.selection).setName('tier:selection')
    this.sceneryGraphics = this.add.graphics().setDepth(DEPTH.worldOverlay).setName('tier:scenery-load-in')
    this.activityGraphics = this.add.graphics().setDepth(DEPTH.worldOverlay - 1).setName('tier:stage-activity')
    // The waiting-queue cue. ONE object for the whole property — a queue outside a full
    // building must read at a glance, but it must not cost a display object per person.
    this.presenceGraphics = this.add
      .graphics()
      .setDepth(DEPTH.ground + 2)
      .setName('tier:presence-queue')
    // C2a-M5 (§4.2) — THE WITNESSED WEEK, ON THE GROUND. ONE layer for the whole
    // plant: freight on the road, freight backed up on a contended apron, and the
    // marks a hot / clearing / mounting body wears. Same discipline as the queue
    // cue above — the property's activity must read at a glance without costing a
    // display object per fact.
    this.theaterGraphics = this.add
      .graphics()
      .setDepth(DEPTH.worldOverlay - 2)
      .setName('tier:week-theater')
    // The guidance marker: ONE layer for the whole property, on the ground just above the
    // queue cue so a building always stands on top of the light it is lit by.
    this.guidanceGraphics = this.add
      .graphics()
      .setDepth(DEPTH.ground + 3)
      .setVisible(false)
      .setName('tier:guidance-marker')

    // Build Mode V1 layers. The parcel outline sits just above the ground so a building
    // never hides behind it; construction sites sort with the world; the ghost is chrome.
    this.parcelGraphics = this.add
      .graphics()
      .setDepth(DEPTH.ground + 1)
      .setName('tier:parcel-outline')
    this.siteGraphics = this.add
      .graphics()
      .setDepth(DEPTH.worldOverlay - 2)
      .setName('tier:placement-sites')
    this.previewGraphics = this.add
      .graphics()
      .setDepth(DEPTH.placementPreview)
      .setName('tier:placement-preview')
    this.previewLabel = this.add
      .text(0, 0, '', {
        fontFamily: FONT_SANS,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#f6ebd2',
        backgroundColor: '#1f3524ee',
        padding: { x: 9, y: 5 },
        align: 'center',
      })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.nameplate)
      .setVisible(false)
      .setName('tier:placement-preview-label')

    const annex = this.buildingFor(ANNEX_PARCEL_ID) ?? this.worldBuildings[0]!
    this.expansionGraphics = this.add
      .graphics()
      .setDepth(this.depthAt(annex.gx + annex.fw, annex.gy + annex.fd, 3))
      .setName('tier:expansion')
    const annexTop = this.world(annex.gx + annex.fw / 2, annex.gy + annex.fd / 2)
    this.expansionLabel = this.add
      .text(annexTop.x, annexTop.y - 120, '', {
        fontFamily: FONT_SANS,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#f6ebd2',
        backgroundColor: '#241d14ee',
        padding: { x: 8, y: 5 },
        align: 'center',
      })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.label)
      .setName('tier:expansion-label')

    const publicity = this.buildingFor('admin')
    const photocall = publicity?.anchors.photocall ?? { gx: 0, gy: 0 }
    const flashAt = this.world(photocall.gx, photocall.gy)
    this.flash = this.add
      .rectangle(flashAt.x, flashAt.y - 30, 190, 120, 0xfff7d6, 1)
      .setAlpha(0)
      .setDepth(DEPTH.flash)
      .setName('tier:publicity-flash')

    // The Scenery & Service yard is a place, not decoration: it owns its own hit area
    // below the buildings so the Post block always wins where the two would overlap.
    const yardPolygon = this.rectPolygon(YARD_REGION)
    this.yardZone = this.add
      .zone(0, 0, 1, 1)
      .setOrigin(0)
      .setDepth(DEPTH.yardZone)
      .setName('hit:service-yard')
    this.yardZone.setInteractive(
      new Phaser.Geom.Polygon(yardPolygon),
      Phaser.Geom.Polygon.Contains,
    )
    if (this.yardZone.input) this.yardZone.input.cursor = 'pointer'
    this.yardZone.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (!this.isCanvasPointer(pointer) || this.dragMoved) return
      pointer.event.stopPropagation?.()
      if (this.selectSceneryLoadInSurface()) return
      const post = this.buildingFor('post')
      if (post !== null) this.activatePlace(post)
    })
  }

  private rectPolygon(rect: Rect): Point[] {
    return [
      this.world(rect.x0, rect.y0),
      this.world(rect.x1 + 1, rect.y0),
      this.world(rect.x1 + 1, rect.y1 + 1),
      this.world(rect.x0, rect.y1 + 1),
    ]
  }

  // ── Build Mode V1 — parcels, placed facilities, and the ghost ───────────────
  //
  // Three layers, in depth order: parcel hit areas and their outline (below every
  // building), the facilities actually standing on the property (construction sites
  // drawn from truth, operational buildings as sprites), and the UI-only ghost.
  //
  // The scene decides NONE of it. Parcels, footprints, statuses and progress all
  // arrive on the snapshot from the Engine's own `studioPlacementView`; the ghost's
  // per-cell verdicts arrive from the host's `queryPlacement`. Nothing here starts a
  // build, completes one, or advances a construction week (shift law 2).

  /** One cell's ground diamond, in screen space. */
  private cellDiamond(cell: LotCellPoint): Point[] {
    return [
      this.world(cell.gx, cell.gy),
      this.world(cell.gx + 1, cell.gy),
      this.world(cell.gx + 1, cell.gy + 1),
      this.world(cell.gx, cell.gy + 1),
    ]
  }

  private static cellsExtent(cells: readonly LotCellPoint[]): LotGridRect | null {
    if (cells.length === 0) return null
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
    return { x0, y0, x1, y1 }
  }

  private fillPolygon(
    g: Phaser.GameObjects.Graphics,
    points: readonly Point[],
    colour: number,
    alpha: number,
  ): void {
    g.fillStyle(colour, alpha)
    g.fillPoints(
      points.map((p) => new Phaser.Math.Vector2(p.x, p.y)),
      true,
    )
  }

  private strokePolygon(
    g: Phaser.GameObjects.Graphics,
    points: readonly Point[],
    colour: number,
    width: number,
    alpha: number,
  ): void {
    g.lineStyle(width, colour, alpha)
    g.strokePoints(
      points.map((p) => new Phaser.Math.Vector2(p.x, p.y)),
      true,
    )
  }

  /**
   * A stroke laid over a dark bed, so warm chrome survives warm ground (C1-M6b).
   *
   * The ochre shift lifted the property's ground by roughly eight points of lightness, and
   * four of this world's cues are warm and LIGHT: the gold selection ring, the pale hover
   * ring, the guidance pool's brass rim, and the ghost's outline. All four were reading
   * against a cold olive lawn and none of them can be trusted to read against gold.
   *
   * Rather than recolour four established cues — which would have thrown away recognition
   * the player already has — every one of them is now drawn over a wider, darker line
   * first. Contrast arrives from underneath, the identity colour is untouched, and it works
   * over BOTH the pale surround and the dark asphalt, which no single recolour would.
   *
   * READABILITY BEATS WARMTH. This is where that is paid for.
   */
  private strokePolygonHaloed(
    g: Phaser.GameObjects.Graphics,
    points: readonly Point[],
    colour: number,
    width: number,
    alpha: number,
  ): void {
    this.strokePolygon(g, points, C.chromeHalo, width + Math.max(2, width * 0.9), alpha * 0.62)
    this.strokePolygon(g, points, colour, width, alpha)
  }

  /**
   * Create one hit area per BUILDABLE parcel, once, when the first placement
   * projection arrives. The parcel map is authored engine data and never changes
   * shape, so these are built once and then only repainted.
   *
   * Shift law 10 — hotspots must be pairwise disjoint and the canvas must route to the
   * same owner as the companion. The legacy `expansion` parcel is deliberately EXCLUDED:
   * the Annex place already owns that ground with its own richer context, and giving the
   * parcel a second overlapping hotspot there would be exactly the ambiguity the law
   * forbids. Blocked parcels get no hotspot because nothing may ever be built on them.
   */
  private ensureParcelZones(placement: LotPlacementProjection): void {
    if (this.parcelZones.size > 0) return
    for (const parcel of placement.parcels) {
      if (parcel.terrain !== 'buildable') continue
      if (parcel.id === ANNEX_PARCEL_ID) continue
      const polygon = this.rectPolygon(parcel.rect)
      const zone = this.add
        .zone(0, 0, 1, 1)
        .setOrigin(0)
        .setDepth(DEPTH.parcelZone)
        .setName(`hit:parcel:${parcel.id}`)
      zone.setInteractive(
        new Phaser.Geom.Polygon(polygon.map((p) => ({ x: p.x, y: p.y }))),
        Phaser.Geom.Polygon.Contains,
      )
      if (zone.input) zone.input.cursor = 'pointer'
      zone.on('pointerover', () => {
        if (this.inputSuspended || this.buildMode !== null) return
        if (this.selectedParcelId === null && this.selectedPlaceId === null) {
          this.paintParcelOutline(parcel, false)
        }
      })
      zone.on('pointerout', () => {
        if (this.selectedParcelId === null) this.parcelGraphics?.clear()
      })
      zone.on('pointerup', (pointer: Phaser.Input.Pointer) => {
        if (!this.isCanvasPointer(pointer) || this.dragMoved) return
        pointer.event.stopPropagation?.()
        // Inside the bounded build flow a ground click MOVES THE GHOST; it never
        // re-selects a parcel and it never commits (the commit is an explicit button).
        if (this.buildMode !== null) {
          this.pointBuildOriginAt(pointer)
          return
        }
        this.activateParcel(parcel.id)
      })
      this.parcelZones.set(parcel.id, zone)
    }
  }

  /** ONE activation seam for a parcel, shared by the canvas and the host (law 10). */
  private activateParcel(parcelId: string): void {
    const parcel = this.parcelById(parcelId)
    if (parcel === null) return
    this.clearPlaceSelection()
    this.selectedParcelId = parcelId
    this.paintParcelOutline(parcel, true)
    this.emitEvent({ type: 'parcel', parcelId })
  }

  private parcelById(parcelId: string): LotParcelState | null {
    return this.placement?.parcels.find((parcel) => parcel.id === parcelId) ?? null
  }

  private paintParcelOutline(parcel: LotParcelState, selected: boolean): void {
    const g = this.parcelGraphics
    if (!g) return
    g.clear()
    const polygon = this.rectPolygon(parcel.rect)
    this.fillPolygon(g, polygon, selected ? C.selection : C.hover, selected ? 0.16 : 0.08)
    this.strokePolygonHaloed(
      g,
      polygon,
      selected ? C.selection : C.hover,
      selected ? 3.5 : 2,
      0.95,
    )
  }

  /** Host/DOM parity: paint a parcel without emitting an event. */
  selectParcelFromHost(parcelId: string): boolean {
    const parcel = this.parcelById(parcelId)
    if (parcel === null) return false
    this.clearPlaceSelection()
    this.selectedParcelId = parcelId
    this.paintParcelOutline(parcel, true)
    return true
  }

  clearParcelSelection(): void {
    this.selectedParcelId = null
    this.parcelGraphics?.clear()
  }

  /** Frame a parcel the way `focusPlace` frames a building — glide-pan, never a zoom. */
  focusParcel(parcelId: string): boolean {
    const parcel = this.parcelById(parcelId)
    if (parcel === null) return false
    // Parcel rectangles are INCLUSIVE of both corners (see `src/core/lot.ts`).
    this.glideIntoView(
      this.gridFootprintBox(
        parcel.rect.x0,
        parcel.rect.y0,
        parcel.rect.x1 - parcel.rect.x0 + 1,
        parcel.rect.y1 - parcel.rect.y0 + 1,
      ),
    )
    return true
  }

  /** Frame a snapshot-owned building at the player's current management distance. */
  focusBuilding(buildingId: BuildingId): boolean {
    const place = this.buildingFor(buildingId)
    if (place === null) return false
    this.focusPlace(place)
    return true
  }

  /**
   * Enter or leave the bounded build flow. While it is active the world's ordinary
   * activation seams stand down: a pointer over the lot points the GHOST instead of
   * selecting places, exactly as a build cursor should.
   */
  setBuildMode(mode: TycoonBuildMode | null): void {
    this.buildMode = mode
    this.lastHoverOrigin = null
    if (mode === null) {
      this.setPlacementPreview(null)
      this.input.setDefaultCursor('grab')
      this.paintCarriedBody()
      return
    }
    this.input.setDefaultCursor('crosshair')
    const parcel = mode.parcelId === null ? null : this.parcelById(mode.parcelId)
    if (parcel !== null && mode.parcelId !== null) {
      this.selectedParcelId = mode.parcelId
      this.paintParcelOutline(parcel, true)
    }
    // A MOVE keeps its building standing — it has not moved yet — but marks it as the
    // one being carried, so the ghost reads as re-siting THIS body rather than buying
    // a second one. Presentation only: nothing here moves anything (shift law 2).
    this.paintCarriedBody()
  }

  /**
   * Dim the body the player is currently carrying, and outline the ground it still
   * occupies (C1-M3b).
   *
   * The 2005 corpus answers "which building am I moving" physically — the body itself is
   * marked while its ghost is live. This is that answer in this world's own vocabulary:
   * the standing body fades and its footprint keeps a hazard outline, so the player can
   * see both where it IS and where it WOULD go at the same time. One shared Graphics
   * layer, reused from the selection tier; no object is created per move.
   */
  private paintCarriedBody(): void {
    const carriedId = this.buildMode?.movingPlacementId ?? null
    for (const [id, sprite] of this.placementSprites) {
      sprite.setAlpha(id === carriedId ? CARRIED_BODY_ALPHA : 1)
    }
    // Created on the FIRST move and never before. A world nobody is moving a building
    // in costs exactly nothing for this feature — which is what keeps the Week-0
    // structural tuple where it has always been (law 25: no re-pin without a reason,
    // and "a layer that might be used later" is not one).
    if (carriedId !== null && this.carriedGraphics === null) {
      this.carriedGraphics = this.add
        .graphics()
        .setDepth(DEPTH.ground + 4)
        .setVisible(false)
        .setName('tier:carried-body')
    }
    const g = this.carriedGraphics
    if (!g) return
    g.clear()
    if (carriedId === null) {
      g.setVisible(false)
      return
    }
    const placed = this.placement?.placements.find((candidate) => candidate.id === carriedId)
    const extent = placed === undefined ? null : TycoonScene.cellsExtent(placed.cells)
    if (extent === null) {
      g.setVisible(false)
      return
    }
    const outline = this.rectPolygon(extent)
    this.fillPolygon(g, outline, C.brass, 0.12)
    this.strokePolygonHaloed(
      g,
      outline,
      C.brass,
      chromeStrokeWidth(3, this.cameras.main.zoom),
      0.9,
    )
    g.setVisible(true)
  }

  /** Accept the host's ghost. Identical input yields an identical repaint. */
  setPlacementPreview(preview: TycoonPlacementPreview | null): void {
    this.preview = preview
    this.paintPreview()
  }

  private paintPreview(): void {
    const g = this.previewGraphics
    const label = this.previewLabel
    if (!g || !label) return
    g.clear()
    const preview = this.preview
    if (preview === null || preview.cells.length === 0) {
      label.setVisible(false)
      return
    }

    // PLAYTEST 3 DEFECT: at institution scale a one-tile diamond is a few pixels across
    // and a 2px world-space stroke is sub-pixel, so the per-cell verdicts read as a
    // uniform smear — the exact information the per-cell paint exists to give. The ghost
    // is CHROME over the world (like every label here), so it counter-scales with the
    // camera: strokes keep a constant SCREEN weight, and the fill deepens as the cells
    // shrink. Colour is still never the only channel — the caption states the verdict.
    const zoom = this.cameras.main.zoom
    const hairline = chromeStrokeWidth(2, zoom)
    const fillAlpha = GHOST_FILL_ALPHA[this.lodBand]
    for (const cell of preview.cells) {
      const diamond = this.cellDiamond(cell)
      this.fillPolygon(g, diamond, cell.ok ? PREVIEW_OK : PREVIEW_BAD, fillAlpha)
      this.strokePolygon(g, diamond, cell.ok ? PREVIEW_OK : PREVIEW_BAD, hairline, 0.95)
    }
    const extent = TycoonScene.cellsExtent(preview.cells)
    if (extent !== null) {
      const outline = this.rectPolygon(extent)
      // Haloed since C1-M6b: the ghost's verdict outline has to survive a ground that is
      // now light and warm, and the ghost is the one cue a player commits money on.
      this.strokePolygonHaloed(
        g,
        outline,
        preview.ok ? PREVIEW_OK : PREVIEW_BAD,
        chromeStrokeWidth(3.5, zoom),
        0.98,
      )
      // A short massing hint so the ghost reads as a BUILDING, not a paint swatch.
      const corners = outline.map((p) => ({ x: p.x, y: p.y - PREVIEW_MASS_HEIGHT }))
      this.strokePolygon(g, corners, preview.ok ? PREVIEW_OK : PREVIEW_BAD, hairline, 0.55)
      for (let index = 0; index < outline.length; index++) {
        g.lineStyle(hairline, preview.ok ? PREVIEW_OK : PREVIEW_BAD, 0.55)
        g.lineBetween(outline[index]!.x, outline[index]!.y, corners[index]!.x, corners[index]!.y)
      }
      const top = this.world((extent.x0 + extent.x1 + 1) / 2, (extent.y0 + extent.y1 + 1) / 2)
      label
        .setText(preview.caption)
        .setPosition(top.x, top.y - PREVIEW_MASS_HEIGHT - 18)
        .setBackgroundColor(preview.ok ? '#1f3524ee' : '#3a1d18ee')
        .setScale(1 / this.cameras.main.zoom)
        .setVisible(this.lodBand !== 'institution')
    }
  }

  /** Screen pointer → the build parcel's clamped origin, reported at most once a cell. */
  private pointBuildOriginAt(pointer: Phaser.Input.Pointer): void {
    const mode = this.buildMode
    if (mode === null || this.inputSuspended) return
    // A bounded BUILD is clamped inside its parcel; a roaming MOVE is clamped only to
    // the addressable property, so the ghost can be carried anywhere and the quote's own
    // per-cell verdicts explain the ground it is standing over (C1-M3b).
    const parcel = mode.parcelId === null ? null : this.parcelById(mode.parcelId)
    if (parcel === null && mode.parcelId !== null) return
    const bounds =
      parcel === null
        ? { x0: 0, y0: 0, x1: this.lotW - 1, y1: this.lotD - 1 }
        : parcel.rect
    const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y)
    const grid = screenToGrid(world.x, world.y)
    const maxGx = Math.max(bounds.x0, bounds.x1 - mode.footprint.width + 1)
    const maxGy = Math.max(bounds.y0, bounds.y1 - mode.footprint.depth + 1)
    const origin = {
      gx: Math.min(maxGx, Math.max(bounds.x0, Math.floor(grid.gx))),
      gy: Math.min(maxGy, Math.max(bounds.y0, Math.floor(grid.gy))),
    }
    if (
      this.lastHoverOrigin !== null &&
      this.lastHoverOrigin.gx === origin.gx &&
      this.lastHoverOrigin.gy === origin.gy
    ) return
    this.lastHoverOrigin = origin
    this.emitEvent({ type: 'build-origin', parcelId: mode.parcelId, origin })
  }

  /**
   * Paint every facility standing on the property.
   *
   * A construction SITE is drawn (hoarding, scaffold, and a frame whose height is the
   * Engine's own completed-advances fraction) rather than sprited, because its
   * appearance is a function of truth that changes every week. An OPERATIONAL facility
   * is a real sprite on the same isometric footprint every authored building uses.
   * A blueprint with no authored sprite falls back to an honest massing block rather
   * than borrowing another building's body (shift law 12).
   */
  private paintPlacements(): void {
    const g = this.siteGraphics
    if (!g) return
    this.refreshSetDressing()
    g.clear()
    const placement = this.placement
    const live = new Set<number>()

    for (const placed of placement?.placements ?? []) {
      // The legacy expansion parcel keeps its own accepted lifecycle painting.
      if (placed.parcelId === ANNEX_PARCEL_ID) continue
      live.add(placed.id)
      const extent = TycoonScene.cellsExtent(placed.cells)
      if (extent === null) continue
      const front = this.depthAt(extent.x1 + 1, extent.y1 + 1, 4)

      if (placed.status === 'operational') {
        this.paintOperationalPlacement(placed, extent, front)
      } else {
        this.disposePlacementSprite(placed.id)
        this.paintConstructionSite(g, placed, extent)
      }
      this.paintPlacementLabel(placed, extent)
    }

    for (const id of [...this.placementSprites.keys()]) {
      if (!live.has(id)) this.disposePlacementSprite(id)
    }
    for (const [id, label] of [...this.placementLabels.entries()]) {
      if (live.has(id)) continue
      label.destroy()
      this.placementLabels.delete(id)
    }
  }

  private disposePlacementSprite(id: number): void {
    const sprite = this.placementSprites.get(id)
    if (!sprite) return
    sprite.destroy()
    this.placementSprites.delete(id)
  }

  private paintOperationalPlacement(
    placed: LotPlacedFacilityState,
    extent: LotGridRect,
    depth: number,
  ): void {
    const texKey = blueprintPresentation(placed.blueprintId, placed.capability).texKey
    const meta = texKey === '' ? undefined : TYCOON_BUILDING_TEX[texKey]
    const anchor = this.world((extent.x0 + extent.x1 + 1) / 2, (extent.y0 + extent.y1 + 1) / 2)
    if (!meta) {
      // Honest fallback: an unauthored blueprint gets a plain massing block, never
      // another building's art.
      const g = this.siteGraphics
      if (g) {
        const outline = this.rectPolygon(extent)
        this.fillPolygon(g, outline, C.taupeShade, 0.9)
        this.strokePolygon(g, outline, C.shadow, 2.5, 0.5)
      }
      return
    }
    const existing = this.placementSprites.get(placed.id)
    const sprite =
      existing ??
      this.add
        .sprite(anchor.x, anchor.y, meta.key)
        .setName(`placement:${String(placed.id)}`)
    sprite
      .setTexture(meta.key)
      .setOrigin(meta.originX, meta.originY)
      .setPosition(anchor.x, anchor.y)
      .setDepth(depth)
      .setVisible(true)
    this.placementSprites.set(placed.id, sprite)
  }

  /**
   * A construction site: hoarding around the pad, a shell that RISES on the real
   * footprint, and the scaffold cage wrapped round it. Every height is READ from the
   * Engine's own completed-advances fraction — no tick here advances a build (law 2).
   *
   * C2a-M5x (00H priority 2, "construction crews visibly building"). The previous
   * version drew the frame as a SCREEN-SPACE rectangle floating over the pad: a flat
   * grey box that never sat in the isometric world and read, at the whole-property
   * framing, as nothing at all — which is why the only thing carrying an in-progress
   * build was the floating "· 11 WEEKS LEFT" pill the Owner asked us to stop leaning
   * on. It is a real body now, extruded on the footprint the engine gave us, with the
   * scaffold standards, ledgers, plank decks and material stacks the 2005 corpus'
   * own construction shells have. The crew at its base is stood by `paintTheaterCrews`.
   */
  private paintConstructionSite(
    g: Phaser.GameObjects.Graphics,
    placed: LotPlacedFacilityState,
    extent: LotGridRect,
  ): void {
    const outline = this.rectPolygon(extent)
    const progress = Math.max(0, Math.min(1, placed.progress01))
    const [north, east, south, west] = outline as [Point, Point, Point, Point]
    const up = (p: Point, z: number): Point => ({ x: p.x, y: p.y - z })
    const lerp = (a: Point, b: Point, t: number): Point => ({
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
    })

    // graded pad, and the churned earth a site stands in
    this.fillPolygon(g, outline, C.dirt, 0.94)
    this.strokePolygon(g, outline, C.dirtEdge, 2, 0.9)
    g.fillStyle(C.dirtEdge, 0.35)
    g.fillEllipse((west.x + east.x) / 2 - 18, (north.y + south.y) / 2 + 10, 74, 26)

    // ── the rising shell ──────────────────────────────────────────────────────
    // Two visible faces on the same key light as every other body: the lower-left
    // (west→south) face lit, the lower-right (south→east) face in shade.
    // The shell rises with the engine's fraction; the CAGE does not. A real site puts
    // its scaffold up first and builds inside it, which is what makes a week-one build
    // read as a build instead of a graded slab — the failure mode the Owner saw.
    const H = 10 + Math.round(progress * 120)
    g.fillStyle(C.shadow, 0.2)
    this.fillPolygon(
      g,
      [
        { x: north.x + 16, y: north.y + 9 },
        { x: east.x + 16, y: east.y + 9 },
        { x: south.x + 16, y: south.y + 9 },
        { x: west.x + 16, y: west.y + 9 },
      ],
      C.shadow,
      0.18,
    )
    this.fillPolygon(g, [west, south, up(south, H), up(west, H)], C.slate, 1)
    this.fillPolygon(g, [south, east, up(east, H), up(south, H)], C.slateShade, 1)
    this.fillPolygon(
      g,
      [up(north, H), up(east, H), up(south, H), up(west, H)],
      C.slateLit,
      1,
    )
    // the panel grid a poured shell wears, on both faces
    g.lineStyle(1.25, C.shadow, 0.3)
    for (let z = 26; z < H; z += 26) {
      g.lineBetween(west.x, west.y - z, south.x, south.y - z)
      g.lineBetween(south.x, south.y - z, east.x, east.y - z)
    }
    for (let t = 0.2; t < 1; t += 0.2) {
      const a = lerp(west, south, t)
      const b = lerp(south, east, t)
      g.lineBetween(a.x, a.y, a.x, a.y - H)
      g.lineBetween(b.x, b.y, b.x, b.y - H)
    }

    // ── the scaffold cage ─────────────────────────────────────────────────────
    // Standards at the corners and every fifth of each near edge, standing proud of
    // the shell, with ledgers every lift and a plank deck at the working height.
    const standards: Point[] = [west, south, east]
    for (let t = 0.2; t < 1; t += 0.2) {
      standards.push(lerp(west, south, t), lerp(south, east, t))
    }
    const cage = Math.max(64, H + 22)
    g.lineStyle(2, C.steel, 0.9)
    for (const s of standards) g.lineBetween(s.x, s.y + 2, s.x, s.y - cage)
    for (let z = 24; z <= cage; z += 26) {
      g.lineBetween(west.x, west.y - z, south.x, south.y - z)
      g.lineBetween(south.x, south.y - z, east.x, east.y - z)
    }
    // diagonal bracing on the lit face only, so the cage reads as built not drawn
    g.lineStyle(1.5, C.steel, 0.55)
    for (let t = 0; t < 0.8; t += 0.2) {
      const a = lerp(west, south, t)
      const b = lerp(west, south, t + 0.2)
      g.lineBetween(a.x, a.y, b.x, b.y - 26)
    }
    // the working plank deck at the top lift
    const deck = Math.max(24, Math.floor(cage / 26) * 26)
    g.lineStyle(5, C.timber, 0.95)
    g.lineBetween(west.x, west.y - deck, south.x, south.y - deck)
    g.lineBetween(south.x, south.y - deck, east.x, east.y - deck)
    g.lineStyle(1.5, C.timberDark, 0.8)
    g.lineBetween(west.x, west.y - deck - 9, south.x, south.y - deck - 9)
    g.lineBetween(south.x, south.y - deck - 9, east.x, east.y - deck - 9)

    // ── hoarding, and the materials stacked inside it ─────────────────────────
    for (const corner of outline) {
      g.fillStyle(C.brass, 0.95).fillRect(corner.x - 2.5, corner.y - 22, 5, 26)
    }
    g.lineStyle(3, C.timberDark, 0.85)
    g.lineBetween(west.x, west.y - 13, south.x, south.y - 13)
    g.lineBetween(south.x, south.y - 13, east.x, east.y - 13)
    const yard = lerp(west, south, 0.12)
    for (let i = 0; i < 3; i++) {
      g.fillStyle(i % 2 === 0 ? C.timber : C.timberDark, 1)
      g.fillRect(yard.x - 30, yard.y + 12 - i * 6, 46, 5.5)
    }
    const drums = lerp(south, east, 0.14)
    for (const [dx, dy] of [[0, 0], [13, 5], [-9, 7]] as const) {
      g.fillStyle(C.drum, 1)
      g.fillRoundedRect(drums.x + dx + 6, drums.y + dy + 4, 11, 15, 3)
      g.fillStyle(C.shadow, 0.25)
      g.fillEllipse(drums.x + dx + 11, drums.y + dy + 21, 15, 5)
    }
  }

  /**
   * How tall the thing standing on these cells actually is, in screen pixels.
   *
   * PLAYTEST 3 DEFECT: the caption was pinned to the back corner of the GROUND rect, so
   * at mid zoom it sat squarely across the annex sprite's front wall. A caption must
   * clear the body it names at every reading distance (shift law 11), so the lift is
   * measured from the thing itself — the sprite's own drawn height when a blueprint has
   * authored art, or the construction frame's current height when it does not.
   */
  private placementCaptionLift(placed: LotPlacedFacilityState, extent: LotGridRect): number {
    if (placed.status === 'operational') {
      const texKey = blueprintPresentation(placed.blueprintId, placed.capability).texKey
      const meta = texKey === '' ? undefined : TYCOON_BUILDING_TEX[texKey]
      if (meta === undefined) return 42
      const fw = extent.x1 - extent.x0 + 1
      const fd = extent.y1 - extent.y0 + 1
      return this.spriteHeight(meta.key, fw, fd) + 14
    }
    // The site's own scaffold: `paintConstructionSite` raises the frame to
    // 16 + progress·78 above a base line half a diamond below the rect's top corner.
    const outline = this.rectPolygon(extent)
    const top = Math.min(...outline.map((p) => p.y))
    const bottom = Math.max(...outline.map((p) => p.y))
    const progress = Math.max(0, Math.min(1, placed.progress01))
    const baseY = (top + bottom) / 2 + 22
    const frameTop = baseY - (16 + Math.round(progress * 78)) - 12
    return Math.max(42, top - frameTop)
  }

  private paintPlacementLabel(placed: LotPlacedFacilityState, extent: LotGridRect): void {
    const anchor = this.world((extent.x0 + extent.x1 + 1) / 2, (extent.y0 + extent.y1 + 1) / 2)
    const occupants = this.presencePlacementOccupants.get(placed.id) ?? 0
    const here = occupants > 0 ? ` · ${String(occupants)} HERE` : ''
    const headline =
      placed.status === 'operational'
        ? `${placed.name.toUpperCase()} · OPERATIONAL${here}`
        : `${placed.name.toUpperCase()} · ${String(placed.weeksRemaining)} ${placed.weeksRemaining === 1 ? 'WEEK' : 'WEEKS'} LEFT`
    // C2a-M2 — a stage the studio built says what is standing on it, and a scenery shop
    // it built says what its crew is making, in the ONE caption the body already has.
    const dressing = this.setDressingLines.get(placedBuildingId(placed.id)) ?? []
    const text = lotChromeWithSetLines(headline, dressing)
    const existing = this.placementLabels.get(placed.id)
    const label =
      existing ??
      this.add
        .text(anchor.x, anchor.y, '', {
          fontFamily: FONT_SANS,
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#f6ebd2',
          backgroundColor: '#241d14ee',
          padding: { x: 8, y: 5 },
          align: 'center',
        })
        .setOrigin(0.5, 1)
        .setDepth(DEPTH.label)
        .setName(`placement-label:${String(placed.id)}`)
    label
      .setText(text)
      .setPosition(
        anchor.x,
        Math.min(...this.rectPolygon(extent).map((p) => p.y)) -
          8 -
          this.placementCaptionLift(placed, extent),
      )
      .setScale(1 / this.cameras.main.zoom)
      .setVisible(this.lodBand !== 'institution')
    this.placementLabels.set(placed.id, label)
  }

  /**
   * Evidence seam for the browser suite: the exact forward grid → screen transform of
   * the live camera, expressed as fractions of the canvas box. A spec multiplies these
   * by the canvas' own bounding box to click a named CELL rather than a magic pixel.
   */
  worldProjection(): {
    lotWidth: number
    lotDepth: number
    tileWidth: number
    tileHeight: number
    zoom: number
    worldView: { x: number; y: number; width: number; height: number }
  } {
    const camera = this.cameras.main
    const view = camera.worldView
    return {
      lotWidth: this.lotW,
      lotDepth: this.lotD,
      tileWidth: TILE_W,
      tileHeight: TILE_H,
      zoom: camera.zoom,
      worldView: { x: view.x, y: view.y, width: view.width, height: view.height },
    }
  }

  /** Where the CENTRE of a grid cell lands, as a fraction of the canvas box. */
  cellViewportFraction(gx: number, gy: number): { fx: number; fy: number } | null {
    const camera = this.cameras.main
    const view = camera.worldView
    if (view.width <= 0 || view.height <= 0) return null
    const point = this.world(gx + 0.5, gy + 0.5)
    return { fx: (point.x - view.x) / view.width, fy: (point.y - view.y) / view.height }
  }

  /**
   * Evidence seam: where an EXACT grid point (not a cell centre) lands, as a fraction of
   * the canvas box. A person stands on a fractional point, so a spec that wants to click
   * a person has to be able to address one.
   */
  gridPointViewportFraction(gx: number, gy: number): { fx: number; fy: number } | null {
    const view = this.cameras.main.worldView
    if (view.width <= 0 || view.height <= 0) return null
    const point = this.world(gx, gy)
    return { fx: (point.x - view.x) / view.width, fy: (point.y - view.y) / view.height }
  }

  // ── selection ───────────────────────────────────────────────────────────────

  private drawSelectionRing(place: WorldBuilding, selected: boolean): void {
    const g = this.selectionGraphics
    if (!g) return
    const view = this.buildings.get(place.buildingId)
    if (!view) return
    g.clear()
    const colour = selected ? C.selection : C.hover
    const foot = view.footprint.map((p) => new Phaser.Math.Vector2(p.x, p.y))
    g.fillStyle(colour, selected ? 0.2 : 0.1)
    g.fillPoints(foot, true)
    // Haloed since C1-M6b: gold on gold ground is not a selection anybody can see.
    this.strokePolygonHaloed(g, view.footprint, colour, selected ? 4 : 2.5, 0.95)
    const body =
      view.sprite ??
      (view.place.placedFacilityId === null
        ? null
        : this.placementSprites.get(view.place.placedFacilityId) ?? null)
    if (body) {
      this.strokePolygonHaloed(
        g,
        view.silhouette,
        colour,
        selected ? 3 : 2,
        selected ? 0.85 : 0.5,
      )
    }
  }

  /**
   * ONE activation seam for a physical place. Every canvas click and every host command
   * lands here or in a `*FromHost` method that shares its painting, so the canvas and the
   * DOM companion can never route the same destination to different owners (law 10).
   */
  private activatePlace(place: WorldBuilding): void {
    // Inside the bounded build flow the world stops handing out new selections; the
    // player is pointing at ground, and only the explicit Cancel/Build controls leave.
    if (this.buildMode !== null) return
    this.clearParcelSelection()
    this.selectedPlaceId = place.placeId
    this.drawSelectionRing(place, true)
    this.applyChromeVisibility()
    if (place.buildingId === 'post' && this.selectSceneryLoadInSurface()) return
    this.clearProductionCompanySelection()
    this.selectedProductionId = null
    this.emitEvent({ type: 'building', buildingId: place.buildingId })
  }

  /**
   * WHAT THE RENDERER IS CURRENTLY HOLDING SELECTED (C1-M5 flake fix).
   *
   * A first-class read, deliberately not the debug seam: the host's repaint
   * reconciliation asks this before re-asserting a selection, so it must be as real
   * and as supported as the commands beside it. It reports the scene's own live
   * fields — there is no cached copy anywhere for them to drift from.
   */
  currentSelection(): { placeId: string | null; productionId: string | null; personId: string | null } {
    return {
      placeId: this.selectedPlaceId,
      productionId: this.selectedProductionId,
      personId: this.selectedPersonId,
    }
  }

  clearPlaceSelection(): void {
    this.selectedProductionId = null
    this.selectedPlaceId = null
    this.selectionGraphics?.clear()
    this.applyChromeVisibility()
  }

  /** Host/DOM parity: paint a place without emitting an event. */
  selectFromHost(buildingId: BuildingId): boolean {
    const place = this.buildingFor(buildingId)
    if (place === null) return false
    this.selectedPlaceId = place.placeId
    this.drawSelectionRing(place, true)
    this.applyChromeVisibility()
    return true
  }

  selectAnnexFromHost(): boolean {
    return this.selectFromHost('expansion')
  }

  selectPublicityFromHost(): boolean {
    return this.selectFromHost('admin')
  }

  selectGateFromHost(): boolean {
    return this.selectFromHost('gate')
  }

  focusGateFromHost(): boolean {
    const gate = this.buildingFor('gate')
    if (gate === null) return false
    this.focusPlace(gate)
    return true
  }

  /** Host/DOM parity: paint exact Stage 7 selection without re-emitting an event. */
  selectProductionFromHost(productionId: string): boolean {
    const operation = this.authoritativeStage7Operation(this.snapshot)
    if (operation?.productionId !== productionId) return false
    this.selectProductionCompanyPresentation(operation.productionId)
    this.selectedProductionId = operation.productionId
    return this.selectFromHost('stage-a')
  }

  /** Host/DOM parity for phase-independent exact company focus. Emits no event. */
  selectProductionCompanyFromHost(productionId: string): boolean {
    return this.selectProductionCompanyPresentation(productionId)
  }

  /**
   * The exact scenery seam shared by the yard hit area and the host. The snapshot
   * selector is re-run at activation time; scene state is never authority.
   */
  private selectSceneryLoadInSurface(emitSelection = true): boolean {
    const scenery = sceneryLoadInContext(this.snapshot)
    if (scenery === null) return false
    this.selectProductionCompanyPresentation(scenery.operation.productionId)
    this.selectedProductionId = scenery.operation.productionId
    this.selectedPlaceId = SERVICE_YARD_PLACE_ID
    const post = this.buildingFor('post')
    if (post !== null) this.drawSelectionRing(post, true)
    this.applyChromeVisibility()
    if (emitSelection) {
      this.emitEvent({
        type: 'scenery-load-in',
        sceneryLoadIn: {
          productionId: scenery.operation.productionId,
          locationBuildingId: 'stage-a',
          placeId: 'service-yard',
        },
      })
    }
    return true
  }

  selectSceneryLoadInFromHost(productionId: string): boolean {
    const scenery = sceneryLoadInContext(this.snapshot)
    if (scenery?.operation.productionId !== productionId) return false
    return this.selectSceneryLoadInSurface(false)
  }

  // ── Guidance World Marker V1 — the world points at the next step ───────────
  //
  // The picture-guidance card NAMES the studio's one next step. This is the world saying
  // the same thing physically: a soft warm pool of light on the ground around that one
  // building, so a player who glances at the property knows where they are needed without
  // reading anything.
  //
  // Four rules it never breaks:
  //   • at most ONE marker exists, because there is one target field and one layer;
  //   • it is PRESENTATION — it is handed down by the host exactly like the build ghost,
  //     it completes nothing, and clicking it is just clicking the building (law 2);
  //   • it never shares a building with the red decision badge — one attention system per
  //     object, always (the host applies the same rule; this is the world's own refusal);
  //   • under reduced motion it is STATIC. Lit, still, and just as findable.

  /** Accept the host's guidance target. Identical input yields an identical repaint. */
  setGuidanceTarget(buildingId: BuildingId | null): boolean {
    const requested = buildingId !== null && this.buildings.has(buildingId) ? buildingId : null
    if (requested !== this.guidanceTarget) {
      this.guidanceTarget = requested
      // A new destination starts its own breath, so the marker never arrives mid-fade.
      this.guidanceElapsed = 0
    }
    this.paintGuidanceMarker()
    return this.markedBuildingId() !== null
  }

  /**
   * The building the marker may actually paint on — the world's own final say.
   *
   * The host has already applied this rule (`guidanceMarkerBuildingId`, in
   * ../snapshot/firstFilmJourney.ts) before naming a target. The world re-checks it
   * against its OWN latest snapshot so that a building which starts demanding a decision
   * between deliveries cannot end up wearing two attention systems at once.
   */
  private markedBuildingId(): BuildingId | null {
    const id = this.guidanceTarget
    if (id === null) return null
    const fact = this.snapshot.buildings.find((building) => building.id === id)
    return fact?.attention === 'decision-required' ? null : id
  }

  private paintGuidanceMarker(): void {
    const g = this.guidanceGraphics
    if (!g) return
    g.clear()
    const id = this.markedBuildingId()
    const view = id === null ? undefined : this.buildings.get(id)
    if (!view) {
      g.setVisible(false)
      return
    }

    // A footprint is always the four corners of a ground diamond (`footprintPoints`), so
    // its centre is the mean of them — the point the pool spreads out from.
    const centre = view.footprint.reduce(
      (sum, point) => ({ x: sum.x + point.x / 4, y: sum.y + point.y / 4 }),
      { x: 0, y: 0 },
    )
    const spread = (scale: number): Point[] =>
      view.footprint.map((point) => ({
        x: centre.x + (point.x - centre.x) * scale,
        y: centre.y + (point.y - centre.y) * scale,
      }))

    // Two nested pools give the light a soft edge without a gradient texture, and the
    // rim keeps a constant SCREEN weight so it never sub-pixels away at institution scale.
    // C1-M6b: the outer pool is BRASS rather than near-white cream, and the rim is haloed.
    // A pale pool of light on pale ground is not a pool of light; the marker still reads as
    // warm light, it just no longer relies on being lighter than a lot that got lighter.
    const fill = GUIDANCE_MARKER_FILL_ALPHA[this.lodBand]
    const outer = spread(GUIDANCE_MARKER_SPREAD.outer)
    this.fillPolygon(g, outer, C.brass, fill * 0.55)
    this.fillPolygon(g, spread(GUIDANCE_MARKER_SPREAD.inner), C.marquee, fill)
    this.strokePolygonHaloed(
      g,
      outer,
      C.brass,
      chromeStrokeWidth(2, this.cameras.main.zoom),
      0.85,
    )

    g.setVisible(true)
    g.setAlpha(guidanceMarkerAlpha(this.guidanceElapsed, this.reducedMotion))
  }

  // ── people ──────────────────────────────────────────────────────────────────

  private actorScale(multiplier: number): number {
    return (this.roleAtlasActive ? ROLE_ATLAS_RENDER_SCALE : 1) * multiplier
  }

  private setActorFacing(
    sprite: Phaser.GameObjects.Sprite,
    role: RoleAtlasRole,
    direction: RoleAtlasDirection,
  ): void {
    if (this.roleAtlasActive) {
      sprite.setTexture(ROLE_ATLAS_TEXTURE_KEY, roleAtlasFrame(role, direction))
      sprite.setFlipX(false)
      return
    }
    sprite.setTexture(`tw-person-${role}`)
    sprite.setFlipX(direction === 'west')
  }

  /**
   * Where one named person stands when no place has claimed them.
   *
   * PRESENTATION ONLY — the accepted `personHome` precedent. It is parking, not a
   * location claim: no engine fact says this person is here, and nothing about the work
   * they are doing follows from it. The scene seed supplies a small deterministic jitter
   * (never Math.random, never a simulation stream) so the studio's whole contracted
   * roster reads as people standing about rather than as a rank on a lattice.
   */
  private personHome(
    role: LotPersonState['role'],
    slot: number,
    personId: string,
  ): GridPoint {
    const base = PERSON_HOME[role]
    const offset = personHomeSlotOffset(slot)
    const rng = new Rng(`${this.snapshot.sceneSeed}:person-home:${personId}`)
    const j = PERSON_HOME_JITTER
    return {
      gx: base.gx + offset.gx + rng.range(-j, j),
      gy: base.gy + offset.gy + rng.range(-j, j),
    }
  }

  private availablePersonHomeSlot(role: LotPersonState['role'], personId: string): number {
    const used = new Set(
      [...this.runtimePeople.values()]
        .filter((runtime) => runtime.fact.id !== personId && runtime.fact.role === role)
        .map((runtime) => runtime.homeSlot),
    )
    let slot = 0
    while (used.has(slot)) slot++
    return slot
  }

  private placePerson(
    runtime: RuntimePerson,
    at: GridPoint,
    direction: RoleAtlasDirection = 'south',
  ): void {
    const p = this.world(at.gx, at.gy)
    runtime.direction = direction
    this.setActorFacing(runtime.sprite, runtime.fact.role, runtime.direction)
    runtime.sprite.setPosition(p.x, p.y).setDepth(this.depthAt(at.gx, at.gy, 7))
    runtime.label.setPosition(p.x, p.y - 74)
  }

  private buildPeople(): void {
    this.reconcilePeople(lotPeopleForCompanyPresentation(this.snapshot))
  }

  private reconcilePeople(people: readonly LotPersonState[]): void {
    const counts = new Map<string, number>()
    for (const person of people) counts.set(person.id, (counts.get(person.id) ?? 0) + 1)
    const unique = people.filter((person) => counts.get(person.id) === 1)
    const nextById = new Map(unique.map((person) => [person.id, person]))

    for (const [id, runtime] of this.runtimePeople) {
      if (nextById.has(id)) continue
      runtime.sprite.destroy()
      runtime.label.destroy()
      this.runtimePeople.delete(id)
      if (this.selectedPersonId === id) this.clearPersonSelection()
      if (this.cosmeticRoute?.personId === id) this.cosmeticRoute = null
    }

    const ordered = [...unique].sort(
      (a, b) => a.role.localeCompare(b.role) || a.id.localeCompare(b.id),
    )
    for (const person of ordered) {
      const existing = this.runtimePeople.get(person.id)
      if (existing) {
        const roleChanged = existing.fact.role !== person.role
        const authorityChanged =
          existing.fact.authority !== person.authority ||
          existing.fact.productionId !== person.productionId
        const displayChanged =
          roleChanged ||
          authorityChanged ||
          existing.fact.name !== person.name ||
          existing.fact.productionTitle !== person.productionTitle
        existing.fact = person
        if (existing.label.text !== person.name) existing.label.setText(person.name)
        if (roleChanged) {
          existing.homeSlot = this.availablePersonHomeSlot(person.role, person.id)
          existing.sprite.setScale(this.actorScale(1))
          this.placePerson(existing, this.personHome(person.role, existing.homeSlot, person.id))
        }
        if (this.cosmeticRoute?.personId === person.id && (roleChanged || authorityChanged)) {
          this.cosmeticRoute = null
        }
        if (displayChanged && this.selectedPersonId === person.id) {
          this.emitEvent({ type: 'person', person })
        }
        continue
      }

      const homeSlot = this.availablePersonHomeSlot(person.role, person.id)
      const at = this.personHome(person.role, homeSlot, person.id)
      const p = this.world(at.gx, at.gy)
      const sprite = this.add
        .sprite(p.x, p.y, `tw-person-${person.role}`)
        .setOrigin(0.5, 0.92)
        .setDepth(this.depthAt(at.gx, at.gy, 7))
      sprite.setScale(this.actorScale(1))
      this.setActorFacing(sprite, person.role, 'south')
      sprite.setInteractive({ useHandCursor: true })
      sprite.on('pointerup', (pointer: Phaser.Input.Pointer) => {
        if (!this.isCanvasPointer(pointer) || this.dragMoved) return
        pointer.event.stopPropagation?.()
        this.selectPerson(person.id)
      })
      const label = this.add
        .text(p.x, p.y - 74, person.name, {
          fontFamily: FONT_SERIF,
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#f6ebd2',
          backgroundColor: '#241d14e0',
          padding: { x: 7, y: 4 },
        })
        .setOrigin(0.5, 1)
        .setDepth(DEPTH.nameplate)
        .setVisible(false)
      this.runtimePeople.set(person.id, { fact: person, sprite, label, homeSlot, direction: 'south' })
    }
  }

  selectPerson(personId: string): void {
    const runtime = this.runtimePeople.get(personId)
    if (!runtime) return
    this.selectedPersonId = personId
    const contexts = activeProductionCompanyContexts(this.snapshot)
    const matches =
      contexts?.filter((context) =>
        context.members.some(({ person }) => person.id === personId),
      ) ?? []
    this.selectedCompanyProductionId =
      matches.length === 1 ? matches[0]!.operation.productionId : null
    this.paintPersonSelection(contexts)
    this.emitEvent({ type: 'person', person: runtime.fact })
  }

  clearPersonSelection(): void {
    if (this.selectedPersonId === null) return
    this.selectedPersonId = null
    this.paintPersonSelection()
    this.emitEvent({ type: 'person', person: null })
  }

  private selectProductionCompanyPresentation(productionId: string): boolean {
    const contexts = activeProductionCompanyContexts(this.snapshot)
    const matches =
      contexts?.filter((context) => context.operation.productionId === productionId) ?? []
    if (matches.length !== 1) {
      this.selectedCompanyProductionId = null
      this.paintPersonSelection()
      return false
    }
    this.selectedCompanyProductionId = productionId
    this.paintPersonSelection(contexts)
    return true
  }

  clearProductionCompanySelection(): void {
    if (this.selectedCompanyProductionId === null) return
    this.selectedCompanyProductionId = null
    this.paintPersonSelection()
  }

  private reconcileProductionCompanySelection(): void {
    if (this.selectedCompanyProductionId === null) {
      this.paintPersonSelection()
      return
    }
    const contexts = activeProductionCompanyContexts(this.snapshot)
    const matches =
      contexts?.filter(
        (context) => context.operation.productionId === this.selectedCompanyProductionId,
      ) ?? []
    if (matches.length !== 1) this.selectedCompanyProductionId = null
    this.paintPersonSelection(contexts)
  }

  private paintPersonSelection(
    contexts = activeProductionCompanyContexts(this.snapshot),
  ): void {
    const selectedCompany =
      contexts === null || this.selectedCompanyProductionId === null
        ? null
        : contexts.filter(
              (context) => context.operation.productionId === this.selectedCompanyProductionId,
            ).length === 1
          ? contexts.find(
              (context) => context.operation.productionId === this.selectedCompanyProductionId,
            ) ?? null
          : null
    const companyPeople = new Set(selectedCompany?.members.map(({ person }) => person.id) ?? [])
    const showAllNames = this.lodBand === 'people'

    for (const runtime of this.runtimePeople.values()) {
      const selectedPerson = runtime.fact.id === this.selectedPersonId
      const companyMember = companyPeople.has(runtime.fact.id)
      runtime.label.setVisible(selectedPerson || showAllNames)
      runtime.sprite
        .setTint(
          selectedPerson
            ? SELECTED_PERSON_TINT
            : companyMember
              ? SELECTED_COMPANY_TINT
              : 0xffffff,
        )
        .setAlpha(
          selectedCompany === null || selectedPerson || companyMember ? 1 : OTHER_COMPANY_ALPHA,
        )
        .setScale(
          this.actorScale(
            selectedPerson ? 1.08 : companyMember ? 1.03 : selectedCompany === null ? 1 : 0.96,
          ),
        )
    }
  }

  // ── ambient life ────────────────────────────────────────────────────────────

  private buildAmbientLife(): void {
    AMBIENT_ROUTES.forEach((spec, index) => {
      const rng = new Rng(`${this.snapshot.sceneSeed}:ambient:${index}`)
      const p = this.world(spec.a.gx, spec.a.gy)
      const direction = directionFromDelta(
        spec.b.gx - spec.a.gx - (spec.b.gy - spec.a.gy),
        spec.b.gx - spec.a.gx + (spec.b.gy - spec.a.gy),
      )
      const sprite = this.add
        .sprite(p.x, p.y, `tw-person-${spec.role}`)
        .setOrigin(0.5, 0.92)
        .setDepth(this.depthAt(spec.a.gx, spec.a.gy, 7))
      sprite.setScale(this.actorScale(spec.role === 'extra' ? 0.84 : 0.92))
      this.setActorFacing(sprite, spec.role, direction)
      this.ambientActors.push({
        sprite,
        role: spec.role,
        direction,
        a: spec.a,
        b: spec.b,
        phase: rng.next(),
        speed: rng.range(0.00004, 0.00009),
        ground: spec.ground,
      })
    })
  }

  // ── gate visitor ────────────────────────────────────────────────────────────

  private copyGateVisitor(
    visitor: HollywoodGateVisitorPresentation,
  ): HollywoodGateVisitorPresentation {
    return { ...visitor, offerTermWeeks: [...visitor.offerTermWeeks] }
  }

  private sameNumbers(actual: readonly number[], expected: readonly number[]): boolean {
    return actual.length === expected.length && actual.every((v, i) => v === expected[i])
  }

  private gateVisitorMatchesLatest(visitor: HollywoodGateVisitorPresentation): boolean {
    if (
      typeof visitor !== 'object' ||
      visitor === null ||
      typeof visitor.talentId !== 'string' ||
      typeof visitor.name !== 'string' ||
      !['actor', 'director', 'writer', 'craft'].includes(visitor.marketRole) ||
      !['director', 'talent'].includes(visitor.presentationRole) ||
      visitor.employmentStatus !== 'freeAgent' ||
      typeof visitor.studioSeed !== 'string' ||
      !Number.isSafeInteger(visitor.marketWeek) ||
      !Array.isArray(visitor.offerTermWeeks) ||
      visitor.placeId !== GATE_PLACE_ID ||
      visitor.presentationRole !== (visitor.marketRole === 'director' ? 'director' : 'talent')
    ) return false

    const current = gateHiringCandidateContext(this.snapshot, visitor.talentId)
    if (current === null) return false
    return (
      current.ownerIntent.talentId === visitor.talentId &&
      current.ownerIntent.studioSeed === visitor.studioSeed &&
      current.ownerIntent.name === visitor.name &&
      current.ownerIntent.creativeRole === visitor.marketRole &&
      current.marketWeek === visitor.marketWeek &&
      current.candidate.talentId === visitor.talentId &&
      current.candidate.name === visitor.name &&
      current.candidate.creativeRole === visitor.marketRole &&
      current.candidate.employmentStatus === visitor.employmentStatus &&
      this.sameNumbers(current.candidate.offerTermWeeks, visitor.offerTermWeeks)
    )
  }

  private discardGateVisitor(): void {
    this.requestedGateVisitor = null
    this.gateVisitor?.sprite.destroy()
    this.gateVisitor = null
  }

  private reconcileGateVisitor(): boolean {
    const requested = this.requestedGateVisitor
    if (requested === null || !this.gateVisitorMatchesLatest(requested)) {
      this.discardGateVisitor()
      return false
    }
    const presentation = this.copyGateVisitor(requested)
    const arrival = this.buildingFor('gate')?.anchors.arrival ?? { gx: 0, gy: 0 }
    const at = this.world(arrival.gx, arrival.gy)
    const depth = this.depthAt(arrival.gx, arrival.gy, 8)
    if (this.gateVisitor !== null) {
      this.gateVisitor.presentation = presentation
      this.gateVisitor.sprite
        .setPosition(at.x, at.y)
        .setOrigin(0.5, 0.92)
        .setDepth(depth)
        .setScale(this.actorScale(1))
      this.setActorFacing(this.gateVisitor.sprite, presentation.presentationRole, 'north')
      return true
    }
    const sprite = this.add
      .sprite(at.x, at.y, `tw-person-${presentation.presentationRole}`)
      .setOrigin(0.5, 0.92)
      .setDepth(depth)
    sprite.setScale(this.actorScale(1))
    this.setActorFacing(sprite, presentation.presentationRole, 'north')
    sprite.setInteractive({ useHandCursor: true }).on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (!this.isCanvasPointer(pointer) || this.dragMoved) return
      if (!this.reconcileGateVisitor() || this.gateVisitor === null) return
      pointer.event.stopPropagation?.()
      this.emitEvent({
        type: 'gate-visitor',
        visitor: { talentId: this.gateVisitor.presentation.talentId },
      })
    })
    this.gateVisitor = { presentation, sprite }
    return true
  }

  setGateVisitor(visitor: HollywoodGateVisitorPresentation | null): boolean {
    if (visitor === null) {
      this.discardGateVisitor()
      return true
    }
    if (!this.gateVisitorMatchesLatest(visitor)) {
      this.discardGateVisitor()
      return false
    }
    this.requestedGateVisitor = this.copyGateVisitor(visitor)
    return this.reconcileGateVisitor()
  }

  // ── snapshot → world ────────────────────────────────────────────────────────

  private authoritativeStage7Operation(
    snapshot: StudioLotSnapshot,
  ): ProductionOperationsState | null {
    return stage7ProductionDetailContext(snapshot)?.operation ?? null
  }

  applySnapshot(snapshot: StudioLotSnapshot): void {
    const previousStage7 = this.authoritativeStage7Operation(this.snapshot)
    const previousScenery = sceneryLoadInContext(this.snapshot)
    const oldProperty = this.snapshot.property
    const elapsedWeeks = snapshot.week - this.snapshot.week
    this.syncStaffCommutes(snapshot.staffCommutes ?? [], elapsedWeeks)
    this.snapshot = snapshot
    const ground = this.children?.getByName?.('tier:ground')
    if (ground && oldProperty !== snapshot.property && (oldProperty?.footpaths || snapshot.property?.footpaths) &&
      JSON.stringify([oldProperty?.roads, oldProperty?.footpaths]) !== JSON.stringify([snapshot.property?.roads, snapshot.property?.footpaths])) {
      ground.destroy()
      this.buildGround()
    }
    this.reconcileGateVisitor()
    // Law 3: a batch of weeks is not witnessed time. A playback belongs to ONE week's
    // beat timeline, so any snapshot that moves the studio off that week ends it — the
    // skipped weeks are never replayed, and the world lands on current truth at once.
    if (this.presencePlayback !== null && (snapshot.presence?.week ?? null) !== this.presencePlayback.week) {
      this.presencePlayback = null
    }
    if (!this.scene.isActive()) {
      this.cosmeticSceneryLoadIn = null
      this.presencePlayback = null
      return
    }

    const nextStage7 = this.authoritativeStage7Operation(snapshot)
    const nextScenery = sceneryLoadInContext(snapshot)

    if (
      this.selectedProductionId !== null &&
      (this.selectedPlaceId === SERVICE_YARD_PLACE_ID
        ? nextScenery?.operation.productionId !== this.selectedProductionId
        : nextStage7?.productionId !== this.selectedProductionId)
    ) this.clearPlaceSelection()

    if (
      this.cosmeticRoute !== null &&
      (this.staffLocations.has(this.cosmeticRoute.personId) || nextStage7 === null ||
        nextStage7.productionId !== this.cosmeticRoute.productionId ||
        nextStage7.directorId !== this.cosmeticRoute.personId ||
        nextStage7.taskStatus !== 'blocked')
    ) this.cosmeticRoute = null

    if (
      this.cosmeticSceneryLoadIn !== null &&
      (nextScenery?.state !== 'ready' ||
        nextScenery.operation.productionId !== this.cosmeticSceneryLoadIn.productionId)
    ) {
      const cancelled = this.cosmeticSceneryLoadIn
      this.cosmeticSceneryLoadIn = null
      const scheduled = this.authoritativeStage7Operation(snapshot)
      if (
        scheduled?.productionId === cancelled.productionId &&
        scheduled.taskStatus === 'scheduled'
      ) this.announceSceneryLoadIn(cancelled)
    }

    const acceptedDirectorDispatch =
      previousStage7 !== null &&
      nextStage7 !== null &&
      previousStage7.productionId === nextStage7.productionId &&
      previousStage7.taskStatus === 'unassigned' &&
      nextStage7.taskStatus === 'blocked'
    if (acceptedDirectorDispatch && nextStage7 !== null && !this.staffLocations.has(nextStage7.directorId)) this.beginDirectorRoute(nextStage7)

    const acceptedSceneryClear =
      previousScenery?.state === 'blocked' &&
      nextScenery?.state === 'ready' &&
      previousScenery.operation.productionId === nextScenery.operation.productionId

    this.paintFromSnapshot()
    if (acceptedSceneryClear && nextScenery !== null) {
      this.beginSceneryLoadIn(nextScenery.operation)
    }
  }

  /**
   * Repaint every world surface from the retained snapshot. Pure projection: it starts
   * no ceremony and consumes no transition, so it is safe to run both on the first frame
   * and after every accepted replacement.
   */
  private paintFromSnapshot(): void {
    // WHICH bodies stand here is snapshot truth now, so it is re-read before anything is
    // painted: a facility that completed this week gets its own body, hit area and
    // camera target in the same repaint that first reports it (C1-M1b).
    this.adoptWorldGeometry()
    this.syncBuildingViews()
    const stage7 = this.authoritativeStage7Operation(this.snapshot)
    this.reconcilePeople(lotPeopleForCompanyPresentation(this.snapshot))
    this.recomputePresence()
    this.syncPeopleToSnapshot(stage7)
    this.reconcileProductionCompanySelection()
    this.paintBuildingStates(this.snapshot, stage7)
    this.paintSceneryLoadIn(sceneryLoadInContext(this.snapshot))
    // C2a-M5 (§4.2): what the PLANT is doing, and who on the property has a reason
    // to be standing there. Both are read from the settled week's own projection,
    // derived HERE and cached — the paint runs per frame while a week plays.
    this.refreshWeekTheater()
    this.applyAmbientGrounding()
    this.paintExpansion(this.snapshot)
    this.paintPlacementFromSnapshot()
    // AFTER the placement projection is adopted (C2a-M5x): the theater layer stands a
    // construction gang on every scaffold the engine says is rising, and it cannot see
    // one until `this.placement` holds this snapshot's placements. Painted here it is
    // right on the FIRST frame; painted before, a build's crew was always one repaint
    // late — which on a fresh load meant never.
    this.paintWeekTheater()
    // Attention is snapshot truth, so a building that starts (or stops) demanding a
    // decision changes whether the marker may stand there at all.
    this.paintGuidanceMarker()
  }

  /** Adopt the snapshot's placement truth, build the parcel hotspots once, repaint. */
  private paintPlacementFromSnapshot(): void {
    const placement = this.snapshot.placement ?? null
    this.placement = placement
    if (placement !== null) this.ensureParcelZones(placement)
    // A parcel selection whose parcel vanished from the projection cannot survive.
    if (this.selectedParcelId !== null && this.parcelById(this.selectedParcelId) === null) {
      this.clearParcelSelection()
    } else if (this.selectedParcelId !== null) {
      this.paintParcelOutline(this.parcelById(this.selectedParcelId)!, true)
    }
    this.paintPlacements()
    this.paintCarriedBody()
    // Dressing steps aside for anything the studio actually built on its cell.
    this.yieldDressingToBodies()
  }

  /** The home-zone parking point for one rendered person, exactly as M1.5 authored it. */
  private personHomePoint(runtime: RuntimePerson): GridPoint {
    return this.personHome(runtime.fact.role, runtime.homeSlot, runtime.fact.id)
  }

  /**
   * Adopt this week's presence truth and derive every stand from it.
   *
   * Called ONLY when a snapshot arrives (and when the rendered roster changes under it)
   * — never per frame. `studioPresence` is pure and cheap, but a projection recomputed
   * sixty times a second would be a renderer pretending to own a simulation.
   */
  private recomputePresence(): void {
    this.presence = this.snapshot.presence ?? null
    const homes = new Map<string, PresencePersonHome>()
    for (const runtime of this.runtimePeople.values()) {
      homes.set(runtime.fact.id, {
        role: runtime.fact.role,
        home: this.personHomePoint(runtime),
      })
    }
    const placements = this.snapshot.placement?.placements ?? []
    const beat = this.presence?.staticBeat ?? 0
    this.presenceStandsById = new Map(
      presenceStands(this.presence, placements, homes, beat, this.worldBuildings).map((stand) => [
        stand.talentId,
        stand,
      ]),
    )
    const counts = presenceOccupantCounts(this.presence, placements, this.worldBuildings, this.snapshot.staffCommutes)
    this.presenceOccupants = counts.byBuilding
    this.presencePlacementOccupants = counts.byPlacement
  }

  /**
   * Put every rendered person where the CURRENT WEEK says they are.
   *
   * A claimed person stands at (or waits outside) their site; everyone else keeps the
   * M1.5 home-zone parked slot. This is the lot's resting truth — the frame a playback
   * settles onto, and the only frame a fresh load or a multi-week sim ever shows.
   */
  private syncStaffCommutes(commutes: StaffCommute[], elapsedWeeks: number): void {
    const previous = this.staffLocations
    this.staffLocations = new Map(commutes.map(person => [person.talentId, person]))
    for (const id of this.walkingStaff.keys()) if (!this.staffLocations.has(id)) this.walkingStaff.delete(id)
    for (const person of commutes) {
      const before = previous.get(person.talentId)
      const path = confirmedStaffPath(before?.current, person.current, person.lastWalk)
      if (this.reducedMotion || this.collapsesWitnessedBeats() || elapsedWeeks < 0 || elapsedWeeks > 1) {
        this.walkingStaff.delete(person.talentId)
      } else if (path) {
        this.walkingStaff.set(person.talentId, { path, elapsed: 0 })
      } else if (before?.current?.gx !== person.current?.gx || before?.current?.gy !== person.current?.gy) {
        this.walkingStaff.delete(person.talentId)
      }
    }
  }

  /** A confirmed segment advances the picture of the employee. Simulation stays at its saved cell. */
  private paintWalkingStaff(delta: number): void {
    for (const [id, movement] of this.walkingStaff) {
      const runtime = this.runtimePeople.get(id)
      if (!runtime) { this.walkingStaff.delete(id); continue }
      movement.elapsed += delta * this.playbackSpeed
      const frame = staffWalkFrame(movement.path, movement.elapsed)
      this.placePerson(runtime, frame, directionFromDelta(frame.dx - frame.dy, frame.dx + frame.dy, runtime.direction))
      if (frame.arrived) this.walkingStaff.delete(id)
    }
  }

  private syncPeopleToSnapshot(stage7: ProductionOperationsState | null): void {
    for (const runtime of this.runtimePeople.values()) {
      if (runtime.fact.id === this.cosmeticRoute?.personId) continue
      const stand = this.presenceStandsById.get(runtime.fact.id)
      const employee = this.staffLocations.get(runtime.fact.id)
      if (employee?.current) {
        const movement = this.walkingStaff.get(runtime.fact.id)
        this.placePerson(runtime, movement ? staffWalkFrame(movement.path, movement.elapsed) : cellCentre(employee.current))
      } else if (stand?.destination != null) {
        // A queued person faces the door they cannot get through; a working one faces
        // the camera. Distinct stance, no new art and no new display object.
        this.placePerson(runtime, stand.destination, stand.stance === 'waiting' ? 'north' : 'south')
      } else {
        this.placePerson(runtime, this.personHomePoint(runtime))
      }
    }
    this.paintPresenceQueues()
    if (stage7 === null || stage7.taskStatus === null || stage7.taskStatus === 'unassigned') return
    const director = this.runtimePeople.get(stage7.directorId)
    const destination = DIRECTOR_ROUTE.at(-1)
    // A saved blocked/ready/scheduled/completed task is painted at the destination
    // immediately: no transient walk has to replay before the world is truthful. This
    // retained accepted override stands the dispatched director at the Stage 7 doors,
    // which is the same body of ground presence claims for a shooting company.
    if (director && destination && !this.staffLocations.has(director.fact.id)) this.placePerson(director, destination)
  }

  // ── Studio Week Theater V1 — the plant, drawn (C2a-M5, §4.2) ───────────────
  //
  // CLASS A, all of it. Every mark below is a function of the SETTLED week's own
  // projection, so it renders identically on load, after a forty-week batch and
  // mid-playback. The only thing the played week adds is WHERE ALONG ITS HAUL a
  // crate is (`theaterHaulEase`), which is interpolation between two authoritative
  // week positions and decides nothing — law 2 exactly.
  //
  // Nothing here reads GameState, invents a fact, or names a picture the engine
  // did not name. A fact about a facility no body stands for is dropped by the
  // projection (law 12) before it ever reaches this method.

  /** Grid anchor of a body, or null when nothing on this property is that body. */
  private theaterAnchor(
    buildingId: string,
    anchor: 'work' | 'wait' | 'entry' | 'crewCall' | 'camera' | 'service',
  ): GridPoint | null {
    const place = worldBuildingById(this.worldBuildings, buildingId)
    const point = place?.anchors[anchor] ?? place?.anchors.work ?? null
    return point ?? null
  }

  /**
   * How far through the CURRENT played week the haul is, 0…1.
   *
   * A settled world returns 1: the crates stand at this week's authoritative
   * position. Inside a played week they ease from LAST week's position to this
   * one, which is what "no teleportation" means — the freight is seen to travel
   * the leg the engine already charged it for.
   */
  private theaterHaulEase(): number {
    const playback = this.presencePlayback
    if (playback === null) return 1
    return Math.min(1, Math.max(0, playback.elapsed / PLAYBACK_DURATION_MS))
  }

  /** Re-derive the week's projection. Snapshot-time only — never per frame. */
  private refreshWeekTheater(): void {
    this.theaterBodies = lotBodyTheaterStates(this.snapshot)
    this.theaterHauls = lotSceneryHauls(this.snapshot)
    this.theaterBoards = lotCallBoard(this.snapshot)
  }

  private paintWeekTheater(): void {
    const g = this.theaterGraphics
    if (!g) return
    g.clear()
    const wanted = new Set<string>()

    // ── the marks a body wears this week ────────────────────────────────────
    for (const body of this.theaterBodies) {
      const at = this.theaterAnchor(body.buildingId, 'work')
      if (at === null) continue
      const p = this.world(at.gx, at.gy)
      if (body.hot) {
        // Working light spilling out of an open stage door.
        g.fillStyle(C.lampFilming, 0.22)
        g.fillEllipse(p.x, p.y + 4, 74, 34)
      }
      if (body.clearing) {
        // A wrap clearing: the ring the company is striking out of.
        g.lineStyle(2.5, C.lampAvailable, 0.75)
        g.strokeEllipse(p.x, p.y + 4, 62, 28)
      }
      if (body.setMounting || body.setStruck) {
        // Flats stacked against the wall — mounting on the left, struck on the right,
        // so the two never read as the same event standing in the same place.
        const side = body.setMounting ? -1 : 1
        g.fillStyle(body.setMounting ? C.lampFilming : C.lampHeld, 0.6)
        for (let i = 0; i < 3; i++) {
          g.fillRect(p.x + side * (26 + i * 6) - 3, p.y - 6 - i * 2, 5, 18)
        }
      }
    }

    // ── freight on the road ─────────────────────────────────────────────────
    const ease = this.theaterHaulEase()
    for (const haul of this.theaterHauls) {
      const to = this.theaterAnchor(haul.to, 'entry')
      if (to === null) continue
      const from = haul.from === null ? null : this.theaterAnchor(haul.from, 'entry')
      if (from === null) continue
      // Last week's fraction and this week's: the crate crosses between them across
      // the played week, and stands on this week's mark once the week has settled.
      const step = haul.totalWeeks <= 0 ? 1 : 1 / haul.totalWeeks
      const previous01 = Math.max(0, haul.progress01 - step)
      const t = previous01 + (haul.progress01 - previous01) * ease
      const gx = from.gx + (to.gx - from.gx) * t
      const gy = from.gy + (to.gy - from.gy) * t
      const p = this.world(gx, gy)
      g.fillStyle(C.lampHeld, 0.85)
      g.fillRect(p.x - 7, p.y - 5, 14, 10)
      g.lineStyle(1.5, 0x241d14, 0.8)
      g.strokeRect(p.x - 7, p.y - 5, 14, 10)
    }

    // ── the backed-up lot, and the Call Board that reads it ─────────────────
    let freightDrawn = 0
    for (const placard of this.theaterBoards) {
      const wait = this.theaterAnchor(placard.buildingId, 'wait')
      if (wait === null) continue
      const p = this.world(wait.gx, wait.gy)
      for (let i = 0; i < placard.freight && freightDrawn < THEATER_MAX_FREIGHT_ELEMENTS; i++) {
        freightDrawn++
        const row = Math.floor(i / 3)
        const col = i % 3
        const x = p.x - 26 + col * 17
        const y = p.y + 8 + row * 9
        g.fillStyle(C.lampHeld, 0.75)
        g.fillRect(x, y, 13, 9)
        g.lineStyle(1.25, 0x241d14, 0.75)
        g.strokeRect(x, y, 13, 9)
      }
      const lines = theaterCallBoardLines(placard)
      if (lines.length === 0) continue
      const key = placard.buildingId
      wanted.add(key)
      const existing = this.callBoards.get(key)
      const text =
        existing ??
        this.add
          .text(p.x, p.y - 6, '', {
            fontFamily: FONT_SANS,
            fontSize: '12px',
            color: '#f6ebd2',
            backgroundColor: '#241d14e6',
            padding: { x: 7, y: 4 },
            align: 'left',
            wordWrap: { width: 260 },
          })
          .setOrigin(0.5, 1)
          .setDepth(DEPTH.label)
          .setName(`call-board:${key}`)
      text.setPosition(p.x, p.y - 6)
      text.setText(lines.join('\n'))
      text.setScale(1 / this.chromeZoom)
      // C2a-M5x: the placard is an ANSWER, raised when the body is asked about. The
      // apron itself wears the queue whether or not anybody asks — freight elements,
      // and the line of people standing at the door.
      text.setVisible(this.lodBand !== 'institution' && this.isChromeAskedFor(key))
      this.callBoards.set(key, text)
    }
    for (const [key, text] of [...this.callBoards]) {
      if (wanted.has(key)) continue
      text.destroy()
      this.callBoards.delete(key)
    }

    this.paintTheaterCrews()
  }

  // ── CREWS AT WORK (C2a-M5x, 00H priorities 1, 2 and 3) ──────────────────────
  //
  // The Owner's first three priorities are one priority: a player should be able to
  // look at the lot and see WHO IS DOING WHAT, without reading a label. Until now the
  // week theater said it in vector marks (a pool of light, a ring, three little flats)
  // and in a floating placard. Marks are legible once you know the code; PEOPLE are
  // legible immediately.
  //
  // So every subject the engine already publishes now stands a crew on the ground:
  //
  //   stage-hot                → grips at the crew call, a camera crew on the apron
  //   wrap-clearing            → a crew walking the load out of the door
  //   set-mounting             → a crew walking the load in
  //   scenery-in-transit       → a crew hauling it, ON the moving freight's own mark
  //   company-/queue-waiting   → the line standing at the door that will not open
  //   construction-progressing → a gang on the scaffold (drawn by the placement layer,
  //                              which owns construction ground — shift law 10)
  //
  // NOTHING IS INVENTED. Every cluster stands on an anchor of a body the projection
  // already resolved, keyed to the engine's own subject, and it is destroyed the week
  // that subject stops being published. Placement is a pure function of the anchor —
  // no RNG, no clock — so two paints of one snapshot put every figure in one place.
  //
  // COST: one display object per cluster of three or four figures, and the clusters
  // exist only while the work does.

  /** Stand (or move) one crew cluster. Reused across repaints so a week costs no churn. */
  private placeCrew(key: string, texKey: string, gx: number, gy: number): void {
    const meta = TYCOON_PROP_TEX[texKey]
    if (meta === undefined) return
    const p = this.world(gx, gy)
    const existing = this.theaterCrews.get(key)
    const sprite =
      existing ?? this.add.sprite(p.x, p.y, meta.key).setName(`crew:${key}`)
    sprite
      .setTexture(meta.key)
      .setOrigin(meta.originX, meta.originY)
      .setPosition(p.x, p.y)
      .setDepth(this.depthAt(gx, gy, 7))
      .setVisible(this.lodBand !== 'institution')
    this.theaterCrews.set(key, sprite)
  }

  private paintTheaterCrews(): void {
    const wanted = new Set<string>()
    const stand = (key: string, texKey: string, at: GridPoint | null, dx = 0, dy = 0): void => {
      if (at === null) return
      wanted.add(key)
      this.placeCrew(key, texKey, at.gx + dx, at.gy + dy)
    }

    for (const body of this.theaterBodies) {
      const id = body.buildingId
      if (body.hot) {
        // A stage with a company on it: grips at the crew call, camera on the apron.
        stand(`grip:${id}`, 'tw-crew-grip', this.theaterAnchor(id, 'crewCall'), 0.1, 0.5)
        stand(`camera:${id}`, 'tw-crew-camera', this.theaterAnchor(id, 'camera'), -0.2, 0.7)
      }
      if (body.clearing || body.setMounting) {
        // A load going out of the door, or coming in through it. Same job, same crew,
        // opposite sides of the entry — so the two never stand in one place.
        stand(
          `haul:${id}`,
          'tw-crew-haul',
          this.theaterAnchor(id, 'entry'),
          body.clearing ? 1.5 : -1.4,
          body.clearing ? 0.9 : 0.8,
        )
      }
    }

    // Freight on the road is CARRIED. The cluster rides the haul's own interpolated
    // mark, so the crates and the hands that move them are never in two places.
    const ease = this.theaterHaulEase()
    for (const haul of this.theaterHauls) {
      const to = this.theaterAnchor(haul.to, 'entry')
      const from = haul.from === null ? null : this.theaterAnchor(haul.from, 'entry')
      if (to === null || from === null) continue
      const step = haul.totalWeeks <= 0 ? 1 : 1 / haul.totalWeeks
      const previous01 = Math.max(0, haul.progress01 - step)
      const t = previous01 + (haul.progress01 - previous01) * ease
      stand(
        `road:${haul.subjectId}`,
        'tw-crew-haul',
        { gx: from.gx + (to.gx - from.gx) * t, gy: from.gy + (to.gy - from.gy) * t },
        0,
        0.55,
      )
    }

    // The line at a door that will not open this week.
    for (const placard of this.theaterBoards) {
      if (placard.waiting.length === 0) continue
      stand(
        `queue:${placard.buildingId}`,
        'tw-crew-queue',
        this.theaterAnchor(placard.buildingId, 'wait'),
        0.3,
        0.85,
      )
    }

    // A gang on every scaffold the engine says is rising (00H priority 2).
    for (const placed of this.placement?.placements ?? []) {
      if (placed.parcelId === ANNEX_PARCEL_ID) continue
      if (placed.status === 'operational') continue
      const extent = TycoonScene.cellsExtent(placed.cells)
      if (extent === null) continue
      wanted.add(`build:${String(placed.id)}`)
      this.placeCrew(
        `build:${String(placed.id)}`,
        'tw-crew-build',
        (extent.x0 + extent.x1 + 1) / 2 - 0.4,
        extent.y1 + 1.5,
      )
    }

    for (const [key, sprite] of [...this.theaterCrews]) {
      if (wanted.has(key)) continue
      sprite.destroy()
      this.theaterCrews.delete(key)
    }
  }

  /**
   * EVERYTHING BELONGS TO A SYSTEM (§4.2, `00C`.6): a patrol may only be on the
   * property when the fact it stands on is true. Visibility only — the routes,
   * the art and the eight actors are untouched, and a studio that publishes no
   * authority (legacy) keeps every one of them.
   */
  private applyAmbientGrounding(): void {
    this.ambientGrounds = lotAmbientGrounds(this.snapshot)
    this.applyAmbientVisibility()
  }

  /** One owner of ambient visibility, so the LOD band and the grounds cannot disagree. */
  private applyAmbientVisibility(): void {
    const institution = this.lodBand === 'institution'
    const grounds = this.ambientGrounds
    for (const actor of this.ambientActors) {
      const grounded = grounds === null || grounds.has(actor.ground)
      actor.sprite.setVisible(!institution && grounded)
    }
  }

  /**
   * The one ground cue under every waiting queue: a short arc of chevrons pointing at
   * the door the queue cannot get through. Painted from the settled stands, so it is
   * exactly as true as the people standing on it.
   */
  private paintPresenceQueues(): void {
    const g = this.presenceGraphics
    if (!g) return
    g.clear()
    if (this.presencePlayback !== null) return
    for (const stand of this.presenceStandsById.values()) {
      if (this.staffLocations.has(stand.talentId) || stand.stance !== 'waiting' || stand.destination === null || stand.site === null) continue
      const at = this.world(stand.destination.gx, stand.destination.gy)
      const door = this.world(stand.site.work.gx, stand.site.work.gy)
      const dx = door.x - at.x
      const dy = door.y - at.y
      const length = Math.hypot(dx, dy)
      if (length <= 0) continue
      const ux = dx / length
      const uy = dy / length
      g.fillStyle(C.lampHeld, 0.26)
      g.fillEllipse(at.x, at.y + 3, 30, 15)
      g.lineStyle(2, C.lampHeld, 0.7)
      g.lineBetween(at.x + ux * 14, at.y + uy * 7 + 3, at.x + ux * 26, at.y + uy * 13 + 3)
    }
  }

  /**
   * Re-read what the sets root says about each body. Pure, cheap and idempotent.
   *
   * Called at the top of BOTH chrome passes rather than once, because the placement
   * layer repaints on its own in a few paths and a caption that read a stale map would
   * be telling a player about a set that has already been struck.
   */
  private refreshSetDressing(): void {
    this.setDressingLines = new Map<BuildingId, string[]>()
    for (const dressing of lotSetDressings(this.snapshot)) {
      this.setDressingLines.set(dressing.buildingId, [...dressing.lines])
    }
    // The shops. A body can be both — a scenery shop is never a stage in V1, but the
    // union is written this way so it stays correct if that ever stops being true.
    for (const [buildingId, work] of lotSetWorkByBuilding(this.snapshot)) {
      const existing = this.setDressingLines.get(buildingId)
      if (existing === undefined) this.setDressingLines.set(buildingId, [work.line])
      else existing.push(work.line)
    }
  }

  /**
   * Paint the set lines onto the chrome each body already wears (C2a-M2 §4.2, Class A).
   *
   * NO NEW CHANNEL and no new machinery: a founding body's lines ride the status badge
   * it has had since C1 — appended under the status line when it already carries one, or
   * raising the badge itself when it does not — and a placed body's lines ride its single
   * caption, painted by `paintPlacementLabel` from the same map. Both inherit the badge's
   * own LOD rule, so they step aside at institution scale with every other word.
   *
   * Runs LAST in the chrome pass, after the stage lamps, precisely so it can append to a
   * stage's own status rather than fight it for the same object.
   */
  private paintSetDressing(): void {
    for (const [id, view] of this.buildings) {
      const lines = this.setDressingLines.get(id)
      if (lines === undefined || lines.length === 0) continue
      // A placed body carries no badge on purpose (C1-M1b): its caption already says its
      // name and its status, and the placement layer paints these lines onto it instead.
      if (view.badge === null || view.chip === null) continue
      const carried = view.badge.getData('want') === true ? view.badge.text : ''
      if (carried === '') {
        // Nothing else is claiming this body's badge, so the sets ARE the news here —
        // "watch" is the standing amber the badge channel already uses for a fact worth
        // reading that is not a decision waiting on the player.
        this.setBadge(view, lotChromeWithSetLines(null, lines), 'watch')
        continue
      }
      view.badge.setText(lotChromeWithSetLines(carried, lines))
    }
  }

  /** Building availability, attention badges, status chips and the two stage lamps. */
  private paintBuildingStates(
    snapshot: StudioLotSnapshot,
    stage7: ProductionOperationsState | null,
  ): void {
    const established = snapshot.standing === 'established' || snapshot.standing === 'prestige'
    for (const prop of this.establishedProps) prop.setVisible(established)
    this.refreshSetDressing()

    // The gate beam carries the studio's own name, from the snapshot.
    const gateSign = this.buildings.get('gate')?.sign
    const studioName = snapshot.studioName.toUpperCase()
    if (gateSign && gateSign.text !== studioName) gateSign.setText(studioName)

    // Every body the world is CURRENTLY painting, not a closed nine (C1-M1b). A placed
    // facility has no chrome stack of its own — its single caption already carries its
    // name and its status — so the loop is null-safe rather than nine-shaped.
    for (const [id, view] of this.buildings) {
      const fact = snapshot.buildings.find((building) => building.id === id)
      const attention = fact?.attention ?? 'normal'
      const available = fact?.available !== false
      // Occupancy chrome: the engine's own count of who is AT this place this week,
      // painted onto the sign the building already wears. It rides the label's LOD
      // rule, so it vanishes with every other word at institution scale.
      const occupants = this.presenceOccupants.get(id) ?? 0
      const name = buildingLabelFor(id, snapshot.property)
      if (view.label !== null && name !== null) {
        const labelText = occupants > 0 ? `${name} • ${String(occupants)} here` : name
        if (view.label.text !== labelText) view.label.setText(labelText)
      }
      view.sprite?.setAlpha(available ? 1 : 0.78)
      view.sign?.setAlpha(available ? 1 : 0.6)
      const reason = fact?.attentionReason ?? null
      if (attention === 'normal' || reason === null) {
        this.setBadge(view, null, 'normal')
      } else {
        this.setBadge(view, reason, attention)
      }
    }

    this.paintStageStatus('stage-a', stage7)
    this.paintStageStatus('stage-b', null)
    this.paintSetDressing()
    this.applyChromeVisibility()
  }

  private setBadge(
    view: BuildingView,
    text: string | null,
    attention: 'normal' | 'decision-required' | 'opportunity' | 'watch' | string,
  ): void {
    const colour =
      attention === 'decision-required'
        ? C.lampFilming
        : attention === 'opportunity'
          ? C.lampAvailable
          : C.lampHeld
    if (text === null) {
      view.badge?.setData('want', false)
      view.chip?.setData('status', false).setVisible(false)
      return
    }
    if (view.badge === null || view.chip === null) return
    view.badge.setText(text).setBackgroundColor(
      attention === 'decision-required'
        ? '#8b3b32ee'
        : attention === 'opportunity'
          ? '#3f6a4aee'
          : '#7a5c22ee',
    )
    view.badge.setData('want', true)
    view.chip.setData('status', true).setFillStyle(colour, 1).setVisible(true)
  }

  private paintStageStatus(
    id: 'stage-a' | 'stage-b',
    stage7: ProductionOperationsState | null,
  ): void {
    const view = this.buildings.get(id)
    if (!view?.lamp || view.chip === null || view.badge === null) return
    const sign = view.place.label
    const card = this.snapshot.activeProductions.find((production) => production.stageId === id)
    // A stage that needs the player's decision keeps the decision badge the building pass
    // just painted; the status text used to overwrite it on either branch (L-42).
    const decisionRequired = this.snapshot.buildings.find((building) => building.id === id)?.attention === 'decision-required'

    if (id === 'stage-a' && stage7 !== null) {
      const colour =
        stage7.taskStatus === 'unassigned'
          ? C.lampFilming
          : stage7.taskStatus === 'blocked' || stage7.taskStatus === 'ready'
            ? C.lampHeld
            : stage7.taskStatus === 'scheduled'
              ? C.lampFilming
              : C.lampAvailable
      view.lamp.setFillStyle(colour, 1)
      view.chip.setData('status', true).setFillStyle(colour, 1).setVisible(true)
      if (!decisionRequired) {
        view.badge
          .setText(`${sign} · ${stage7.statusLabel.toUpperCase()}`)
          .setBackgroundColor('#7a5c22ee')
          .setData('want', true)
      }
      this.paintStageActivity(stage7.taskStatus)
      return
    }

    const filming = card !== undefined && card.active
    const colour = filming ? C.lampFilming : card ? C.lampIdle : C.lampAvailable
    view.lamp.setFillStyle(colour, 1)
    view.chip.setData('status', true).setFillStyle(colour, 1).setVisible(true)
    if (!decisionRequired) {
      view.badge
        .setText(`${sign} · ${filming ? 'FILMING' : card ? 'IDLE' : 'AVAILABLE'}`)
        .setBackgroundColor(filming ? '#7a5c22ee' : '#3f6a4aee')
        .setData('want', true)
    }
    if (id === 'stage-a') this.activityGraphics?.clear()
  }

  /** Crew-call / staged-gear / take-in-progress cue on the Stage 7 apron. */
  private paintStageActivity(status: ProductionOperationsState['taskStatus']): void {
    const g = this.activityGraphics
    if (!g) return
    g.clear()
    if (status === null || status === 'unassigned') return
    const anchor = this.buildingFor('stage-a')?.anchors.crewCall
    if (anchor === undefined) return
    const p = this.world(anchor.gx, anchor.gy)
    g.fillStyle(0xffcb6b, status === 'scheduled' ? 0.4 : 0.2)
    g.fillEllipse(p.x, p.y, 210, 100)
    g.lineStyle(5, 0xe7c477, 0.85)
    g.lineBetween(p.x - 66, p.y + 30, p.x + 66, p.y - 30)
    g.fillStyle(0x241d14, 1)
    g.fillCircle(p.x - 66, p.y + 30, 8)
    g.fillCircle(p.x + 66, p.y - 30, 8)
    if (status !== 'blocked') {
      g.fillStyle(0x1a1913, 0.92)
      g.fillRect(p.x - 34, p.y - 22, 68, 44)
      g.lineStyle(3, 0xe2c273, 0.85)
      g.strokeRect(p.x - 34, p.y - 22, 68, 44)
    }
  }

  private paintSceneryLoadIn(context: ReturnType<typeof sceneryLoadInContext>): void {
    const g = this.sceneryGraphics
    if (!g) return
    g.clear()
    if (context === null) return
    const yard = this.buildingFor('post')?.anchors.loadIn
    const dock = this.buildingFor('stage-a')?.anchors.service
    if (yard === undefined || dock === undefined) return
    const source = this.world(yard.gx, yard.gy)
    const destination = this.world(dock.gx, dock.gy)

    if (context.state === 'blocked') {
      g.lineStyle(5, 0xd28d2d, 0.9).lineBetween(source.x, source.y, destination.x, destination.y)
      g.fillStyle(0x302416, 0.96).fillRect(source.x - 34, source.y - 20, 48, 34)
      g.lineStyle(3, 0xf0c36d, 1).strokeRect(source.x - 34, source.y - 20, 48, 34)
      g.fillStyle(0x8b4b20, 1).fillCircle(source.x - 10, source.y - 30, 13)
      g.lineStyle(4, 0xffefd0, 1).lineBetween(source.x - 10, source.y - 37, source.x - 10, source.y - 28)
      g.fillStyle(0xffefd0, 1).fillCircle(source.x - 10, source.y - 23, 2)
      g.lineStyle(3, 0xf0c36d, 0.9).strokeCircle(destination.x, destination.y, 20)
      return
    }

    g.lineStyle(5, 0x61b47a, 0.85).lineBetween(source.x, source.y, destination.x, destination.y)
    g.fillStyle(0x274b35, 1).fillRect(source.x - 14, source.y - 14, 28, 28)
    g.lineStyle(3, 0xbfe5ba, 1).strokeRect(source.x - 14, source.y - 14, 28, 28)
    g.lineStyle(5, 0xe8f5d8, 1)
      .lineBetween(destination.x - 16, destination.y, destination.x - 5, destination.y + 12)
      .lineBetween(destination.x - 5, destination.y + 12, destination.x + 19, destination.y - 15)
    g.lineStyle(3, 0x61b47a, 0.9).strokeCircle(destination.x, destination.y, 28)

    const sweep =
      this.cosmeticSceneryLoadIn?.productionId === context.operation.productionId
        ? this.cosmeticSceneryLoadIn
        : null
    if (sweep === null) return
    const progress = Phaser.Math.Clamp(sweep.elapsed / SCENERY_SWEEP_DURATION_MS, 0, 1)
    const eased = Phaser.Math.Easing.Sine.InOut(progress)
    const x = Phaser.Math.Linear(source.x, destination.x, eased)
    const y = Phaser.Math.Linear(source.y, destination.y, eased)
    g.fillStyle(0x382b1d, 1).fillRect(x - 24, y - 15, 48, 30)
    g.lineStyle(3, 0xf0c36d, 1).strokeRect(x - 24, y - 15, 48, 30)
    g.lineBetween(x, y - 15, x, y + 15)
  }

  private beginSceneryLoadIn(operation: ProductionOperationsState): void {
    this.cosmeticSceneryLoadIn = {
      productionId: operation.productionId,
      title: operation.title,
      elapsed: 0,
    }
    if (this.reducedMotion) {
      this.finishSceneryLoadIn()
      return
    }
    this.paintSceneryLoadIn(sceneryLoadInContext(this.snapshot))
  }

  private finishSceneryLoadIn(): void {
    const sweep = this.cosmeticSceneryLoadIn
    if (!sweep) return
    this.cosmeticSceneryLoadIn = null
    this.paintSceneryLoadIn(sceneryLoadInContext(this.snapshot))
    this.announceSceneryLoadIn(sweep)
  }

  private announceSceneryLoadIn(sweep: CosmeticSceneryLoadIn): void {
    this.emitEvent({
      type: 'activity',
      text: `${sweep.title} scenery reached Soundstage 7. The shooting take is ready to schedule.`,
    })
  }

  /** The Annex parcel: vacant survey stakes → scaffolded build → operational facility. */
  private paintExpansion(snapshot: StudioLotSnapshot): void {
    const fact = snapshot.buildings.find((building) => building.id === 'expansion')
    this.expansionStatus = fact?.constructionStatus ?? 'legacy'
    const g = this.expansionGraphics
    const label = this.expansionLabel
    if (!g || !label) return
    const place = this.buildingFor(ANNEX_PARCEL_ID)
    if (place === null) return
    const pts = this.footprintPoints(place)
    const vecs = pts.map((p) => new Phaser.Math.Vector2(p.x, p.y))
    const left = Math.min(...pts.map((p) => p.x))
    const right = Math.max(...pts.map((p) => p.x))
    const top = Math.min(...pts.map((p) => p.y))
    const bottom = Math.max(...pts.map((p) => p.y))
    const cx = (left + right) / 2
    const status = this.expansionStatus
    const work = status === 'operational' ? operationalAnnexWorkContext(snapshot) : null
    const progress = Math.max(0, Math.min(1, fact?.constructionProgress01 ?? 0))

    g.clear()
    g.fillStyle(status === 'operational' ? 0x3d5a44 : 0x8a7248, status === 'legacy' ? 0.14 : 0.3)
    g.fillPoints(vecs, true)
    g.lineStyle(status === 'legacy' ? 2 : 4, status === 'operational' ? C.brass : 0xc59c55, 0.95)
    g.strokePoints(vecs, true)

    if (status === 'vacant' || status === 'legacy') {
      for (const p of pts) {
        g.fillStyle(status === 'legacy' ? 0x8a8069 : C.brass, 0.95)
        g.fillRect(p.x - 3, p.y - 18, 6, 22)
      }
    } else {
      const height = status === 'operational' ? 118 : 34 + Math.round(progress * 84)
      const width = Math.min(210, Math.max(120, right - left - 90))
      const baseY = (top + bottom) / 2 + 34
      g.fillStyle(0x3c352b, 0.98).fillRect(cx - width / 2 - 9, baseY, width + 18, 17)
      g.fillStyle(status === 'operational' ? C.cream : 0x9d8a68, 1)
      g.fillRect(cx - width / 2, baseY - height, width, height)
      g.fillStyle(status === 'operational' ? C.creamShade : 0x83714f, 1)
      g.fillRect(cx + width / 2 - 34, baseY - height, 34, height)
      g.fillStyle(C.terracotta, 1).fillRect(cx - width / 2 - 6, baseY - height - 12, width + 12, 14)
      g.lineStyle(3, C.brass, 0.95).strokeRect(cx - width / 2, baseY - height, width, height)
      if (status === 'building') {
        g.lineStyle(3, C.brass, 0.9)
        for (let x = cx - width / 2 - 14; x <= cx + width / 2 + 14; x += 38) {
          g.lineBetween(x, baseY - 128, x, baseY + 8)
        }
        for (let y = baseY - 120; y <= baseY; y += 29) {
          g.lineBetween(cx - width / 2 - 18, y, cx + width / 2 + 18, y)
        }
      } else {
        const windowColour =
          work?.state === 'working' ? C.windowLit : work?.state === 'held' ? 0xd58448 : C.glassDeep
        g.fillStyle(windowColour, 1)
        for (let x = cx - width / 2 + 20; x < cx + width / 2 - 44; x += 36) {
          g.fillRect(x, baseY - 70, 20, 30)
        }
        g.fillStyle(0x7b2c24, 1).fillRect(cx - 16, baseY - 50, 32, 50)
        if (work?.state === 'working' || work?.state === 'held') {
          g.fillStyle(work.state === 'working' ? 0xffe6a1 : 0xe4a05d, 1)
          g.fillCircle(cx, baseY - 58, 6)
        }
      }
    }

    const text =
      status === 'legacy'
        ? 'STUDIO DEVELOPMENT · UNMANAGED'
        : status === 'vacant'
          ? 'EXPANSION PARCEL · VACANT'
          : status === 'building'
            ? `ANNEX BUILDING · ${fact?.constructionProgressText ?? ''}`
            : work?.state === 'available'
              ? 'DEVELOPMENT & CASTING ANNEX · AVAILABLE'
              : work?.state === 'working'
                ? 'DEVELOPMENT & CASTING ANNEX · WORKING'
                : work?.state === 'held'
                  ? 'DEVELOPMENT & CASTING ANNEX · PRODUCTION HELD'
                  : 'DEVELOPMENT & CASTING ANNEX · OPERATIONAL'
    // The parcel carries its own lifecycle caption; its generic building chrome would
    // only repeat it.
    label.setText(text).setPosition(cx, top - 6)
    const annexView = this.buildings.get(ANNEX_PARCEL_ID)
    if (annexView) {
      annexView.label?.setVisible(false)
      annexView.badge?.setData('want', false)
      annexView.badge?.setVisible(false)
      annexView.chip?.setData('status', false).setVisible(false)
    }
  }

  // ── cosmetic director route ─────────────────────────────────────────────────

  private beginDirectorRoute(operation: ProductionOperationsState): void {
    const director = this.runtimePeople.get(operation.directorId)
    const start = DIRECTOR_ROUTE[0]
    if (!director || director.fact.role !== 'director' || !start || DIRECTOR_ROUTE.length < 2) {
      this.cosmeticRoute = null
      return
    }
    this.placePerson(director, start)
    director.label.setVisible(
      this.selectedPersonId === operation.directorId || this.lodBand === 'people',
    )
    this.cosmeticRoute = {
      productionId: operation.productionId,
      personId: operation.directorId,
      elapsed: 0,
    }
    this.emitEvent({
      type: 'activity',
      text: `${operation.directorName} was dispatched to Soundstage 7.`,
    })
    if (this.reducedMotion) this.finishDirectorRoute()
  }

  private updateDirectorRoute(delta: number): void {
    const route = this.cosmeticRoute
    if (!route) return
    const runtime = this.runtimePeople.get(route.personId)
    if (!runtime) {
      this.cosmeticRoute = null
      return
    }
    route.elapsed += delta
    const raw = route.elapsed / ROUTE_SEGMENT_MS
    const seg = Math.min(DIRECTOR_ROUTE.length - 2, Math.floor(raw))
    const local = Phaser.Math.Clamp(raw - seg, 0, 1)
    const a = DIRECTOR_ROUTE[seg]!
    const b = DIRECTOR_ROUTE[seg + 1]!
    const eased = Phaser.Math.Easing.Sine.InOut(local)
    const gx = Phaser.Math.Linear(a.gx, b.gx, eased)
    const gy = Phaser.Math.Linear(a.gy, b.gy, eased)
    const p = this.world(gx, gy)
    runtime.sprite.setPosition(p.x, p.y).setDepth(this.depthAt(gx, gy, 7))
    runtime.label.setPosition(p.x, p.y - 74)
    runtime.direction = directionFromDelta(
      b.gx - a.gx - (b.gy - a.gy),
      b.gx - a.gx + (b.gy - a.gy),
      runtime.direction,
    )
    this.setActorFacing(runtime.sprite, runtime.fact.role, runtime.direction)
    if (raw >= DIRECTOR_ROUTE.length - 1) this.finishDirectorRoute()
  }

  private finishDirectorRoute(): void {
    const route = this.cosmeticRoute
    const destination = DIRECTOR_ROUTE.at(-1)
    const runtime = route ? this.runtimePeople.get(route.personId) : undefined
    if (!route || !destination || !runtime) {
      this.cosmeticRoute = null
      return
    }
    this.placePerson(runtime, destination)
    this.cosmeticRoute = null
    this.emitEvent({
      type: 'activity',
      text: `${runtime.fact.name} reached Soundstage 7. The engine-reported production status is unchanged.`,
    })
  }

  // ── week playback ───────────────────────────────────────────────────────────

  /**
   * Play the CURRENT week's beat timeline once: people leave home on their staggered
   * departure beat, walk their authored road route, and are at work when it settles.
   *
   * Returns true only when a playback actually began. It refuses — and the world simply
   * shows the settled truth — when the projection is absent, when `week` is not the week
   * the snapshot is currently describing (so a stale intent can never replay an old
   * commute over new truth), or under reduced motion.
   */
  /**
   * Living Turn V1 (§4.1): the pace the witnessed week is played at. It multiplies
   * the beat clock and NOTHING else — no outcome anywhere reads it, which is the
   * whole content of "wall-clock never determines outcomes". Above the ceiling the
   * Class-B beats collapse to their final positions through the SAME code path
   * reduced motion uses, because a 2.6-second week cannot carry a nine-beat commute
   * and §4.1 forbids half-played ceremonies.
   */
  setPlaybackSpeed(speed: number): boolean {
    const next = Number.isFinite(speed) && speed > 0 ? speed : 1
    if (this.playbackSpeed === next) return false
    this.playbackSpeed = next
    if (this.collapsesWitnessedBeats() && this.walkingStaff.size) {
      this.walkingStaff.clear()
      this.syncPeopleToSnapshot(this.authoritativeStage7Operation(this.snapshot))
    }
    if (this.collapsesWitnessedBeats() && this.presencePlayback !== null) {
      this.skipPresencePlayback()
    }
    return true
  }

  /** True when the current pace settles the week instead of walking it (§4.1). */
  private collapsesWitnessedBeats(): boolean {
    return this.playbackSpeed > PLAYBACK_WITNESSED_BEAT_SPEED_CEILING
  }

  playPresenceWeek(week: number): boolean {
    if (!this.scene.isActive()) return false
    const presence = this.presence
    if (presence === null || presence.week !== week) return false
    if (this.presenceStandsById.size === 0) return false
    if (this.reducedMotion || this.collapsesWitnessedBeats()) {
      // Reduced motion is instant final positions, not a shorter walk. Above the
      // pace ceiling the same rule applies for the same reason: the week settles
      // rather than being walked at a third of its frames (§4.1).
      this.presencePlayback = null
      this.syncPeopleToSnapshot(this.authoritativeStage7Operation(this.snapshot))
      return false
    }
    this.presencePlayback = { week, elapsed: 0 }
    this.paintPresenceQueues()
    this.applyPresenceFrame(0)
    return true
  }

  /**
   * Abandon a running playback and snap to the settled week. Idempotent, and safe to
   * call from any input path: it touches presentation only.
   */
  skipPresencePlayback(): boolean {
    if (this.presencePlayback === null) return false
    this.presencePlayback = null
    this.syncPeopleToSnapshot(this.authoritativeStage7Operation(this.snapshot))
    return true
  }

  /** Position every person for one instant of the played week. */
  private applyPresenceFrame(elapsed: number): void {
    for (const runtime of this.runtimePeople.values()) {
      if (runtime.fact.id === this.cosmeticRoute?.personId || this.staffLocations.get(runtime.fact.id)?.current) continue
      const stand = this.presenceStandsById.get(runtime.fact.id)
      if (stand === undefined) continue
      const position = personPositionAt(stand.beats, stand.path, elapsed)
      const direction = position.moving
        ? directionFromDelta(
            position.heading.dgx - position.heading.dgy,
            position.heading.dgx + position.heading.dgy,
            runtime.direction,
          )
        : stand.stance === 'waiting'
          ? 'north'
          : 'south'
      this.placePerson(runtime, position.at, direction)
    }
  }

  private updatePresencePlayback(delta: number): void {
    const playback = this.presencePlayback
    if (playback === null) return
    // The pace multiplies the BEAT CLOCK, never the beat array: the same nine beats
    // in the same order, played over less wall time. Nothing about the week changes.
    playback.elapsed += delta * this.playbackSpeed
    if (playbackFinished(playback.elapsed)) {
      this.presencePlayback = null
      this.syncPeopleToSnapshot(this.authoritativeStage7Operation(this.snapshot))
      return
    }
    this.applyPresenceFrame(playback.elapsed)
    // The freight crosses its leg WITH the week (§4.2, no teleportation). This is
    // interpolation between two authoritative week positions; it decides nothing.
    this.paintWeekTheater()
  }

  // ── publicity ───────────────────────────────────────────────────────────────

  /** Local acknowledgement of an already-accepted App/Engine result. Emits no event. */
  playPublicity(success: boolean, _detail?: string): boolean {
    if (!success || !this.flash || !this.scene.isActive()) {
      this.clearPublicityVisual()
      return false
    }
    this.clearPublicityVisual()
    if (this.reducedMotion) return true
    this.flash.setAlpha(0.7)
    this.tweens.add({
      targets: this.flash,
      alpha: 0,
      duration: 420,
      repeat: 2,
      repeatDelay: 210,
      onComplete: () => this.flash?.setAlpha(0),
    })
    return true
  }

  private clearPublicityVisual(): void {
    if (!this.flash) return
    this.tweens.killTweensOf(this.flash)
    this.flash.setAlpha(0)
  }

  // ── camera + input ──────────────────────────────────────────────────────────

  private worldExtent(): { minX: number; minY: number; maxX: number; maxY: number } {
    const corners = [
      this.world(0, 0),
      this.world(this.lotW, 0),
      this.world(this.lotW, this.lotD),
      this.world(0, this.lotD),
    ]
    return {
      minX: Math.min(...corners.map((c) => c.x)),
      // headroom for building tops and their counter-scaled labels, footroom so the
      // near corner of the property is never clipped by the frame
      minY: Math.min(...corners.map((c) => c.y)) - 175,
      maxX: Math.max(...corners.map((c) => c.x)),
      maxY: Math.max(...corners.map((c) => c.y)) + 150,
    }
  }

  /** Zoom at which the whole graded property fits the current canvas. Memoized per box. */
  private fitZoom(): number {
    const w = this.scale.width
    const h = this.scale.height
    if (this.fitCache !== null && this.fitCache.w === w && this.fitCache.h === h) {
      return this.fitCache.zoom
    }
    const e = this.worldExtent()
    const zoom = clampZoom(Math.min(w / (e.maxX - e.minX), h / (e.maxY - e.minY)))
    this.fitCache = { w, h, zoom }
    return zoom
  }

  private bindCamera(): void {
    const e = this.worldExtent()
    this.cameras.main.setBounds(
      e.minX - 420,
      e.minY - 320,
      e.maxX - e.minX + 840,
      e.maxY - e.minY + 640,
    )
    this.cameras.main.setBackgroundColor(C.haze)
    this.scale.on('resize', this.preserveCameraOnResize, this)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.preserveCameraOnResize, this)
    })
  }

  /**
   * React chrome can change the RESIZE canvas box. That is not a camera command — but
   * KEEPING THE RAW ZOOM is not "no command" either: once the whole-property fit moves,
   * the same number frames a different fraction of the property. Playtest 1 caught the
   * consequence, a default view whose labels all vanished when a side panel resized the
   * canvas. Hold the FRAMING instead: the camera's ratio to the fit, and its world centre.
   */
  private preserveCameraOnResize(): void {
    const camera = this.cameras.main
    const framing = this.framing
    if (framing === null) {
      camera.setZoom(camera.zoom)
      camera.setScroll(camera.scrollX, camera.scrollY)
      return
    }
    const previousFit = this.fitCache?.zoom ?? null
    // `fitZoom()` re-measures against the NEW box; the cache above still held the old one.
    camera.setZoom(
      previousFit === null
        ? clampZoom(framing.ratio * this.fitZoom())
        : reframedZoom(camera.zoom, previousFit, this.fitZoom()),
    )
    // Phaser resizes its cameras from the same scale event this handler rides, so the
    // camera's own viewport size may still be the old one here. Re-centre on the next
    // frame instead of guessing which listener ran first.
    this.pendingReframeCentre = framing.centre
    camera.centerOn(framing.centre.x, framing.centre.y)
    this.updateLod()
  }

  /** The framing the camera is currently holding, recorded for the next resize. */
  private rememberFraming(): void {
    const camera = this.cameras.main
    const fit = this.fitZoom()
    if (fit <= 0) return
    this.framing = {
      ratio: camera.zoom / fit,
      // Phaser zooms about the camera centre, so the world point under the middle of the
      // viewport is the scroll plus half the UNZOOMED viewport — independent of zoom.
      centre: { x: camera.scrollX + camera.width / 2, y: camera.scrollY + camera.height / 2 },
    }
  }

  private bindInput(): void {
    this.input.setDefaultCursor('grab')
    this.input.mouse?.disableContextMenu()

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!this.isCanvasPointer(pointer)) return
      // SKIP SEMANTICS. The first press anywhere on the canvas ends a running playback
      // and settles the world. Selection therefore resolves against the SETTLED anchors,
      // not against a moving body — the documented half of the milestone's choice. It
      // never blocks input: the press goes on to do whatever it was going to do.
      this.skipPresencePlayback()
      this.dragging = true
      this.dragMoved = false
      this.dragStart = { x: pointer.x, y: pointer.y }
      this.scrollStart = { x: this.cameras.main.scrollX, y: this.cameras.main.scrollY }
      this.input.setDefaultCursor('grabbing')
    })
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      this.pointerScreen = this.inputSuspended ? null : { x: pointer.x, y: pointer.y }
      // Build mode: the pointer paints the ghost. Entry 2's cursor loop, with its
      // identical-input early-out enforced one layer up in `pointBuildOriginAt`.
      if (
        !this.inputSuspended &&
        this.buildMode !== null &&
        !this.dragging &&
        pointer.event?.target === this.game.canvas
      ) {
        this.pointBuildOriginAt(pointer)
      }
      if (this.inputSuspended || !this.dragging) return
      const dx = pointer.x - this.dragStart.x
      const dy = pointer.y - this.dragStart.y
      if (Math.abs(dx) + Math.abs(dy) > 6) this.dragMoved = true
      if (!this.dragMoved) return
      const zoom = this.cameras.main.zoom
      this.cameras.main.setScroll(this.scrollStart.x - dx / zoom, this.scrollStart.y - dy / zoom)
    })
    const endDrag = (): void => {
      this.dragging = false
      this.input.setDefaultCursor('grab')
      // Phaser delivers a game object's `pointerup` BEFORE this plugin-level one, so the
      // click that ended a pan has already been declined by the time the latch clears.
      this.dragMoved = false
    }
    this.input.on('pointerup', endDrag)
    this.input.on('pointerupoutside', endDrag)
    this.input.on('gameout', () => { this.pointerScreen = null })

    this.input.on('wheel', (pointer: Phaser.Input.Pointer, _over: unknown[], _dx: number, dy: number) => {
      if (!this.isCanvasPointer(pointer)) return
      // Zoom AT THE CURSOR: sample the world point under the pointer, change zoom, force
      // the camera matrix to refresh, then scroll by the delta so the point stays put.
      const camera = this.cameras.main
      const before = camera.getWorldPoint(pointer.x, pointer.y)
      camera.setZoom(Phaser.Math.Clamp(camera.zoom * (dy > 0 ? 0.9 : 1.1), ZOOM_MIN, ZOOM_MAX))
      camera.preRender()
      const after = camera.getWorldPoint(pointer.x, pointer.y)
      camera.setScroll(camera.scrollX + (before.x - after.x), camera.scrollY + (before.y - after.y))
    })

    const keyboard = this.input.keyboard
    if (keyboard) {
      // Letters are registered with capture OFF: Phaser's KeyboardManager would otherwise
      // preventDefault every w/a/s/d/r keydown on the WHOLE page while the Lot is mounted,
      // whatever has focus, so a text field or a Settings control over the Lot lost them
      // (stabilization 2026-10-22, L-09). Cursor keys and Space keep capture (page scroll)
      // only while the canvas has focus: `StudioLotView` gates the keyboard plugin on canvas
      // focus and on suspension (Owner decision 17A, 2026-10-24), and `setInputSuspended`
      // releases it while a modal owns interaction.
      this.wasd = {
        up: keyboard.addKey('W', false),
        down: keyboard.addKey('S', false),
        left: keyboard.addKey('A', false),
        right: keyboard.addKey('D', false),
      }
      this.cursors = keyboard.createCursorKeys()
      keyboard.addKey('R', false).on('down', () => {
        if (!this.inputSuspended) this.resetCamera()
      })
      // Esc and Space skip a week playback, both behind the suspension latch so a modal
      // owning interaction never has its keys stolen by the world.
      //
      // Escape is bound with capture EXPLICITLY OFF. Phaser's capture list lives on the
      // KeyboardManager, which keeps calling preventDefault even after the plugin is
      // disabled for a modal — and Escape is a key the platform and the DOM own (native
      // dialogs, IME, the retained workspaces' own close handlers). Skipping a cosmetic
      // playback is not worth taking that key away from them. Space needs no new capture
      // at all: `createCursorKeys()` above already owns it.
      keyboard.addKey('ESC', false).on('down', () => {
        if (!this.inputSuspended) this.skipPresencePlayback()
      })
      this.cursors.space.on('down', () => {
        if (!this.inputSuspended) this.skipPresencePlayback()
      })
    }
  }

  /** Phaser can observe document-level input even when React chrome owns the hit. */
  private isCanvasPointer(pointer: Phaser.Input.Pointer): boolean {
    return !this.inputSuspended && pointer.event?.target === this.game.canvas
  }

  resetCamera(): void {
    this.applyCameraPreset('overview')
  }

  applyCameraPreset(preset: CameraFraming): void {
    const framing = CAMERA_FRAMINGS[preset] ?? CAMERA_FRAMINGS.overview
    const camera = this.cameras.main
    const fit = this.fitZoom()
    const at = this.world(framing.at.gx, framing.at.gy)
    camera.setZoom(clampZoom(fit * framing.scale))
    if (preset === 'overview' || preset === 'wide') {
      const e = this.worldExtent()
      camera.centerOn((e.minX + e.maxX) / 2, (e.minY + e.maxY) / 2)
    } else {
      camera.centerOn(at.x, at.y)
    }
    // A reset/preset is an explicit command: capture the framing it established and
    // re-read the fit-relative bands now, so the new view paints its chrome immediately.
    this.pendingReframeCentre = null
    this.rememberFraming()
    this.updateLod()
  }

  /**
   * THE CAMERA GRAMMAR: selecting a place PANS the camera, it never zooms.
   *
   * Reading distance belongs to the player — it is the one thing wheel, keys and the
   * whole-property control exist to set. So a selection glides just far enough to bring
   * the building comfortably into the frame at the CURRENT zoom, and does nothing at all
   * when it is already fully visible. Every selection in the world now answers the same
   * way: the generic building inspectors (which never moved the camera) and the three
   * plate-era retained contexts that used to jump to twice the whole-property fit.
   */
  private focusPlace(place: WorldBuilding): void {
    this.glideIntoView(this.gridFootprintBox(place.gx, place.gy, place.fw, place.fd))
  }

  /** The world-space box a grid footprint occupies, including the height it is drawn at. */
  private gridFootprintBox(gx: number, gy: number, fw: number, fd: number): WorldBox {
    const corners = [
      this.world(gx, gy),
      this.world(gx + fw, gy),
      this.world(gx + fw, gy + fd),
      this.world(gx, gy + fd),
    ]
    const xs = corners.map((corner) => corner.x)
    const ys = corners.map((corner) => corner.y)
    return {
      minX: Math.min(...xs),
      // A building is painted UP from its ground quad and wears a counter-scaled sign
      // above that, so framing the ground alone would still cut the roof and the name off.
      minY: Math.min(...ys) - FOOTPRINT_HEADROOM,
      maxX: Math.max(...xs),
      maxY: Math.max(...ys),
    }
  }

  /**
   * Bring a world box comfortably into the frame WITHOUT touching zoom. No-ops when it
   * already is. Reduced motion takes the settled position instantly; nothing else changes.
   */
  private glideIntoView(box: WorldBox): void {
    const camera = this.cameras.main
    const zoom = camera.zoom
    if (!Number.isFinite(zoom) || zoom <= 0) return
    const centre = panCentreIntoView(
      {
        centreX: camera.scrollX + camera.width / 2,
        centreY: camera.scrollY + camera.height / 2,
        width: camera.width / zoom,
        height: camera.height / zoom,
      },
      box,
      FOCUS_COMFORT_MARGIN_PX / zoom,
    )
    // Already comfortably framed: a selection the player can see is not a camera command.
    if (centre === null) return
    if (this.reducedMotion) {
      camera.centerOn(centre.x, centre.y)
      return
    }
    camera.pan(centre.x, centre.y, FOCUS_PAN_MS, 'Sine.easeInOut')
  }

  /** Host focus by place id, using the Hollywood place vocabulary. */
  focus(placeId: string): void {
    const place =
      placeId === PUBLICITY_PLACE_ID
        ? this.buildingFor('admin')
        : placeId === GATE_PLACE_ID
          ? this.buildingFor('gate')
          : placeId === ANNEX_PLACE_ID
            ? this.buildingFor(ANNEX_PARCEL_ID)
            : placeId === STAGE_7_PLACE_ID
              ? this.buildingFor('stage-a')
              : placeId === SERVICE_YARD_PLACE_ID
                ? this.buildingFor('post')
                : worldBuildingByPlaceId(this.worldBuildings, placeId)
    if (place) this.focusPlace(place)
  }

  setInputSuspended(on: boolean): void {
    this.inputSuspended = on
    this.dragging = false
    this.dragMoved = false
    this.pointerScreen = null
    this.input.resetPointers()
    this.input.keyboard?.resetKeys()
    this.input.enabled = !on
    if (this.input.keyboard) {
      this.input.keyboard.enabled = !on
      // The capture list lives on the KeyboardManager and keeps calling preventDefault
      // after the plugin is disabled; release it while a modal owns the keys (L-09).
      if (on) this.input.keyboard.disableGlobalCapture()
      else this.input.keyboard.enableGlobalCapture()
    }
  }

  setReducedMotion(on: boolean): void {
    this.reducedMotion = on
    // The marker stays exactly as findable either way; only its breath stops.
    this.guidanceGraphics?.setAlpha(guidanceMarkerAlpha(this.guidanceElapsed, on))
    if (!on) return
    this.clearPublicityVisual()
    if (this.roleAtlasActive) {
      for (const actor of this.ambientActors) {
        actor.direction = 'south'
        this.setActorFacing(actor.sprite, actor.role, actor.direction)
      }
    }
    if (this.cosmeticRoute) this.finishDirectorRoute()
    if (this.cosmeticSceneryLoadIn) this.finishSceneryLoadIn()
    // Reduced motion is instant FINAL positions: a running week playback stops where the
    // settled week says everybody is, not part-way down a road.
    this.skipPresencePlayback()
    if (this.walkingStaff.size) {
      this.walkingStaff.clear()
      this.syncPeopleToSnapshot(this.authoritativeStage7Operation(this.snapshot))
    }
  }

  // ── frame ───────────────────────────────────────────────────────────────────

  update(_time: number, delta: number): void {
    const updateStart = performance.now()
    this.capturePerformanceFrame = this.performanceWarmupFramesRemaining === 0
    if (!this.capturePerformanceFrame) {
      this.performanceWarmupFramesRemaining--
    } else {
      const rawFrameMs = this.game?.loop?.rawDelta ?? delta
      if (Number.isFinite(rawFrameMs) && rawFrameMs > 0) {
        this.frameSamples.push(rawFrameMs)
        if (this.frameSamples.length > PERFORMANCE_SAMPLE_FRAMES) this.frameSamples.shift()
        this.worstFrameMs = Math.max(...this.frameSamples)
      }
    }

    if (this.pendingReframeCentre !== null) {
      const centre = this.pendingReframeCentre
      this.pendingReframeCentre = null
      this.cameras.main.centerOn(centre.x, centre.y)
    }
    this.updateCameraPan(delta)
    this.updateLod()
    this.rememberFraming()

    if (!this.reducedMotion) {
      for (const actor of this.ambientActors) {
        actor.phase = (actor.phase + delta * actor.speed) % 1
        const t = (1 - Math.cos(actor.phase * Math.PI * 2)) / 2
        const gx = Phaser.Math.Linear(actor.a.gx, actor.b.gx, t)
        const gy = Phaser.Math.Linear(actor.a.gy, actor.b.gy, t)
        const p = this.world(gx, gy)
        actor.sprite.setPosition(p.x, p.y)
        actor.sprite.setDepth(this.depthAt(gx, gy, 7))
        const forward = actor.phase < 0.5
        const dgx = (forward ? 1 : -1) * (actor.b.gx - actor.a.gx)
        const dgy = (forward ? 1 : -1) * (actor.b.gy - actor.a.gy)
        actor.direction = directionFromDelta(dgx - dgy, dgx + dgy, actor.direction)
        if (this.roleAtlasActive) this.setActorFacing(actor.sprite, actor.role, actor.direction)
        else actor.sprite.setFlipX(actor.direction === 'west')
      }
    }

    // The marker's slow breath. Alpha only: the pool's geometry is repainted when the
    // target, the camera scale or the snapshot changes, never per frame.
    const marker = this.guidanceGraphics
    if (!this.reducedMotion && marker !== null && marker.visible) {
      this.guidanceElapsed = (this.guidanceElapsed + delta) % GUIDANCE_MARKER_PULSE_MS
      marker.setAlpha(guidanceMarkerAlpha(this.guidanceElapsed, false))
    }

    this.updatePresencePlayback(delta)
    if (this.walkingStaff.size) this.paintWalkingStaff(delta)
    if (this.cosmeticRoute) this.updateDirectorRoute(delta)
    if (this.cosmeticSceneryLoadIn) {
      this.cosmeticSceneryLoadIn.elapsed += delta
      if (this.cosmeticSceneryLoadIn.elapsed >= SCENERY_SWEEP_DURATION_MS) {
        this.finishSceneryLoadIn()
      } else {
        this.paintSceneryLoadIn(sceneryLoadInContext(this.snapshot))
      }
    }

    if (this.capturePerformanceFrame) {
      const updateMs = performance.now() - updateStart
      this.updateSamples.push(updateMs)
      if (this.updateSamples.length > PERFORMANCE_SAMPLE_FRAMES) this.updateSamples.shift()
      this.worstUpdateMs = Math.max(...this.updateSamples)
    }
  }

  private updateCameraPan(delta: number): void {
    if (this.inputSuspended) return
    const camera = this.cameras.main
    const dt = Math.min(delta / 1000, 0.05)
    let mx = 0
    let my = 0
    if (this.wasd && this.cursors) {
      if (this.wasd.left.isDown || this.cursors.left.isDown) mx -= 1
      if (this.wasd.right.isDown || this.cursors.right.isDown) mx += 1
      if (this.wasd.up.isDown || this.cursors.up.isDown) my -= 1
      if (this.wasd.down.isDown || this.cursors.down.isDown) my += 1
    }
    // Edge scroll: only while the pointer is genuinely over the canvas. `isOver` is the
    // guard that matters — a pointer parked near an edge and then moved onto React chrome
    // stops producing canvas moves, and a stale position would otherwise scroll forever.
    const p = this.pointerScreen
    if (p !== null && !this.dragging && this.input.manager.isOver) {
      const margin = 26
      const w = this.scale.width
      const h = this.scale.height
      if (p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h) {
        if (p.x < margin) mx -= 1
        else if (p.x > w - margin) mx += 1
        if (p.y < margin) my -= 1
        else if (p.y > h - margin) my += 1
      }
    }
    if (mx === 0 && my === 0) return
    const speed = (900 * dt) / camera.zoom
    camera.setScroll(camera.scrollX + mx * speed, camera.scrollY + my * speed)
  }

  /**
   * Three reading distances, plus constant-screen-size chrome.
   *
   * Institution: silhouettes and status colour, no text and no person-level detail.
   * Operations: the working studio. People: nameplates on everyone.
   *
   * The band is classified against the CURRENT fit every frame, so a host layout change
   * that moves the fit can never leave a stale threshold deciding what is readable.
   */
  private updateLod(): void {
    const zoom = this.cameras.main.zoom
    const band = lodBandFor(zoom, this.fitZoom())
    const bandChanged = band !== this.lodBand
    this.lodBand = band

    // Counter-scale so on-canvas chrome keeps a constant SCREEN size: text never shrinks
    // below legibility, it is hidden instead (code-mining ledger entry 4, rule 1).
    if (Math.abs(zoom - this.chromeZoom) > 0.001) {
      this.chromeZoom = zoom
      const inv = 1 / zoom
      for (const view of this.buildings.values()) {
        view.lamp?.setScale(inv)
        if (view.label === null || view.badge === null || view.chip === null) continue
        view.label.setScale(inv)
        view.badge.setScale(inv)
        view.chip.setScale(inv)
        // Re-stack: status chip, then the name, then the status line under it.
        view.label.setY(view.chromeBaseY)
        view.badge.setY(view.chromeBaseY + 3 * inv)
        view.chip.setY(view.chromeBaseY - view.label.height * inv - 10 * inv)
      }
      this.expansionLabel?.setScale(inv)
      for (const label of this.placementLabels.values()) label.setScale(inv)
      this.previewLabel?.setScale(inv)
      for (const runtime of this.runtimePeople.values()) runtime.label.setScale(inv)
      // The ghost's own stroke weight is counter-scaled too, so a per-cell verdict stays
      // legible when the whole property is on screen.
      if (this.preview !== null) this.paintPreview()
      // …and so is the guidance pool's rim, for the same reason.
      if (this.guidanceTarget !== null) this.paintGuidanceMarker()
      // …and the carried body's hazard outline, for exactly the same reason.
      if (this.buildMode?.movingPlacementId !== undefined) this.paintCarriedBody()
    }

    if (!bandChanged) return
    const institution = band === 'institution'
    // Ambient visibility has TWO owners now — the band and the grounding law — so it
    // is applied in one place that reads both (§4.2).
    this.applyAmbientVisibility()
    for (const car of this.stageCars) car.setVisible(!institution)
    for (const view of this.buildings.values()) view.sign?.setVisible(!institution)
    this.applyChromeVisibility()
    this.paintPersonSelection()
    // The pool deepens as the property shrinks, so the cue survives every reading
    // distance instead of stepping aside with the text.
    if (this.guidanceTarget !== null) this.paintGuidanceMarker()
  }

  /**
   * The body the player is asking about right now — pointed at, or selected.
   *
   * C2a-M5x (00H priority 5, "less floating debug-label dependence"). The name and the
   * status sentence are ANSWERS TO A QUESTION, and until this pass the world answered
   * all nine of them, unasked, all the time: the Owner's screenshot carried fourteen
   * floating pills over a lot that had almost nothing else to look at, and two of them
   * sat squarely on top of the construction site they were describing.
   *
   * They are asked-for chrome now. What the world says without being asked is what the
   * world WEARS — the stage door's working light, the flats stacked where a set is
   * mounting or striking, the freight backed up on a contended apron, the crews
   * standing at the jobs they are doing, the scaffold rising on a build, and the status
   * LAMP, which is deliberately exempt below because colour is the one readout that
   * survives institution zoom.
   */
  private isChromeFocused(view: BuildingView): boolean {
    return (
      view.place.placeId === this.selectedPlaceId ||
      view.place.buildingId === this.hoveredBuildingId
    )
  }

  /** One owner of on-canvas chrome visibility, so a repaint and a zoom cannot disagree. */
  private applyChromeVisibility(): void {
    const band = this.lodBand
    const text = band !== 'institution'
    for (const view of this.buildings.values()) {
      if (view.label === null || view.badge === null || view.chip === null) continue
      const wantBadge = view.badge.getData('want') === true
      const asked = this.isChromeFocused(view)
      // The Annex parcel carries its own lifecycle caption instead of generic chrome.
      view.label.setVisible(text && asked && view.place.buildingId !== ANNEX_PARCEL_ID)
      view.badge.setVisible(band !== 'institution' && asked && wantBadge)
      // Status colour survives every band; at institution scale it is the only readout.
      view.chip.setVisible(view.chip.getData('status') === true)
    }
    // The Call Board's placards are the same kind of answer, and the apron already
    // wears the queue they describe (freight elements, and the line standing at the
    // door), so they are asked-for too.
    for (const [buildingId, board] of this.callBoards) {
      board.setVisible(text && this.isChromeAskedFor(buildingId))
    }
    // The Annex parcel's own lifecycle caption is the same kind of answer. The parcel
    // is already marked in the world — a graded pad, survey stakes, its own outline —
    // so it does not need a permanent pill to say it is there.
    this.expansionLabel?.setVisible(text && this.isChromeAskedFor(ANNEX_PARCEL_ID))
    // A PLACEMENT CAPTION IS DELIBERATELY NOT DEMOTED. It carries the build clock —
    // "· 11 WEEKS LEFT" — which is a fact about time that no amount of scaffold can
    // draw, and five accepted specs read it as the evidence a build is progressing.
    for (const label of this.placementLabels.values()) label.setVisible(text)
    if (this.previewLabel !== null) this.previewLabel.setVisible(text && this.preview !== null)
  }

  /** The focus test by building id, for chrome that is not owned by a `BuildingView`. */
  private isChromeAskedFor(buildingId: string): boolean {
    if (buildingId === this.hoveredBuildingId) return true
    const view = this.buildings.get(buildingId)
    return view !== undefined && view.place.placeId === this.selectedPlaceId
  }

  // ── telemetry ───────────────────────────────────────────────────────────────

  private measureWorldTextures(): void {
    let bytes = 0
    for (const key of this.textures.getTextureKeys()) {
      if (key === ROLE_ATLAS_TEXTURE_KEY) continue
      const source = this.textures.get(key).getSourceImage()
      if (source && typeof source.width === 'number' && typeof source.height === 'number') {
        bytes += source.width * source.height * 4
      }
    }
    this.worldTextureBytes = bytes
  }

  private bindDrawCallTelemetry(): void {
    const renderer = this.game.renderer
    if (!('pipelines' in renderer)) return
    const webgl = renderer as Phaser.Renderer.WebGL.WebGLRenderer
    webgl.pipelines.pipelines.each((_key, pipeline) => {
      pipeline.on(
        Phaser.Renderer.WebGL.Pipelines.Events.BEFORE_FLUSH,
        this.capturePipelineDrawCalls,
        this,
      )
      this.drawPipelines.push(pipeline)
      return true
    })
    this.game.events.on(Phaser.Core.Events.PRE_RENDER, this.resetFrameDrawCalls, this)
    this.game.events.on(Phaser.Core.Events.POST_RENDER, this.commitFrameDrawCalls, this)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.PRE_RENDER, this.resetFrameDrawCalls, this)
      this.game.events.off(Phaser.Core.Events.POST_RENDER, this.commitFrameDrawCalls, this)
      for (const pipeline of this.drawPipelines) {
        pipeline.off(
          Phaser.Renderer.WebGL.Pipelines.Events.BEFORE_FLUSH,
          this.capturePipelineDrawCalls,
          this,
        )
      }
      this.drawPipelines = []
    })
  }

  private resetFrameDrawCalls(): void {
    this.currentFrameDrawCalls = 0
  }

  private capturePipelineDrawCalls(pipeline: Phaser.Renderer.WebGL.WebGLPipeline): void {
    this.currentFrameDrawCalls += Math.max(1, pipeline.batch.length)
  }

  private commitFrameDrawCalls(): void {
    if (!this.capturePerformanceFrame || this.currentFrameDrawCalls <= 0) return
    this.drawCallSamples.push(this.currentFrameDrawCalls)
    if (this.drawCallSamples.length > PERFORMANCE_SAMPLE_FRAMES) this.drawCallSamples.shift()
  }

  resetPerformanceTelemetry(): void {
    this.frameSamples = []
    this.updateSamples = []
    this.drawCallSamples = []
    this.currentFrameDrawCalls = 0
    this.performanceWarmupFramesRemaining = PERFORMANCE_WARMUP_FRAMES
    this.capturePerformanceFrame = false
    this.worstFrameMs = 0
    this.worstUpdateMs = 0
  }

  performanceStats(): HollywoodPerformance {
    const average = (values: number[]): number =>
      values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0
    const percentile = (values: number[], fraction: number): number => {
      if (values.length === 0) return 0
      const sorted = [...values].sort((a, b) => a - b)
      return sorted[Math.max(0, Math.ceil(sorted.length * fraction) - 1)] ?? 0
    }
    const frameMs = average(this.frameSamples)
    const p99FrameMs = percentile(this.frameSamples, 0.99)
    const updateMs = average(this.updateSamples)
    const roleAtlasBytes = this.textures.exists(ROLE_ATLAS_TEXTURE_KEY)
      ? (() => {
          const source = this.textures.get(ROLE_ATLAS_TEXTURE_KEY).getSourceImage()
          return source.width * source.height * 4
        })()
      : 0
    // The fallback silhouettes are baked into this scene's texture manager, so they are
    // already inside `worldTextureBytes`. Attribute them to PEOPLE in the breakdown and
    // subtract them from the world figure, so the two parts sum to the exact total.
    const peopleBytes = roleAtlasBytes + FALLBACK_PEOPLE_BYTES
    const worldBytes = Math.max(0, this.worldTextureBytes - FALLBACK_PEOPLE_BYTES)
    const totalBytes = this.worldTextureBytes + roleAtlasBytes
    return {
      frameSampleCount: this.frameSamples.length,
      fps: Math.round(frameMs ? 1000 / frameMs : this.game.loop.actualFps || 0),
      displayObjects: this.children.length,
      textureMemoryBytes: totalBytes,
      textureMemoryMb: Math.round((totalBytes / 1024 / 1024) * 10) / 10,
      districtTextureMemoryMb: Math.round((worldBytes / 1024 / 1024) * 10) / 10,
      peopleTextureMemoryMb: Math.round((peopleBytes / 1024 / 1024) * 10) / 10,
      roleAtlasActive: this.roleAtlasActive,
      roleAtlasEncodedKb: Math.round((this.roleAtlasManifest?.atlasEncodedBytes ?? 0) / 1024),
      roleAtlasDecodedMb: Math.round((roleAtlasBytes / 1024 / 1024) * 10) / 10,
      drawCalls: Math.round(average(this.drawCallSamples)),
      frameMs: Math.round(frameMs * 100) / 100,
      p99FrameMs: Math.round(p99FrameMs * 100) / 100,
      onePercentLowFps: Math.round(p99FrameMs ? 1000 / p99FrameMs : 0),
      worstFrameMs: Math.round(this.worstFrameMs * 100) / 100,
      updateMs: Math.round(updateMs * 100) / 100,
      worstUpdateMs: Math.round(this.worstUpdateMs * 100) / 100,
      renderMsEstimate: Math.round(Math.max(0, frameMs - updateMs) * 100) / 100,
      dynamicActors:
        this.ambientActors.length + this.runtimePeople.size + (this.gateVisitor ? 1 : 0),
    }
  }

  debugState(): {
    selectedPersonId: string | null
    selectedPlaceId: string | null
    selectedProductionId: string | null
    selectedCompanyProductionId: string | null
    stage7Operation: ProductionOperationsState | null
    routeProductionId: string | null
    sceneryLoadInState: 'blocked' | 'ready' | null
    scenerySweepProductionId: string | null
    scenerySweepElapsedMs: number | null
    manifestId: string
    routeDepths: number[]
    expansionStatus: 'legacy' | 'vacant' | 'building' | 'operational'
    roleAtlasActive: boolean
    gateVisitorTalentId: string | null
    gateVisitorPosition: { x: number; y: number; depth: number } | null
    selectedParcelId: string | null
    buildModeParcelId: string | null
    /** The placement the world is currently carrying, or null (C1-M3b). */
    movingPlacementId: number | null
    previewOrigin: LotCellPoint | null
    previewOk: boolean | null
    parcelZoneIds: string[]
    placedFacilityIds: number[]
    /** What the host last named as the picture's next step, before the world's refusal. */
    guidanceTarget: BuildingId | null
    /**
     * The marker actually on the property: at most one, ever. `motion` is the evidence
     * seam for reduced motion — 'static' means nothing about it moves.
     */
    guidanceMarker: { buildingId: BuildingId; motion: 'static' | 'pulse'; alpha: number } | null
    lodBand: LodBand
    visibleBuildingLabels: number
    buildingLabels: string[]
    /**
     * Every status BADGE the world is currently showing, as `<building id>|<text>`.
     *
     * The evidence seam for the badge channel (C2a-M2 §4.2). The name channel above
     * already had one; the status channel did not, so nothing could prove what a stage
     * actually says about the set standing on it without a screenshot.
     */
    buildingBadges: string[]
    /**
     * What the name / status channels SAY about every body, painted or not (C2a-M5x).
     *
     * Since 00H the world only paints a body's name and status sentence when it is
     * asked — hovered or selected — so the two fields above answer "what is on screen".
     * These two answer "what does the channel carry", which is the question the
     * occupancy and set-legibility assertions were always really asking.
     */
    buildingNameChannel: string[]
    buildingBadgeChannel: string[]
    hoveredBuildingId: string | null
    theaterCrews: string[]
    placementLabels: string[]
    presenceWeek: number | null
    presencePlaybackWeek: number | null
    presencePlaybackMs: number | null
    presenceOccupants: [BuildingId, number][]
    presenceStands: {
      talentId: string
      stance: string
      site: string | null
      destination: { gx: number; gy: number } | null
      /** The live sprite's own world position — the proof a body actually moved. */
      sprite: { x: number; y: number } | null
    }[]
  } {
    return {
      selectedPersonId: this.selectedPersonId,
      selectedPlaceId: this.selectedPlaceId,
      selectedProductionId: this.selectedProductionId,
      selectedCompanyProductionId: this.selectedCompanyProductionId,
      stage7Operation: this.authoritativeStage7Operation(this.snapshot),
      routeProductionId: this.cosmeticRoute?.productionId ?? null,
      sceneryLoadInState: sceneryLoadInContext(this.snapshot)?.state ?? null,
      scenerySweepProductionId: this.cosmeticSceneryLoadIn?.productionId ?? null,
      scenerySweepElapsedMs: this.cosmeticSceneryLoadIn?.elapsed ?? null,
      manifestId: 'tycoon-lot-v1',
      routeDepths: DIRECTOR_ROUTE.map((point) => this.depthAt(point.gx, point.gy, 7)),
      expansionStatus: this.expansionStatus,
      roleAtlasActive: this.roleAtlasActive,
      gateVisitorTalentId: this.gateVisitor?.presentation.talentId ?? null,
      gateVisitorPosition:
        this.gateVisitor === null
          ? null
          : {
              x: this.gateVisitor.sprite.x,
              y: this.gateVisitor.sprite.y,
              depth: this.gateVisitor.sprite.depth,
            },
      selectedParcelId: this.selectedParcelId,
      buildModeParcelId: this.buildMode?.parcelId ?? null,
      movingPlacementId: this.buildMode?.movingPlacementId ?? null,
      previewOrigin: this.preview === null ? null : { ...this.preview.origin },
      previewOk: this.preview?.ok ?? null,
      parcelZoneIds: [...this.parcelZones.keys()].sort(),
      placedFacilityIds: (this.placement?.placements ?? []).map((placed) => placed.id),
      guidanceTarget: this.guidanceTarget,
      guidanceMarker: (() => {
        const marked = this.markedBuildingId()
        if (marked === null || this.guidanceGraphics?.visible !== true) return null
        return {
          buildingId: marked,
          motion: this.reducedMotion ? ('static' as const) : ('pulse' as const),
          alpha: this.reducedMotion
            ? GUIDANCE_MARKER_ALPHA_STATIC
            : this.guidanceGraphics.alpha,
        }
      })(),
      lodBand: this.lodBand,
      visibleBuildingLabels: [...this.buildings.values()].filter(
        (view) => view.label?.visible === true,
      ).length,
      buildingLabels: [...this.buildings.values()]
        .filter((view) => view.label?.visible === true)
        .map((view) => view.label!.text)
        .sort(),
      buildingBadges: [...this.buildings.entries()]
        .filter(([, view]) => view.badge?.visible === true)
        .map(([id, view]) => `${id}|${view.badge!.text}`)
        .sort(),
      // The CHANNEL, painted or not (C2a-M5x). `buildingLabels` above reports what the
      // world is currently SHOWING, and since 00H that is only the body being asked
      // about. What the name channel SAYS about every body is a separate question — it
      // is the question the occupancy assertions have always actually been asking — so
      // it gets its own seam rather than riding on a visibility flag whose meaning
      // changed underneath it.
      buildingNameChannel: [...this.buildings.values()]
        .filter((view) => view.label !== null)
        .map((view) => view.label!.text)
        .sort(),
      buildingBadgeChannel: [...this.buildings.entries()]
        .filter(([, view]) => view.badge !== null && view.badge.getData('want') === true)
        .map(([id, view]) => `${id}|${view.badge!.text}`)
        .sort(),
      hoveredBuildingId: this.hoveredBuildingId,
      // Every crew cluster standing on the property this week, as `<subject key>`.
      // The evidence seam for 00H priorities 1-3: a crew is on the lot if and only if
      // the engine's own week theater (or the placement projection) says that job is
      // being done, so this list IS the claim "workers are tied to real jobs".
      theaterCrews: [...this.theaterCrews.keys()].sort(),
      placementLabels: [...this.placementLabels.values()]
        .filter((label) => label.visible)
        .map((label) => label.text)
        .sort(),
      presenceWeek: this.presence?.week ?? null,
      presencePlaybackWeek: this.presencePlayback?.week ?? null,
      presencePlaybackMs: this.presencePlayback?.elapsed ?? null,
      presenceOccupants: [...this.presenceOccupants.entries()].sort((a, b) =>
        a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0,
      ),
      presenceStands: [...this.presenceStandsById.values()]
        .map((stand) => {
          const sprite = this.runtimePeople.get(stand.talentId)?.sprite ?? null
          return {
            talentId: stand.talentId,
            stance: stand.stance,
            site:
              stand.site === null
                ? null
                : stand.site.kind === 'place'
                  ? stand.site.buildingId
                  : `placed:${String(stand.site.placedId)}`,
            destination: stand.destination === null ? null : { ...stand.destination },
            sprite: sprite === null ? null : { x: sprite.x, y: sprite.y },
          }
        })
        .sort((a, b) => (a.talentId < b.talentId ? -1 : a.talentId > b.talentId ? 1 : 0)),
    }
  }

  /** Evidence seam: how many authored stage images actually rendered. */
  authoredStageKeys(): string[] {
    return [...this.authoredStages]
  }
}
