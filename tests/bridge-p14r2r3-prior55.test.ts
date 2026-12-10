import type { GameState } from '../src/core/types.js'
import { cutoverRightsRoot } from '../src/core/rights.js'
import { withEmptyRecovery } from './helpers/recovery-migration-expectation.js'
// ── P14 task 1308-C (new file): the outgoing projection55 runtime-checkpoint consumer for the
// combined R2+R3 increment (projection 55->56, Save 40->41) ──
//
// STAGED FILE. Import paths below are written for this file's INTENDED destination,
// `tests/bridge-p14r2r3-prior55.test.ts` (one level below repo root, beside every other
// `tests/*.test.ts`; fixture URL relative to that same directory). It is physically staged at
// docs/engineering/playability-launch-review/evidence/p14b4-20260919/1308-stage/tests/ and has
// NOT been executed, type-checked, or moved from there by this author.
//
// PRECEDENT MIRRORED: tests/bridge-p14p4p5-opportunities.test.ts's leaf 'B55-3 independently
// migrates genuine54 slots and resets only prior runtime authority' (read in full) — the same
// shape one version bump earlier (prior54->current55). This file is the projection56 successor:
// prior55->current56, consuming the genuine outgoing projection55 checkpoint the parent minted
// and reviewed for exactly this purpose (1307-K closure: "registered as projection-v55 in
// SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS by the R2/R3 increment; its RED/GREEN consumer test
// loads it through the prior-schema path and migrates each Save40 slot to Save41
// independently"). Functions `pinned`/`prior54` in that file are the direct style precedent for
// the `pinned`/`priorCheckpoint` helpers below; not imported (this file stands alone).
//
// FIXTURE (pinned by MANIFEST + provenance, read directly; no other fixture payload gunzipped
// or parsed to derive a fact in this file): `tests/fixtures/p14/genuine-runtime55-pre-r3/
// runtime55-current111-saved110.json.gz`. Provenance (1307-K, 1307 provenance.json, verbatim):
// route "fresh runtime session on the 1306 week-110 Save40 input; save; submit the offered
// advanceWeek intent; restart and replay the command" — built FROM the genuine
// `genuine-v40-r3-outgoing-week110` Save40 input (same fixture family
// p14r3-save-v41.test.ts uses), so its `savedSaveJson` slot (week 110) carries the SAME one
// player termination ledger row / receipt and zero rival termination receipts that file's
// "same-name collision" leaf witnesses; `currentSaveJson` (week 111) is one further public
// week advanced. schemaId sha256:2c377b6fa3c559eee753e7a9d91d4956399cca1a5693edb15adb3de7c4f27158
// (protocolVersion 4, projection 55 — the CURRENT, unbumped, live schema id at this HEAD, per
// `bridge/schema/bridge-schema.ts:281` PROJECTION_VERSION=55 and its $id construction), sessionId
// '1307-outgoing55', stateRevision 1, journalRoutes ['save','command'], journalDigest
// e8b9748d6870e02f99306dd0f534043832e11fbb61b41d640b12f3f3925c2f82, savedSlot {week:110,
// bytes:1094789, sha256:2e717382e952fa0f175f07d5f7055d6d3f37c66eb4bf86a783dd169ae21d2ddc},
// currentSlot {week:111, bytes:1095023,
// sha256:487d8f7eae91d3ec058a5f7f42be21428a2f6a318c3dd459b0cf2ed06985143d}. All facts above are
// read directly from tests/fixtures/p14/genuine-runtime55-pre-r3/MANIFEST.json and
// runtime55-current111-saved110.provenance.json, cross-checked against the actual committed
// checkpoint's own top-level fields (format/checkpointVersion/protocolVersion/schemaId/
// sessionId/stateRevision/journal, all confirmed present) — never derived from running any
// project code.
//
// CURRENT PRODUCTION FACT (RED cause, verified directly against source at this HEAD):
//   - `bridge/schema/bridge-schema.ts:281` PROJECTION_VERSION is 55, not 56; `BRIDGE_SCHEMA.$id`
//     is therefore `urn:project-studio:bridge:protocol-4:projection-55`, not `...-56`.
//   - `SCHEMA_ID` (`bridge/protocol.ts:35`, `schemaIdentity(BRIDGE_SCHEMA)`) is computed from
//     the CURRENT (projection55) schema, so it equals this fixture's own `schemaId` TODAY —
//     the fixture's schema is the LIVE one, not yet a prior one. Once R2/R3 lands, PROJECTION_
//     VERSION moves to 56, SCHEMA_ID changes, and this fixture's schema id must be registered
//     as a PRIOR one — today it is absent from SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.
//   - `validateSaveV42`/`convertV40ToV41`/`migrateToLive`'s Save41 path do not exist yet
//     (same absent-export RED as p14r3-save-v41.test.ts; migrateToLive itself exists today but
//     only chains to V40).
// Every assertion below is therefore RED against unchanged production.

import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it, vi } from 'vitest'
import { PROJECTION_VERSION, PROTOCOL_VERSION, SCHEMA_ID } from '../bridge/protocol.ts'
import { BRIDGE_SCHEMA } from '../bridge/schema/bridge-schema.ts'
import { canonicalJson } from '../bridge/schema/canonical.ts'
import {
  encodeBridgeRuntimeCheckpoint, loadBridgeRuntimeCheckpoint,
  SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS,
} from '../bridge/runtime-checkpoint.ts'
import { LIVE_SAVE_VERSION, exportSave, migrateToLive, validateSaveV40, validateSaveV51, initialP15BRoots } from '../src/core/save.js'

const FIXTURES = new URL('./fixtures/p14/genuine-runtime55-pre-r3/', import.meta.url)
const OLD_SCHEMA = 'sha256:2c377b6fa3c559eee753e7a9d91d4956399cca1a5693edb15adb3de7c4f27158'
const sha = (value: string | Uint8Array): string => createHash('sha256').update(value).digest('hex')

type PriorRuntime = {
  format: string; checkpointVersion: number; protocolVersion: number; schemaId: string
  sessionId: string; stateRevision: number; currentSaveJson: string; savedSaveJson: string
  currentStateDigest: string; savedStateDigest: string; journalDigest: string
  journal: { route: string; commandId: string; requestJson: string; responseJson: string }[]
}

function manifestPin(): void {
  const manifest = readFileSync(new URL('MANIFEST.json', FIXTURES))
  expect(manifest.byteLength).toBe(1270)
  expect(sha(manifest)).toBe('c573009c6a46210750b6f3ab4e52e6beccc54515752baaf75fc10f74f2897fcc')
}

function priorCheckpoint(): { raw: string; value: PriorRuntime } {
  manifestPin()
  const gz = readFileSync(new URL('runtime55-current111-saved110.json.gz', FIXTURES))
  expect(gz.byteLength).toBe(435601)
  expect(sha(gz)).toBe('3e9ca499555dfcca262078329f66030fc0a49f52e350dec38749bb51e2af7447')
  const raw = gunzipSync(gz).toString('utf8')
  expect(Buffer.byteLength(raw, 'utf8')).toBe(4850473)
  expect(sha(raw)).toBe('939da0b79a2b9fbef45b7f71c71e3717d80d885b7c3a2e6244cdebc1bf379036')
  const value = JSON.parse(raw) as PriorRuntime
  expect(value).toMatchObject({
    format: 'project-studio-bridge-runtime-checkpoint', checkpointVersion: 1, protocolVersion: 4,
    schemaId: OLD_SCHEMA, sessionId: '1307-outgoing55', stateRevision: 1,
  })
  expect(value.journal).toHaveLength(2)
  expect(value.journal.map((row) => row.route)).toEqual(['save', 'command'])
  expect(value.journalDigest).toBe('e8b9748d6870e02f99306dd0f534043832e11fbb61b41d640b12f3f3925c2f82')
  expect(value.currentStateDigest).toBe('487d8f7eae91d3ec058a5f7f42be21428a2f6a318c3dd459b0cf2ed06985143d')
  expect(value.savedStateDigest).toBe('2e717382e952fa0f175f07d5f7055d6d3f37c66eb4bf86a783dd169ae21d2ddc')
  expect(Buffer.byteLength(value.currentSaveJson, 'utf8')).toBe(1095023)
  expect(Buffer.byteLength(value.savedSaveJson, 'utf8')).toBe(1094789)
  expect(sha(value.currentSaveJson)).toBe(value.currentStateDigest)
  expect(sha(value.savedSaveJson)).toBe(value.savedStateDigest)
  const currentParsed = JSON.parse(value.currentSaveJson) as { saveVersion: number; state: { market: { tick: number } } }
  const savedParsed = JSON.parse(value.savedSaveJson) as { saveVersion: number; state: { market: { tick: number } } }
  expect(currentParsed.saveVersion).toBe(40); expect(currentParsed.state.market.tick).toBe(111)
  expect(savedParsed.saveVersion).toBe(40); expect(savedParsed.state.market.tick).toBe(110)
  return { raw, value }
}

type Period = { movements: Record<string, number> }
type Business = { account: { periods: Period[] } }
/** The exact 40->41 migration shape asserted independently by p14r3-save-v41.test.ts:
 * `termination: 0` added to every rival period's movements, nothing else. */
function withTerminationZero<T extends { hollywood?: { businesses?: Business[] } | null }>(state: T): T {
  const clone = JSON.parse(JSON.stringify(state)) as T
  for (const business of clone.hollywood?.businesses ?? []) {
    for (const period of business.account.periods) (period.movements as Record<string, number>).termination = 0
  }
  return clone
}
// 1320-A S5: Save42 gives every relationship edge a `sharedCompetitions` counter
// (convertV41ToV42) in addition to the V40->V41 `termination` addition above; a
// genuine V40-or-older previous.state never carried either.
type WithRelationships = { relationships?: readonly { sharedCompetitions?: number }[] }
function withSharedCompetitionsZero<T extends WithRelationships>(state: T): T {
  const clone = JSON.parse(JSON.stringify(state)) as T
  for (const edge of clone.relationships ?? []) (edge as { sharedCompetitions?: number }).sharedCompetitions = 0
  return clone
}
// 1344-N S5: Save43 gives every rival business a `screenplayShelving` root (convertV42ToV43,
// save.ts:10678-10686) in addition to the V41->V42 `sharedCompetitions` addition above; a
// genuine V42-or-older previous.state never carried it.
function withEmptyScreenplayShelving<T extends { hollywood?: { businesses?: Business[] } | null }>(state: T): T {
  const clone = JSON.parse(JSON.stringify(state)) as T
  for (const business of clone.hollywood?.businesses ?? [])
    (business as unknown as { screenplayShelving?: unknown }).screenplayShelving =
      { version: 1, rejections: [], shelved: [], commissionHoldUntilWeek: 0 }
  return clone
}
// 1358-N S5: Save44 gives every relationship edge an empty `competitions` log and a null `romance`
// (convertV43ToV44, save.ts:10776-10781) in addition to the V42->V43 shelving root above; a
// genuine V43-or-older previous.state never carried either.
function withEmptyCompetitionsAndRomance<T extends { relationships?: readonly object[] }>(state: T): T {
  const clone = JSON.parse(JSON.stringify(state)) as T
  for (const edge of clone.relationships ?? []) Object.assign(edge, { competitions: [], romance: null })
  return clone
}
// 1361-N S5: Save45 (convertV44ToV45, save.ts:10980-10984) adds the four P15 roots, empty, at the
// save's own week and back-fills nothing; a genuine V44-or-older previous.state never carried them. The literals
// are this file's own expectation: production's initialP15Roots never defines it (1361-F7 ruling 3).
function withEmptyP15Roots<T extends object>(state: T, week: number): T {
  // P15B (1370-ar): the P15B step (convertToP15BSave) adds its two empty roots at the input's own week and the
  // three loan money kinds at zero on every rival finance period; a genuine V45-or-older old.state never carried them.
  type Period = { movements: Record<string, number> }
  type Business = { account: { periods: Period[] } }
  const h = (state as { hollywood?: { businesses?: Business[] } | null }).hollywood
  const withLoans = h === undefined || h === null || !Array.isArray(h.businesses) ? state : { ...state, hollywood: { ...h,
    businesses: h.businesses.map((b) => ({ ...b, account: { ...b.account, periods: b.account.periods.map((p) => ({
      ...p, movements: { ...p.movements, loanPrincipal: 0, loanInstallment: 0, claimPayment: 0, rightsConsideration: 0, dueDiligenceFee: 0, acquisitionOutlay: 0, estateSaleProceeds: 0 } })) } })) } }
  return { ...withLoans,
    powerRanking: { version: 1, recordedFromWeek: week, snapshots: [] },
    p15Sequence: { version: 1, next: 1 },
    sharedMarket: { version: 1, recordedFromWeek: week, assessments: [] },
    campaignLegacy: { version: 1, recordedFromWeek: week, official: null, endOfRun: null },
    // 1364 (Save46, convertV45ToV46): the null recruitment fund at the save's own week; nothing is inferred.
    foundingFunding: { version: 1, recordedFromWeek: week, fund: null },
    ...initialP15BRoots(week), rights: cutoverRightsRoot(withLoans as unknown as GameState) }
}

describe('P14 1308-C: the outgoing projection55 runtime checkpoint migrates to current56, and each Save40 slot migrates to Save41 independently', () => {
  it('loadBridgeRuntimeCheckpoint migrates the prior-schema checkpoint, resets runtime authority, and migrates both save slots to V41 with only the new key added', () => {
    const old = priorCheckpoint()
    const preimage = old.raw
    const factory = vi.fn(() => '1308-prior55')

    // The schema/projection literals the migration target must already carry.
    expect(PROTOCOL_VERSION).toBe(4)
    expect(PROJECTION_VERSION).toBe(96)
    expect(BRIDGE_SCHEMA.$id).toBe('urn:project-studio:bridge:protocol-4:projection-96')
    expect([...SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS].filter(([id]) => id === OLD_SCHEMA)).toEqual([[OLD_SCHEMA, 'projection-v55']])
    expect(SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.has(SCHEMA_ID)).toBe(false)
    // 1308-D required change 1 / 1308-F item 1 (B55-3-style older-roster pin, mirrored from
    // tests/bridge-p14p4p5-opportunities.test.ts:461-465): this increment only ADDS the one
    // new OLD_SCHEMA entry (1305-A/1304-F's own stated scope), so every OTHER pre-existing
    // entry must survive untouched — a length + canonical-JSON-hash pin catches a regression
    // that silently drops or reorders an unrelated prior-schema entry while adding the new
    // one. Measured identically on the unchanged engine and on the parent's scratch draft
    // (1308-R-prior-roster-probe.txt: olderLength 43 / olderSha identical on both; only
    // `total` differs, 43 -> 44, from the one new entry the draft adds) — so this specific
    // assertion is ALREADY-TRUE today (OLD_SCHEMA isn't registered yet, so excluding it is a
    // no-op over the same 43 pre-existing entries) and stays true as a regression guard once
    // the increment lands.
    // 1358-N P2: outgoing56 (projection-v56) is registered too, so the older count grows to
    // 44; the digest is recomputed by the method the B55-3 pin states
    // (tests/bridge-p14p4p5-opportunities.test.ts).
    const older = [...SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS].filter(([id]) => id !== OLD_SCHEMA)
      .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
    // Projection 62 registers outgoing58–61 as well; exclude only genuine55.
    // Recomputed by the same sorted canonical-pair method; the predecessor retains its 45/fc2e8804 pin.
    // Projection63 adds only authentic outgoing62; same independently reproduced sorted-pair method.
    // Projection64 adds only authenticated outgoing63; independently reproduced sorted-pair method.
    // Projection65 (Sprint 11) adds only the P16 build's outgoing64; same method, which reproduces 51/9270841e on the parent map.
    // Projection66 (Sprint 11 slice B) adds only outgoing65; same method, which reproduces 52/fa11f1c3 on the parent map.
    // Projection67 (P18 Sprint 12) adds only outgoing66; same method, which reproduces 53/9d2a641f on the parent map.
    // Projection68 (P18 Sprint 13 slice B) adds only outgoing67; same method, which reproduces 54/13adc010 on the parent map.
    // Projection69 (playtest-response slice) adds only outgoing68; same method, which reproduces 55/6be7e2a9 on the parent map.
    // Projection70 (ASTRA Sprint 20) adds only outgoing69; same method, which reproduces 56/4cd2f948 on the parent map.
    // Projection71 (ASTRA Sprint 27) adds only outgoing70; same method, run standalone over the registry before this pin was
    // written (sprint27/local/s27-fix1-older-roster-measure.txt), which reproduces 57/47e4ec5e on the parent map.
    // M5.1 adds outgoing71. Compact sorted pairs reproduce the previous digest when that entry is excluded.
    // M7 adds the registered outgoing72 identity; excluding it reproduces the M5.1 pin.
    // Registering outgoing projection 74 retains the previously certified 61 identities.
    // Preserve the released projection-87 registry independently of the newly accepted identity.
    const through94 = older.filter(([id]) => id !== 'sha256:b9ee8b76b3029d00addc4fa0d4a55d397692f1be21ce211dd7cefd54170b5711')
    const through93 = through94.filter(([id]) => id !== 'sha256:2f7bef62894772d05bcf5c7e11a7922c851d4a8050771e2e8bb58474da692581')
    const through92 = through93.filter(([id]) => id !== 'sha256:a96a5735fc40d62f2c44ae826f664c267fb1f5d0749c556573090230bac5650c')
    const through91 = through92.filter(([id]) => id !== 'sha256:c1c7eadbc78fee78b38915dda6e3b2c8bc3206da728bb6115b7313456ccea2ed')
    const through90 = through91.filter(([id]) => id !== 'sha256:afdce47a4cfe3bc4b6b68803a55926569e8ef681f716e0b382dc13579f15f2c4')
    const through89 = through90.filter(([id]) => id !== 'sha256:62af383c5f6bff1a820c1ea305d12ba8a513b19066198cdf3b159b1fb973df63')
    const through88 = through89.filter(([id]) => id !== 'sha256:118bb59b60a3d1abbe7bf8fd63d50b1b07b667139b710505d247026cad1146ba')
    const through87 = through88.filter(([id]) => id !== 'sha256:86acb8cf9932b306287355d3ec908fa00ad2622c550806aa9670a11d4b1a3c5b')
    expect(sha(canonicalJson(through87.filter(([id]) => id !== 'sha256:7b8f54dd9f99a65b49ba43196ad52e5f349a618bac66f13950a748b55d8a944d')))).toBe('f1091f9587b2df7cd361241e22e3440acdb87338169749c678c20a51418fdf73')
    expect(older).toHaveLength(83)
    expect(sha(canonicalJson(through87))).toBe('42f4867a785c4a16d6e3f9c340e4b10ccbe03504fe79317189527dcc8568ea28')
    expect(sha(canonicalJson(through88))).toBe('962940fe0a0f9808c12ea094b3281cf64c6827f10a2fbd7a24b5499b6cad1e7a')
    expect(sha(canonicalJson(through89))).toBe('8f831ce31921e5f1e7eaa79a7f71b0f38630a40b510cce0b74833da53e01016e')
    expect(sha(canonicalJson(through90))).toBe('0ffbc93f80df667089dc134178016aacde69af66b0ef593c400bd3301c762046')
    expect(sha(canonicalJson(through91))).toBe('d99c58ae445a9a986b80dcc4ee02df58b237338f6b4ee98e6b5131eef2906738')
    expect(sha(canonicalJson(through92))).toBe('d056666e221d1b72359fed09a6d4d6b008fc0a57f1d5934b2c98e601d48598bb')
    expect(sha(canonicalJson(through93))).toBe('621b5989a85209a4ddd3851c313568e8e69a396d8c5c2d5f43b18dc1b90103f1')
    expect(sha(canonicalJson(through94))).toBe('d778dfba204b083e590ba4a675e1d8c70a71fd41c1cb533da6ab5fc16f1ae8b1')
    expect(sha(canonicalJson(older))).toBe('efaa7088653020fdc0b84c792d5765ee7ef8f0a08b5fd85a58fed3d16be16a86')

    const loaded = loadBridgeRuntimeCheckpoint(old.raw, undefined, factory)
    expect(loaded.migratedFromProtocolVersion).toBe(4)
    expect(factory).toHaveBeenCalledTimes(1)
    const current = loaded.hydrated.checkpoint
    expect(current).toMatchObject({ schemaId: SCHEMA_ID, sessionId: '1308-prior55', stateRevision: 0, journal: [], journalDigest: sha('[]') })
    expect(current.sessionId).not.toBe(old.value.sessionId) // fresh session id

    for (const slot of ['currentSaveJson', 'savedSaveJson'] as const) {
      const nextRaw = current[slot]
      expect(nextRaw, `${slot} must be present on the migrated checkpoint`).toBeTruthy()
      const previous = validateSaveV40(JSON.parse(old.value[slot]))
      const now = validateSaveV51(JSON.parse(nextRaw!))
      expect(now.saveVersion).toBe(LIVE_SAVE_VERSION)
      // new.state equals old.state with termination:0 added to every rival finance period's
      // movements, and nothing else — the same fact p14r3-save-v41.test.ts asserts directly
      // on the raw fixtures, independently re-derived here through the runtime-checkpoint path.
      expect(now.state).toEqual(withEmptyRecovery(withEmptyP15Roots(withEmptyCompetitionsAndRomance(withEmptyScreenplayShelving(withSharedCompetitionsZero(withTerminationZero(previous.state as never)))), previous.state.market.tick)))
      // slot bytes equal exportSave(migrateToLive(previous)) — the checkpoint's own migration
      // must route through the SAME migrateToLive chain the save-file path uses, not a second,
      // divergent conversion.
      expect(nextRaw).toBe(exportSave(migrateToLive(previous) as never))
    }
    expect(current.currentSaveJson).not.toBe(current.savedSaveJson) // week 111 != week 110

    // Re-encoding the migrated checkpoint loads WITHOUT migration — the migration is a
    // one-time, prior-schema-only event, never repeated on an already-current checkpoint.
    const currentRaw = encodeBridgeRuntimeCheckpoint(current)
    const again = vi.fn(() => { throw new Error('current56 must not migrate again') })
    const reloaded = loadBridgeRuntimeCheckpoint(currentRaw, undefined, again)
    expect(reloaded.migratedFromProtocolVersion).toBeNull()
    expect(again).not.toHaveBeenCalled()
    expect(encodeBridgeRuntimeCheckpoint(reloaded.hydrated.checkpoint)).toBe(currentRaw)

    // The original prior-schema bytes are never mutated by any of the above.
    expect(old.raw).toBe(preimage)
  })
})
