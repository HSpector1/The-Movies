// Stabilization 2026-10-24, Owner decision 20A on audit finding L-22 (BRIDGE-03).
//
// The prior-identity registry jumped from projection 45 to 31: the thirteen identities of
// projections 32–44 were never registered and no genuine checkpoint of any of them exists. The
// ruling retires them formally, so bridge/runtime-checkpoint.ts states the range in
// RETIRED_PROTOCOL_4_SCHEMA_IDS and the existing schemaId refusal names the retired projection.
//
// The checkpoints below are SYNTHETIC: a genuine V14 save (the `makeSaveV14` recipe that
// tests/bridge-runtime-checkpoint.test.ts uses for its prior protocol-4 cases) wrapped in an
// envelope that claims the named identity. They prove the dispatch, never a historical profile.
import { createHash } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { managedStudio } from './contracts/_contractFixtures.js'
import {
  BRIDGE_RUNTIME_CHECKPOINT_FORMAT,
  BRIDGE_RUNTIME_CHECKPOINT_VERSION,
  BridgeRuntimeCheckpointError,
  RETIRED_PROTOCOL_4_SCHEMA_IDS,
  SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS,
  decodeBridgeRuntimeCheckpoint,
  loadBridgeRuntimeCheckpoint,
} from '../bridge/runtime-checkpoint.ts'
import { PROTOCOL_VERSION, SCHEMA_ID } from '../bridge/protocol.ts'
import { canonicalJson } from '../bridge/schema/canonical.ts'
import { exportSave, makeSaveV14 } from '../src/core/index.js'

// Read independently from each commit's generated/unity/StudioBridgeDtos.Generated.cs
// "Schema identity" header, never derived from the registry under test.
const PROJECTION_38 = 'sha256:baecd21e5fbfd4f13bd08b7af132d4b05fe24a40f1b38cd19d2782d9e2d0851e' // 06f05cf5
const LOWEST_REGISTERED = 'sha256:ba9cd199704f66d375585d0bec2128c950618a3ba6a8cf0845a5550fde41659f' // projection-v4-early, 720826bd
const PROJECTION_74 = 'sha256:401e3978d88fc8722cdd5f087e92ac7072197ba855203e53c5b08d64535c657a' // outgoing projection 74
const PROJECTION_87 = 'sha256:7b8f54dd9f99a65b49ba43196ad52e5f349a618bac66f13950a748b55d8a944d' // television practice
const PROJECTION_88 = 'sha256:86acb8cf9932b306287355d3ec908fa00ad2622c550806aa9670a11d4b1a3c5b' // actor training
const PROJECTION_89 = 'sha256:118bb59b60a3d1abbe7bf8fd63d50b1b07b667139b710505d247026cad1146ba' // named screenplay parts
const PROJECTION_90 = 'sha256:62af383c5f6bff1a820c1ea305d12ba8a513b19066198cdf3b159b1fb973df63' // named employee walks
const PROJECTION_91 = 'sha256:afdce47a4cfe3bc4b6b68803a55926569e8ef681f716e0b382dc13579f15f2c4' // Star recognition
const PROJECTION_92 = 'sha256:c1c7eadbc78fee78b38915dda6e3b2c8bc3206da728bb6115b7313456ccea2ed' // First television audience
const PROJECTION_93 = 'sha256:a96a5735fc40d62f2c44ae826f664c267fb1f5d0749c556573090230bac5650c' // Outside television casting
const PROJECTION_94 = 'sha256:2f7bef62894772d05bcf5c7e11a7922c851d4a8050771e2e8bb58474da692581' // Negotiated Star trailers
const HIGHEST_REGISTERED = 'sha256:b9ee8b76b3029d00addc4fa0d4a55d397692f1be21ce211dd7cefd54170b5711' // Television episode calendar
const RETIRED_LABELS = Array.from({ length: 13 }, (_, i) => `projection-v${String(32 + i)}`)

const sha256 = (value: string): string => createHash('sha256').update(value, 'utf8').digest('hex')
const projectionOf = (label: string): number => Number(/^projection-v(\d+)/.exec(label)![1])

let v14SaveJson: string | null = null
function syntheticCheckpoint(schemaId: string, seed: string): string {
  const currentSaveJson = v14SaveJson ??= exportSave(makeSaveV14(managedStudio('l22-retired-projections')))
  return `${canonicalJson({
    format: BRIDGE_RUNTIME_CHECKPOINT_FORMAT,
    checkpointVersion: BRIDGE_RUNTIME_CHECKPOINT_VERSION,
    protocolVersion: PROTOCOL_VERSION,
    schemaId,
    sessionId: `${seed}-prior-session`,
    stateRevision: 0,
    currentSaveJson,
    currentStateDigest: sha256(currentSaveJson),
    savedSaveJson: null,
    savedStateDigest: null,
    journalDigest: sha256(canonicalJson([])),
    journal: [],
  })}\n`
}

function refusal(run: () => unknown): BridgeRuntimeCheckpointError {
  try {
    run()
  } catch (error) {
    expect(error).toBeInstanceOf(BridgeRuntimeCheckpointError)
    return error as BridgeRuntimeCheckpointError
  }
  throw new Error('the checkpoint loaded; a refusal was required')
}

describe('L-22: projections 32–44 are retired by name, and the registered range still resolves', () => {
  it('the registry states the retired range: exactly projections 32–44, disjoint from the supported identities and the running one', () => {
    expect([...RETIRED_PROTOCOL_4_SCHEMA_IDS.values()]).toEqual(RETIRED_LABELS)
    expect(RETIRED_PROTOCOL_4_SCHEMA_IDS.get(PROJECTION_38)).toBe('projection-v38')
    for (const id of RETIRED_PROTOCOL_4_SCHEMA_IDS.keys()) expect(SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.has(id)).toBe(false)
    expect(RETIRED_PROTOCOL_4_SCHEMA_IDS.has(SCHEMA_ID)).toBe(false)
    const supported = [...SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.values()].map(projectionOf)
    expect(supported.filter((projection) => projection >= 32 && projection <= 44)).toEqual([])
  })

  it('a synthetic checkpoint claiming projection 38 is refused by name on the schemaId path, before any migration or new session', () => {
    const bytes = syntheticCheckpoint(PROJECTION_38, 'l22-retired-38')
    const createSessionId = vi.fn(() => 'l22-must-not-mint')
    const loaded = refusal(() => loadBridgeRuntimeCheckpoint(bytes, undefined, createSessionId))
    expect(loaded.checkpointPath).toBe('checkpoint.schemaId')
    expect(loaded.message).toMatch(/does not match the running TypeScript bridge schema/)
    expect(loaded.message).toContain('projection-v38 is retired')
    expect(loaded.message).toContain('projections 32–44')
    expect(createSessionId).not.toHaveBeenCalled()
    // The plain decode route shares the same refusal.
    expect(refusal(() => decodeBridgeRuntimeCheckpoint(bytes)).message).toBe(loaded.message)
  })

  it('every retired identity is refused with its own projection named; an unknown identity keeps the plain refusal', () => {
    const bytes = syntheticCheckpoint(PROJECTION_38, 'l22-retired-each')
    for (const [id, label] of RETIRED_PROTOCOL_4_SCHEMA_IDS) {
      const error = refusal(() => loadBridgeRuntimeCheckpoint(bytes.replace(PROJECTION_38, id)))
      expect(error.checkpointPath).toBe('checkpoint.schemaId')
      expect(error.message).toContain(`${label} is retired`)
    }
    const unknown = refusal(() => loadBridgeRuntimeCheckpoint(bytes.replace(PROJECTION_38, `sha256:${'ab'.repeat(32)}`)))
    expect(unknown.message).toBe('checkpoint.schemaId: does not match the running TypeScript bridge schema')
  })

  function resolves(schemaId: string, label: string, extreme?: (...values: number[]) => number): void {
    expect(SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.get(schemaId)).toBe(label)
    if (extreme) expect(extreme(...[...SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.values()].map(projectionOf))).toBe(projectionOf(label))
    const loaded = loadBridgeRuntimeCheckpoint(syntheticCheckpoint(schemaId, `l22-${label}`), undefined, () => `l22-${label}-fresh`)
    expect(loaded.migratedFromProtocolVersion).toBe(PROTOCOL_VERSION)
    expect(loaded.hydrated.checkpoint).toMatchObject({ schemaId: SCHEMA_ID, sessionId: `l22-${label}-fresh`, stateRevision: 0, journal: [] })
  }

  it('the lowest registered projection (4, its early identity) still resolves and takes the governed prior path', () => {
    resolves(LOWEST_REGISTERED, 'projection-v4-early', Math.min)
  })

  it('the former upper boundaries (74, 87, 88, 89, 90, and 91) still resolve and take the governed prior path', () => {
    resolves(PROJECTION_74, 'projection-v74')
    resolves(PROJECTION_87, 'projection-v87')
    resolves(PROJECTION_88, 'projection-v88')
    resolves(PROJECTION_89, 'projection-v89')
    resolves(PROJECTION_90, 'projection-v90')
    resolves(PROJECTION_91, 'projection-v91')
    resolves(PROJECTION_92, 'projection-v92')
    resolves(PROJECTION_93, 'projection-v93')
    resolves(PROJECTION_94, 'projection-v94')
  })

  it('the highest registered projection (95) resolves and takes the governed prior path', () => {
    resolves(HIGHEST_REGISTERED, 'projection-v95', Math.max)
  })
})
