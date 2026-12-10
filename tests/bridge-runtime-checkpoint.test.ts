import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import {managedStudio as createManagedBridgeState} from './contracts/_contractFixtures.js'
import { createHash } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import {
  BRIDGE_RUNTIME_CHECKPOINT_FORMAT,
  BRIDGE_RUNTIME_CHECKPOINT_VERSION,
  DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS,
  BridgeRuntimeCheckpointError,
  LEGACY_BRIDGE_RUNTIME_PROTOCOL_VERSION,
  LEGACY_BRIDGE_RUNTIME_SCHEMA_ID,
  PREVIOUS_BRIDGE_RUNTIME_PROTOCOL_4_SCHEMA_ID,
  SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS,
  appendBridgeRuntimeJournalEntry,
  createBridgeRuntimeCheckpoint,
  createBridgeRuntimeJournalEntry,
  decodeBridgeRuntimeCheckpoint,
  encodeBridgeRuntimeCheckpoint,
  hydrateBridgeRuntimeCheckpoint,
  loadBridgeRuntimeCheckpoint,
  type BridgeRuntimeCheckpointLimits,
  type BridgeRuntimeCheckpointV1,
  type BridgeRuntimeJournalEntryV1,
} from '../bridge/runtime-checkpoint.ts'
import {
  PROTOCOL_VERSION,
  SCHEMA_ID,
  type ControlEnvelope,
  type SubmitIntentCommand,
} from '../bridge/protocol.ts'
import {
  BridgeSession,
  createBridgeInitialState,
} from '../bridge/session.ts'
import { CAMPAIGN_LIBRARY_MAX_RECORDS, campaignDirty, loadCampaignLibrary, type CampaignLibrary } from '../bridge/runtime/campaign-library.ts'
import { decodeCampaignStorage } from '../bridge/runtime/campaign-storage-codec.ts'
import { canonicalJson } from '../bridge/schema/canonical.ts'
import { exportSaveJson } from '../ui/src/engine/adapter.ts'
import { LIVE_SAVE_VERSION, exportSave, makeSaveV14 } from '../src/core/index.js'
import * as shipped47Save from '../src/core/save.js'
import { accepted45 } from './helpers/1368-recovery-witnesses.js'

function sha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex')
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

type Fixture = {
  checkpoint: BridgeRuntimeCheckpointV1
  commandEntry: BridgeRuntimeJournalEntryV1
  saveEntry: BridgeRuntimeJournalEntryV1
  currentSaveJson: string
  savedSaveJson: string
}

function fixture(): Fixture {
  const session = new BridgeSession(
    createBridgeInitialState('bridge-runtime-checkpoint'),
    'bridge-runtime-checkpoint-session',
  )
  const option = session.snapshot().availableIntents.find(
    (candidate) => candidate.kind === 'commissionScreenplay',
  )
  if (option === undefined) throw new Error('Checkpoint fixture omitted commission intent.')
  const command: SubmitIntentCommand = {
    protocolVersion: PROTOCOL_VERSION,
    schemaId: SCHEMA_ID,
    sessionId: session.sessionId,
    commandId: 'checkpoint-command',
    expectedStateRevision: session.stateRevision,
    type: 'submitIntent',
    payload: { intentId: option.intentId },
  }
  const commandResponse = session.command(command)
  if (!commandResponse.accepted) throw new Error(commandResponse.message)
  const commandEntry = createBridgeRuntimeJournalEntry('command', command, commandResponse)

  const saveControl: ControlEnvelope = {
    protocolVersion: PROTOCOL_VERSION,
    schemaId: SCHEMA_ID,
    sessionId: session.sessionId,
    commandId: 'checkpoint-save',
    expectedStateRevision: session.stateRevision,
  }
  const saveResponse = session.save(saveControl)
  if (!saveResponse.accepted) throw new Error(saveResponse.message)
  const saveEntry = createBridgeRuntimeJournalEntry('save', saveControl, saveResponse)
  const currentSaveJson = exportSaveJson(session.gameState)
  const checkpoint = createBridgeRuntimeCheckpoint({
    sessionId: session.sessionId,
    stateRevision: session.stateRevision,
    currentSaveJson,
    savedSaveJson: saveResponse.saveJson,
    journal: [commandEntry, saveEntry],
  })
  return {
    checkpoint,
    commandEntry,
    saveEntry,
    currentSaveJson,
    savedSaveJson: saveResponse.saveJson,
  }
}

function protocol3Bytes(checkpoint: BridgeRuntimeCheckpointV1): string {
  const journal = checkpoint.journal.map((entry) => {
    const request = JSON.parse(entry.requestJson) as Record<string, unknown>
    const response = JSON.parse(entry.responseJson) as Record<string, unknown>
    request.protocolVersion = LEGACY_BRIDGE_RUNTIME_PROTOCOL_VERSION
    request.schemaId = LEGACY_BRIDGE_RUNTIME_SCHEMA_ID
    response.protocolVersion = LEGACY_BRIDGE_RUNTIME_PROTOCOL_VERSION
    response.schemaId = LEGACY_BRIDGE_RUNTIME_SCHEMA_ID
    return {
      ...entry,
      requestJson: canonicalJson(request),
      responseJson: canonicalJson(response),
    }
  })
  const legacy = {
    ...checkpoint,
    protocolVersion: LEGACY_BRIDGE_RUNTIME_PROTOCOL_VERSION,
    schemaId: LEGACY_BRIDGE_RUNTIME_SCHEMA_ID,
    journalDigest: sha256(canonicalJson(journal)),
    journal,
  }
  return `${canonicalJson(legacy)}\n`
}

function previousProtocol4Bytes(checkpoint: BridgeRuntimeCheckpointV1): string {
  const journal = checkpoint.journal.map((entry) => {
    const request = JSON.parse(entry.requestJson) as Record<string, unknown>
    const response = JSON.parse(entry.responseJson) as Record<string, unknown>
    request.schemaId = PREVIOUS_BRIDGE_RUNTIME_PROTOCOL_4_SCHEMA_ID
    response.schemaId = PREVIOUS_BRIDGE_RUNTIME_PROTOCOL_4_SCHEMA_ID
    return {
      ...entry,
      requestJson: canonicalJson(request),
      responseJson: canonicalJson(response),
    }
  })
  return `${canonicalJson({
    ...checkpoint,
    schemaId: PREVIOUS_BRIDGE_RUNTIME_PROTOCOL_4_SCHEMA_ID,
    journalDigest: sha256(canonicalJson(journal)),
    journal,
  })}\n`
}

// ── P04A REOPEN fixtures: genuine old-shape prior protocol-4 checkpoints ────
// Built from real V14 saves (minted with the exported `makeSaveV14`, never the
// Owner's real profile) plus wholly opaque journal bodies, so these exercise
// the unified prior-import path exactly as a real durable checkpoint written
// under an old protocol-4 schema would be shaped: the save slots are genuine,
// versioned save bytes; the journal is deliberately NOT current-contract-
// shaped, because the new import path must never parse it.
//
// Seeded with `createManagedBridgeState` (founding resolved, no picture
// played through to release) rather than `createBridgeInitialState` — a
// genuine prior-era protocol-4 world predates the `releaseCommitted` studio
// event kind, so its state can never legally contain a release drive. Using
// the full first-movie playthrough here would mint a `releaseCommitted` row
// that the frozen V14 validator correctly refuses.
function v14CurrentSaveJson(seed: string): string {
  return exportSave(makeSaveV14(createManagedBridgeState(seed)))
}

function opaqueJournalEntry(commandId: string, tag: string): BridgeRuntimeJournalEntryV1 {
  return {
    route: 'command',
    commandId,
    requestJson: canonicalJson({ opaqueHistoricalRequest: tag, commandId }),
    responseJson: canonicalJson({ opaqueHistoricalResponse: tag, commandId }),
  }
}

type PriorProtocol4Fixture = {
  schemaId: string
  sessionId: string
  stateRevision: number
  currentSaveJson: string
  savedSaveJson: string | null
  journal: readonly BridgeRuntimeJournalEntryV1[]
}

function priorProtocol4Bytes(fixture: PriorProtocol4Fixture): string {
  const currentStateDigest = sha256(fixture.currentSaveJson)
  const savedStateDigest = fixture.savedSaveJson === null ? null : sha256(fixture.savedSaveJson)
  const journal = [...fixture.journal]
  const checkpoint = {
    format: BRIDGE_RUNTIME_CHECKPOINT_FORMAT,
    checkpointVersion: BRIDGE_RUNTIME_CHECKPOINT_VERSION,
    protocolVersion: PROTOCOL_VERSION,
    schemaId: fixture.schemaId,
    sessionId: fixture.sessionId,
    stateRevision: fixture.stateRevision,
    currentSaveJson: fixture.currentSaveJson,
    currentStateDigest,
    savedSaveJson: fixture.savedSaveJson,
    savedStateDigest,
    journalDigest: sha256(canonicalJson(journal)),
    journal,
  }
  return `${canonicalJson(checkpoint)}\n`
}

const V4_SCHEMA_ID = 'sha256:f84ae77ec59a0d7ca7cdd89115456504ddecbde2c6e3839936e4951bd65bce61'
// Relationship slice B (1358-N P2): the outgoing projection-56 identity, the checked-in
// contract-manifest schemaId before the projection-57 bump (5245072a).
const OUTGOING_56 = 'sha256:349b2d3ec0614f2c9a6c481888e826651c230c6bcc9c84b2b13a82b566bfcec1'

describe('BridgeRuntimeCheckpointV1', () => {
  it('forward-migrates protocol 3 by preserving both V15 slots and discarding incompatible replay bytes', () => {
    const source = fixture()
    const legacyBytes = protocol3Bytes(source.checkpoint)
    expect(() => decodeBridgeRuntimeCheckpoint(legacyBytes)).toThrow(/protocolVersion/)

    const loaded = loadBridgeRuntimeCheckpoint(
      legacyBytes,
      undefined,
      () => 'runtime-protocol-4-session',
    )
    expect(loaded.migratedFromProtocolVersion).toBe(3)
    expect(loaded.hydrated.checkpoint).toMatchObject({
      protocolVersion: PROTOCOL_VERSION,
      schemaId: SCHEMA_ID,
      sessionId: 'runtime-protocol-4-session',
      stateRevision: 0,
      currentSaveJson: source.currentSaveJson,
      savedSaveJson: source.savedSaveJson,
      journal: [],
    })
    expect(loaded.hydrated.checkpoint.currentStateDigest).toBe(sha256(source.currentSaveJson))
    expect(loaded.hydrated.checkpoint.savedStateDigest).toBe(sha256(source.savedSaveJson))
    expect(loaded.hydrated.currentSave.saveVersion).toBe(LIVE_SAVE_VERSION)
    expect(loaded.hydrated.savedSave?.saveVersion).toBe(LIVE_SAVE_VERSION)
    expect(() => decodeBridgeRuntimeCheckpoint(
      encodeBridgeRuntimeCheckpoint(loaded.hydrated.checkpoint),
    )).not.toThrow()

    const corrupted = JSON.parse(legacyBytes) as Record<string, unknown>
    corrupted.journalDigest = '0'.repeat(64)
    expect(() => loadBridgeRuntimeCheckpoint(
      `${canonicalJson(corrupted)}\n`,
      undefined,
      () => 'runtime-protocol-4-session',
    )).toThrow(/journalDigest/)
  })

  it('rolls the previous protocol-4 schema forward without changing either V15 save slot', () => {
    const source = fixture()
    const priorBytes = previousProtocol4Bytes(source.checkpoint)
    expect(() => decodeBridgeRuntimeCheckpoint(priorBytes)).toThrow(/schemaId/)

    const loaded = loadBridgeRuntimeCheckpoint(
      priorBytes,
      undefined,
      () => 'runtime-current-schema-session',
    )
    expect(loaded.migratedFromProtocolVersion).toBe(PROTOCOL_VERSION)
    expect(loaded.hydrated.checkpoint).toMatchObject({
      protocolVersion: PROTOCOL_VERSION,
      schemaId: SCHEMA_ID,
      sessionId: 'runtime-current-schema-session',
      stateRevision: 0,
      currentSaveJson: source.currentSaveJson,
      currentStateDigest: sha256(source.currentSaveJson),
      savedSaveJson: source.savedSaveJson,
      savedStateDigest: sha256(source.savedSaveJson),
      journal: [],
    })
    expect(loaded.hydrated.currentSave.saveVersion).toBe(LIVE_SAVE_VERSION)
    expect(loaded.hydrated.savedSave?.saveVersion).toBe(LIVE_SAVE_VERSION)

    const corrupted = JSON.parse(priorBytes) as Record<string, unknown>
    corrupted.journalDigest = '0'.repeat(64)
    expect(() => loadBridgeRuntimeCheckpoint(
      `${canonicalJson(corrupted)}\n`,
      undefined,
      () => 'runtime-current-schema-session',
    )).toThrow(/journalDigest/)
  })

  it('rolls an authentic previous protocol-4 checkpoint with no explicit save slot', () => {
    const source = new BridgeSession(
      createBridgeInitialState('bridge-runtime-checkpoint-prior-p4-unsaved'),
      'bridge-runtime-checkpoint-prior-p4-unsaved-session',
    ).exportRuntimeCheckpoint()
    expect(source.savedSaveJson).toBeNull()
    expect(source.savedStateDigest).toBeNull()

    const loaded = loadBridgeRuntimeCheckpoint(
      previousProtocol4Bytes(source),
      undefined,
      () => 'runtime-current-schema-unsaved-session',
    )
    expect(loaded.migratedFromProtocolVersion).toBe(PROTOCOL_VERSION)
    expect(loaded.hydrated.checkpoint).toMatchObject({
      protocolVersion: PROTOCOL_VERSION,
      schemaId: SCHEMA_ID,
      sessionId: 'runtime-current-schema-unsaved-session',
      stateRevision: 0,
      currentSaveJson: source.currentSaveJson,
      currentStateDigest: source.currentStateDigest,
      savedSaveJson: null,
      savedStateDigest: null,
      journal: [],
    })
    expect(loaded.hydrated.savedSave).toBeNull()
  })

  it('rejects an impossible open-founding state attributed to the previous protocol-4 runtime', () => {
    const rawFounding = BridgeSession.createRuntime().exportRuntimeCheckpoint()
    const impossiblePriorBytes = previousProtocol4Bytes(rawFounding)

    expect(() => loadBridgeRuntimeCheckpoint(
      impossiblePriorBytes,
      undefined,
      () => 'runtime-impossible-founding-session',
    )).toThrow(/previous protocol-4 production authority cannot contain an open founding draft/)
  })

  it('encodes one exact closed canonical shape with one LF and hydrates stable V15 bytes', () => {
    const source = fixture()
    const encoded = encodeBridgeRuntimeCheckpoint(source.checkpoint)
    expect(encoded.endsWith('\n')).toBe(true)
    expect(encoded.endsWith('\n\n')).toBe(false)
    expect(encoded).not.toContain('\r')
    expect(encoded).toBe(`${canonicalJson(source.checkpoint)}\n`)

    const hydrated = decodeBridgeRuntimeCheckpoint(encoded)
    expect(hydrated.checkpoint).toEqual(source.checkpoint)
    expect(encodeBridgeRuntimeCheckpoint(hydrated.checkpoint)).toBe(encoded)
    expect(hydrated.currentSave.saveVersion).toBe(LIVE_SAVE_VERSION)
    expect(hydrated.savedSave?.saveVersion).toBe(LIVE_SAVE_VERSION)
    expect(hydrated.checkpoint.currentSaveJson).toBe(source.currentSaveJson)
    expect(hydrated.checkpoint.savedSaveJson).toBe(source.savedSaveJson)
    expect(hydrated.checkpoint.currentStateDigest).toBe(sha256(source.currentSaveJson))
    expect(hydrated.checkpoint.savedStateDigest).toBe(sha256(source.savedSaveJson))
    expect(hydrated.checkpointBytes).toBe(Buffer.byteLength(encoded, 'utf8'))
    expect(hydrated.journal.map((entry) => entry.route)).toEqual(['command', 'save'])

    expect(Object.keys(hydrated.checkpoint).sort()).toEqual([
      'checkpointVersion',
      'currentSaveJson',
      'currentStateDigest',
      'format',
      'journal',
      'journalDigest',
      'protocolVersion',
      'savedSaveJson',
      'savedStateDigest',
      'schemaId',
      'sessionId',
      'stateRevision',
    ])
    expect(hydrated.checkpoint).toMatchObject({
      format: BRIDGE_RUNTIME_CHECKPOINT_FORMAT,
      checkpointVersion: BRIDGE_RUNTIME_CHECKPOINT_VERSION,
      protocolVersion: PROTOCOL_VERSION,
      schemaId: SCHEMA_ID,
    })
    expect(JSON.parse(source.currentSaveJson)).not.toHaveProperty('journal')
  })

  it('requires canonical checkpoint bytes followed by exactly one LF', () => {
    const checkpoint = fixture().checkpoint
    const canonical = encodeBridgeRuntimeCheckpoint(checkpoint)
    expect(() => decodeBridgeRuntimeCheckpoint(canonical.trimEnd())).toThrow(/exactly one LF/)
    expect(() => decodeBridgeRuntimeCheckpoint(canonical.replace(/\n$/, '\r\n'))).toThrow(/exactly one LF/)
    expect(() => decodeBridgeRuntimeCheckpoint(` ${canonical}`)).toThrow(/canonical JSON/)
    expect(() => decodeBridgeRuntimeCheckpoint(`${canonical}\n`)).toThrow(/exactly one LF/)
  })

  it('rejects missing and additional roots plus incompatible format, version, protocol, and schema', () => {
    const checkpoint = fixture().checkpoint
    const extra = { ...checkpoint, timestamp: 'not-authorized' }
    expect(() => hydrateBridgeRuntimeCheckpoint(extra)).toThrow(/unknown field "timestamp"/)
    const hidden = clone(checkpoint) as BridgeRuntimeCheckpointV1 & { secret?: string }
    Object.defineProperty(hidden, 'secret', { value: 'not-authorized', enumerable: false })
    expect(() => hydrateBridgeRuntimeCheckpoint(hidden)).toThrow(/unknown field "secret"/)

    const missing = clone(checkpoint) as Partial<BridgeRuntimeCheckpointV1>
    delete missing.sessionId
    expect(() => hydrateBridgeRuntimeCheckpoint(missing)).toThrow(/missing required field "sessionId"/)
    expect(() => hydrateBridgeRuntimeCheckpoint({ ...checkpoint, format: 'other' })).toThrow(/checkpoint\.format/)
    expect(() => hydrateBridgeRuntimeCheckpoint({ ...checkpoint, checkpointVersion: 2 })).toThrow(/checkpointVersion/)
    expect(() => hydrateBridgeRuntimeCheckpoint({ ...checkpoint, protocolVersion: 99 })).toThrow(/protocolVersion/)
    expect(() => hydrateBridgeRuntimeCheckpoint({ ...checkpoint, schemaId: 'sha256:wrong' })).toThrow(/schemaId/)
    expect(Object.keys(checkpoint).some((key) => /time|secret|token|path/i.test(key))).toBe(false)
  })

  it('requires untouched canonical V15 current and explicit-save bytes with exact digests', () => {
    const checkpoint = fixture().checkpoint
    expect(() => hydrateBridgeRuntimeCheckpoint({
      ...checkpoint,
      currentStateDigest: '0'.repeat(64),
    })).toThrow(/does not match currentSaveJson/)
    expect(() => hydrateBridgeRuntimeCheckpoint({
      ...checkpoint,
      savedStateDigest: 'f'.repeat(64),
    })).toThrow(/does not match savedSaveJson/)
    expect(() => hydrateBridgeRuntimeCheckpoint({
      ...checkpoint,
      savedSaveJson: null,
    })).toThrow(/must be null exactly/)
    expect(() => hydrateBridgeRuntimeCheckpoint({
      ...checkpoint,
      savedSaveJson: null,
      savedStateDigest: null,
    })).toThrow(/latest accepted save journal response/)
    expect(() => createBridgeRuntimeCheckpoint({
      sessionId: checkpoint.sessionId,
      stateRevision: checkpoint.stateRevision,
      currentSaveJson: checkpoint.currentSaveJson,
      savedSaveJson: null,
      journal: [fixture().commandEntry],
    })).not.toThrow()

    const differentSavedJson = exportSaveJson(createBridgeInitialState('checkpoint-different-save'))
    expect(() => hydrateBridgeRuntimeCheckpoint({
      ...checkpoint,
      savedSaveJson: differentSavedJson,
      savedStateDigest: sha256(differentSavedJson),
    })).toThrow(/latest accepted save journal response/)

    const nonCanonicalSave = `${checkpoint.currentSaveJson}\n`
    expect(() => createBridgeRuntimeCheckpoint({
      sessionId: checkpoint.sessionId,
      stateRevision: checkpoint.stateRevision,
      currentSaveJson: nonCanonicalSave,
      savedSaveJson: checkpoint.savedSaveJson,
      journal: checkpoint.journal,
      // 1327-C sweep (C15, S8 form): the live save version moved past V38; the
      // guard's own message is version-aware (`bridge/runtime-checkpoint.ts:501`,
      // `must preserve the canonical V${LIVE_SAVE_VERSION} save bytes exactly`).
      // The refused-non-canonical-bytes premise still holds, only the number
      // in its own message moved with the live version.
    })).toThrow(new RegExp(`canonical V${LIVE_SAVE_VERSION} save bytes exactly`)) // 1370-AR r3: the message is built from LIVE_SAVE_VERSION (bridge/runtime-checkpoint.ts)

    const forgedSave = JSON.parse(checkpoint.currentSaveJson) as Record<string, unknown>
    forgedSave['bridgeJournal'] = []
    expect(() => createBridgeRuntimeCheckpoint({
      sessionId: checkpoint.sessionId,
      stateRevision: checkpoint.stateRevision,
      currentSaveJson: canonicalJson(forgedSave),
      savedSaveJson: checkpoint.savedSaveJson,
      journal: checkpoint.journal,
    })).toThrow(/unknown field "bridgeJournal"/)
  })

  it('validates route-specific requests, responses, identity, session, revision, and canonical JSON', () => {
    const source = fixture()
    const checkpoint = source.checkpoint
    expect(() => hydrateBridgeRuntimeCheckpoint({
      ...checkpoint,
      journal: [{ ...source.commandEntry, route: 'save' }],
    })).toThrow(/save request contract/)
    expect(() => hydrateBridgeRuntimeCheckpoint({
      ...checkpoint,
      journal: [{ ...source.commandEntry, commandId: 'different' }],
    })).toThrow(/commandId does not match/)

    const wrongSessionRequest = JSON.parse(source.commandEntry.requestJson) as Record<string, unknown>
    wrongSessionRequest['sessionId'] = 'different-session'
    expect(() => hydrateBridgeRuntimeCheckpoint({
      ...checkpoint,
      journal: [{ ...source.commandEntry, requestJson: canonicalJson(wrongSessionRequest) }],
    })).toThrow(/request sessionId/)

    const wrongSessionResponse = JSON.parse(source.commandEntry.responseJson) as Record<string, unknown>
    wrongSessionResponse['sessionId'] = 'different-session'
    expect(() => hydrateBridgeRuntimeCheckpoint({
      ...checkpoint,
      journal: [{ ...source.commandEntry, responseJson: canonicalJson(wrongSessionResponse) }],
    })).toThrow(/response sessionId/)

    const wrongSchemaRequest = JSON.parse(source.commandEntry.requestJson) as Record<string, unknown>
    wrongSchemaRequest['schemaId'] = 'sha256:different-request-schema'
    expect(() => hydrateBridgeRuntimeCheckpoint({
      ...checkpoint,
      journal: [{ ...source.commandEntry, requestJson: canonicalJson(wrongSchemaRequest) }],
    })).toThrow(/request schemaId/)

    const wrongSchemaResponse = JSON.parse(source.commandEntry.responseJson) as Record<string, unknown>
    wrongSchemaResponse['schemaId'] = 'sha256:different-response-schema'
    expect(() => hydrateBridgeRuntimeCheckpoint({
      ...checkpoint,
      journal: [{ ...source.commandEntry, responseJson: canonicalJson(wrongSchemaResponse) }],
    })).toThrow(/response schemaId/)

    const wrongRevision = JSON.parse(source.commandEntry.responseJson) as Record<string, unknown>
    wrongRevision['stateRevision'] = 0
    expect(() => hydrateBridgeRuntimeCheckpoint({
      ...checkpoint,
      journal: [{ ...source.commandEntry, responseJson: canonicalJson(wrongRevision) }],
    })).toThrow(/response revision does not match/)

    expect(() => hydrateBridgeRuntimeCheckpoint({
      ...checkpoint,
      journal: [{ ...source.commandEntry, requestJson: ` ${source.commandEntry.requestJson}` }],
    })).toThrow(/canonical JSON/)
    expect(() => hydrateBridgeRuntimeCheckpoint({
      ...checkpoint,
      journal: [{ ...source.commandEntry, unexpected: true }],
    })).toThrow(/unknown field "unexpected"/)

    const wrongCurrentDigest = JSON.parse(source.commandEntry.responseJson) as Record<string, unknown>
    wrongCurrentDigest['stateDigest'] = 'f'.repeat(64)
    expect(() => hydrateBridgeRuntimeCheckpoint({
      ...checkpoint,
      journal: [{ ...source.commandEntry, responseJson: canonicalJson(wrongCurrentDigest) }],
    })).toThrow(/current checkpoint state at the same revision/)

    const wrongCurrentWeek = JSON.parse(source.commandEntry.responseJson) as Record<string, unknown>
    wrongCurrentWeek['gameWeek'] = (wrongCurrentWeek['gameWeek'] as number) + 1
    expect(() => hydrateBridgeRuntimeCheckpoint({
      ...checkpoint,
      journal: [{ ...source.commandEntry, responseJson: canonicalJson(wrongCurrentWeek) }],
    })).toThrow(/current checkpoint state at the same revision/)
  })

  it('binds exact historical bytes and rejection semantics to their original route', () => {
    const source = fixture()
    const tamperedResponse = JSON.parse(source.commandEntry.responseJson) as Record<string, unknown>
    tamperedResponse['message'] = 'Schema-valid but not the response that was committed.'
    expect(() => hydrateBridgeRuntimeCheckpoint({
      ...source.checkpoint,
      journal: [{
        ...source.commandEntry,
        responseJson: canonicalJson(tamperedResponse),
      }, source.saveEntry],
    })).toThrow(/journalDigest.*canonical journal bytes/)

    const noSaveSession = new BridgeSession(
      createBridgeInitialState('bridge-runtime-route-rejection'),
      'bridge-runtime-route-rejection',
    )
    const noSaveControl: ControlEnvelope = {
      protocolVersion: PROTOCOL_VERSION,
      schemaId: SCHEMA_ID,
      sessionId: noSaveSession.sessionId,
      commandId: 'route-rejection',
      expectedStateRevision: 0,
    }
    const noSave = noSaveSession.load(noSaveControl)
    if (noSave.accepted) throw new Error('Expected no-save rejection fixture.')
    const loadEntry = createBridgeRuntimeJournalEntry('load', noSaveControl, noSave)
    const rebound = { ...loadEntry, route: 'save' as const }
    expect(() => createBridgeRuntimeCheckpoint({
      sessionId: noSaveSession.sessionId,
      stateRevision: 0,
      currentSaveJson: exportSaveJson(noSaveSession.gameState),
      savedSaveJson: null,
      journal: [rebound],
    })).toThrow(/NO_SAVE is not a journalable save rejection/)
  })

  it('rejects duplicate identities and revision-regressing journal order', () => {
    const source = fixture()
    expect(() => hydrateBridgeRuntimeCheckpoint({
      ...source.checkpoint,
      journal: [source.commandEntry, source.commandEntry],
    })).toThrow(/duplicates an earlier journal identity/)
    const newerRequest = JSON.parse(source.commandEntry.requestJson) as Record<string, unknown>
    newerRequest['commandId'] = 'checkpoint-newer-command'
    newerRequest['expectedStateRevision'] = 1
    const newerResponse = JSON.parse(source.commandEntry.responseJson) as Record<string, unknown>
    newerResponse['commandId'] = 'checkpoint-newer-command'
    newerResponse['stateRevision'] = 2
    const newerEntry: BridgeRuntimeJournalEntryV1 = {
      route: 'command',
      commandId: 'checkpoint-newer-command',
      requestJson: canonicalJson(newerRequest),
      responseJson: canonicalJson(newerResponse),
    }
    expect(() => hydrateBridgeRuntimeCheckpoint({
      ...source.checkpoint,
      stateRevision: 2,
      journal: [newerEntry, source.commandEntry],
    })).toThrow(/response revisions must be non-decreasing/)
  })

  it('binds the root revision to the terminal journal response', () => {
    const source = fixture()
    expect(() => hydrateBridgeRuntimeCheckpoint({
      ...source.checkpoint,
      stateRevision: source.checkpoint.stateRevision + 1,
    })).toThrow(/stateRevision.*terminal journal response revision/)

    const fresh = new BridgeSession(
      createBridgeInitialState('bridge-runtime-empty-revision'),
      'bridge-runtime-empty-revision',
    ).exportRuntimeCheckpoint()
    expect(fresh.journal).toHaveLength(0)
    expect(() => hydrateBridgeRuntimeCheckpoint({
      ...fresh,
      stateRevision: 1,
    })).toThrow(/stateRevision.*must be 0 when the journal is empty/)
  })

  it('returns a normalized prospective append only after identity and capacity validation', () => {
    const source = fixture()
    const base = createBridgeRuntimeCheckpoint({
      sessionId: source.checkpoint.sessionId,
      stateRevision: source.checkpoint.stateRevision,
      currentSaveJson: source.currentSaveJson,
      savedSaveJson: source.savedSaveJson,
      journal: [source.commandEntry],
    })
    const appended = appendBridgeRuntimeJournalEntry(base, source.saveEntry)
    expect(appended.journal).toEqual([source.commandEntry, source.saveEntry])
    expect(() => appendBridgeRuntimeJournalEntry(appended, source.saveEntry)).toThrow(/duplicates/)
    expect(() => appendBridgeRuntimeJournalEntry(base, source.saveEntry, {
      maxCheckpointBytes: 64 * 1024 * 1024,
      maxJournalEntries: 1,
      maxJournalBytes: 32 * 1024 * 1024,
    })).toThrow(/maximum is 1/)
    expect(base.journal).toEqual([source.commandEntry])
  })

  it('enforces injectable entry, journal-byte, and checkpoint-byte bounds before hydration', () => {
    const source = fixture()
    const encoded = encodeBridgeRuntimeCheckpoint(source.checkpoint)
    const hydrated = decodeBridgeRuntimeCheckpoint(encoded)
    const limits = (
      overrides: Partial<BridgeRuntimeCheckpointLimits>,
    ): BridgeRuntimeCheckpointLimits => ({
      maxCheckpointBytes: 64 * 1024 * 1024,
      maxJournalEntries: 512,
      maxJournalBytes: 32 * 1024 * 1024,
      ...overrides,
    })

    expect(() => hydrateBridgeRuntimeCheckpoint(
      source.checkpoint,
      limits({ maxJournalEntries: 1 }),
    )).toThrow(/maximum is 1/)
    expect(() => hydrateBridgeRuntimeCheckpoint(
      source.checkpoint,
      limits({ maxJournalBytes: hydrated.journalBytes - 1 }),
    )).toThrow(/checkpoint\.journal: uses/)
    expect(() => decodeBridgeRuntimeCheckpoint(
      encoded,
      limits({ maxCheckpointBytes: Buffer.byteLength(encoded, 'utf8') - 1 }),
    )).toThrow(/checkpoint: uses/)
    expect(() => hydrateBridgeRuntimeCheckpoint(
      source.checkpoint,
      limits({ maxJournalEntries: 2, maxJournalBytes: hydrated.journalBytes }),
    )).not.toThrow()
  })

  it('validates an accepted save response V15 payload and digest before journaling it', () => {
    const source = fixture()
    const badResponse = JSON.parse(source.saveEntry.responseJson) as Record<string, unknown>
    badResponse['stateDigest'] = '0'.repeat(64)
    expect(() => hydrateBridgeRuntimeCheckpoint({
      ...source.checkpoint,
      journal: [
        source.commandEntry,
        { ...source.saveEntry, responseJson: canonicalJson(badResponse) },
      ],
    })).toThrow(/accepted save response digest/)
  })

  it('surfaces a typed checkpoint error with the exact failing path', () => {
    try {
      hydrateBridgeRuntimeCheckpoint({})
      throw new Error('Expected checkpoint validation to fail.')
    } catch (error) {
      expect(error).toBeInstanceOf(BridgeRuntimeCheckpointError)
      expect((error as BridgeRuntimeCheckpointError).checkpointPath).toBe('checkpoint')
    }
  })
})

describe('P04A REOPEN — enumerated prior protocol-4 checkpoint import', () => {
  it('preserves both actual accepted P12 founding slots through the P13 save migration', () => {
    const savedSaveJson = gunzipSync(readFileSync(new URL('./fixtures/p13a/accepted-v19.json.gz', import.meta.url))).toString('utf8')
    const currentSaveJson = gunzipSync(readFileSync(new URL('./fixtures/p13a/accepted-v19-hired.json.gz', import.meta.url))).toString('utf8')
    expect(currentSaveJson).not.toBe(savedSaveJson)
    const prior = priorProtocol4Bytes({
      schemaId: 'sha256:8b2569b1f925bedf214ee556841fe28b61e544f1f13bb4741c84a0a318e81a85',
      sessionId: 'native-p12-before-upgrade', stateRevision: 1,
      currentSaveJson, savedSaveJson, journal: [],
    })
    const loaded = loadBridgeRuntimeCheckpoint(prior, undefined, () => 'native-p12-after-upgrade')
    expect(loaded.hydrated.checkpoint).toMatchObject({
      stateRevision: 0, schemaId: SCHEMA_ID,
      sessionId: 'native-p12-after-upgrade', journal: [],
    })
    expect(loaded.hydrated.currentSave.state.founding).not.toBeNull()
    expect(loaded.hydrated.savedSave!.state.founding).not.toBeNull()
    expect(loaded.hydrated.currentSave.state.contracts).toEqual(JSON.parse(currentSaveJson).state.contracts)
    expect(loaded.hydrated.savedSave!.state.contracts).toEqual(JSON.parse(savedSaveJson).state.contracts)
    expect(loaded.hydrated.currentSave.state.technology.projects).toEqual([])
    expect(loaded.hydrated.savedSave!.state.technology.projects).toEqual([])
    expect(loaded.hydrated.currentSave.state.studio.cash).toBe(JSON.parse(currentSaveJson).state.studio.cash)
    const encoded = encodeBridgeRuntimeCheckpoint(loaded.hydrated.checkpoint)
    expect(loadBridgeRuntimeCheckpoint(encoded).migratedFromProtocolVersion).toBeNull()
  })

  it('migrates a v4-identity (f84ae77e) checkpoint with a V14 current save and an opaque 2-entry journal', () => {
    const seedState = createManagedBridgeState('prior-p4-v4-basic')
    const currentSaveJson = exportSave(makeSaveV14(seedState))
    const priorBytes = priorProtocol4Bytes({
      schemaId: V4_SCHEMA_ID,
      sessionId: 'prior-v4-basic-session',
      stateRevision: 21,
      currentSaveJson,
      savedSaveJson: null,
      journal: [
        opaqueJournalEntry('prior-command-1', 'alpha'),
        opaqueJournalEntry('prior-command-2', 'beta'),
      ],
    })

    const loaded = loadBridgeRuntimeCheckpoint(priorBytes, undefined, () => 'fresh-v4-basic-session')

    // (6)/(7) fresh session + revision-0 laws.
    expect(loaded.migratedFromProtocolVersion).toBe(PROTOCOL_VERSION)
    expect(loaded.hydrated.checkpoint.sessionId).toBe('fresh-v4-basic-session')
    expect(loaded.hydrated.checkpoint.sessionId).not.toBe('prior-v4-basic-session')
    expect(loaded.hydrated.checkpoint.stateRevision).toBe(0)
    expect(loaded.hydrated.checkpoint.journal).toEqual([])

    // save now V16, digests recomputed correctly.
    expect(loaded.hydrated.checkpoint.schemaId).toBe(SCHEMA_ID)
    expect(loaded.hydrated.currentSave.saveVersion).toBe(LIVE_SAVE_VERSION)
    expect(loaded.hydrated.checkpoint.currentStateDigest)
      .toBe(sha256(loaded.hydrated.checkpoint.currentSaveJson))

    // (4) V14 -> V16 content preservation, field-level.
    expect(loaded.hydrated.currentSave.state.market.tick).toBe(seedState.market.tick)
    expect(loaded.hydrated.currentSave.state.studio.cash).toBe(seedState.studio.cash)
    expect(loaded.hydrated.currentSave.state.founding).toBeNull()
  })

  it('preserves and migrates a non-null savedSaveJson slot for a prior protocol-4 identity', () => {
    const currentState = createManagedBridgeState('prior-p4-v4-saved-current')
    const savedState = createManagedBridgeState('prior-p4-v4-saved-saved')
    const currentSaveJson = exportSave(makeSaveV14(currentState))
    const savedSaveJson = exportSave(makeSaveV14(savedState))
    const priorBytes = priorProtocol4Bytes({
      schemaId: V4_SCHEMA_ID,
      sessionId: 'prior-v4-saved-session',
      stateRevision: 3,
      currentSaveJson,
      savedSaveJson,
      journal: [opaqueJournalEntry('prior-saved-command', 'gamma')],
    })

    const loaded = loadBridgeRuntimeCheckpoint(priorBytes, undefined, () => 'fresh-v4-saved-session')

    expect(loaded.migratedFromProtocolVersion).toBe(PROTOCOL_VERSION)
    expect(loaded.hydrated.checkpoint.savedSaveJson).not.toBeNull()
    expect(loaded.hydrated.savedSave?.saveVersion).toBe(LIVE_SAVE_VERSION)
    expect(loaded.hydrated.savedSave?.state.market.tick).toBe(savedState.market.tick)
    expect(loaded.hydrated.savedSave?.state.studio.cash).toBe(savedState.studio.cash)
    expect(loaded.hydrated.checkpoint.savedStateDigest)
      .toBe(sha256(loaded.hydrated.checkpoint.savedSaveJson ?? ''))
    // currentSaveJson also preserved+migrated, independent of the saved slot.
    expect(loaded.hydrated.currentSave.state.market.tick).toBe(currentState.market.tick)
  })

  it.each(Array.from(SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.entries()))(
    'accepts and migrates the enumerated %s (%s) identity',
    (schemaId, era) => {
      if (era === 'projection-v63') {
        // Actual source9c public save command; no edited header/journal or save slots.
        const compressed = readFileSync(new URL('./fixtures/p16/genuine-projection63-runtime/outgoing63.checkpoint.json.gz', import.meta.url))
        expect(createHash('sha256').update(compressed).digest('hex')).toBe('f24ac06cc84661015383792be732551e1647543106cd91483a3efac2fb892c26')
        const raw = gunzipSync(compressed).toString('utf8')
        expect(sha256(raw)).toBe('e699c9b066da20ca4c46498215bca841afa5ddc9e9e571d6c3586520d0e0df65')
        const original = JSON.parse(raw) as BridgeRuntimeCheckpointV1, before = canonicalJson(original)
        expect(schemaId).toBe('sha256:23a3092f1aadae0a5796fcfab93af36fe5551260685cdc2df128a93e670e24c1')
        expect(original).toMatchObject({ schemaId, protocolVersion: 4, stateRevision: 0,
          sessionId: 'p16-authentic-outgoing63-session' })
        expect(original.journal).toHaveLength(1)
        expect(original.journal[0]).toMatchObject({ route: 'save', commandId: 'outgoing63-real-save' })
        expect(JSON.parse(original.journal[0]!.responseJson)).toMatchObject({ accepted: true, schemaId })
        expect(original.savedSaveJson).not.toBeNull()
        for (const slot of [original.currentSaveJson, original.savedSaveJson!]) {
          expect(sha256(slot)).toBe('e62846b41b09e95fe1e6d139a0d8e7af3b1f3179606dbf61446746dbdd0f64ba')
          // The genuine fixture's own bytes: P16 Save49 (it predates P17). Its pin is the fixture's and does not move.
          expect(JSON.parse(slot)).toMatchObject({ saveVersion: 49, state: { market: { tick: 0 } } })
        }
        let sessions = 0
        const loaded = loadBridgeRuntimeCheckpoint(raw, undefined, () => { sessions += 1; return 'fresh-session-projection-v63' })
        expect(sessions).toBe(1)
        expect(loaded.migratedFromProtocolVersion).toBe(PROTOCOL_VERSION)
        expect(loaded.hydrated.checkpoint).toMatchObject({ schemaId: SCHEMA_ID, protocolVersion: PROTOCOL_VERSION,
          sessionId: 'fresh-session-projection-v63', stateRevision: 0, journal: [], journalDigest: sha256('[]') })
        expect(loaded.hydrated.journal).toEqual([])
        // P17 (Save50): the actual Save49 slots are no longer live. The canonical chain lifts each through the P17 step,
        // which changes the version alone (no franchise exists), so the state is the fixture's and the digests are new.
        const lifted = (slot: string) => exportSaveJson(shipped47Save.migrateToLive(shipped47Save.importSave(slot)).state)
        expect(loaded.hydrated.checkpoint.currentSaveJson).toBe(lifted(original.currentSaveJson))
        expect(loaded.hydrated.checkpoint.savedSaveJson).toBe(lifted(original.savedSaveJson!))
        expect(loaded.hydrated.currentSave).toEqual({ ...JSON.parse(original.currentSaveJson), saveVersion: LIVE_SAVE_VERSION })
        expect(loaded.hydrated.savedSave).toEqual({ ...JSON.parse(original.savedSaveJson!), saveVersion: LIVE_SAVE_VERSION })
        expect(loaded.hydrated.checkpoint.currentStateDigest).toBe(sha256(loaded.hydrated.checkpoint.currentSaveJson))
        expect(loaded.hydrated.checkpoint.savedStateDigest).toBe(sha256(loaded.hydrated.checkpoint.savedSaveJson ?? ''))
        expect(loaded.hydrated.checkpoint.currentStateDigest).not.toBe(original.currentStateDigest)
        const encoded = encodeBridgeRuntimeCheckpoint(loaded.hydrated.checkpoint)
        const reopened = loadBridgeRuntimeCheckpoint(encoded, undefined, () => { throw new Error('current69 must not migrate again') })
        expect(reopened.migratedFromProtocolVersion).toBeNull()
        expect(encodeBridgeRuntimeCheckpoint(reopened.hydrated.checkpoint)).toBe(encoded)
        expect(canonicalJson(original)).toBe(before)
        return
      }
      const seedState = createManagedBridgeState(`prior-p4-each-${era}`)
      const currentSaveJson = exportSave(makeSaveV14(seedState))
      const priorBytes = priorProtocol4Bytes({
        schemaId,
        sessionId: `prior-session-${era}`,
        stateRevision: 0,
        currentSaveJson,
        savedSaveJson: null,
        journal: [],
      })

      const loaded = loadBridgeRuntimeCheckpoint(priorBytes, undefined, () => `fresh-session-${era}`)
      expect(loaded.migratedFromProtocolVersion).toBe(PROTOCOL_VERSION)
      expect(loaded.hydrated.checkpoint.schemaId).toBe(SCHEMA_ID)
      expect(loaded.hydrated.checkpoint.stateRevision).toBe(0)
      expect(loaded.hydrated.checkpoint.journal).toEqual([])
      expect(loaded.hydrated.currentSave.saveVersion).toBe(LIVE_SAVE_VERSION)
    },
  )

  it('fails closed on a duplicate commandId, a wrong journalDigest, and non-canonical bytes', () => {
    const currentSaveJson = v14CurrentSaveJson('prior-p4-journal-integrity')

    const duplicateBytes = priorProtocol4Bytes({
      schemaId: V4_SCHEMA_ID,
      sessionId: 'prior-v4-dup-session',
      stateRevision: 0,
      currentSaveJson,
      savedSaveJson: null,
      journal: [
        opaqueJournalEntry('same-command-id', 'one'),
        opaqueJournalEntry('same-command-id', 'two'),
      ],
    })
    expect(() => loadBridgeRuntimeCheckpoint(duplicateBytes)).toThrow(/duplicates an earlier journal identity/)

    const validBytes = priorProtocol4Bytes({
      schemaId: V4_SCHEMA_ID,
      sessionId: 'prior-v4-digest-session',
      stateRevision: 0,
      currentSaveJson,
      savedSaveJson: null,
      journal: [opaqueJournalEntry('journal-digest-command', 'one')],
    })
    const corruptedDigest = JSON.parse(validBytes) as Record<string, unknown>
    corruptedDigest['journalDigest'] = '0'.repeat(64)
    expect(() => loadBridgeRuntimeCheckpoint(`${canonicalJson(corruptedDigest)}\n`))
      .toThrow(/journalDigest/)

    expect(() => loadBridgeRuntimeCheckpoint(` ${validBytes}`)).toThrow(/canonical JSON/)
    expect(() => loadBridgeRuntimeCheckpoint(validBytes.trimEnd())).toThrow(/exactly one LF/)
  })

  it('re-hydrates the migrated output via the normal current-schema path (write-read round trip, idempotent)', () => {
    const currentSaveJson = v14CurrentSaveJson('prior-p4-roundtrip')
    const priorBytes = priorProtocol4Bytes({
      schemaId: V4_SCHEMA_ID,
      sessionId: 'prior-v4-roundtrip-session',
      stateRevision: 5,
      currentSaveJson,
      savedSaveJson: null,
      journal: [opaqueJournalEntry('roundtrip-command', 'one')],
    })

    const loaded = loadBridgeRuntimeCheckpoint(priorBytes, undefined, () => 'fresh-v4-roundtrip-session')
    const encoded = encodeBridgeRuntimeCheckpoint(loaded.hydrated.checkpoint)

    // (8) migrated output re-hydrates via the normal path.
    const decoded = decodeBridgeRuntimeCheckpoint(encoded)
    expect(decoded.checkpoint).toEqual(loaded.hydrated.checkpoint)

    // (9) idempotence: loading the migrated bytes again takes the NORMAL
    // (non-migrating) path, because the output is already current-schema —
    // running the import twice is impossible by construction.
    const reloaded = loadBridgeRuntimeCheckpoint(encoded)
    expect(reloaded.migratedFromProtocolVersion).toBeNull()
    expect(reloaded.hydrated.checkpoint).toEqual(loaded.hydrated.checkpoint)

    // (10) current-schema checkpoint bytes unchanged by a load/store round trip.
    expect(encodeBridgeRuntimeCheckpoint(reloaded.hydrated.checkpoint)).toBe(encoded)
  })

  it('fails closed on an unknown protocol-4 schemaId with the exact current message', () => {
    const currentSaveJson = v14CurrentSaveJson('prior-p4-unknown-schema')
    const unknownBytes = priorProtocol4Bytes({
      schemaId: 'sha256:' + 'ab'.repeat(32),
      sessionId: 'prior-unknown-session',
      stateRevision: 0,
      currentSaveJson,
      savedSaveJson: null,
      journal: [],
    })
    expect(() => loadBridgeRuntimeCheckpoint(unknownBytes))
      .toThrow(/does not match the running TypeScript bridge schema/)
  })

  it('fails closed on malformed prior protocol-4 checkpoint bytes', () => {
    const currentSaveJson = v14CurrentSaveJson('prior-p4-malformed')
    const validBytes = priorProtocol4Bytes({
      schemaId: V4_SCHEMA_ID,
      sessionId: 'prior-malformed-session',
      stateRevision: 0,
      currentSaveJson,
      savedSaveJson: null,
      journal: [],
    })

    // Truncated JSON.
    expect(() => loadBridgeRuntimeCheckpoint(validBytes.slice(0, -5))).toThrow(/not valid JSON/)

    // Missing a required root key.
    const missingKey = JSON.parse(validBytes) as Record<string, unknown>
    delete missingKey['journalDigest']
    expect(() => loadBridgeRuntimeCheckpoint(`${canonicalJson(missingKey)}\n`))
      .toThrow(/missing required field "journalDigest"/)

    // Unknown extra root key.
    const extraKey = { ...(JSON.parse(validBytes) as Record<string, unknown>), notAuthorized: true }
    expect(() => loadBridgeRuntimeCheckpoint(`${canonicalJson(extraKey)}\n`))
      .toThrow(/unknown field "notAuthorized"/)

    // Malformed journal entry (wrong keys).
    const badJournalEntry = JSON.parse(validBytes) as Record<string, unknown>
    badJournalEntry['journal'] = [{ route: 'command', commandId: 'x' }]
    expect(() => loadBridgeRuntimeCheckpoint(`${canonicalJson(badJournalEntry)}\n`))
      .toThrow(/missing required field/)
  })

  it('rejects an impossible open-founding state on either migrated save slot', () => {
    const founding = BridgeSession.createRuntime().exportRuntimeCheckpoint()
    const foundingState = JSON.parse(founding.currentSaveJson) as { state: { founding: unknown } }
    expect(foundingState.state.founding).not.toBeNull()

    const priorBytes = priorProtocol4Bytes({
      schemaId: V4_SCHEMA_ID,
      sessionId: 'prior-founding-session',
      stateRevision: 0,
      currentSaveJson: founding.currentSaveJson,
      savedSaveJson: null,
      journal: [],
    })
    expect(() => loadBridgeRuntimeCheckpoint(priorBytes))
      .toThrow(/previous protocol-4 production authority cannot contain an open founding draft/)
  })

  it('never parses journal request/response bodies for a prior protocol-4 identity', () => {
    // The journal bodies below are NOT current-contract-shaped at all (no
    // route-matching command/response fields BRIDGE_SCHEMA would recognize).
    // If the import path ever hydrated them, this would throw; it must not.
    const currentSaveJson = v14CurrentSaveJson('prior-p4-opaque-journal')
    const priorBytes = priorProtocol4Bytes({
      schemaId: V4_SCHEMA_ID,
      sessionId: 'prior-opaque-session',
      stateRevision: 99,
      currentSaveJson,
      savedSaveJson: null,
      journal: [
        {
          route: 'save',
          commandId: 'totally-opaque-1',
          requestJson: canonicalJson('not even an object'),
          responseJson: canonicalJson({ nothing: 'to see here' }),
        },
      ],
    })
    const loaded = loadBridgeRuntimeCheckpoint(priorBytes, undefined, () => 'fresh-opaque-session')
    expect(loaded.migratedFromProtocolVersion).toBe(PROTOCOL_VERSION)
    expect(loaded.hydrated.checkpoint.journal).toEqual([])
  })
})

// ── P04A REOPEN hostile-review hardening ─────────────────────────────────────
// The exact mechanism that bricked the Owner's profile was the acceptance
// boundary drifting out of sync with the running schema. These pins make both
// failure directions loud at test time.
describe('prior protocol-4 acceptance boundary pins', () => {
  it('never contains the RUNNING schema identity (re-migration must be impossible)', () => {
    // If a future projection bump ever leaves the current identity inside the
    // map, every launch would silently re-migrate: journal wiped, revision
    // reset, session re-minted — on every start. This pin makes that loud.
    expect(SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.has(SCHEMA_ID)).toBe(false)
  })

  it('contains exactly the independently pinned historical protocol-4 identities', () => {
    // Load-bearing completeness: iterating the map cannot catch a wrong or
    // missing hash; these literals were re-derived independently from the
    // generated-header history during hostile review. A projection bump must
    // consciously append its OUTGOING identity here — the P04A reopen
    // happened because v9/v10 never were. P05A W2 appended the outgoing
    // projection-v11 identity per the schema-bump law; the W2 correction wave
    // (range-review F2, the canonical $id URN bump) appended the WIP-branch
    // intermediate v12-stale-urn identity the same way.
    // P05A.3 appended the outgoing projection-v12 identity (a6f37459…) when
    // v13 put the hiring market on the casting wire. P06A W2 appended the
    // outgoing projection-v13 identity (0474ceaf…) when the W2 contract mint
    // moved the running schema to V16 / projection-14. P08A W2 appended the
    // outgoing projection-v15 identity (ddce1c39…, the P07-accepted schema) when
    // the Standing & Studio History section moved the running schema to
    // V17 / projection-16. P09 W1 appended the outgoing projection-v16 identity
    // (85a6d125…, the P08 core checkpoint schema) when the placement quote
    // family and the founding regime moved the running schema to V18 /
    // projection-17. P10A W0 appended the outgoing projection-v17 identity (18de162d…,
    // the P09 core checkpoint schema) when the Talent section moved the running schema to
    // projection-18. P10-R1 appended the outgoing projection-v18 identity (ea5d645f…, the
    // P10 person-route candidate schema) when the contract actions / contract quote family
    // moved the running schema to projection-19.
    // AUD-001: P07 missed the outgoing P06 projection-v14 identity. Its literal
    // comes from the accepted receipt and frozen P06 checkpoint, independently
    // exercised by bridge-p06-checkpoint-recovery.test.ts.
    // Recovery projection20 registers the outgoing projection19 header frozen
    // at recovery base1b5eb8f08c81c7d9c639058c3e28b21b9c1f8e84.
    expect([...SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.keys()].sort()).toEqual([
      // P14B.6 (700-T2): the outgoing projection-48 identity — the checked-in
      // contract-manifest schemaId before the projection-49 bump (ad49031f^), also
      // pinned independently by bridge-p14b4-runtime47-compatibility.test.ts.
      'sha256:00c0075bef257634956da7d16d117a145d203047e7169c643156b7971c4c7fec',
      'sha256:01f15efc8fc33fd810b051242857385ca23b5e1c775b357db1bfe5a70e907e1e',
      'sha256:0285e92f32c27cd2960df802b3f7ea156a15372f05001ad1f4964c2f25db55b5',
      'sha256:0474ceafd6c148f329fe99eac328c79ed0b0caf906e0f7442b7f3cf0fe40cb4f',
      'sha256:0b12594dfa16eb25f247bcc26661ab67d3c6d5c689782895be7db6a5ce26201a', // M7 outgoing projection 72, captured at 35886986d
      'sha256:118bb59b60a3d1abbe7bf8fd63d50b1b07b667139b710505d247026cad1146ba', // Named screenplay parts, outgoing projection 89.
      // Actual published outgoing58 remains supported beneath current62.
      'sha256:13b7933fdd1e3dc9851dd08630e46efd43e70227f5e0c6f6cf130d885752ab74',
      'sha256:15033cf9ca43be65abcb25fc6f910f9487ac23056090126ec7d3e2353f6ce587',
      'sha256:18de162d1a9da3034378f71cec3d3b3f109ea91df8c1a8d40469924108b36e78',
      'sha256:1bad05a95c284e64ceaef54c276f2dd0ccad8ca3ef1b12198068bb61b85198c9',
      // Authentic P11 projection24, also retained byte-for-byte in p11-core-v1 fixtures.
      'sha256:204a71924bd8c2e8ae9af47591226894b3e42f62457da3cc20ed6b106ede611a',
      // Authentic outgoing ready26: d906's generated header and unchanged v3 corpus.
      'sha256:23a3092f1aadae0a5796fcfab93af36fe5551260685cdc2df128a93e670e24c1', // actual original-runtime outgoing63
      'sha256:2b339a6a8b3e5add0726b7eaac9ce8746e235d8b6111a6816f890ff56afdffd1',
      // Projection63 retains authentic generated outgoing62.
      'sha256:2b94e6df66cd5b45e398861c8130085434d4bb9c4d0cf9bdcb97607699799604',
      // R2/R3: genuine1307 outgoing55 current111/saved110 checkpoint.
      'sha256:2c377b6fa3c559eee753e7a9d91d4956399cca1a5693edb15adb3de7c4f27158',
      'sha256:2f7bef62894772d05bcf5c7e11a7922c851d4a8050771e2e8bb58474da692581', // Outgoing 94, negotiated Star trailer.
      'sha256:33b1ddb1df8b5666ed8818815c51eb04eb4ab6f82b7167cb8ec175c625249e4b', // actual M7 outgoing projection 73
      // Relationship slice B: outgoing56, 349b2d3e… (OUTGOING_56 above).
      OUTGOING_56,
      'sha256:394025be78356301d389a242a3646df372ab3dd45bb1bab29c5106d25c7b37b4', // Paid background roles, outgoing projection 79.
      'sha256:3ce933d743ecbcdd15f4eec9c6d243599957393ce3e8aab90875303923a14441', // M5.1 outgoing projection 71, captured at 18c3e8cf
      'sha256:401e3978d88fc8722cdd5f087e92ac7072197ba855203e53c5b08d64535c657a', // outgoing projection 74
      'sha256:510f08e4a551827a30e0f3d93bbe09fa5ddadbd39366b4dcfa93530500c7979c',
      // Sprint 11 (review S1): the P16 build's current64, prior beneath current65 (its genuine capture below).
      'sha256:57f12ee28d21aa47c7514afa1c058105a10f10a9e76d400d664e97c23dc90272',
      // P14B.4 (record 600): the outgoing projection-46 identity — the checked-in
      // contract-manifest schemaId before the projection-47 bump (47b2bbf4^), also
      // pinned independently by bridge-p14b4-runtime47-compatibility.test.ts.
      'sha256:584bdd8565030f049d548b1af4fcbf8c517ca7c9150016736f632f1ef8fcb98c',
      // P18 Sprint 12: outgoing66 (the P17 checkpoint's identity), prior beneath current67 (its genuine capture below).
      'sha256:589380869e1329a8027b8339b88646761ce6d791376df5fd793e77ae9dd3b96a',
      // Genuine outgoing projection45: e37cd23 generated header and preserved runtime checkpoint.
      'sha256:5b2a4ca93d930e90a288db55bb5cc3fdc8eea070ef51fa1450a193a325bd755d',
      // P14B.8: the outgoing projection-49 identity — the checked-in contract-manifest
      // schemaId before the projection-50 bump, also pinned independently by
      // bridge-p14b4-runtime47-compatibility.test.ts.
      'sha256:60af24c58bc4bea8f04e7fc818f8401daeadd87da91252e60cfcf3ee028d8e1b',
      'sha256:625377a2804a681da3be209da02850e221ae33ac5f58b727f6395736ad607ad1',
      // P16 (candidate current200): outgoing59, the F40 manifest identity bridge-contract-generator.test.ts pins.
      'sha256:62af383c5f6bff1a820c1ea305d12ba8a513b19066198cdf3b159b1fb973df63', // Outgoing 90, employee walks.
      'sha256:6347433150a8ed3988573840bfa22621d5f5aa35b3d053b25ff5e6700ad02dcd',
      'sha256:6a2c01feaf02c931a8c41bbf2090f8af003b89a492d77135d7aab2b42a8d3dc9',
      // Projection70 (ASTRA Sprint 20): outgoing69 (the edb1cee4 snapshot's identity), prior beneath current70 (its genuine capture below).
      'sha256:6cdb8065eedbfe81d794f6e0a17db71570729ac5701f688ea033b2175bfe4a5a',
      // P14B.5 (662-T2): the outgoing projection-47 identity — the checked-in
      // contract-manifest schemaId before the projection-48 bump (040651b4^), also
      // pinned independently by bridge-p14b4-runtime47-compatibility.test.ts.
      'sha256:6f6b48805aadcf14d456614d87bf1571eb1ce0d9aa0bc44f604e7976f4f85538',
      'sha256:71529afdcb8e5cf645ab136efb9685256da0039e86d989bfab97b7b2cc5d9a8b',
      'sha256:74229ef2ed01a0b4a27867e6c52248e74263413bf756a0e637f47bbed0b6d287', // outgoing projection 75
      // Actual shipped projection57, independent of unlanded candidate57 identity.
      C17_SHIPPED_OUTGOING_57,
      // P16: outgoing61, the candidate's generated C# header (PATCH.diff d59d331b).
      'sha256:7b8f54dd9f99a65b49ba43196ad52e5f349a618bac66f13950a748b55d8a944d', // Outgoing television practice, projection 87.
      'sha256:7d23fdb9a710175afb88208170cfe5692510febe06fb898a3ccd95edc9c53306',
      'sha256:7e3af4db0d3d18cdeaab00082e0034f304a9141f46ea87e9e64e5a99d985483c',
      'sha256:80f2f0fcd14d1b25e713c2624286a6c05a98c53ea5cfcb2b47612f8c030f5e47',
      'sha256:85a6d125960dce49b4775f842d7b56d7360c81cef3638cd819057c79c99f0236',
      'sha256:86acb8cf9932b306287355d3ec908fa00ad2622c550806aa9670a11d4b1a3c5b', // Outgoing actor training, projection 88.
      'sha256:8b2569b1f925bedf214ee556841fe28b61e544f1f13bb4741c84a0a318e81a85',
      // P18 Sprint 13 slice B: outgoing67 (the Sprint 12 checkpoint's identity), prior beneath current68 (its genuine capture below).
      'sha256:8bd45eec049c6105ed2efee3899cfbb2a440c1b40f536a899b332ffbde3003f0',
      // P16: outgoing60; the candidate's registry is its only record in this repository.
      'sha256:8bf350135c7a8b69b4fc2258d1082f452047d37964d0d58b6cc8ceefc87153e4',
      'sha256:92317ec179456cdc5bd5cc7c4ca47dd066b768a9e2e45519f1263ef921a211a4',
      'sha256:97940e51e0566bed80231b223e5b7303a45d62db8d698f693e525eb244775211',
      // P4/P5: genuine1221 outgoing54 current-waived/saved-earned slots.
      'sha256:9b433a36a5c9dc47e0e7961ed2d05afaedaa7dea87ea9a2ae4994bd120ef6cd8', // Outgoing broadcaster order, projection 82.
      'sha256:9c5bba3fcc58e857fe57e33623a86f096cd04e00547bea8f2dae3a656025b302',
      'sha256:a45155cd4a2a01c400289297f0f996559bcb650dee9cdb98dda8a8467dcd9965', // outgoing projection 77
      'sha256:a481d14f3810ffbafcba2bbf509db7340263f3f0fd665a059507a1567d98923d',
      // 875: genuine outgoing projection51, preserved in the pre-bump C.2-RM runtime corpus.
      'sha256:a4dccad2105a9bc89a8282e15757d52eb3fcf92a6a89d6d848a3138dd4ae594a', // Outgoing screenplay title review, projection 81.
      'sha256:a690e6f9e6f93f3a78f8eed8eaa20a1532a9ebd82812b0bc9414a04fdcb5968f',
      'sha256:a6f374596e956800f9547ad538fdd859c01bda3460aac8b877279c67686c6f4b',
      // Projection71 (ASTRA Sprint 27): outgoing70 (the 6ddeeb00 snapshot's identity, tag p18-sprint26-candidate-20261030), prior beneath current71 (its genuine capture below).
      'sha256:a96a5735fc40d62f2c44ae826f664c267fb1f5d0749c556573090230bac5650c', // Outgoing 93, paid outside television role.
      'sha256:a9da72ae366dc7224387d460e5876bf21bf7d8623f18b16b1af309a4d94037d9', // Outgoing crossover auditions, projection 83.
      'sha256:aaafd0bdf597d3538acc5cb77568dd38de43dd50c7f052767ee40bb8e16ea448',
      'sha256:ad07fa0f59b2cab4ea1291798aa3a33555bf475a0cab520edb06476e32eaa46f', // Laboratory staffing and programmable lighting, projection 80.
      'sha256:afdce47a4cfe3bc4b6b68803a55926569e8ef681f716e0b382dc13579f15f2c4', // Outgoing 91, first Star recognition.
      'sha256:b28cae3a53668d679f92fd65d10ada24224675c9126d6c2b40516010ce337557', // outgoing projection 76
      'sha256:b779faa92227bd1f2e623ad04d0899c87e7ddc60ce43f9ae9c39a7626c20a83d',
      // Projection69 (playtest-response slice): outgoing68 (the b3c179b0 snapshot's identity), prior beneath current69 (its genuine capture below).
      'sha256:b91efc9c632b2503a0f5ca0f33a243164e97775b2c13f566746ba004d7835851',
      'sha256:b9ee8b76b3029d00addc4fa0d4a55d397692f1be21ce211dd7cefd54170b5711', // Outgoing 95, episode calendar.
      'sha256:ba9cd199704f66d375585d0bec2128c950618a3ba6a8cf0845a5550fde41659f',
      'sha256:be7ed660d04ed9b1056f48e946f86f26c10cab42b950a273d57ad9cba372f5bb',
      // Native R05 preview12 manifest/DTO, before the Profile date-label addition.
      'sha256:c1c7eadbc78fee78b38915dda6e3b2c8bc3206da728bb6115b7313456ccea2ed', // Outgoing 92, licensed first television airing.
      'sha256:c6ab1b2f181b7cbbd1b873a276f0be0516a505f258c3c9ad996042e43e096712',
      // R3-N7-SIM-01: the outgoing projection-31 identity, appended when the
      // read-only operationsEvents section moved the running schema to 32.
      'sha256:c9c07d6febe4afee7f7c27c991acdfa1c86b6c3a7f5dff8528d7fa5ad72e43a1',
      'sha256:c9dad9f3d8bb94445db1a5425d90db3f9894da9354f47a07992ff96261cfc399',
      'sha256:d3338cb713385cc23414e6a17293a5900871764f0eeaed19698e17634e74740b',
      // Sprint 11 slice B: outgoing65, prior beneath current66 (its genuine capture below).
      'sha256:d57642ad971a0682ae587c8d9c73fdf8b251f28749dd156e53a5c8487b4e6df8',
      // P3: genuine1117 outgoing53 natural and waiver checkpoints.
      'sha256:d59e144e4077f669804ca87dd6184ef23bd44c9d93e44eb795f2b66350926a4d',
      'sha256:ddce1c399ac4ff58327b296a0600428ac3f3346b84f3639e66e48e53a65fbe99',
      // R3-N4-SIM-20: the outgoing projection-30 identity (4dd667dc's generated header),
      // appended when the batched N4/N5/N6 read-model deltas moved the running schema to 31.
      'sha256:e2d354dcbae1a6dc93a2367756512c14243b11be202a26107de0c81a4f3e0698', // 840: genuine outgoing projection50 (824/842)
      'sha256:e64a3b659e4247b98631f1caa1f0e9eb0b6016aac92b0f46be590360ff9cee48',
      'sha256:ea5d645f34a472f4710b9273b225d6f15433d6d17ae8ed1af3c03686a225c8c4',
      'sha256:eb78fa162f65f5b4d953a2b7c7f22d150a0b11a6416c70b46df6cd9f2badb384', // Land acquisition, outgoing projection 78.
      'sha256:eb95add0fc06a54d19998c4707dd0b0ba861a22cfee6d8e6631499beeea18e25',
      // C.3: genuine outgoing52 preserved in953 before the current53 cutover.
      'sha256:eed312b58cfcd6f4540c5028a43646e2f5aba60e3866bd091bfdf3521282b6a4', // Outgoing television renewals, projection 84.
      'sha256:f036ccdd62c4ac2a700a27796631e1c4f8c85f9cccfb14ac6850083fb8dba5f2',
      'sha256:f5092bfa2d6130a47e5b87d3a20f3f72ef894843d9d161d2ba4829a46986f3b7', // Outgoing inbound casting, projection 85.
      'sha256:f737781beed3a4240f08c36b3b9adac70319f5a8f30ca3a0c5d18ca9e478f667', // Outgoing studio roads and historical prospects, projection 86.
      'sha256:f84ae77ec59a0d7ca7cdd89115456504ddecbde2c6e3839936e4951bd65bce61',
      // Authentic P11 core25, preserved in the v2 public corpus and copied core control.
      'sha256:fe9bf4558dc12abc5f258ba8b8f581242e06361cfbae8ae31d8c676f6c7a6460',
    ])
  })
})

// Append to EXISTING tests/bridge-runtime-checkpoint.test.ts; bindings in IMPORTS.txt.
// Constructed in-memory checkpoint control using admitted historical capture slots.
// This is NOT a captured production57 checkpoint or a new genuine restart record.
const C17_SHIPPED_OUTGOING_57 = 'sha256:74826ef419bfa816647b3de156de3e24fb50327879e207c844c1e1a12b9c1253'

// Sprint 11, review S1: the bridge schema id does not depend on the save version. The P16 build (a5a66c27) and the P17
// build share the current64 identity, so a checkpoint the P16 build wrote carries Save49 slots under it, and the
// current-schema path refuses them as non-live. Projection 65 registers 64 prior: those slots lift to Save50 through the
// canonical chain, and a current-schema checkpoint carrying a non-live save is still refused by name.
const P16_BUILD_OUTGOING_64 = 'sha256:57f12ee28d21aa47c7514afa1c058105a10f10a9e76d400d664e97c23dc90272'
function loadOutcome(bytes: string, sessionId: string): { loaded: ReturnType<typeof loadBridgeRuntimeCheckpoint> } | { refused: string } {
  try {
    return { loaded: loadBridgeRuntimeCheckpoint(bytes, undefined, () => sessionId) }
  } catch (error) {
    return { refused: (error as Error).message }
  }
}
// The bytes the P16 build writes for a franchise-free state: the real P17 downgrade step is version-only until a franchise exists.
const p16BuildSaveJson = (state: Parameters<typeof shipped47Save.makeSave>[0]): string =>
  exportSave(shipped47Save.convertV50ToV49(shipped47Save.convertV51ToV50(shipped47Save.makeSave(state))))
const liftedSaveJson = (slot: string): string => exportSaveJson(shipped47Save.migrateToLive(shipped47Save.importSave(slot)).state)

describe('Sprint 11 S1 — P16-build current64 checkpoints with Save49 slots take the governed prior path', () => {
  it('accepts a current64 checkpoint with real Save49 slots and lifts each to the live save with fresh digests (refused as V49 at the parent)', () => {
    const current = createManagedBridgeState('s1-p16-current64-current')
    const saved = createManagedBridgeState('s1-p16-current64-saved')
    const currentSaveJson = p16BuildSaveJson(current)
    const savedSaveJson = p16BuildSaveJson(saved)
    for (const slot of [currentSaveJson, savedSaveJson]) expect(JSON.parse(slot)).toMatchObject({ saveVersion: 49 })
    const bytes = priorProtocol4Bytes({
      schemaId: P16_BUILD_OUTGOING_64,
      sessionId: 'p16-build-current64-session',
      stateRevision: 2,
      currentSaveJson,
      savedSaveJson,
      journal: [opaqueJournalEntry('p16-build-command', 'one'), opaqueJournalEntry('p16-build-save', 'two')],
    })
    const outcome = loadOutcome(bytes, 'fresh-after-p16-current64')
    expect(outcome).not.toHaveProperty('refused')
    if (!('loaded' in outcome)) return
    const { loaded } = outcome
    expect(SCHEMA_ID).not.toBe(P16_BUILD_OUTGOING_64)
    expect(SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.get(P16_BUILD_OUTGOING_64)).toBe('projection-v64')
    expect(loaded.migratedFromProtocolVersion).toBe(PROTOCOL_VERSION)
    expect(loaded.hydrated.checkpoint).toMatchObject({ schemaId: SCHEMA_ID, protocolVersion: PROTOCOL_VERSION,
      sessionId: 'fresh-after-p16-current64', stateRevision: 0, journal: [], journalDigest: sha256('[]') })
    expect(loaded.hydrated.journal).toEqual([])
    // Version-only lift: the state is the P16 bytes' own, the version is live and both digests are recomputed.
    expect(loaded.hydrated.currentSave).toEqual({ ...JSON.parse(currentSaveJson), saveVersion: LIVE_SAVE_VERSION })
    expect(loaded.hydrated.savedSave).toEqual({ ...JSON.parse(savedSaveJson), saveVersion: LIVE_SAVE_VERSION })
    expect(loaded.hydrated.checkpoint.currentSaveJson).toBe(liftedSaveJson(currentSaveJson))
    expect(loaded.hydrated.checkpoint.savedSaveJson).toBe(liftedSaveJson(savedSaveJson))
    expect(loaded.hydrated.checkpoint.currentStateDigest).toBe(sha256(loaded.hydrated.checkpoint.currentSaveJson))
    expect(loaded.hydrated.checkpoint.savedStateDigest).toBe(sha256(loaded.hydrated.checkpoint.savedSaveJson ?? ''))
    expect(loaded.hydrated.checkpoint.currentStateDigest).not.toBe(sha256(currentSaveJson))
    expect(loaded.hydrated.checkpoint.savedStateDigest).not.toBe(sha256(savedSaveJson))
    // The migrated checkpoint is current: it reopens without a second migration and re-encodes byte for byte.
    const encoded = encodeBridgeRuntimeCheckpoint(loaded.hydrated.checkpoint)
    const reopened = loadBridgeRuntimeCheckpoint(encoded, undefined, () => { throw new Error('current69 must not migrate again') })
    expect(reopened.migratedFromProtocolVersion).toBeNull()
    expect(encodeBridgeRuntimeCheckpoint(reopened.hydrated.checkpoint)).toBe(encoded)
  })

  it('accepts the genuine P16-build capture (a5a66c27 public save route) and lifts both Save49 slots to the live save', () => {
    // Pins measured from the actual capture at a5a66c27 (tools/capture64.ts; OUTGOING64-RECEIPT.json beside the fixture).
    const compressed = readFileSync(new URL('./fixtures/p16/genuine-projection64-runtime/outgoing64.checkpoint.json.gz', import.meta.url))
    expect(createHash('sha256').update(compressed).digest('hex')).toBe('495174bd6c33748948375b3fd3a800dce9f876e42a194fc8d8047a6ca0d4e440')
    const raw = gunzipSync(compressed).toString('utf8')
    expect(sha256(raw)).toBe('927b4d01caf5b186b6cdc7b3429dc5900d10aaf4888779ca4d57674b46039a5d')
    const original = JSON.parse(raw) as BridgeRuntimeCheckpointV1, before = canonicalJson(original)
    expect(original).toMatchObject({ schemaId: P16_BUILD_OUTGOING_64, protocolVersion: 4, stateRevision: 0,
      sessionId: 'p16-authentic-outgoing64-session' })
    expect(original.journal).toHaveLength(1)
    expect(original.journal[0]).toMatchObject({ route: 'save', commandId: 'outgoing64-real-save' })
    expect(JSON.parse(original.journal[0]!.responseJson)).toMatchObject({ accepted: true, schemaId: P16_BUILD_OUTGOING_64 })
    expect(original.savedSaveJson).not.toBeNull()
    for (const slot of [original.currentSaveJson, original.savedSaveJson!]) {
      expect(sha256(slot)).toBe('1965758c2f253842c348956bb95074479c99a7b3ae5077bdbb965ff5e4d56d75')
      expect(JSON.parse(slot)).toMatchObject({ saveVersion: 49, state: { market: { tick: 0 } } })
    }
    const outcome = loadOutcome(raw, 'fresh-session-projection-v64')
    expect(outcome).not.toHaveProperty('refused')
    if (!('loaded' in outcome)) return
    const { loaded } = outcome
    expect(loaded.migratedFromProtocolVersion).toBe(PROTOCOL_VERSION)
    expect(loaded.hydrated.checkpoint).toMatchObject({ schemaId: SCHEMA_ID, protocolVersion: PROTOCOL_VERSION,
      sessionId: 'fresh-session-projection-v64', stateRevision: 0, journal: [], journalDigest: sha256('[]') })
    expect(loaded.hydrated.checkpoint.currentSaveJson).toBe(liftedSaveJson(original.currentSaveJson))
    expect(loaded.hydrated.checkpoint.savedSaveJson).toBe(liftedSaveJson(original.savedSaveJson!))
    expect(loaded.hydrated.currentSave).toEqual({ ...JSON.parse(original.currentSaveJson), saveVersion: LIVE_SAVE_VERSION })
    expect(loaded.hydrated.savedSave).toEqual({ ...JSON.parse(original.savedSaveJson!), saveVersion: LIVE_SAVE_VERSION })
    expect(loaded.hydrated.checkpoint.currentStateDigest).toBe(sha256(loaded.hydrated.checkpoint.currentSaveJson))
    expect(loaded.hydrated.checkpoint.savedStateDigest).toBe(sha256(loaded.hydrated.checkpoint.savedSaveJson ?? ''))
    expect(loaded.hydrated.checkpoint.currentStateDigest).not.toBe(original.currentStateDigest)
    expect(canonicalJson(original)).toBe(before)
  })

  // Inherited limit, recorded rather than widened (review should-fix 3): the prior path refuses any migrated slot with an
  // open founding draft unless it is the R05/P12 native draft (runtime-checkpoint.ts nativeR05Draft). A P16-build checkpoint
  // saved mid-founding is therefore refused with the historical "cannot contain" message, and a P17-build 64 checkpoint
  // saved mid-founding, which loaded on the current path before projection 65, is refused the same way. The same bytes
  // under the running schema still load. Widening nativeR05Draft is out of this slice.
  it('refuses a mid-founding P16-build (Save49) or P17-build (Save50) current64 checkpoint on the prior path; the running schema still loads it', () => {
    const founding = BridgeSession.createRuntime().exportRuntimeCheckpoint()
    expect((JSON.parse(founding.currentSaveJson) as { state: { founding: unknown } }).state.founding).not.toBeNull()
    const p16SaveJson = exportSave(shipped47Save.convertV50ToV49(shipped47Save.convertV51ToV50(shipped47Save.migrateToLive(shipped47Save.importSave(founding.currentSaveJson)))))
    expect(JSON.parse(p16SaveJson)).toMatchObject({ saveVersion: 49 })
    // P18 (review should-fix 8): the P17 build wrote Save50; derive its slot through the live step as the P16 slot is.
    const p17SaveJson = exportSave(shipped47Save.convertV51ToV50(shipped47Save.migrateToLive(shipped47Save.importSave(founding.currentSaveJson))))
    expect(JSON.parse(p17SaveJson)).toMatchObject({ saveVersion: 50 })
    for (const [build, currentSaveJson] of [['p16', p16SaveJson], ['p17', p17SaveJson]] as const) {
      const bytes = priorProtocol4Bytes({ schemaId: P16_BUILD_OUTGOING_64, sessionId: `${build}-mid-founding-64`, stateRevision: 0,
        currentSaveJson, savedSaveJson: null, journal: [] })
      expect(() => loadBridgeRuntimeCheckpoint(bytes, undefined, () => `${build}-mid-founding-fresh`))
        .toThrow('checkpoint.currentSaveJson: previous protocol-4 production authority cannot contain an open founding draft')
    }
    const current = loadBridgeRuntimeCheckpoint(encodeBridgeRuntimeCheckpoint(founding), undefined, () => { throw new Error('a current checkpoint must not migrate') })
    expect(current.migratedFromProtocolVersion).toBeNull()
    expect(current.hydrated.checkpoint.currentSaveJson).toBe(founding.currentSaveJson)
  })

  it('still refuses a current-schema checkpoint that carries a non-live Save49 slot, by name, without the prior path', () => {
    const bytes = priorProtocol4Bytes({
      schemaId: SCHEMA_ID,
      sessionId: 'forged-current-save49-session',
      stateRevision: 0,
      currentSaveJson: p16BuildSaveJson(createManagedBridgeState('s1-forged-current-save49')),
      savedSaveJson: null,
      journal: [],
    })
    expect(() => loadBridgeRuntimeCheckpoint(bytes, undefined, () => { throw new Error('a current-schema checkpoint must not take the prior path') }))
      .toThrow(`checkpoint.currentSaveJson: must be a current V${String(LIVE_SAVE_VERSION)} save, received V49`)
  })
})

// Sprint 11 slice B: projection 66 registered the outgoing65 identity while Save50 was live, so its slots were live then.
// P18 Sprint 12: Save51 is live, so the same Save50 slots now lift version-only through migrateToLive on the governed
// prior path; the capture's own bytes and pins do not move.
const OUTGOING_65 = 'sha256:d57642ad971a0682ae587c8d9c73fdf8b251f28749dd156e53a5c8487b4e6df8'
describe('Sprint 11 slice B — the outgoing65 capture takes the governed prior path', () => {
  it('accepts the genuine projection-65 capture (2b1a5b4b public save route) and lifts both Save50 slots to Save51, version only', () => {
    // Pins measured from the actual capture at 2b1a5b4b (producer docs/engineering/audits/2026-10-22-codebase-review/
    // p16-sprint11/bridge-slice-b/tools/capture65.ts; OUTGOING65-RECEIPT.json beside the fixture).
    const compressed = readFileSync(new URL('./fixtures/bridge/genuine-projection65-runtime/outgoing65.checkpoint.json.gz', import.meta.url))
    expect(createHash('sha256').update(compressed).digest('hex')).toBe('71769a1eb690fd21d8294cc62569d730e6b549e54270edce4bc8405513207a84')
    const raw = gunzipSync(compressed).toString('utf8')
    expect(sha256(raw)).toBe('fcc07f9d61376abae825f79dadd5f12d4e38166a9d5490336a2a83d8eb2df382')
    const original = JSON.parse(raw) as BridgeRuntimeCheckpointV1, before = canonicalJson(original)
    expect(original).toMatchObject({ schemaId: OUTGOING_65, protocolVersion: 4, stateRevision: 0, sessionId: 'p17-authentic-outgoing65-session' })
    expect(original.journal).toHaveLength(1)
    expect(original.journal[0]).toMatchObject({ route: 'save', commandId: 'outgoing65-real-save' })
    expect(JSON.parse(original.journal[0]!.responseJson)).toMatchObject({ accepted: true, schemaId: OUTGOING_65 })
    expect(original.savedSaveJson).not.toBeNull()
    for (const slot of [original.currentSaveJson, original.savedSaveJson!]) {
      expect(sha256(slot)).toBe('d8510590b44432ea5e481ee955536604f61f8b837ae8c2ad60adb2395df222f4')
      // The genuine fixture's own bytes: P17 Save50 (it predates P18). Its pin is the fixture's and does not move.
      expect(JSON.parse(slot)).toMatchObject({ saveVersion: 50, state: { market: { tick: 0 } } })
    }
    const outcome = loadOutcome(raw, 'fresh-session-projection-v65')
    expect(outcome).not.toHaveProperty('refused')
    if (!('loaded' in outcome)) return
    const { loaded } = outcome
    expect(SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.get(OUTGOING_65)).toBe('projection-v65')
    expect(loaded.migratedFromProtocolVersion).toBe(PROTOCOL_VERSION)
    expect(loaded.hydrated.checkpoint).toMatchObject({ schemaId: SCHEMA_ID, protocolVersion: PROTOCOL_VERSION,
      sessionId: 'fresh-session-projection-v65', stateRevision: 0, journal: [], journalDigest: sha256('[]') })
    // Version-only lift: the state is the capture's own, the version is 51 and both digests are recomputed.
    expect(loaded.hydrated.currentSave).toEqual({ ...JSON.parse(original.currentSaveJson), saveVersion: 51 })
    expect(loaded.hydrated.savedSave).toEqual({ ...JSON.parse(original.savedSaveJson!), saveVersion: 51 })
    expect(loaded.hydrated.checkpoint.currentSaveJson).toBe(liftedSaveJson(original.currentSaveJson))
    expect(loaded.hydrated.checkpoint.savedSaveJson).toBe(liftedSaveJson(original.savedSaveJson!))
    expect(loaded.hydrated.checkpoint.currentStateDigest).toBe(sha256(loaded.hydrated.checkpoint.currentSaveJson))
    expect(loaded.hydrated.checkpoint.savedStateDigest).toBe(sha256(loaded.hydrated.checkpoint.savedSaveJson ?? ''))
    expect(loaded.hydrated.checkpoint.currentStateDigest).not.toBe(original.currentStateDigest)
    const encoded = encodeBridgeRuntimeCheckpoint(loaded.hydrated.checkpoint)
    const reopened = loadBridgeRuntimeCheckpoint(encoded, undefined, () => { throw new Error('current69 must not migrate again') })
    expect(reopened.migratedFromProtocolVersion).toBeNull()
    expect(canonicalJson(original)).toBe(before)
  })
})

// P18 Sprint 12: projection 67 registers the outgoing66 identity, the P17 technical checkpoint's (ecbc42c9) and the P18
// candidate's alike, because the bridge schema folds no save version. A checkpoint written under 66 carries Save50 slots;
// with Save51 live the current-schema path refuses them by name, and the governed prior path lifts each version-only.
const OUTGOING_66 = 'sha256:589380869e1329a8027b8339b88646761ce6d791376df5fd793e77ae9dd3b96a'
describe('P18 Sprint 12 — the outgoing66 capture takes the governed prior path', () => {
  it('accepts the genuine projection-66 capture (ecbc42c9 public save route) and lifts both Save50 slots to Save51, version only', () => {
    // Pins measured from the actual capture in an immutable snapshot of ecbc42c9 (producer docs/engineering/audits/
    // 2026-10-22-codebase-review/p18-sprint12/bridge-step/tools/capture66.ts; OUTGOING66-RECEIPT.json beside the fixture).
    const compressed = readFileSync(new URL('./fixtures/bridge/genuine-projection66-runtime/outgoing66.checkpoint.json.gz', import.meta.url))
    expect(createHash('sha256').update(compressed).digest('hex')).toBe('1249f8d58f8aa784b4540bcb1e6a4cbf58421054cb0858c7ee7d5d4affabb659')
    const raw = gunzipSync(compressed).toString('utf8')
    expect(sha256(raw)).toBe('19cb33dd891302ec0f8dcbe6515306c4ec163f441fc98e5fc2c46188592c1028')
    const original = JSON.parse(raw) as BridgeRuntimeCheckpointV1, before = canonicalJson(original)
    expect(original).toMatchObject({ schemaId: OUTGOING_66, protocolVersion: 4, stateRevision: 0, sessionId: 'p17-authentic-outgoing66-session' }) // the fixture's own value (the receipt brief said p18-…)
    expect(original.journal).toHaveLength(1)
    expect(original.journal[0]).toMatchObject({ route: 'save', commandId: 'outgoing66-real-save' })
    expect(JSON.parse(original.journal[0]!.responseJson)).toMatchObject({ accepted: true, schemaId: OUTGOING_66 })
    expect(original.savedSaveJson).not.toBeNull()
    for (const slot of [original.currentSaveJson, original.savedSaveJson!]) {
      expect(sha256(slot)).toBe('12daac5bf0277515773166e3ab42f7e2c8bbf34fff558afc02f5f15f4b7a69f9')
      expect(JSON.parse(slot)).toMatchObject({ saveVersion: 50, state: { market: { tick: 0 } } })
    }
    expect(SCHEMA_ID).not.toBe(OUTGOING_66)
    const outcome = loadOutcome(raw, 'fresh-session-projection-v66')
    expect(outcome).not.toHaveProperty('refused')
    if (!('loaded' in outcome)) return
    const { loaded } = outcome
    expect(SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.get(OUTGOING_66)).toBe('projection-v66')
    expect(loaded.migratedFromProtocolVersion).toBe(PROTOCOL_VERSION)
    expect(loaded.hydrated.checkpoint).toMatchObject({ schemaId: SCHEMA_ID, protocolVersion: PROTOCOL_VERSION,
      sessionId: 'fresh-session-projection-v66', stateRevision: 0, journal: [], journalDigest: sha256('[]') })
    expect(loaded.hydrated.journal).toEqual([])
    expect(loaded.hydrated.currentSave).toEqual({ ...JSON.parse(original.currentSaveJson), saveVersion: 51 })
    expect(loaded.hydrated.savedSave).toEqual({ ...JSON.parse(original.savedSaveJson!), saveVersion: 51 })
    expect(loaded.hydrated.checkpoint.currentSaveJson).toBe(liftedSaveJson(original.currentSaveJson))
    expect(loaded.hydrated.checkpoint.savedSaveJson).toBe(liftedSaveJson(original.savedSaveJson!))
    expect(loaded.hydrated.checkpoint.currentStateDigest).toBe(sha256(loaded.hydrated.checkpoint.currentSaveJson))
    expect(loaded.hydrated.checkpoint.savedStateDigest).toBe(sha256(loaded.hydrated.checkpoint.savedSaveJson ?? ''))
    expect(loaded.hydrated.checkpoint.currentStateDigest).not.toBe(original.currentStateDigest)
    const encoded = encodeBridgeRuntimeCheckpoint(loaded.hydrated.checkpoint)
    const reopened = loadBridgeRuntimeCheckpoint(encoded, undefined, () => { throw new Error('current69 must not migrate again') })
    expect(reopened.migratedFromProtocolVersion).toBeNull()
    expect(encodeBridgeRuntimeCheckpoint(reopened.hydrated.checkpoint)).toBe(encoded)
    expect(canonicalJson(original)).toBe(before)
  })

  it('still refuses a current-schema checkpoint that carries a non-live Save50 slot, by name, without the prior path', () => {
    const save50Json = exportSave(shipped47Save.convertV51ToV50(shipped47Save.makeSave(createManagedBridgeState('p18-forged-current-save50'))))
    expect(JSON.parse(save50Json)).toMatchObject({ saveVersion: 50 })
    const bytes = priorProtocol4Bytes({ schemaId: SCHEMA_ID, sessionId: 'forged-current-save50-session', stateRevision: 0,
      currentSaveJson: save50Json, savedSaveJson: null, journal: [] })
    expect(() => loadBridgeRuntimeCheckpoint(bytes, undefined, () => { throw new Error('a current-schema checkpoint must not take the prior path') }))
      .toThrow(`checkpoint.currentSaveJson: must be a current V${String(LIVE_SAVE_VERSION)} save, received V50`)
  })
})

// P18 Sprint 13 slice B: projection 68 registers the outgoing67 identity, the Sprint 12 checkpoint's (31fdb366) and the
// slice A candidate's (d174d667) alike. Save51 stays live, so the governed prior path is identity on both slots.
const OUTGOING_67 = 'sha256:8bd45eec049c6105ed2efee3899cfbb2a440c1b40f536a899b332ffbde3003f0'
describe('P18 Sprint 13 slice B — the outgoing67 capture takes the governed prior path', () => {
  it('accepts the genuine projection-67 capture (31fdb366 public save route) and keeps both live Save51 slots byte for byte', () => {
    // Pins measured from the actual capture in an immutable snapshot of 31fdb366 (producer docs/engineering/audits/
    // 2026-10-22-codebase-review/p18-sprint13/bridge-step/tools/capture67.ts; OUTGOING67-RECEIPT.json beside the fixture).
    const compressed = readFileSync(new URL('./fixtures/bridge/genuine-projection67-runtime/outgoing67.checkpoint.json.gz', import.meta.url))
    expect(compressed).toHaveLength(164463)
    expect(createHash('sha256').update(compressed).digest('hex')).toBe('b8b013d1ec5918477546e9df70bffed99bc964da9867e12534af63f7c5a6bc34')
    const raw = gunzipSync(compressed).toString('utf8')
    expect(sha256(raw)).toBe('f96bd3c96101fad5eaceba2741e5076683eb49aafec54e1f080458ebbe63e565')
    const original = JSON.parse(raw) as BridgeRuntimeCheckpointV1, before = canonicalJson(original)
    expect(original).toMatchObject({ schemaId: OUTGOING_67, protocolVersion: 4, stateRevision: 0, sessionId: 'p17-authentic-outgoing67-session' }) // the fixture's own value
    expect(original.journal).toHaveLength(1)
    expect(original.journal[0]).toMatchObject({ route: 'save', commandId: 'outgoing67-real-save' })
    expect(JSON.parse(original.journal[0]!.responseJson)).toMatchObject({ accepted: true, schemaId: OUTGOING_67 })
    expect(original.savedSaveJson).not.toBeNull()
    for (const slot of [original.currentSaveJson, original.savedSaveJson!]) {
      expect(sha256(slot)).toBe('dddb4f8d1bba53e3839412450bbb509442fc006fcbb3b7869775fd0a3e321d87')
      expect(JSON.parse(slot)).toMatchObject({ saveVersion: LIVE_SAVE_VERSION, state: { market: { tick: 0 } } })
    }
    expect(LIVE_SAVE_VERSION).toBe(51)
    expect(SCHEMA_ID).not.toBe(OUTGOING_67)
    const outcome = loadOutcome(raw, 'fresh-session-projection-v67')
    expect(outcome).not.toHaveProperty('refused')
    if (!('loaded' in outcome)) return
    const { loaded } = outcome
    expect(SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.get(OUTGOING_67)).toBe('projection-v67')
    expect(loaded.migratedFromProtocolVersion).toBe(PROTOCOL_VERSION)
    expect(loaded.hydrated.checkpoint).toMatchObject({ schemaId: SCHEMA_ID, protocolVersion: PROTOCOL_VERSION,
      sessionId: 'fresh-session-projection-v67', stateRevision: 0, journal: [], journalDigest: sha256('[]') })
    expect(loaded.hydrated.journal).toEqual([])
    // Already live: the canonical chain is identity, so both slots and both digests are the capture's own.
    expect(loaded.hydrated.checkpoint.currentSaveJson).toBe(original.currentSaveJson)
    expect(loaded.hydrated.checkpoint.savedSaveJson).toBe(original.savedSaveJson)
    expect(loaded.hydrated.checkpoint.currentStateDigest).toBe(original.currentStateDigest)
    expect(loaded.hydrated.checkpoint.savedStateDigest).toBe(original.savedStateDigest)
    const encoded = encodeBridgeRuntimeCheckpoint(loaded.hydrated.checkpoint)
    const reopened = loadBridgeRuntimeCheckpoint(encoded, undefined, () => { throw new Error('current69 must not migrate again') })
    expect(reopened.migratedFromProtocolVersion).toBeNull()
    expect(encodeBridgeRuntimeCheckpoint(reopened.hydrated.checkpoint)).toBe(encoded)
    expect(canonicalJson(original)).toBe(before)
  })
})

// Projection69 (playtest-response slice, Owner decision 7c): the television cancellation cause gains the tick's automatic
// `rights` and `participant` cancellations on authority loss (contract §4, §7). Protocol 4 and Save51 unchanged, so the
// prior lift is identity. Projection 69 registers the outgoing68 identity, the immutable snapshot b3c179b0's
// (tag p18-sprint16-playtest-candidate-r2-20261028).
const OUTGOING_68 = 'sha256:b91efc9c632b2503a0f5ca0f33a243164e97775b2c13f566746ba004d7835851'
describe('Projection69 playtest-response slice — the outgoing68 capture takes the governed prior path', () => {
  it('accepts the genuine projection-68 capture (b3c179b0 public save route) and keeps both live Save51 slots byte for byte', () => {
    // Pins measured from the actual capture in an immutable snapshot of b3c179b0 (producer docs/engineering/audits/
    // 2026-10-22-codebase-review/playtest-response/bridge-step/tools/capture68.ts in the records repository;
    // OUTGOING68-RECEIPT.json beside the fixture).
    const compressed = readFileSync(new URL('./fixtures/bridge/genuine-projection68-runtime/outgoing68.checkpoint.json.gz', import.meta.url))
    expect(compressed).toHaveLength(164277)
    expect(createHash('sha256').update(compressed).digest('hex')).toBe('401e54b96c85e15e16f70d5b3e45c82812c0dd40b98f763632ce265316b55fae')
    const raw = gunzipSync(compressed).toString('utf8')
    expect(sha256(raw)).toBe('df0ada1aba7c726cfeb6a48632b5bb4f4696c97042116cb642ea93641078c172')
    const original = JSON.parse(raw) as BridgeRuntimeCheckpointV1, before = canonicalJson(original)
    expect(original).toMatchObject({ schemaId: OUTGOING_68, protocolVersion: 4, stateRevision: 0, sessionId: 'p18-authentic-outgoing68-session' }) // the fixture's own value
    expect(original.journal).toHaveLength(1)
    expect(original.journal[0]).toMatchObject({ route: 'save', commandId: 'outgoing68-real-save' })
    expect(JSON.parse(original.journal[0]!.responseJson)).toMatchObject({ accepted: true, schemaId: OUTGOING_68 })
    expect(original.savedSaveJson).not.toBeNull()
    for (const slot of [original.currentSaveJson, original.savedSaveJson!]) {
      expect(sha256(slot)).toBe('eba432b4a7e98d512bd24c104e6c2ef7ed1e4db9f2433828b90dd9dbc115476b')
      expect(JSON.parse(slot)).toMatchObject({ saveVersion: LIVE_SAVE_VERSION, state: { market: { tick: 0 } } })
    }
    expect(LIVE_SAVE_VERSION).toBe(51)
    expect(SCHEMA_ID).not.toBe(OUTGOING_68)
    const outcome = loadOutcome(raw, 'fresh-session-projection-v68')
    expect(outcome).not.toHaveProperty('refused')
    if (!('loaded' in outcome)) return
    const { loaded } = outcome
    expect(SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.get(OUTGOING_68)).toBe('projection-v68')
    expect(loaded.migratedFromProtocolVersion).toBe(PROTOCOL_VERSION)
    expect(loaded.hydrated.checkpoint).toMatchObject({ schemaId: SCHEMA_ID, protocolVersion: PROTOCOL_VERSION,
      sessionId: 'fresh-session-projection-v68', stateRevision: 0, journal: [], journalDigest: sha256('[]') })
    expect(loaded.hydrated.journal).toEqual([])
    // Already live: the canonical chain is identity, so both slots and both digests are the capture's own.
    expect(loaded.hydrated.checkpoint.currentSaveJson).toBe(original.currentSaveJson)
    expect(loaded.hydrated.checkpoint.savedSaveJson).toBe(original.savedSaveJson)
    expect(loaded.hydrated.checkpoint.currentStateDigest).toBe(original.currentStateDigest)
    expect(loaded.hydrated.checkpoint.savedStateDigest).toBe(original.savedStateDigest)
    const encoded = encodeBridgeRuntimeCheckpoint(loaded.hydrated.checkpoint)
    const reopened = loadBridgeRuntimeCheckpoint(encoded, undefined, () => { throw new Error('current69 must not migrate again') })
    expect(reopened.migratedFromProtocolVersion).toBeNull()
    expect(encodeBridgeRuntimeCheckpoint(reopened.hydrated.checkpoint)).toBe(encoded)
    expect(canonicalJson(original)).toBe(before)
  })
})

// Projection70 (ASTRA Sprint 20, Owner decision E): the intent option gains `confirmation` (none | required) so a client can
// ask twice before a destructive command. Protocol 4 and Save51 unchanged, so the prior lift is identity. Projection 70
// registers the outgoing69 identity, the immutable snapshot edb1cee4's (tag p18-sprint19-checkpoint-20261029).
const OUTGOING_69 = 'sha256:6cdb8065eedbfe81d794f6e0a17db71570729ac5701f688ea033b2175bfe4a5a'
describe('Projection70 ASTRA Sprint 20 — the outgoing69 capture takes the governed prior path', () => {
  it('accepts the genuine projection-69 capture (edb1cee4 public save route) and keeps both live Save51 slots byte for byte', () => {
    // Pins measured from the actual capture in an immutable snapshot of edb1cee4 (producer docs/engineering/audits/
    // 2026-10-22-codebase-review/astra-sprints-17-21/sprint20/bridge-step/tools/capture69.ts in the records repository;
    // OUTGOING69-RECEIPT.json beside the fixture).
    const compressed = readFileSync(new URL('./fixtures/bridge/genuine-projection69-runtime/outgoing69.checkpoint.json.gz', import.meta.url))
    expect(compressed).toHaveLength(164481)
    expect(createHash('sha256').update(compressed).digest('hex')).toBe('7ab5393e9c05930be7c035ae68837239fb24d37853402f3ff6bc3af87d3fa737')
    const raw = gunzipSync(compressed).toString('utf8')
    expect(sha256(raw)).toBe('1f0db0b14bc79415738ac31a73777e24965cfe7dbae9fed74f57ad421f1fee2e')
    const original = JSON.parse(raw) as BridgeRuntimeCheckpointV1, before = canonicalJson(original)
    expect(original).toMatchObject({ schemaId: OUTGOING_69, protocolVersion: 4, stateRevision: 0, sessionId: 'p18-authentic-outgoing69-session' }) // the fixture's own value
    expect(original.journal).toHaveLength(1)
    expect(original.journal[0]).toMatchObject({ route: 'save', commandId: 'outgoing69-real-save' })
    expect(JSON.parse(original.journal[0]!.responseJson)).toMatchObject({ accepted: true, schemaId: OUTGOING_69 })
    expect(original.savedSaveJson).not.toBeNull()
    for (const slot of [original.currentSaveJson, original.savedSaveJson!]) {
      expect(sha256(slot)).toBe('efa3bdf75e3bb1fb64a05c090e0ca064767eff4d44778ae41e8abb4935cef1b9')
      expect(JSON.parse(slot)).toMatchObject({ saveVersion: LIVE_SAVE_VERSION, state: { market: { tick: 0 } } })
    }
    expect(LIVE_SAVE_VERSION).toBe(51)
    expect(SCHEMA_ID).not.toBe(OUTGOING_69)
    const outcome = loadOutcome(raw, 'fresh-session-projection-v69')
    expect(outcome).not.toHaveProperty('refused')
    if (!('loaded' in outcome)) return
    const { loaded } = outcome
    expect(SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.get(OUTGOING_69)).toBe('projection-v69')
    expect(loaded.migratedFromProtocolVersion).toBe(PROTOCOL_VERSION)
    expect(loaded.hydrated.checkpoint).toMatchObject({ schemaId: SCHEMA_ID, protocolVersion: PROTOCOL_VERSION,
      sessionId: 'fresh-session-projection-v69', stateRevision: 0, journal: [], journalDigest: sha256('[]') })
    expect(loaded.hydrated.journal).toEqual([])
    // Already live: the canonical chain is identity, so both slots and both digests are the capture's own.
    expect(loaded.hydrated.checkpoint.currentSaveJson).toBe(original.currentSaveJson)
    expect(loaded.hydrated.checkpoint.savedSaveJson).toBe(original.savedSaveJson)
    expect(loaded.hydrated.checkpoint.currentStateDigest).toBe(original.currentStateDigest)
    expect(loaded.hydrated.checkpoint.savedStateDigest).toBe(original.savedStateDigest)
    const encoded = encodeBridgeRuntimeCheckpoint(loaded.hydrated.checkpoint)
    const reopened = loadBridgeRuntimeCheckpoint(encoded, undefined, () => { throw new Error('current70 must not migrate again') })
    expect(reopened.migratedFromProtocolVersion).toBeNull()
    expect(encodeBridgeRuntimeCheckpoint(reopened.hydrated.checkpoint)).toBe(encoded)
    expect(canonicalJson(original)).toBe(before)
  })
})

// Projection71 (ASTRA Sprint 27): the Rights desk and the estates join the wire (the quoteEstateBid and quoteRightsOffer
// families, the rights and estates Industry views, five intent kinds). Protocol 4 and Save51 unchanged, so the prior lift is
// identity. Projection 71 registers the outgoing70 identity, the immutable snapshot 6ddeeb00's (tag p18-sprint26-candidate-20261030).
const OUTGOING_70 = 'sha256:aaafd0bdf597d3538acc5cb77568dd38de43dd50c7f052767ee40bb8e16ea448'
describe('Projection71 ASTRA Sprint 27 — the outgoing70 capture takes the governed prior path', () => {
  it('accepts the genuine projection-70 capture (6ddeeb00 public save route) and keeps both live Save51 slots byte for byte', () => {
    // Pins read from OUTGOING70-RECEIPT.json, written by the actual capture on a detached sparse snapshot of 6ddeeb00 (producer
    // docs/engineering/audits/2026-10-22-codebase-review/astra-sprints-22-26/sprint27/bridge-step/tools/capture70.ts in the
    // records repository; the receipt sits beside the fixture).
    const compressed = readFileSync(new URL('./fixtures/bridge/genuine-projection70-runtime/outgoing70.checkpoint.json.gz', import.meta.url))
    expect(compressed).toHaveLength(164280)
    expect(createHash('sha256').update(compressed).digest('hex')).toBe('9c9515810d64345c9ff686cd44d6c3252cb7a81371187e11c8ba17cbcdeb23cc')
    const raw = gunzipSync(compressed).toString('utf8')
    expect(sha256(raw)).toBe('02d30698b0c99f2a3f28750d062c53615bbae937d4eaa6d966aba9da61601dc2')
    const original = JSON.parse(raw) as BridgeRuntimeCheckpointV1, before = canonicalJson(original)
    expect(original).toMatchObject({ schemaId: OUTGOING_70, protocolVersion: 4, stateRevision: 0, sessionId: 'p18-authentic-outgoing70-session' }) // the fixture's own value
    expect(original.journal).toHaveLength(1)
    expect(original.journal[0]).toMatchObject({ route: 'save', commandId: 'outgoing70-real-save' })
    expect(JSON.parse(original.journal[0]!.responseJson)).toMatchObject({ accepted: true, schemaId: OUTGOING_70 })
    expect(original.savedSaveJson).not.toBeNull()
    for (const slot of [original.currentSaveJson, original.savedSaveJson!]) {
      expect(sha256(slot)).toBe('f000ae000ccaf011e917906a242d6693f2c7da854344ebb26b3bd86692dfe2f3')
      expect(JSON.parse(slot)).toMatchObject({ saveVersion: LIVE_SAVE_VERSION, state: { market: { tick: 0 } } })
    }
    expect(LIVE_SAVE_VERSION).toBe(51)
    expect(SCHEMA_ID).not.toBe(OUTGOING_70)
    const outcome = loadOutcome(raw, 'fresh-session-projection-v70')
    expect(outcome).not.toHaveProperty('refused')
    if (!('loaded' in outcome)) return
    const { loaded } = outcome
    expect(SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.get(OUTGOING_70)).toBe('projection-v70')
    expect(loaded.migratedFromProtocolVersion).toBe(PROTOCOL_VERSION)
    expect(loaded.hydrated.checkpoint).toMatchObject({ schemaId: SCHEMA_ID, protocolVersion: PROTOCOL_VERSION,
      sessionId: 'fresh-session-projection-v70', stateRevision: 0, journal: [], journalDigest: sha256('[]') })
    expect(loaded.hydrated.journal).toEqual([])
    // Already live: the canonical chain is identity, so both slots and both digests are the capture's own.
    expect(loaded.hydrated.checkpoint.currentSaveJson).toBe(original.currentSaveJson)
    expect(loaded.hydrated.checkpoint.savedSaveJson).toBe(original.savedSaveJson)
    expect(loaded.hydrated.checkpoint.currentStateDigest).toBe(original.currentStateDigest)
    expect(loaded.hydrated.checkpoint.savedStateDigest).toBe(original.savedStateDigest)
    const encoded = encodeBridgeRuntimeCheckpoint(loaded.hydrated.checkpoint)
    const reopened = loadBridgeRuntimeCheckpoint(encoded, undefined, () => { throw new Error('current71 must not migrate again') })
    expect(reopened.migratedFromProtocolVersion).toBeNull()
    expect(encodeBridgeRuntimeCheckpoint(reopened.hydrated.checkpoint)).toBe(encoded)
    expect(canonicalJson(original)).toBe(before)
  })
})

describe('M5.1 projection 72', () => {
  it('opens the actual projection-71 public save in a fresh session, preserving each Save51 slot and retiring the old journal', () => {
    const schema71 = 'sha256:3ce933d743ecbcdd15f4eec9c6d243599957393ce3e8aab90875303923a14441'
    const compressed = readFileSync(new URL('./fixtures/bridge/genuine-projection71-runtime/outgoing71.checkpoint.json.gz', import.meta.url))
    expect(createHash('sha256').update(compressed).digest('hex')).toBe('6fefea516331d3520ee32db48c8b62bd3e2a891d9672ba122a34c1ba60deaf6e')
    const raw = gunzipSync(compressed).toString('utf8')
    expect(sha256(raw)).toBe('22cf99152c2c8bd4d4f46515f15ac3a67ed81cca01d70639998a29e144dcfb65')
    const original = JSON.parse(raw) as BridgeRuntimeCheckpointV1
    expect(original).toMatchObject({ schemaId: schema71, protocolVersion: 4, sessionId: 'p18-authentic-outgoing71-session' })
    expect(original.journal).toHaveLength(1)
    expect(original.journal[0]).toMatchObject({ route: 'save', commandId: 'outgoing71-real-save' })
    expect(JSON.parse(original.journal[0]!.responseJson)).toMatchObject({ accepted: true, schemaId: schema71 })
    for (const slot of [original.currentSaveJson, original.savedSaveJson!]) {
      expect(sha256(slot)).toBe('abc4e308f3a8ba18ddc45e3b874d77c65ee147efea65bd283714e4656dbfb2ce')
      expect(JSON.parse(slot)).toMatchObject({ saveVersion: 51, state: { market: { tick: 0 } } })
    }

    expect(SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.get(schema71)).toBe('projection-v71')
    const loaded = loadBridgeRuntimeCheckpoint(raw, undefined, () => 'm51-reopened')
    expect(loaded.migratedFromProtocolVersion).toBe(4)
    const migrated = loaded.hydrated.checkpoint
    expect(migrated).toMatchObject({
      protocolVersion: 4, schemaId: SCHEMA_ID, sessionId: 'm51-reopened', stateRevision: 0, journal: [], journalDigest: sha256('[]'),
      currentSaveJson: original.currentSaveJson, savedSaveJson: original.savedSaveJson,
      currentStateDigest: original.currentStateDigest, savedStateDigest: original.savedStateDigest,
    })
    const encoded = encodeBridgeRuntimeCheckpoint(migrated)
    const reopened = loadBridgeRuntimeCheckpoint(encoded, undefined, () => { throw new Error('a current checkpoint must use its recorded session') })
    expect(reopened.migratedFromProtocolVersion).toBeNull()
    expect(encodeBridgeRuntimeCheckpoint(reopened.hydrated.checkpoint)).toBe(encoded)
    const restored = BridgeSession.fromRuntimeCheckpoint(reopened.hydrated)
    expect(restored.runtimeJournalSize).toBe(0)
    expect(restored.exportRuntimeCheckpoint().currentStateDigest).toBe(original.currentStateDigest)
  })
})

describe('C17 shipped projection57 carry-forward', () => {
  it('registers the actual shipped projection57 identity, independently of map iteration', () => {
    expect(SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.get(C17_SHIPPED_OUTGOING_57)).toBe('projection-v57')
    expect(C17_SHIPPED_OUTGOING_57).not.toBe(SCHEMA_ID)
  })

  it('independently migrates two admitted Save47 slots under actual shipped57 and discards opaque prior journal', () => {
    // Reuse retained actual Save45 captures and PUBLIC lawful migration. No Save48
    // projection, header retag, cash edit or manufactured receipt enters these slots.
    const current45 = accepted45('research').old
    const saved45 = accepted45('baseline265').old
    expect(current45.state.market.tick).toBe(267)
    expect(saved45.state.market.tick).toBe(265)
    const original45 = [shipped47Save.stableStringify(current45), shipped47Save.stableStringify(saved45)]
    const current47 = shipped47Save.migrateToV47(current45)
    const saved47 = shipped47Save.migrateToV47(saved45)
    expect(shipped47Save.stableStringify(current45)).toBe(original45[0])
    expect(shipped47Save.stableStringify(saved45)).toBe(original45[1])
    expect(current47.saveVersion).toBe(47)
    expect(saved47.saveVersion).toBe(47)
    const before47 = [shipped47Save.stableStringify(current47), shipped47Save.stableStringify(saved47)]
    expect(shipped47Save.validateSaveV47(current47)).toBe(current47)
    expect(shipped47Save.validateSaveV47(saved47)).toBe(saved47)
    expect(shipped47Save.stableStringify(current47)).toBe(before47[0])
    expect(shipped47Save.stableStringify(saved47)).toBe(before47[1])
    const currentSaveJson = shipped47Save.exportSave(current47)
    const savedSaveJson = shipped47Save.exportSave(saved47)
    expect(currentSaveJson).not.toBe(savedSaveJson)
    const expectedCurrent = shipped47Save.migrateToLive(shipped47Save.importSave(currentSaveJson))
    const expectedSaved = shipped47Save.migrateToLive(shipped47Save.importSave(savedSaveJson))
    const priorBytes = priorProtocol4Bytes({
      schemaId: C17_SHIPPED_OUTGOING_57,
      sessionId: 'constructed-shipped57-session',
      stateRevision: 17,
      currentSaveJson,
      savedSaveJson,
      journal: [opaqueJournalEntry('constructed-shipped57-command', 'actual57-opaque-unit-control')],
    })
    const loaded = loadBridgeRuntimeCheckpoint(priorBytes, undefined, () => 'fresh-shipped57-unit-session')
    expect(loaded.migratedFromProtocolVersion).toBe(PROTOCOL_VERSION)
    expect(loaded.hydrated.checkpoint).toMatchObject({
      schemaId: SCHEMA_ID, protocolVersion: PROTOCOL_VERSION,
      sessionId: 'fresh-shipped57-unit-session', stateRevision: 0, journal: [],
    })
    expect(loaded.hydrated.journal).toEqual([])
    // Whole envelopes, not a clock-only or current-slot copied-to-saved check.
    expect(loaded.hydrated.currentSave).toEqual(expectedCurrent)
    expect(loaded.hydrated.savedSave).toEqual(expectedSaved)
    expect(loaded.hydrated.currentSave.saveVersion).toBe(LIVE_SAVE_VERSION)
    expect(loaded.hydrated.savedSave?.saveVersion).toBe(LIVE_SAVE_VERSION)
    expect(loaded.hydrated.currentSave.state.market.tick).toBe(267)
    expect(loaded.hydrated.savedSave?.state.market.tick).toBe(265)
    expect(loaded.hydrated.checkpoint.currentStateDigest).toBe(sha256(loaded.hydrated.checkpoint.currentSaveJson))
    expect(loaded.hydrated.checkpoint.savedStateDigest).toBe(sha256(loaded.hydrated.checkpoint.savedSaveJson!))
    const encoded = encodeBridgeRuntimeCheckpoint(loaded.hydrated.checkpoint)
    const reloaded = loadBridgeRuntimeCheckpoint(encoded)
    expect(reloaded.migratedFromProtocolVersion).toBeNull()
    expect(reloaded.hydrated.checkpoint).toEqual(loaded.hydrated.checkpoint)
    expect(encodeBridgeRuntimeCheckpoint(reloaded.hydrated.checkpoint)).toBe(encoded)
    expect(shipped47Save.stableStringify(current47)).toBe(before47[0])
    expect(shipped47Save.stableStringify(saved47)).toBe(before47[1])
  })
})

describe('M7 projection 73', () => {
  it('opens the actual projection-72 public save in a fresh session, preserving each Save51 slot and retiring the old journal', () => {
    const schema72 = 'sha256:0b12594dfa16eb25f247bcc26661ab67d3c6d5c689782895be7db6a5ce26201a'
    const compressed = readFileSync(new URL('./fixtures/bridge/genuine-projection72-runtime/outgoing72.checkpoint.json.gz', import.meta.url))
    expect(createHash('sha256').update(compressed).digest('hex')).toBe('6249cc1eb76d7f03b99333708243d09834f3061e2c22f6e4b8d35e4274833491')
    const raw = gunzipSync(compressed).toString('utf8')
    expect(sha256(raw)).toBe('93d07146d7e3b9e5db13b30733a603651f56e9b0387b3e72d6b605df1012dfe2')
    const original = JSON.parse(raw) as BridgeRuntimeCheckpointV1
    expect(original).toMatchObject({ schemaId: schema72, protocolVersion: 4, sessionId: 'p18-authentic-outgoing72-session' })
    expect(original.journal).toHaveLength(1)
    expect(original.journal[0]).toMatchObject({ route: 'save', commandId: 'outgoing72-real-save' })
    expect(JSON.parse(original.journal[0]!.responseJson)).toMatchObject({ accepted: true, schemaId: schema72 })
    for (const slot of [original.currentSaveJson, original.savedSaveJson!]) {
      expect(sha256(slot)).toBe('df448723e5a7cb5818426e8122c2ef1979434fcdacfe0c2c505c2b9910721a57')
      expect(JSON.parse(slot)).toMatchObject({ saveVersion: 51, state: { market: { tick: 0 } } })
    }

    expect(SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.get(schema72)).toBe('projection-v72')
    const loaded = loadBridgeRuntimeCheckpoint(raw, undefined, () => 'm7-reopened')
    expect(loaded.migratedFromProtocolVersion).toBe(4)
    const migrated = loaded.hydrated.checkpoint
    expect(migrated).toMatchObject({
      protocolVersion: 4, schemaId: SCHEMA_ID, sessionId: 'm7-reopened', stateRevision: 0, journal: [], journalDigest: sha256('[]'),
      currentSaveJson: original.currentSaveJson, savedSaveJson: original.savedSaveJson,
      currentStateDigest: original.currentStateDigest, savedStateDigest: original.savedStateDigest,
    })
    const encoded = encodeBridgeRuntimeCheckpoint(migrated)
    const reopened = loadBridgeRuntimeCheckpoint(encoded, undefined, () => { throw new Error('a current checkpoint must use its recorded session') })
    expect(reopened.migratedFromProtocolVersion).toBeNull()
    expect(encodeBridgeRuntimeCheckpoint(reopened.hydrated.checkpoint)).toBe(encoded)
    const restored = BridgeSession.fromRuntimeCheckpoint(reopened.hydrated)
    expect(restored.runtimeJournalSize).toBe(0)
    expect(restored.exportRuntimeCheckpoint().currentStateDigest).toBe(original.currentStateDigest)
  })
})

describe('M8 projection 74', () => {
  it('opens the actual projection-73 public save in a fresh session, preserving each Save51 slot and retiring the old journal', () => {
    const schema73 = 'sha256:33b1ddb1df8b5666ed8818815c51eb04eb4ab6f82b7167cb8ec175c625249e4b'
    const compressed = readFileSync(new URL('./fixtures/bridge/genuine-projection73-runtime/outgoing73.checkpoint.json.gz', import.meta.url))
    expect(createHash('sha256').update(compressed).digest('hex')).toBe('e6615af299eb1f06a3264afb0b29915f8397b38723458820ad46029b0222b68c')
    const raw = gunzipSync(compressed).toString('utf8')
    expect(sha256(raw)).toBe('0f70e831aa41b88f871828ee6a07dae30802922352ce064c86d58a966c051b5f')
    const original = JSON.parse(raw) as BridgeRuntimeCheckpointV1
    expect(original).toMatchObject({ schemaId: schema73, protocolVersion: 4, sessionId: 'p18-authentic-outgoing73-session' })
    expect(original.journal).toHaveLength(1)
    expect(original.journal[0]).toMatchObject({ route: 'save', commandId: 'outgoing73-real-save' })
    expect(JSON.parse(original.journal[0]!.responseJson)).toMatchObject({ accepted: true, schemaId: schema73 })
    for (const slot of [original.currentSaveJson, original.savedSaveJson!]) {
      expect(sha256(slot)).toBe('5b1902b5566ce4c32e9b47868817891c0391a012a56eb9aebeff2e8e6ce88415')
      expect(JSON.parse(slot)).toMatchObject({ saveVersion: 51, state: { market: { tick: 0 } } })
    }

    expect(SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.get(schema73)).toBe('projection-v73')
    const loaded = loadBridgeRuntimeCheckpoint(raw, undefined, () => 'm8-reopened')
    expect(loaded.migratedFromProtocolVersion).toBe(4)
    const migrated = loaded.hydrated.checkpoint
    expect(migrated).toMatchObject({
      protocolVersion: 4, schemaId: SCHEMA_ID, sessionId: 'm8-reopened', stateRevision: 0, journal: [], journalDigest: sha256('[]'),
      currentSaveJson: original.currentSaveJson, savedSaveJson: original.savedSaveJson,
      currentStateDigest: original.currentStateDigest, savedStateDigest: original.savedStateDigest,
    })
    const encoded = encodeBridgeRuntimeCheckpoint(migrated)
    const reopened = loadBridgeRuntimeCheckpoint(encoded, undefined, () => { throw new Error('a current checkpoint must use its recorded session') })
    expect(reopened.migratedFromProtocolVersion).toBeNull()
    expect(encodeBridgeRuntimeCheckpoint(reopened.hydrated.checkpoint)).toBe(encoded)
    const restored = BridgeSession.fromRuntimeCheckpoint(reopened.hydrated)
    expect(restored.runtimeJournalSize).toBe(0)
    expect(restored.exportRuntimeCheckpoint().currentStateDigest).toBe(original.currentStateDigest)
  })
})

it('recovers a genuine projection-74 campaign with distinct saved and working weeks', () => {
  // Produced by the 88f51b55d M8 runtime using its public Save and Advance Week commands.
  const fixture = readFileSync(new URL('./fixtures/bridge/genuine-projection74-runtime/outgoing74.checkpoint.json.gz', import.meta.url))
  expect(createHash('sha256').update(fixture).digest('hex')).toBe('074c33c7ab8e1fa19a995a9f646ae33085705cf0be1a1b40c411480774a458d8')
  const raw = gunzipSync(fixture).toString('utf8')
  const original = JSON.parse(raw) as BridgeRuntimeCheckpointV1
  expect(original.journal).toHaveLength(2)
  const recovered = loadBridgeRuntimeCheckpoint(raw, undefined, () => 'roster-recovery')
  expect(recovered.migratedFromProtocolVersion).toBe(4)
  expect(recovered.hydrated.checkpoint).toMatchObject({
    sessionId: 'roster-recovery', schemaId: SCHEMA_ID, journal: [], currentSaveJson: original.currentSaveJson,
    savedSaveJson: original.savedSaveJson, currentStateDigest: original.currentStateDigest, savedStateDigest: original.savedStateDigest,
  })
  expect(recovered.hydrated.currentSave.state.market.tick).toBe(12)
  expect(recovered.hydrated.savedSave!.state.market.tick).toBe(11)
  const reopened = BridgeSession.fromRuntimeCheckpoint(recovered.hydrated)
  const projected = reopened.snapshot()
  expect(projected.snapshot.talent.talent.profiles.find(row => row.profession === 'actor')!.scouting.attributes).toHaveLength(6)
  const advance = projected.availableIntents.find(intent => intent.kind === 'advanceWeek')!
  const receipt = reopened.command({ type: 'submitIntent', schemaId: SCHEMA_ID, protocolVersion: PROTOCOL_VERSION,
    sessionId: reopened.sessionId, commandId: 'discover-current-class', expectedStateRevision: reopened.stateRevision,
    payload: { intentId: advance.intentId } })
  expect(receipt.accepted).toBe(true)
  expect(reopened.gameState.talent.filter(person => person.id.startsWith('intake-0-'))).toHaveLength(5)
})

it('reprojects a signed actor from a genuine projection-75 player campaign with arrival and biography', () => {
  const bytes = readFileSync(new URL('./fixtures/bridge/genuine-projection75-runtime/outgoing75.checkpoint.json.gz', import.meta.url))
  expect(createHash('sha256').update(bytes).digest('hex')).toBe('c273f6c395535a178aacc00e78635b53054abdb300d91cb98d61295994c869b5')
  const raw = gunzipSync(bytes).toString('utf8')
  const prior = JSON.parse(raw) as BridgeRuntimeCheckpointV1
  expect(prior.schemaId).toBe('sha256:74229ef2ed01a0b4a27867e6c52248e74263413bf756a0e637f47bbed0b6d287')
  expect(prior.journal).toHaveLength(1)
  const recovered = loadBridgeRuntimeCheckpoint(raw, undefined, () => 'scout-history-recovery')
  expect(recovered.migratedFromProtocolVersion).toBe(4)
  expect(recovered.hydrated.checkpoint).toMatchObject({
    sessionId: 'scout-history-recovery', schemaId: SCHEMA_ID, journal: [],
    currentSaveJson: prior.currentSaveJson, currentStateDigest: prior.currentStateDigest, savedSaveJson: null,
  })
  const session = BridgeSession.fromRuntimeCheckpoint(recovered.hydrated)
  const snapshot = session.snapshot().snapshot
  const id = 'intake-0-drama'
  expect(session.gameState.contracts.some(contract => contract.talentId === id)).toBe(true)
  const person = snapshot.talent.talent.profiles.find(profile => profile.talentId === id)
  expect(person?.scouting).toMatchObject({ arrivalWeek: 0, biography: expect.any(String) })
  expect(person!.scouting.biography!.trim().length).toBeGreaterThan(0)
  expect(snapshot.casting.casting.board!.hiringCandidates.every(candidate => candidate.talentId !== id)).toBe(true)
})

it('preserves both slots and all 15 employee development rows from the genuine projection-76 opening campaign', () => {
  const bytes = readFileSync(new URL('./fixtures/bridge/genuine-projection76-runtime/outgoing76.checkpoint.json.gz', import.meta.url))
  expect(createHash('sha256').update(bytes).digest('hex')).toBe('2918b95a74a069725df73face5380ac2ce25769aefe3233b1eedf55e100d3437')
  const raw = gunzipSync(bytes).toString('utf8')
  expect(createHash('sha256').update(raw).digest('hex')).toBe('ae21c0e57071163279914dc7b91efde3b6c5112accb599b43e1452bec967492b')
  const prior = JSON.parse(raw) as BridgeRuntimeCheckpointV1
  expect(prior.schemaId).toBe('sha256:b28cae3a53668d679f92fd65d10ada24224675c9126d6c2b40516010ce337557')
  expect(prior.savedSaveJson).not.toBeNull()
  const recovered = loadBridgeRuntimeCheckpoint(raw, undefined, () => 'employee-development-recovery')
  expect(recovered.migratedFromProtocolVersion).toBe(4)
  expect(recovered.hydrated.checkpoint).toMatchObject({
    schemaId: SCHEMA_ID, journal: [], currentSaveJson: prior.currentSaveJson, savedSaveJson: prior.savedSaveJson,
    currentStateDigest: prior.currentStateDigest, savedStateDigest: prior.savedStateDigest,
  })
  const session = BridgeSession.fromRuntimeCheckpoint(recovered.hydrated)
  const development = session.snapshot().snapshot.talent.talent.roster.development
  expect(development).toMatchObject({ fromWeek: 0, throughWeek: 0 })
  expect(development.rows).toHaveLength(15)
  expect(development.rows.map(row => row.talentId).sort()).toEqual(session.gameState.contracts.map(contract => contract.talentId).sort())
  expect(development.rows.every(row => row.credits === 0 && row.recorded === 0 && row.change === 0 && !row.incomplete)).toBe(true)
})

it('retains both save slots and the current Builder booking while surveying the genuine projection-77 Mac campaign', () => {
  const bytes = readFileSync(new URL('./fixtures/bridge/genuine-projection77-runtime/outgoing77.checkpoint.json.gz', import.meta.url))
  expect(createHash('sha256').update(bytes).digest('hex')).toBe('bffb8fdde88abecaf052aa165a1ae30ec35687abea2eb153fa138104ddb21141')
  const raw = gunzipSync(bytes).toString('utf8')
  expect(createHash('sha256').update(raw).digest('hex')).toBe('9bed226824bbd3d94d93e5df262f6a69169f7b1ad992687366bf689ca558edc7')
  const prior = JSON.parse(raw) as BridgeRuntimeCheckpointV1
  expect(prior.schemaId).toBe('sha256:a45155cd4a2a01c400289297f0f996559bcb650dee9cdb98dda8a8467dcd9965')
  expect(prior.journal).toHaveLength(2)
  expect(prior.savedSaveJson).not.toBeNull()
  expect(prior.currentSaveJson).toContain('"previousCompletionWeek":21')
  const recovered = loadBridgeRuntimeCheckpoint(raw, undefined, () => 'land-recovery')
  expect(recovered.migratedFromProtocolVersion).toBe(4)
  expect(recovered.hydrated.checkpoint).toMatchObject({
    schemaId: SCHEMA_ID, journal: [], currentSaveJson: prior.currentSaveJson, savedSaveJson: prior.savedSaveJson,
    currentStateDigest: prior.currentStateDigest, savedStateDigest: prior.savedStateDigest,
  })
  const session = BridgeSession.fromRuntimeCheckpoint(recovered.hydrated)
  const property = session.snapshot().snapshot.construction
  expect(property.landOffers).toHaveLength(3)
  expect(property.landOffers.every(row => !row.owned)).toBe(true)
  expect(property.ownedLandRects).toHaveLength(1)
})

it('recovers the genuine projection-78 East Yard save and the subsequent South Backlot purchase independently', () => {
  const bytes = readFileSync(new URL('./fixtures/bridge/genuine-projection78-runtime/outgoing78.checkpoint.json.gz',import.meta.url))
  expect(createHash('sha256').update(bytes).digest('hex')).toBe('daf9db5befd779b5e4de63a153a6277ffa3f6c613ae5c06b9c47c6d73bf86250')
  const raw = gunzipSync(bytes).toString('utf8')
  const prior = JSON.parse(raw)
  expect(prior).toMatchObject({schemaId:'sha256:eb78fa162f65f5b4d953a2b7c7f22d150a0b11a6416c70b46df6cd9f2badb384'})
  expect(prior.journal).toHaveLength(3)
  const recovered = loadBridgeRuntimeCheckpoint(raw,undefined,()=>'background79-parcel-compatibility')
  expect(recovered.hydrated.checkpoint).toMatchObject({schemaId:SCHEMA_ID,journal:[],currentSaveJson:prior.currentSaveJson,savedSaveJson:prior.savedSaveJson})
  const live = BridgeSession.fromRuntimeCheckpoint(recovered.hydrated)
  expect(live.gameState.ledger.filter(r=>r.kind==='landPurchase').map(r=>r.amount)).toEqual([-240000,-300000])
  expect(JSON.parse(prior.savedSaveJson).state.ledger.filter((r:{kind:string})=>r.kind==='landPurchase')).toHaveLength(1)
  expect(live.gameState.backgroundCalls).toBeUndefined()
})

it('recovers both slots of the projection-79 Mac campaign with its performed background credit', () => {
  const fixture = new URL('./fixtures/bridge/genuine-projection79-runtime/outgoing79.checkpoint.json.gz', import.meta.url)
  const compressed = readFileSync(fixture)
  expect(createHash('sha256').update(compressed).digest('hex')).toBe('e20c5a1b691c103674c4876c0845f33411c89d311a1015b96345f7e0a719aad9')
  const raw = gunzipSync(compressed).toString('utf8')
  expect(createHash('sha256').update(raw).digest('hex')).toBe('e946952ff690bea8109b1af7efa2c0639dcb4f67cc7d4bec6cc1526cfa7de1c4')
  const prior: BridgeRuntimeCheckpointV1 = JSON.parse(raw)
  expect(prior.schemaId).toBe('sha256:394025be78356301d389a242a3646df372ab3dd45bb1bab29c5106d25c7b37b4')
  expect(prior.journal).toHaveLength(8)
  expect(prior.savedSaveJson).not.toBeNull()
  const recovered = loadBridgeRuntimeCheckpoint(raw, undefined, () => 'research80-career-recovery')
  expect(recovered.migratedFromProtocolVersion).toBe(4)
  expect(recovered.hydrated.checkpoint).toMatchObject({
    schemaId: SCHEMA_ID,
    journal: [],
    currentSaveJson: prior.currentSaveJson,
    savedSaveJson: prior.savedSaveJson,
    currentStateDigest: prior.currentStateDigest,
    savedStateDigest: prior.savedStateDigest,
  })
  const current = BridgeSession.fromRuntimeCheckpoint(recovered.hydrated).gameState
  expect(current.market.tick).toBe(11)
  expect(current.backgroundCalls).toEqual([expect.objectContaining({
    talentId: 'intake-0-comedy', productionId: 'prod-0001', status: 'performed',
    credit: expect.objectContaining({ filmTitle: 'Song of the Meridian', releaseWeek: 10 }),
  })])
  expect(current.ledger.filter(row => row.note === 'Background day call background-1').map(row => row.amount)).toEqual([-250])
  const saved = JSON.parse(recovered.hydrated.checkpoint.savedSaveJson!).state
  expect(saved.market.tick).toBe(5)
  expect(saved.backgroundCalls ?? []).toHaveLength(0)
})

it('recovers the projection-80 Mac lighting campaign with separate working and named save weeks', () => {
  const fixture = new URL('./fixtures/bridge/genuine-projection80-runtime/outgoing80.checkpoint.json.gz', import.meta.url)
  const compressed = readFileSync(fixture)
  expect(createHash('sha256').update(compressed).digest('hex')).toBe('5a1d1a9772e27586a6c10a9adc1df68f8d704257c3c767dbbdc24ac5ed87b00c')
  const raw = gunzipSync(compressed).toString('utf8')
  expect(createHash('sha256').update(raw).digest('hex')).toBe('fa556c1b05fefa7c145362371fe7fc5c882c7156e669eaad22249a7f54ce6e48')
  const prior: BridgeRuntimeCheckpointV1 = JSON.parse(raw)
  expect(prior.schemaId).toBe('sha256:ad07fa0f59b2cab4ea1291798aa3a33555bf475a0cab520edb06476e32eaa46f')
  expect(prior.journal).toHaveLength(23)
  const lastCommand = prior.journal.find(entry => entry.commandId === '41207afbc4bf47b6a32ac3ed533b155b')
  expect(lastCommand?.route).toBe('command')
  expect(JSON.parse(lastCommand!.responseJson)).toMatchObject({
    accepted: true, gameWeek: 1847, stateDigest: prior.currentStateDigest,
  })
  const recovered = loadBridgeRuntimeCheckpoint(raw, undefined, () => 'screenplay81-lighting-recovery')
  expect(recovered.migratedFromProtocolVersion).toBe(4)
  expect(recovered.hydrated.checkpoint).toMatchObject({
    schemaId: SCHEMA_ID, journal: [],
    currentSaveJson: prior.currentSaveJson, savedSaveJson: prior.savedSaveJson,
    currentStateDigest: prior.currentStateDigest, savedStateDigest: prior.savedStateDigest,
  })
  const current = BridgeSession.fromRuntimeCheckpoint(recovered.hydrated).gameState
  expect(current.market.tick).toBe(1847)
  expect(current.studio.cash).toBe(13929436)
  const saved = JSON.parse(recovered.hydrated.checkpoint.savedSaveJson!).state
  expect(saved.market.tick).toBe(1846)
  expect(saved.studio.cash).toBe(14016073)
  const researchId = 'studio-22af8f89-player:research:programmable-lighting-cues'
  const project = current.technology.projects.find(entry => entry.id === researchId)
  expect(project).toMatchObject({
    status: 'completed', verifiedWork: 64, expenditure: 180000,
    seats: [expect.objectContaining({ talentId: 't-sci-00' }), expect.objectContaining({ talentId: 't-sci-01' })],
  })
  expect(project!.weeks).toHaveLength(18)
  expect(saved.technology.projects).toContainEqual(project)
})

it('recovers a projection-81 Mac screenplay without merging its named and working saves', () => {
  const fixture = new URL('./fixtures/bridge/genuine-projection81-runtime/outgoing81.checkpoint.json.gz', import.meta.url)
  const source = gunzipSync(readFileSync(fixture)).toString('utf8')
  const prior: BridgeRuntimeCheckpointV1 = JSON.parse(source)
  expect(prior.schemaId).toBe('sha256:a4dccad2105a9bc89a8282e15757d52eb3fcf92a6a89d6d848a3138dd4ae594a')
  expect(prior.journal).toHaveLength(8)
  expect(prior.currentStateDigest).not.toBe(prior.savedStateDigest)
  const result = loadBridgeRuntimeCheckpoint(source, undefined, () => 'outside-pilot-screenplay-recovery')
  expect(result.migratedFromProtocolVersion).toBe(4)
  expect(result.hydrated.checkpoint).toMatchObject({
    schemaId: SCHEMA_ID, journal: [], currentSaveJson: prior.currentSaveJson, savedSaveJson: prior.savedSaveJson,
    currentStateDigest: prior.currentStateDigest, savedStateDigest: prior.savedStateDigest,
  })
  const current = BridgeSession.fromRuntimeCheckpoint(result.hydrated).gameState
  expect(current.market.tick).toBe(6274)
  expect(current.concepts.find(c => c.id === 'concept-orig-0000')?.title).toBe('After the Last Reel')
  expect(current.scriptDevelopment.projects).toContainEqual(expect.objectContaining({
    id: 'script-0030', conceptId: 'concept-orig-0000', writerId: 't-wri-05', rewriteCount: 1, status: 'ready',
  }))
  const saved = JSON.parse(result.hydrated.checkpoint.savedSaveJson!).state
  expect(saved.market.tick).toBe(6270)
  expect(saved.scriptDevelopment.projects).toHaveLength(30)
})

it('reopens a signed broadcaster order and keeps the earlier named studio before the pilot was pitched', () => {
  const fixture = new URL('./fixtures/bridge/genuine-projection82-runtime/outgoing82.checkpoint.json.gz', import.meta.url)
  const source = gunzipSync(readFileSync(fixture)).toString('utf8')
  const prior: BridgeRuntimeCheckpointV1 = JSON.parse(source)
  expect(prior.schemaId).toBe('sha256:9b433a36a5c9dc47e0e7961ed2d05afaedaa7dea87ea9a2ae4994bd120ef6cd8')
  expect(prior.journal).toHaveLength(28)
  const result = loadBridgeRuntimeCheckpoint(source, undefined, () => 'outreach-broadcaster-recovery')
  expect(result.migratedFromProtocolVersion).toBe(4)
  expect(result.hydrated.checkpoint).toMatchObject({ schemaId: SCHEMA_ID, journal: [],
    currentSaveJson: prior.currentSaveJson, savedSaveJson: prior.savedSaveJson,
    currentStateDigest: prior.currentStateDigest, savedStateDigest: prior.savedStateDigest })
  const state = BridgeSession.fromRuntimeCheckpoint(result.hydrated).gameState
  const series = state.television!.series.find(row => row.title === 'Fourth Street')!
  expect(state.market.tick).toBe(525)
  expect(series.seasonIds).toEqual(['tv-season-34', 'tv-season-57'])
  const cast = state.television!.seasons.filter(season => season.seriesId === series.seriesId).map(season =>
    state.talent.find(person => person.id === season.roster.cast.lead)?.name)
  expect(cast).toEqual(['Evelyn Shore', 'Nora Blythe'])
  const saved = JSON.parse(result.hydrated.checkpoint.savedSaveJson!).state
  expect(saved.market.tick).toBe(500)
  expect(saved.television.seasons).toHaveLength(1)
})

it('recovers the packaged projection-83 library with its signed performer, saved audition and later working week', () => {
  const fixture = new URL('./fixtures/bridge/genuine-projection83-runtime/outgoing83.library.json.gz', import.meta.url)
  const bytes = gunzipSync(readFileSync(fixture)).toString('utf8')
  expect(sha256(bytes)).toBe('feb3be4c43682863d256c6516e03503f115c3c41420babba218bbdd77964632a')
  const limits = DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS
  const original = decodeCampaignStorage(JSON.parse(bytes), limits.maxCheckpointBytes, CAMPAIGN_LIBRARY_MAX_RECORDS) as CampaignLibrary
  const priorWorking: BridgeRuntimeCheckpointV1 = JSON.parse(original.workingCheckpointJson)
  const priorNamed: BridgeRuntimeCheckpointV1 = JSON.parse(original.records[0]!.checkpointJson)
  expect(priorWorking.schemaId).toBe('sha256:a9da72ae366dc7224387d460e5876bf21bf7d8623f18b16b1af309a4d94037d9')
  expect(priorWorking.journal).toHaveLength(9)
  expect(priorNamed.journal).toHaveLength(8)
  expect(priorWorking.currentStateDigest).not.toBe(priorNamed.currentStateDigest)
  const { library, session, changed } = loadCampaignLibrary(bytes, limits)
  expect(changed).toBe(true)
  expect(library.receipts).toHaveLength(2)
  expect(library.records[0]).toMatchObject({ id: library.activeCampaignId, label: 'Crossover casting — The Crimson Archipelago' })
  expect(campaignDirty(library, session)).toBe(true)

  for (const [checkpoint, originalSlot, week] of [
    [library.workingCheckpointJson, priorWorking, 6],
    [library.records[0]!.checkpointJson, priorNamed, 5],
  ] as const) {
    const restored = decodeBridgeRuntimeCheckpoint(checkpoint, limits)
    expect(restored.checkpoint).toMatchObject({ schemaId: SCHEMA_ID, journal: [],
      currentSaveJson: originalSlot.currentSaveJson, savedSaveJson: originalSlot.savedSaveJson })
    const recovered = BridgeSession.fromRuntimeCheckpoint(restored)
    const state = recovered.gameState
    expect(state.market.tick).toBe(week)
    const performer = state.talent.find(person => person.name === 'Riley King')!
    expect(state.contracts.find(contract => contract.talentId === performer.id)).toMatchObject({
      startWeek: 5, endWeekExclusive: 109, termWeeks: 104, signingBonus: 142659,
    })
    const [contact] = recovered.snapshot().snapshot.talent.talent.roster.outreach.contacts
    expect(contact).toMatchObject({ name: 'Riley King', title: 'The Crimson Archipelago', slot: 'support', status: 'tested',
      result: { talentId: performer.id, estimate: 48, low: 42, high: 54 } })
  }
})

it('reopens the Mac Season 2 return option and preserves the named campaign before the option was signed', () => {
  const fixture = new URL('./fixtures/bridge/genuine-projection84-runtime/outgoing84.library.json.gz', import.meta.url)
  const source = gunzipSync(readFileSync(fixture)).toString('utf8')
  expect(sha256(source)).toBe('18e45340fe2d8e8a9ed23504544f457f42dff57bfcab9a73347e0d7dd7ccf965')
  const limits = DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS
  const original = decodeCampaignStorage(JSON.parse(source), limits.maxCheckpointBytes, CAMPAIGN_LIBRARY_MAX_RECORDS) as CampaignLibrary
  const working: BridgeRuntimeCheckpointV1 = JSON.parse(original.workingCheckpointJson)
  const named: BridgeRuntimeCheckpointV1 = JSON.parse(original.records[0]!.checkpointJson)
  const outgoing = 'sha256:eed312b58cfcd6f4540c5028a43646e2f5aba60e3866bd091bfdf3521282b6a4'
  expect(working.schemaId).toBe(outgoing)
  expect(named.schemaId).toBe(outgoing)
  expect(working.journal).toHaveLength(3)
  expect(named.journal).toEqual([])
  expect(working.currentStateDigest).not.toBe(named.currentStateDigest)

  const { library, session, changed } = loadCampaignLibrary(source, limits)
  expect(changed).toBe(true)
  expect(library.records).toHaveLength(1)
  expect(library.records[0]).toMatchObject({ id: library.activeCampaignId, label: 'After the Last Reel Television — Season 2' })
  expect(library.receipts).toEqual(original.receipts)
  expect(campaignDirty(library, session)).toBe(true)

  for (const [bytes, prior, week] of [
    [library.workingCheckpointJson, working, 6312],
    [library.records[0]!.checkpointJson, named, 6311],
  ] as const) {
    const restored = decodeBridgeRuntimeCheckpoint(bytes, limits)
    expect(restored.checkpoint).toMatchObject({
      schemaId: SCHEMA_ID, journal: [], currentSaveJson: prior.currentSaveJson, savedSaveJson: prior.savedSaveJson,
      currentStateDigest: prior.currentStateDigest, savedStateDigest: prior.savedStateDigest,
    })
    const recovered = BridgeSession.fromRuntimeCheckpoint(restored)
    const state = recovered.gameState
    expect(state.market.tick).toBe(week)
    expect(state.television!.seasons.map(row => [row.seasonNumber, row.status])).toEqual([[0, 'delivered'], [1, 'live']])
    expect(state.talentSubmissions).toBeUndefined()
    const page = recovered.industry({
      protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID, sessionId: recovered.sessionId, requestId: 'restored-renewal',
      expectedStateRevision: recovered.stateRevision, type: 'industryQuery', view: 'television', targetId: null,
      page: 0, pageSize: 50, lane: 'recent', period: 'all',
    })
    if (!('television' in page) || !page.television) throw new Error('Expected a restored television page.')
    const renewal = page.television.renewals[0]!
    expect(renewal).toMatchObject({ firstSeasonId: 'tv-season-26', status: 'inProduction', secondSeasonId: null })
    const receipts = state.television!.receipts.filter(row => row.kind === 'returnOptionFee')
    if (week === 6311) {
      expect(renewal.deals).toEqual([])
      expect(receipts).toEqual([])
    } else {
      expect(renewal.deals).toMatchObject([{
        id: 'tv-return-1', talentId: 'intake-121-comedy', name: 'Loretta Cortland', slot: 'support', form: 'option',
        signedWeek: 6311, status: 'signed', optionFee: 2574, agreedFee: 6435, exercisedWeek: null,
      }])
      expect(receipts).toMatchObject([{ receiptId: 'tv-receipt-31', week: 6311, dealId: 'tv-return-1', amount: 2574 }])
      expect(state.ledger.filter(row => row.note === receipts[0]!.receiptId)).toMatchObject([{
        week: 6311, kind: 'tvProductionSpend', amount: -2574,
      }])
    }
  }

  const inbox = session.snapshot().snapshot.talent.talent.roster.submissions!
  expect(inbox.submissions).toEqual([])
  const brief = inbox.briefs.find(row => row.slot === 'support' && row.refusal === null)!
  expect(brief).toBeDefined()
  const quote = session.quote({
    protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID, sessionId: session.sessionId, commandId: 'restored-brief',
    expectedStateRevision: session.stateRevision, type: 'quoteTalentRecommendation', draft: { projectId: brief.projectId, slot: brief.slot },
  })
  if (!quote.accepted) throw new Error('Expected the restored studio to be able to request a representative.')
  expect(quote.quote).toMatchObject({ ok: true, kind: 'requestTalentRecommendation', expectedReplyWeek: 6313 })
  expect(session.command({
    protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID, sessionId: session.sessionId, commandId: 'start-restored-search',
    expectedStateRevision: session.stateRevision, type: 'submitIntent', payload: { intentId: quote.quote.intentId },
  }).accepted).toBe(true)
  expect(session.gameState.talentSubmissions!.requests).toMatchObject([{ projectId: brief.projectId, slot: 'support', status: 'searching' }])
  expect(session.gameState.television!.renewals!.deals[0]!.signedWeek).toBe(6311)
})

it('restores the signed Mac submissions campaign and its earlier named slot before building a paid road', () => {
  const url = new URL('./fixtures/bridge/genuine-projection85-runtime/outgoing85.library.json.gz', import.meta.url)
  const source = gunzipSync(readFileSync(url)).toString('utf8')
  expect(sha256(source)).toBe('6d2ca8dd64eb57b318692308c15666edaaaeb4af2020f44214a716cc660d8188')
  const limits = DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS
  const original = decodeCampaignStorage(JSON.parse(source), limits.maxCheckpointBytes, CAMPAIGN_LIBRARY_MAX_RECORDS) as CampaignLibrary
  const { library, changed, session } = loadCampaignLibrary(source, limits)
  expect(changed).toBe(true)
  expect(library.receipts).toEqual(original.receipts)
  expect(library.activeCampaignId).toBe(original.activeCampaignId)
  expect(campaignDirty(library, session)).toBe(true)
  for (const [week, legacyBytes, currentBytes] of [
    [51, original.records[0]!.checkpointJson, library.records[0]!.checkpointJson],
    [54, original.workingCheckpointJson, library.workingCheckpointJson],
  ] as const) {
    const legacy = JSON.parse(legacyBytes) as BridgeRuntimeCheckpointV1
    expect(legacy.schemaId).toBe('sha256:f5092bfa2d6130a47e5b87d3a20f3f72ef894843d9d161d2ba4829a46986f3b7')
    const restored = decodeBridgeRuntimeCheckpoint(currentBytes, limits)
    expect(restored.checkpoint).toMatchObject({ schemaId: SCHEMA_ID, journal: [], currentSaveJson: legacy.currentSaveJson,
      savedSaveJson: legacy.savedSaveJson, currentStateDigest: legacy.currentStateDigest, savedStateDigest: legacy.savedStateDigest })
    const studio = BridgeSession.fromRuntimeCheckpoint(restored)
    expect(studio.gameState.market.tick).toBe(week)
    expect(studio.gameState.lotRoadwork).toBeUndefined()
    const inbox = studio.snapshot().snapshot.talent.talent.roster.submissions!
    if (week === 51) {
      expect(inbox.submissions).toEqual([])
      expect(studio.gameState.talentSubmissions).toBeUndefined()
    } else {
      expect(inbox.submissions).toEqual(expect.arrayContaining([
        expect.objectContaining({ name: 'Bette Everhart', status: 'dismissed', dismissedWeek: 54 }),
        expect.objectContaining({ name: 'Sylvia Petrov', status: 'signed', fit: 74, genreRating: 85, signedWeek: 54 }),
      ]))
      expect(studio.gameState.contracts.find(row => row.talentId === 't-act-24')).toMatchObject({
        startWeek: 54, termWeeks: 52, signingBonus: 108246,
      })
    }
  }
  const request = { protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID, sessionId: session.sessionId,
    expectedStateRevision: session.stateRevision }
  const review = session.quote({ ...request, commandId: 'review-restored-road', type: 'quoteLotRoadwork',
    draft: { surface: 'road', from: { gx: 10, gy: 21 }, to: { gx: 14, gy: 21 } } })
  if (!review.accepted) throw new Error('A restored operating studio should receive a road quote.')
  expect(review.quote).toMatchObject({ ok: true, cost: 2000, cashAfter: 15286416 })
  expect(session.command({ ...request, commandId: 'build-restored-road', type: 'submitIntent',
    payload: { intentId: review.quote.intentId } }).accepted).toBe(true)
  const reopened = BridgeSession.fromSaveJson(session.exportSaveJson(), 'restored-road-and-inbox')
  expect(reopened.gameState.studio.cash).toBe(15286416)
  expect(reopened.gameState.lotRoadwork).toHaveLength(1)
  expect(reopened.gameState.talentSubmissions!.submissions).toHaveLength(2)
})

it('preserves the signed historical prospect and the separate named pre-hire studio from the Mac 86 player', () => {
  const url = new URL('./fixtures/bridge/genuine-projection86-runtime/outgoing86.library.json.gz', import.meta.url)
  const bytes = gunzipSync(readFileSync(url)).toString('utf8')
  expect(sha256(bytes)).toBe('0e8b28bf452b276cb597b2a00ef66141b34fd3ff36bbe42dfb6b4b9f08c1ae8d')
  const limits = DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS
  const original = decodeCampaignStorage(JSON.parse(bytes), limits.maxCheckpointBytes, CAMPAIGN_LIBRARY_MAX_RECORDS) as CampaignLibrary
  const { library, changed, session } = loadCampaignLibrary(bytes, limits)
  expect(changed).toBe(true)
  expect(library.receipts).toEqual(original.receipts)
  expect(campaignDirty(library, session)).toBe(true)
  const talentId = 'era-prospect-1920-nell-aldermere'
  for (const [outgoing, current, hired] of [
    [original.records[0]!.checkpointJson, library.records[0]!.checkpointJson, false],
    [original.workingCheckpointJson, library.workingCheckpointJson, true],
  ] as const) {
    const before = JSON.parse(outgoing) as BridgeRuntimeCheckpointV1
    const decoded = decodeBridgeRuntimeCheckpoint(current, limits)
    const after = decoded.checkpoint
    expect(before.schemaId).toBe('sha256:f737781beed3a4240f08c36b3b9adac70319f5a8f30ca3a0c5d18ca9e478f667')
    expect(before.journal).toHaveLength(hired ? 1 : 0)
    expect(after.schemaId).toBe(SCHEMA_ID)
    expect(after.currentSaveJson).toBe(before.currentSaveJson)
    expect(after.savedSaveJson).toBe(before.savedSaveJson)
    expect(after.journal).toEqual([])
    const restored = BridgeSession.fromRuntimeCheckpoint(decoded)
    expect(restored.snapshot().snapshotVersion).toBe(96)
    const state = restored.gameState
    expect(state.studio.cash).toBe(hired ? 19_980_204 : 20_000_000)
    expect(state.contracts.filter(row => row.talentId === talentId)).toHaveLength(hired ? 1 : 0)
  }
})

it('recovers the Mac 87 delivered TV performance and its separate named pre-delivery studio before starting paid actor training', () => {
  const fixture = new URL('./fixtures/bridge/genuine-projection87-runtime/outgoing87.library.json.gz', import.meta.url)
  const bytes = gunzipSync(readFileSync(fixture)).toString('utf8')
  expect(sha256(bytes)).toBe('060ba5a0afd68cf7558be11527675c372e76c6e1d580763cc1fea0e941144a13')
  const limits = DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS
  const original = decodeCampaignStorage(JSON.parse(bytes), limits.maxCheckpointBytes, CAMPAIGN_LIBRARY_MAX_RECORDS) as CampaignLibrary
  const { library, session, changed } = loadCampaignLibrary(bytes, limits)
  expect(changed).toBe(true)
  expect(campaignDirty(library, session)).toBe(true)
  expect(library.receipts).toEqual(original.receipts)
  expect(library.records[0]!.label).toBe('Television career — pilot')
  const talentId = 'intake-120-comedy'
  for (const [oldSlot, newSlot, delivered] of [
    [original.records[0]!.checkpointJson, library.records[0]!.checkpointJson, false],
    [original.workingCheckpointJson, library.workingCheckpointJson, true],
  ] as const) {
    const before = JSON.parse(oldSlot) as BridgeRuntimeCheckpointV1
    const decoded = decodeBridgeRuntimeCheckpoint(newSlot, limits)
    expect(before.schemaId).toBe('sha256:7b8f54dd9f99a65b49ba43196ad52e5f349a618bac66f13950a748b55d8a944d')
    expect(before.journal).toHaveLength(delivered ? 2 : 0)
    expect(decoded.checkpoint).toMatchObject({ schemaId: SCHEMA_ID, currentSaveJson: before.currentSaveJson,
      savedSaveJson: before.savedSaveJson, journal: [] })
    const restored = BridgeSession.fromRuntimeCheckpoint(decoded)
    expect(restored.snapshot().snapshotVersion).toBe(96)
    expect(restored.gameState.market.tick).toBe(delivered ? 6301 : 6300)
    const pilot = restored.gameState.television!.seasons[0]!
    expect(pilot).toMatchObject({ seasonId: 'tv-season-3', status: delivered ? 'delivered' : 'live' })
    if (delivered) {
      expect(pilot.practice).toHaveLength(6)
      expect(pilot.practice?.find(row => row.talentId === talentId)).toMatchObject({ role: 'lead', ovrBefore: 39, ovrAfter: 40 })
    } else {
      expect(pilot.practice).toBeUndefined()
    }
    expect(restored.gameState.actorTraining).toBeUndefined()
  }
  const address = { protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID, sessionId: session.sessionId, expectedStateRevision: session.stateRevision }
  const draft = { talentId, facilityId: 'facility-soundstage-07', skill: 'comicTiming' } as const
  const review = session.quote({ ...address, commandId: 'review-after-tv-practice', type: 'quoteActorTraining', draft })
  if (!review.accepted) throw new Error('The restored performer should be able to review training.')
  expect(review.quote).toMatchObject({ kind: 'startActorTraining', price: 4_000 })
  expect(session.command({ ...address, commandId: 'reserve-after-tv-practice', type: 'submitIntent', payload: { intentId: review.quote.intentId } }).accepted).toBe(true)
  const reopened = BridgeSession.fromSaveJson(session.exportSaveJson())
  expect(reopened.gameState.actorTraining).toMatchObject([{ ...draft, status: 'active', workedWeeks: 0 }])
  expect(reopened.gameState.television!.seasons[0]!.practice).toHaveLength(6)
})

it('upgrades the paid Mac 88 course and its separate earlier named print without transferring work between them', () => {
  const fixture = new URL('./fixtures/bridge/genuine-projection88-runtime/outgoing88.library.json.gz', import.meta.url)
  const raw = gunzipSync(readFileSync(fixture)).toString('utf8')
  expect(sha256(raw)).toBe('3f97a4342f865e9e0e4816cc6c8cdae80a1e815780968f0cf8462e95c47ad3cf')
  const limits = DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS
  const source = decodeCampaignStorage(JSON.parse(raw), limits.maxCheckpointBytes, CAMPAIGN_LIBRARY_MAX_RECORDS) as CampaignLibrary
  const { library, session, changed } = loadCampaignLibrary(raw, limits)
  expect(changed).toBe(true)
  expect(campaignDirty(library, session)).toBe(true)
  expect(library.receipts).toEqual(source.receipts)
  expect(library.records[0]!.label).toBe('Actors at work')
  for (const [oldSlot, newSlot, worked] of [
    [source.records[0]!.checkpointJson, library.records[0]!.checkpointJson, false],
    [source.workingCheckpointJson, library.workingCheckpointJson, true],
  ] as const) {
    const original = JSON.parse(oldSlot) as BridgeRuntimeCheckpointV1
    const upgraded = decodeBridgeRuntimeCheckpoint(newSlot, limits)
    expect(original.schemaId).toBe('sha256:86acb8cf9932b306287355d3ec908fa00ad2622c550806aa9670a11d4b1a3c5b')
    expect(original.journal).toHaveLength(worked ? 4 : 0)
    expect(upgraded.checkpoint).toMatchObject({ schemaId: SCHEMA_ID, currentSaveJson: original.currentSaveJson, savedSaveJson: original.savedSaveJson, journal: [] })
    const restored = BridgeSession.fromRuntimeCheckpoint(upgraded)
    expect(restored.snapshot().snapshotVersion).toBe(96)
    expect(restored.gameState.market.tick).toBe(worked ? 6297 : 6295)
    expect(restored.gameState.ledger.filter(row => row.kind === 'actorTraining').map(row => row.amount)).toEqual(worked ? [-4_000] : [])
    expect(restored.gameState.actorTraining ?? []).toMatchObject(worked
      ? [{ talentId: 'intake-120-comedy', facilityId: 'facility-soundstage-07', skill: 'comicTiming', workedWeeks: 2, status: 'active' }] : [])
    expect(restored.gameState.namedParts).toBeUndefined()
  }
  const draft = { projectId: 'script-0031', characterName: 'Station Clerk' }
  const address = { protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID, sessionId: session.sessionId, expectedStateRevision: session.stateRevision }
  const review = session.quote({ ...address, commandId: 'author-on-restored-screenplay', type: 'quoteAuthorNamedPart', draft })
  if (!review.accepted) throw new Error('The migrated studio should be able to review a new character.')
  expect(review.quote).toMatchObject({ kind: 'authorNamedPart', ok: true, ...draft })
  expect(session.gameState.namedParts).toBeUndefined()
  expect(session.command({ ...address, commandId: 'confirm-restored-screenplay-part', type: 'submitIntent', payload: { intentId: review.quote.intentId } }).accepted).toBe(true)
  const reopened = BridgeSession.fromSaveJson(session.exportSaveJson())
  expect(reopened.gameState.namedParts).toMatchObject([{ ...draft, decision: null, bookings: [] }])
  expect(reopened.gameState.actorTraining).toMatchObject([{ talentId: 'intake-120-comedy', status: 'active', workedWeeks: 2 }])
})

it('keeps the paid Mac 89 performance separate from its earlier named print and lets a Builder walk in the restored studio', async () => {
  const fixture = new URL('./fixtures/bridge/genuine-projection89-runtime/outgoing89.library.json.gz', import.meta.url)
  const raw = gunzipSync(readFileSync(fixture)).toString('utf8')
  expect(sha256(raw)).toBe('e0edef0b2c52733804e6223570b7fd855766a19be2587d1d577eaf2cf451c4cc')
  const limits = DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS
  const source = decodeCampaignStorage(JSON.parse(raw), limits.maxCheckpointBytes, CAMPAIGN_LIBRARY_MAX_RECORDS) as CampaignLibrary
  const { library, session, changed } = loadCampaignLibrary(raw, limits)
  expect(changed).toBe(true)
  expect(campaignDirty(library, session)).toBe(true)
  expect(library.receipts).toEqual(source.receipts)
  expect(library.records[0]!.label).toBe('The named character')
  for (const [originalJson, convertedJson, performed] of [
    [source.records[0]!.checkpointJson, library.records[0]!.checkpointJson, false],
    [source.workingCheckpointJson, library.workingCheckpointJson, true],
  ] as const) {
    const before = JSON.parse(originalJson) as BridgeRuntimeCheckpointV1
    const converted = decodeBridgeRuntimeCheckpoint(convertedJson, limits)
    expect(before.schemaId).toBe('sha256:118bb59b60a3d1abbe7bf8fd63d50b1b07b667139b710505d247026cad1146ba')
    expect(before.journal).toHaveLength(performed ? 11 : 0)
    expect(converted.checkpoint).toMatchObject({ schemaId: SCHEMA_ID, currentSaveJson: before.currentSaveJson, savedSaveJson: before.savedSaveJson, journal: [] })
    const state = BridgeSession.fromRuntimeCheckpoint(converted).gameState
    expect(state.market.tick).toBe(performed ? 6 : 1)
    expect(state.studio.cash).toBe(performed ? 14565738 : 19729739)
    expect(state.staffPositions).toBeUndefined()
    expect(state.namedParts ?? []).toMatchObject(performed ? [{ characterName: 'Mara Vale', bookings: [{ status: 'performed', talentId: 'intake-0-comedy', workWeek: 5, fee: 15155, credit: null }] }] : [])
  }
  const { applyActions, makeSave } = await import('../src/core/index.js')
  const { landOffers } = await import('../src/core/landMarket.js')
  const { staffCommutes } = await import('../src/core/staffCommutes.js')
  const { connectEastYard } = await import('./helpers/staff-walks.js')
  const east = landOffers(session.gameState).find(row => row.label === 'East Yard')!
  const talentId = 'lot-builder-01'
  const studio = connectEastYard(applyActions(session.gameState, [
    { kind: 'purchaseLandParcel', parcelId: east.parcelId, expectedPrice: east.price },
    { kind: 'signContract', talentId, termWeeks: 52 },
    { kind: 'placeFacility', placement: { blueprintId: 'research-laboratory', origin: { gx: east.rect.x0, gy: east.rect.y0 } } },
    { kind: 'assignConstructionBuilder', placementId: 1, talentId },
  ]))
  const route = staffCommutes(studio).find(person => person.talentId === talentId)!.route
  const current = BridgeSession.fromSaveJson(exportSave(makeSave(studio)))
  const envelope = { protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID, sessionId: current.sessionId, expectedStateRevision: current.stateRevision }
  const review = current.quote({ ...envelope, commandId: 'walk-after-named-film-call', type: 'quoteStaffWalk', draft: { talentId, from: route[0]!, to: route[1]! } })
  if (!review.accepted) throw new Error('The restored studio should be able to review its first walking step.')
  expect(review.quote).toMatchObject({ kind: 'walkToWork', ok: true })
  expect(current.command({ ...envelope, commandId: 'confirm-after-named-film-call', type: 'submitIntent', payload: { intentId: review.quote.intentId } }).accepted).toBe(true)
  const reopened = BridgeSession.fromSaveJson(current.exportSaveJson()).gameState
  expect(staffCommutes(reopened).find(worker => worker.talentId === talentId)?.current).toEqual(route[1])
  expect(reopened.namedParts).toEqual(session.gameState.namedParts)
})

it('restores the paid Mac 90 walk and its gate-position named print independently before publishing Star recognition', () => {
  const file = new URL('./fixtures/bridge/genuine-projection90-runtime/outgoing90.library.json.gz', import.meta.url)
  const raw = gunzipSync(readFileSync(file)).toString('utf8')
  expect(sha256(raw)).toBe('1ff6808da86627b13c7f9cf267ce58755c7bf6ed145d6b240d300e401a6119f3')
  const limits = DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS
  const original = decodeCampaignStorage(JSON.parse(raw), limits.maxCheckpointBytes, CAMPAIGN_LIBRARY_MAX_RECORDS) as CampaignLibrary
  const { library, session, changed } = loadCampaignLibrary(raw, limits)
  expect(changed).toBe(true)
  expect(campaignDirty(library, session)).toBe(true)
  expect(library.receipts).toEqual(original.receipts)
  expect(library.records[0]!.label).toBe('On the way to work')
  for (const [source, migrated, walked] of [
    [original.workingCheckpointJson, library.workingCheckpointJson, true],
    [original.records[0]!.checkpointJson, library.records[0]!.checkpointJson, false],
  ] as const) {
    const before = JSON.parse(source) as BridgeRuntimeCheckpointV1
    const loaded = decodeBridgeRuntimeCheckpoint(migrated, limits)
    expect(before.schemaId).toBe('sha256:62af383c5f6bff1a820c1ea305d12ba8a513b19066198cdf3b159b1fb973df63')
    expect(before.journal).toHaveLength(walked ? 1 : 0)
    expect(loaded.checkpoint).toMatchObject({
      schemaId: SCHEMA_ID, currentSaveJson: before.currentSaveJson, savedSaveJson: before.savedSaveJson,
      currentStateDigest: before.currentStateDigest, savedStateDigest: before.savedStateDigest, journal: [],
    })
    const recovered = BridgeSession.fromRuntimeCheckpoint(loaded)
    expect(recovered.gameState.studio.cash).toBe(18_066_427)
    const snap = recovered.snapshot().snapshot
    const ramon = snap.construction.staffCommutes!.find(row => row.talentId === 'lot-builder-01')!
    expect(ramon.current).toEqual({ gx: walked ? 10 : 9, gy: 23 })
    expect(ramon.lastWalk?.path ?? []).toEqual(walked ? [{ gx: 9, gy: 23 }, { gx: 10, gy: 23 }] : [])
    const profile = snap.talent.talent.profiles.find(person => person.talentId === ramon.talentId)!
    expect(profile.starRecognition).toEqual({ title: null, firstBreakthrough: null })
    expect(snap.talent.talent.roster.recentStarBreakthroughs).toEqual([])
    expect(BridgeSession.fromSaveJson(recovered.exportSaveJson()).gameState.staffPositions).toEqual(recovered.gameState.staffPositions)
  }
})

it('keeps the signed Mac 91 paid breakthrough and its independent pre-release named campaign through the airing upgrade', () => {
  const file = new URL('./fixtures/bridge/genuine-projection91-runtime/outgoing91.library.json.gz', import.meta.url)
  const raw = gunzipSync(readFileSync(file)).toString('utf8')
  expect(sha256(raw)).toBe('b108eeadfeb3dba15b55f4f42de4d6e0c25226c9d7317365bc63d678a70d5bb9')
  const limits = DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS
  const original = decodeCampaignStorage(JSON.parse(raw), limits.maxCheckpointBytes, CAMPAIGN_LIBRARY_MAX_RECORDS) as CampaignLibrary
  const { library, session, changed } = loadCampaignLibrary(raw, limits)
  expect(changed && campaignDirty(library, session)).toBe(true)
  expect(library.receipts).toEqual(original.receipts)
  expect(library.records[0]!.label).toBe('A first Star')
  for (const [old, updated, earned] of [
    [original.workingCheckpointJson, library.workingCheckpointJson, true],
    [original.records[0]!.checkpointJson, library.records[0]!.checkpointJson, false],
  ] as const) {
    const before = JSON.parse(old) as BridgeRuntimeCheckpointV1
    expect(before.schemaId).toBe('sha256:afdce47a4cfe3bc4b6b68803a55926569e8ef681f716e0b382dc13579f15f2c4')
    expect(before.journal.length > 0).toBe(earned)
    const decoded = decodeBridgeRuntimeCheckpoint(updated, limits)
    expect(decoded.checkpoint).toMatchObject({ schemaId: SCHEMA_ID, currentSaveJson: before.currentSaveJson,
      savedSaveJson: before.savedSaveJson, currentStateDigest: before.currentStateDigest, journal: [] })
    const recovered = BridgeSession.fromRuntimeCheckpoint(decoded)
    expect(recovered.gameState.market.tick).toBe(earned ? 10 : 9)
    expect(recovered.gameState.television?.seasons.some(season => season.firstAiring)).toBeFalsy()
    const person = recovered.snapshot().snapshot.talent.talent.profiles.find(row => row.name === 'Inez Mercer')!
    expect(person.starPower).toBe(earned ? 70.29689347894464 : 70)
    expect(person.starRecognition?.firstBreakthrough?.filmTitle ?? null).toBe(earned ? 'The Crimson Archipelago' : null)
  }
})

it('preserves the signed Mac 92 paid pilot before and after its broadcast, without creating a retroactive casting option', () => {
  const file = new URL('./fixtures/bridge/genuine-projection92-runtime/outgoing92.library.json.gz', import.meta.url)
  const raw = gunzipSync(readFileSync(file)).toString('utf8')
  expect(sha256(raw)).toBe('77d1827fb264ed2c5dd38aaceffb92ef3e9fa4799c91e7c8c74e67c52c04320f')
  const limits = DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS
  const original = decodeCampaignStorage(JSON.parse(raw), limits.maxCheckpointBytes, CAMPAIGN_LIBRARY_MAX_RECORDS) as CampaignLibrary
  const { library, session, changed } = loadCampaignLibrary(raw, limits)
  expect(changed && campaignDirty(library, session)).toBe(true)
  expect(library.receipts).toEqual(original.receipts)
  for (const [old, updated, aired] of [
    [original.workingCheckpointJson, library.workingCheckpointJson, true],
    [original.records[0]!.checkpointJson, library.records[0]!.checkpointJson, false],
  ] as const) {
    const before = JSON.parse(old) as BridgeRuntimeCheckpointV1
    expect(before.schemaId).toBe('sha256:c1c7eadbc78fee78b38915dda6e3b2c8bc3206da728bb6115b7313456ccea2ed')
    expect(before.journal.length > 0).toBe(aired)
    const decoded = decodeBridgeRuntimeCheckpoint(updated, limits)
    expect(decoded.checkpoint).toMatchObject({ schemaId: SCHEMA_ID, currentSaveJson: before.currentSaveJson,
      savedSaveJson: before.savedSaveJson, currentStateDigest: before.currentStateDigest, journal: [] })
    const recovered = BridgeSession.fromRuntimeCheckpoint(decoded)
    const state = recovered.gameState
    expect(state.market.tick).toBe(aired ? 6302 : 6301)
    const pilot = state.television!.seasons.find(row => row.seasonId === 'tv-season-3')!
    expect(pilot.deliveredWeek).toBe(6301)
    expect(pilot.firstAiring?.week ?? null).toBe(aired ? 6301 : null)
    expect(pilot.firstAiring?.segments.map(row => row.watched) ?? []).toEqual(aired ? [164, 141, 184, 81] : [])
    expect(state.talent.find(person => person.id === 'intake-120-comedy')!.fame).toBe(6)
    expect(state.television!.pilotPitches!.some(pitch => pitch.outsideRole)).toBe(false)
  }
})

it('keeps the paid television casting and its earlier named offer when the dressing trailer becomes available', () => {
  const fixture = new URL('./fixtures/bridge/genuine-projection93-runtime/outgoing93.library.json.gz', import.meta.url)
  const raw = gunzipSync(readFileSync(fixture)).toString('utf8')
  expect(sha256(raw)).toBe('6675287809b5b09506d288ed894ef2c36dc486b65ffa7a687981594f76f336ce')
  const limits = DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS
  const original = decodeCampaignStorage(JSON.parse(raw), limits.maxCheckpointBytes, CAMPAIGN_LIBRARY_MAX_RECORDS) as CampaignLibrary
  const { library, session, changed } = loadCampaignLibrary(raw, limits)
  expect(changed && campaignDirty(library, session)).toBe(true)
  expect(library.receipts).toEqual(original.receipts)
  expect(library.records[0]!.label).toBe('A new role for Vera')
  for (const [source, converted, paid] of [
    [original.workingCheckpointJson, library.workingCheckpointJson, true],
    [original.records[0]!.checkpointJson, library.records[0]!.checkpointJson, false],
  ] as const) {
    const previous = JSON.parse(source) as BridgeRuntimeCheckpointV1
    expect(previous.schemaId).toBe('sha256:a96a5735fc40d62f2c44ae826f664c267fb1f5d0749c556573090230bac5650c')
    expect(previous.journal.length).toBe(paid ? 1 : 0)
    const restored = decodeBridgeRuntimeCheckpoint(converted, limits)
    expect(restored.checkpoint).toMatchObject({schemaId: SCHEMA_ID, savedSaveJson: previous.savedSaveJson,
      currentSaveJson: previous.currentSaveJson, currentStateDigest: previous.currentStateDigest, journal: []})
    const state = BridgeSession.fromRuntimeCheckpoint(restored).gameState
    expect(state.market.tick).toBe(6311)
    expect(state.studio.cash).toBe(paid ? 226203186.28173155 : 226177826.28173155)
    const offer = state.television!.pilotPitches!.find(p => p.pitchId === 'tv-pitch-26')!.outsideRole
    expect(offer).toMatchObject({status: paid ? 'accepted' : 'offered', fee: 4640, deliveryPremium: 6960, talentId: 'intake-120-comedy'})
    expect(state.ledger.filter(row => row.note === 'tv-receipt-33' && row.amount === -4640)).toHaveLength(paid ? 1 : 0)
    expect(state.placement.facilities.some(f => f.blueprintId === 'star-dressing-trailer')).toBe(false)
  }
})

it('recovers the signed Star trailer and its earlier named studio from the real 94 player before filing an episode schedule', () => {
  const raw = gunzipSync(readFileSync(new URL('./fixtures/bridge/genuine-projection94-runtime/outgoing94.library.json.gz', import.meta.url))).toString('utf8')
  expect(sha256(raw)).toBe('649158dd6f83c7556e67c29dad52cbad4be1b9e2603771ca176740c21266e3be')
  const limits = DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS
  const original = decodeCampaignStorage(JSON.parse(raw), limits.maxCheckpointBytes, CAMPAIGN_LIBRARY_MAX_RECORDS) as CampaignLibrary
  const { library, session, changed } = loadCampaignLibrary(raw, limits)
  expect(changed && campaignDirty(library, session)).toBe(true)
  expect(library.receipts).toEqual(original.receipts)
  expect(library.records[0]!.label).toBe('Dana North — trailer decision')
  const talentId = 'authored-crossover-stage-0000'
  for (const [source, converted, signed] of [
    [original.workingCheckpointJson, library.workingCheckpointJson, true],
    [original.records[0]!.checkpointJson, library.records[0]!.checkpointJson, false],
  ] as const) {
    const prior = JSON.parse(source) as BridgeRuntimeCheckpointV1
    expect(prior.schemaId).toBe('sha256:2f7bef62894772d05bcf5c7e11a7922c851d4a8050771e2e8bb58474da692581')
    expect(prior.journal).toHaveLength(signed ? 2 : 0)
    expect(sha256(prior.currentSaveJson)).toBe(signed
      ? 'e73bc5b2d84d20305052bd72b1ddcdcc1d30056449ea0b4c7465b7333a12ecfc'
      : '506c66b7be7f44763f53db2d157df79f386337a5d4e668c5fc77063d36b0b3c8')
    const restored = decodeBridgeRuntimeCheckpoint(converted, limits)
    expect(restored.checkpoint).toMatchObject({ schemaId: SCHEMA_ID, currentSaveJson: prior.currentSaveJson,
      currentStateDigest: prior.currentStateDigest, savedSaveJson: prior.savedSaveJson, journal: [] })
    const state = BridgeSession.fromRuntimeCheckpoint(restored).gameState
    expect(state.market.tick).toBe(signed ? 416 : 415)
    expect(state.studio.cash).toBe(signed ? 7_952_367 : 8_178_934)
    expect(state.placement.facilities).toContainEqual(expect.objectContaining({ blueprintId: 'star-dressing-trailer', id: 1 }))
    const contract = state.contracts.find(c => c.talentId === talentId)
    if (signed) expect(contract).toMatchObject({ annualSalary: 1_168_708, signingBonus: 210_367, startWeek: 416, endWeekExclusive: 624 })
    else expect(contract).toBeUndefined()
    expect(state.starTrailerAwards ?? []).toHaveLength(signed ? 1 : 0)
    expect(state.ledger.filter(e => e.kind === 'signingBonus' && e.talentId === talentId && e.week === 416 && e.amount === -210_367)).toHaveLength(signed ? 1 : 0)
    expect(state.television?.seasons.some(s => s.episodeSchedule) ?? false).toBe(false)
  }
})

describe('projection 95 episode calendars opened with recorded career peaks', () => {
  const saves = {
    6323: 'b3bc601bd7274bf7e66d1617983d6ee9297e6ea574da535f8c91ac29431813cc',
    6325: '5c783687d3da6010ef06c20237cb684b6154ed8bf7d1f6a34ea8c199290bc365',
    6328: '86f08a80a16027c755ec11d93d16ba0dea95605263a48f8db45af62c6917d98d',
  } as const
  const cases = [
    { name: 'midrun', hash: 'c2416e1605d0d58fd404f642d02a6c20c81ee14b3142dc876c7d75d5932092b7', working: 6325, named: 6323 },
    { name: 'finale', hash: '103da90ce40c47bfb9efec39b8167ee161526cfd92a518442be4d43370f487b7', working: 6328, named: 6328 },
  ] as const
  for (const { name, hash, working, named } of cases) {
    it('restores both signed ' + name + ' slots with their exact earned broadcasts and unchanged Save51 bytes', () => {
      const file = new URL('./fixtures/bridge/genuine-projection95-runtime/' + name + '.library.json.gz', import.meta.url)
      const raw = gunzipSync(readFileSync(file)).toString('utf8')
      expect(sha256(raw)).toBe(hash)
      const limits = DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS
      const original = decodeCampaignStorage(JSON.parse(raw), limits.maxCheckpointBytes, CAMPAIGN_LIBRARY_MAX_RECORDS) as CampaignLibrary
      const { library, changed } = loadCampaignLibrary(raw, limits)
      expect(changed).toBe(true)
      expect(library.receipts).toEqual(original.receipts)
      expect(library.activeCampaignId).toBe(original.activeCampaignId)
      expect(library.records[0]!.label).toBe('After the Last Reel · unfiled, one week to delivery')
      for (const [source, upgraded, week] of [
        [original.workingCheckpointJson, library.workingCheckpointJson, working],
        [original.records[0]!.checkpointJson, library.records[0]!.checkpointJson, named],
      ] as const) {
        const previous = JSON.parse(source) as BridgeRuntimeCheckpointV1
        expect(previous.schemaId).toBe('sha256:b9ee8b76b3029d00addc4fa0d4a55d397692f1be21ce211dd7cefd54170b5711')
        expect(previous.journal).toHaveLength(week === 6323 ? 0 : week === 6325 ? 4 : 9)
        expect(sha256(previous.currentSaveJson)).toBe(saves[week])
        const restored = decodeBridgeRuntimeCheckpoint(upgraded, limits)
        expect(restored.checkpoint).toMatchObject({
          schemaId: SCHEMA_ID, currentSaveJson: previous.currentSaveJson, savedSaveJson: previous.savedSaveJson,
          currentStateDigest: previous.currentStateDigest, journal: [],
        })
        const session = BridgeSession.fromRuntimeCheckpoint(restored)
        expect(session.gameState.market.tick).toBe(week)
        const season = session.gameState.television!.seasons.find(row => row.seasonId === 'tv-season-26')!
        expect(season.episodeSchedule?.aired.map(episode => episode.week) ?? []).toEqual(
          week === 6323 ? [] : week === 6325 ? [6324, 6324] : [6324, 6324, 6325, 6326, 6326, 6327])
        const profiles = session.snapshot().snapshot.talent.talent.profiles
        expect(profiles.length).toBeGreaterThan(0)
        expect(profiles.every(person => person.recordedStarPowerPeak?.current === person.starPower)).toBe(true)
      }
    })
  }
})
