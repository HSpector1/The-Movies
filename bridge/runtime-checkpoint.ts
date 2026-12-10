import { createHash, randomUUID } from 'node:crypto'

import {
  stableStringify,
  importSave,
  LIVE_SAVE_VERSION,
  migrateToLive,
  type LiveSaveFile,
} from '../src/core/index.js'
import { exportSaveJson } from '../ui/src/engine/adapter.ts'
import {
  BRIDGE_SCHEMA,
  PROTOCOL_VERSION,
  SCHEMA_ID,
} from './protocol.ts'
import { canonicalJson } from './schema/canonical.ts'
import type {
  BridgeAcceptedCommandResponse,
  BridgeAcceptedSaveResponse,
  BridgeControlEnvelope,
  BridgeRejectedResponse,
  BridgeSubmitIntentCommand,
} from './schema/bridge-schema.ts'
import { parseWireValue } from './schema/runtime.ts'

export const BRIDGE_RUNTIME_CHECKPOINT_FORMAT = 'project-studio-bridge-runtime-checkpoint' as const
export const BRIDGE_RUNTIME_CHECKPOINT_VERSION = 1 as const
export const LEGACY_BRIDGE_RUNTIME_PROTOCOL_VERSION = 3 as const
export const LEGACY_BRIDGE_RUNTIME_SCHEMA_ID =
  'sha256:3e812c30081ae8c9af3999e8907246c040957dfffedcbcf9909a19c1eeb317ac' as const
// P03A named this the one carry-forward slot; P04A REOPEN retires that ceiling.
// The Owner's durable profile checkpoint proved a real runtime dir can sit on
// ANY historical protocol-4 schema, not just the one immediately prior to the
// running schema, so a single slot fails closed on everything older. This
// constant is kept (unchanged value, still the projection-v8 identity) purely
// because existing call sites already name it; it is now one entry among many
// in SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS below, not a distinguished slot.
export const PREVIOUS_BRIDGE_RUNTIME_PROTOCOL_4_SCHEMA_ID =
  'sha256:0285e92f32c27cd2960df802b3f7ea156a15372f05001ad1f4964c2f25db55b5' as const
const ACCEPTED_P12_SCHEMA_ID =
  'sha256:8b2569b1f925bedf214ee556841fe28b61e544f1f13bb4741c84a0a318e81a85' as const
const R05_NATIVE_FOUNDING_SCHEMA_ID =
  'sha256:c6ab1b2f181b7cbbd1b873a276f0be0516a505f258c3c9ad996042e43e096712' as const

// P04A REOPEN: every distinct protocol-4 schema identity that has ever shipped,
// enumerated by walking the full commit history of
// generated/unity/StudioBridgeDtos.Generated.cs (`git log --format=%h -- <path>`,
// then `git show <sha>:<path> | grep -m1 "Schema identity"` for each commit) and
// collecting every DISTINCT value, excluding the current running schema
// (SCHEMA_ID, whatever the generator mints at HEAD — do not hardcode its hash
// here; earlier such hashes become PRIOR ids in the list below) and the
// protocol-3 legacy identity
// (LEGACY_BRIDGE_RUNTIME_SCHEMA_ID above). The era label mirrors the
// generator's ProjectionVersion constant at the introducing commit. Two
// commits can share a ProjectionVersion number yet still mint distinct schema
// identities when the schema content changed without a version bump — both
// are enumerated (suffixed "-early") because a durable checkpoint written in
// that window would carry the earlier hash, and this map is keyed on the
// hash, not the label.
export const SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS: ReadonlyMap<string, string> = new Map<string, string>([
  ['sha256:b9ee8b76b3029d00addc4fa0d4a55d397692f1be21ce211dd7cefd54170b5711', 'projection-v95'],
  ['sha256:2f7bef62894772d05bcf5c7e11a7922c851d4a8050771e2e8bb58474da692581', 'projection-v94'],
  ['sha256:a96a5735fc40d62f2c44ae826f664c267fb1f5d0749c556573090230bac5650c', 'projection-v93'],
  ['sha256:c1c7eadbc78fee78b38915dda6e3b2c8bc3206da728bb6115b7313456ccea2ed', 'projection-v92'],
  ['sha256:afdce47a4cfe3bc4b6b68803a55926569e8ef681f716e0b382dc13579f15f2c4', 'projection-v91'],
  ['sha256:62af383c5f6bff1a820c1ea305d12ba8a513b19066198cdf3b159b1fb973df63', 'projection-v90'],
  ['sha256:118bb59b60a3d1abbe7bf8fd63d50b1b07b667139b710505d247026cad1146ba', 'projection-v89'],
  ['sha256:86acb8cf9932b306287355d3ec908fa00ad2622c550806aa9670a11d4b1a3c5b', 'projection-v88'],
  ['sha256:7b8f54dd9f99a65b49ba43196ad52e5f349a618bac66f13950a748b55d8a944d', 'projection-v87'],
  ['sha256:f737781beed3a4240f08c36b3b9adac70319f5a8f30ca3a0c5d18ca9e478f667', 'projection-v86'],
  ['sha256:f5092bfa2d6130a47e5b87d3a20f3f72ef894843d9d161d2ba4829a46986f3b7', 'projection-v85'],
  ['sha256:eed312b58cfcd6f4540c5028a43646e2f5aba60e3866bd091bfdf3521282b6a4', 'projection-v84'],
  ['sha256:a9da72ae366dc7224387d460e5876bf21bf7d8623f18b16b1af309a4d94037d9', 'projection-v83'],
  ['sha256:9b433a36a5c9dc47e0e7961ed2d05afaedaa7dea87ea9a2ae4994bd120ef6cd8', 'projection-v82'],
  ['sha256:a4dccad2105a9bc89a8282e15757d52eb3fcf92a6a89d6d848a3138dd4ae594a', 'projection-v81'],
  ['sha256:ad07fa0f59b2cab4ea1291798aa3a33555bf475a0cab520edb06476e32eaa46f', 'projection-v80'],
  // The outgoing Mac campaign preserves the performed background role and the original pre-call save.
  ['sha256:394025be78356301d389a242a3646df372ab3dd45bb1bab29c5106d25c7b37b4', 'projection-v79'],
  // Outgoing land release, with genuine paid and saved parcel acquisitions.
  ['sha256:eb78fa162f65f5b4d953a2b7c7f22d150a0b11a6416c70b46df6cd9f2badb384', 'projection-v78'],
  ['sha256:a45155cd4a2a01c400289297f0f996559bcb650dee9cdb98dda8a8467dcd9965', 'projection-v77'],
  ['sha256:b28cae3a53668d679f92fd65d10ada24224675c9126d6c2b40516010ce337557', 'projection-v76'],
  ['sha256:401e3978d88fc8722cdd5f087e92ac7072197ba855203e53c5b08d64535c657a', 'projection-v74'], // M9 retains both outgoing Save51 slots.
  ['sha256:74229ef2ed01a0b4a27867e6c52248e74263413bf756a0e637f47bbed0b6d287', 'projection-v75'],
  ['sha256:33b1ddb1df8b5666ed8818815c51eb04eb4ab6f82b7167cb8ec175c625249e4b', 'projection-v73'], // M8 preserves both outgoing Save51 slots.
  // M7: retain both Save51 slots of the outgoing native projection 72 checkpoint.
  ['sha256:0b12594dfa16eb25f247bcc26661ab67d3c6d5c689782895be7db6a5ce26201a', 'projection-v72'],
  // M5.1: projection 71 used protocol 4 and live Save51. Preserve both save slots and reset its prior journal.
  ['sha256:3ce933d743ecbcdd15f4eec9c6d243599957393ce3e8aab90875303923a14441', 'projection-v71'],
  // Projection71 (ASTRA Sprint 27): the outgoing70 identity (projection 70, the immutable snapshot 6ddeeb00, tag
  // p18-sprint26-candidate-20261030), prior beneath current71. The Rights desk and the estates join the wire (two quote
  // families, two Industry views, five intent kinds); protocol 4 and Save51 are unchanged, so each slot is already live and
  // takes the governed prior path as identity; the opaque journal resets. Its genuine capture ran on a detached sparse
  // snapshot of 6ddeeb00 (producer docs/engineering/audits/2026-10-22-codebase-review/astra-sprints-22-26/sprint27/
  // bridge-step/tools/capture70.ts in the records repository; tests/fixtures/bridge/genuine-projection70-runtime).
  ['sha256:aaafd0bdf597d3538acc5cb77568dd38de43dd50c7f052767ee40bb8e16ea448', 'projection-v70'],
  // Projection70 (ASTRA Sprint 20, Owner decision E): the outgoing69 identity (projection 69, the immutable snapshot edb1cee4,
  // tag p18-sprint19-checkpoint-20261029), prior beneath current70. The intent option gains `confirmation` (none | required);
  // protocol 4 and Save51 are unchanged, so each slot is already live and takes the governed prior path as identity; the
  // opaque journal resets. Its genuine capture ran on a detached sparse snapshot of edb1cee4 (producer
  // docs/engineering/audits/2026-10-22-codebase-review/astra-sprints-17-21/sprint20/bridge-step/tools/capture69.ts in the
  // records repository; tests/fixtures/bridge/genuine-projection69-runtime).
  ['sha256:6cdb8065eedbfe81d794f6e0a17db71570729ac5701f688ea033b2175bfe4a5a', 'projection-v69'],
  // Projection69 (playtest-response slice, Owner decision 7c): the outgoing68 identity (projection 68, the immutable
  // snapshot b3c179b0, tag p18-sprint16-playtest-candidate-r2-20261028), prior beneath current69. The television
  // cancellation cause gains the tick's automatic `rights` and `participant` cancellations on authority loss (contract
  // §4, §7). Protocol 4 and Save51 are unchanged, so each slot is already live and takes the governed prior path as
  // identity; the opaque journal resets. Its genuine capture ran on an immutable snapshot of b3c179b0 (producer
  // docs/engineering/audits/2026-10-22-codebase-review/playtest-response/bridge-step/tools/capture68.ts in the records
  // repository; tests/fixtures/bridge/genuine-projection68-runtime).
  ['sha256:b91efc9c632b2503a0f5ca0f33a243164e97775b2c13f566746ba004d7835851', 'projection-v68'],
  // P18 Sprint 13 slice B: the outgoing67 identity (projection 67, the P18 Sprint 12 checkpoint 31fdb366 and the slice A
  // candidate alike), prior beneath current68. Protocol 4 and Save51 are unchanged, so each slot is already live and takes
  // the governed prior path as identity; the opaque journal resets. Its genuine capture ran on an immutable snapshot of
  // 31fdb366 (producer docs/engineering/audits/2026-10-22-codebase-review/p18-sprint13/bridge-step/tools/capture67.ts;
  // tests/fixtures/bridge/genuine-projection67-runtime).
  ['sha256:8bd45eec049c6105ed2efee3899cfbb2a440c1b40f536a899b332ffbde3003f0', 'projection-v67'],
  // P18 Sprint 12: the outgoing66 identity (projection 66, the P17 technical checkpoint ecbc42c9 and the P18 candidate
  // 5710f748 alike: the bridge schema folds no save version), prior beneath current67. P18 moved the live save to Save51,
  // so a checkpoint written under 66 carries Save50 slots, which the current-schema path refuses as non-live. Each slot
  // lifts Save50 -> Save51 independently through migrateToLive (version only while no television season exists) and the
  // opaque journal resets. Its genuine capture ran on an immutable snapshot of ecbc42c9 (producer:
  // docs/engineering/audits/2026-10-22-codebase-review/p18-sprint12/bridge-step/tools/capture66.ts;
  // tests/fixtures/bridge/genuine-projection66-runtime).
  ['sha256:589380869e1329a8027b8339b88646761ce6d791376df5fd793e77ae9dd3b96a', 'projection-v66'],
  // Sprint 11 slice B: the outgoing65 identity (projection 65, generated at f8aa097a, landed through 2b1a5b4b), prior
  // beneath current66. Protocol 4 and Save50 are unchanged, so each slot is already live and takes the governed prior
  // path as identity; the opaque journal resets. Its genuine capture ran on 2b1a5b4b (producer:
  // docs/engineering/audits/2026-10-22-codebase-review/p16-sprint11/bridge-slice-b/tools/capture65.ts).
  ['sha256:d57642ad971a0682ae587c8d9c73fdf8b251f28749dd156e53a5c8487b4e6df8', 'projection-v65'],
  // Sprint 11 (review S1): the P16 build's current64 identity (p16-technical-checkpoint-20261027, a5a66c27). P17 moved
  // the live save to Save50 under this same schema, so a checkpoint the P16 build wrote carries it with Save49 slots,
  // which the current-schema path refuses as non-live. Projection 65 makes it prior: each slot lifts Save49 -> Save50
  // independently through migrateToLive and the opaque journal resets. A 64 checkpoint the P17 build already wrote
  // (Save50 slots) takes the same path, where migrateToLive changes nothing.
  // Install only with its original-runtime capture verified (tests/fixtures/p16/genuine-projection64-runtime).
  ['sha256:57f12ee28d21aa47c7514afa1c058105a10f10a9e76d400d664e97c23dc90272', 'projection-v64'],
  // Authentic outgoing63: install only after its original-runtime capture is verified.
  ['sha256:23a3092f1aadae0a5796fcfab93af36fe5551260685cdc2df128a93e670e24c1', 'projection-v63'],
  // Authentic generated outgoing62, before retained-writing projection63.
  ['sha256:2b94e6df66cd5b45e398861c8130085434d4bb9c4d0cf9bdcb97607699799604', 'projection-v62'],
  // Exact earned outgoing61, before disclosed terminal script write-off quote terms.
  ['sha256:7d23fdb9a710175afb88208170cfe5692510febe06fb898a3ccd95edc9c53306', 'projection-v61'],
  // Exact earned outgoing60 before paid-report and absorption quote wire families.
  ['sha256:8bf350135c7a8b69b4fc2258d1082f452047d37964d0d58b6cc8ceefc87153e4', 'projection-v60'],
  // Exact earned outgoing59 canonical identity before absorption snapshot enum extension.
  ['sha256:6347433150a8ed3988573840bfa22621d5f5aa35b3d053b25ff5e6700ad02dcd', 'projection-v59'],
  // Actual shipped P15B projection58, before the F40 presentation boundary.
  ['sha256:13b7933fdd1e3dc9851dd08630e46efd43e70227f5e0c6f6cf130d885752ab74', 'projection-v58'],
  // Actual shipped outgoing57; preserve independent prior slot migration and discard its opaque journal.
  ['sha256:74826ef419bfa816647b3de156de3e24fb50327879e207c844c1e1a12b9c1253', 'projection-v57'],
  // Relationship slice B: the outgoing56 identity (the contract manifest's schemaId before the
  // projection-57 bump). Each Save41-Save43 slot lifts to Save44 independently; prior
  // session/journal authority resets.
  ['sha256:349b2d3ec0614f2c9a6c481888e826651c230c6bcc9c84b2b13a82b566bfcec1', 'projection-v56'],
  // R2/R3: genuine1307 preserves an outgoing55 current111/saved110 checkpoint.
  // Each Save40 slot lifts to Save41 independently; prior session/journal authority resets.
  ['sha256:2c377b6fa3c559eee753e7a9d91d4956399cca1a5693edb15adb3de7c4f27158', 'projection-v55'],
  // P4/P5: genuine1221 preserves outgoing54 current-waived/saved-earned slots.
  // Independently migrate Save39; prior session/revision/journal authority resets.
  ['sha256:9c5bba3fcc58e857fe57e33623a86f096cd04e00547bea8f2dae3a656025b302', 'projection-v54'],
  // P3: genuine1117 preserves outgoing53 natural and waiver checkpoints.
  // Each Save38 slot lifts independently; prior session/journal authority resets.
  ['sha256:d59e144e4077f669804ca87dd6184ef23bd44c9d93e44eb795f2b66350926a4d', 'projection-v53'],
  // C.3: genuine953 preserves outgoing52 current208/saved207 and its journal.
  // Both Save37 slots lift separately; prior journal/session authority resets.
  ['sha256:f036ccdd62c4ac2a700a27796631e1c4f8c85f9cccfb14ac6850083fb8dba5f2', 'projection-v52'],
  // C.2-RM875: genuine outgoing51 current670/saved669 and its actual nonempty
  // journal were preserved by872 before this projection-only boundary. Save37
  // slots stay exact; old session/revision/journal authority follows the prior path.
  ['sha256:a690e6f9e6f93f3a78f8eed8eaa20a1532a9ebd82812b0bc9414a04fdcb5968f', 'projection-v51'],
  // Record 840: genuine outgoing runtime50 checkpoints were preserved before
  // this boundary (824 and 842). Each current/saved slot independently lifts
  // to Save37; historical response journals do not become current-schema proof.
  ['sha256:e2d354dcbae1a6dc93a2367756512c14243b11be202a26107de0c81a4f3e0698', 'projection-v50'],
  // P14B.8: exact OUTGOING projection-49 identity (Save V32 / rules 4, no waiver quote
  // family and no `supersededByPromiseId`/`progress` on the promise history row), minted
  // at 4cba7090 and frozen in tests/fixtures/p14/genuine-projection49-runtime BEFORE this
  // bump (T0a, record 744 §7). Registered in the SAME commit as the bump, never later:
  // `validateVersionedRecord` strands every durable checkpoint written under an
  // unregistered identity. Save V32 does not move in B.8, so both slots migrate as
  // identity.
  ['sha256:60af24c58bc4bea8f04e7fc818f8401daeadd87da91252e60cfcf3ee028d8e1b', 'projection-v49'],
  // P14B.6: exact OUTGOING projection-48 identity (Save V31, no relationship DTO),
  // minted at 43817117 and frozen in tests/fixtures/p14/genuine-projection48-runtime
  // BEFORE this bump (T0, record 697); every durable checkpoint written under it takes
  // the governed prior path. Save V31 does not move in B.6, so both slots migrate as
  // identity.
  ['sha256:00c0075bef257634956da7d16d117a145d203047e7169c643156b7971c4c7fec', 'projection-v48'],
  // P14B.5: exact OUTGOING projection-47 identity (Save V30 / rules 4), minted at
  // 027155e7 and frozen in tests/fixtures/p14/genuine-projection47-runtime; every
  // durable checkpoint written under it takes the governed prior path.
  ['sha256:6f6b48805aadcf14d456614d87bf1571eb1ce0d9aa0bc44f604e7976f4f85538', 'projection-v47'],
  // P14B.4: exact OUTGOING projection-46 identity (Save V29 / rules 3), minted at
  // c06db6ea and frozen in tests/fixtures/p14/genuine-projection46-runtime; every
  // durable checkpoint written under it takes the governed prior path.
  ['sha256:584bdd8565030f049d548b1af4fcbf8c517ca7c9150016736f632f1ef8fcb98c', 'projection-v46'],
  // P14B.2: exact outgoing projection-45 identity; T1 froze a genuine checkpoint
  // before this bump. Missing older identities are not fabricated by this entry.
  ['sha256:5b2a4ca93d930e90a288db55bb5cc3fdc8eea070ef51fa1450a193a325bd755d', 'projection-v45'],
  // Projections 32–44 are RETIRED, not missing: RETIRED_PROTOCOL_4_SCHEMA_IDS below.
  // R3-N7-SIM-01: the OUTGOING projection-31 identity, minted by the N4/N5/N6
  // read-model deltas and carried by every durable checkpoint written before the
  // read-only `operationsEvents` section advanced the running schema to
  // projection 32. Appended per the schema-bump law above.
  ['sha256:c9c07d6febe4afee7f7c27c991acdfa1c86b6c3a7f5dff8528d7fa5ad72e43a1', 'projection-v31'],
  // R3-N4-SIM-20: the OUTGOING projection-30 identity, minted at 4dd667dc
  // ("Implement initial P13A synchronized sound candidate") and carried by every
  // durable checkpoint written before the N4/N5/N6 read-model deltas advanced the
  // running schema to projection 31. Appended per the schema-bump law above.
  ['sha256:e64a3b659e4247b98631f1caa1f0e9eb0b6016aac92b0f46be590360ff9cee48', 'projection-v30'],
  // P13A: exact accepted P12 protocol 4/projection 29/Save V19 identity.
  [ACCEPTED_P12_SCHEMA_ID, 'projection-v29'],
  // R05 Profile calendar label: preserve the actual outgoing native 4/28/V19
  // checkpoints through the existing governed migration (new logical session).
  [R05_NATIVE_FOUNDING_SCHEMA_ID, 'projection-v28'],
  // P12A: actual outgoing accepted P11 schema; inner V18 migrates at each own week.
  ['sha256:97940e51e0566bed80231b223e5b7303a45d62db8d698f693e525eb244775211', 'projection-v27'],
  // P11 exact production locations: authentic outgoing ready 4/26/V18.
  ['sha256:2b339a6a8b3e5add0726b7eaac9ce8746e235d8b6111a6816f890ff56afdffd1', 'projection-v26'],
  // P11 ready extensions: authentic outgoing core control 4/25/V18.
  ['sha256:fe9bf4558dc12abc5f258ba8b8f581242e06361cfbae8ae31d8c676f6c7a6460', 'projection-v25'],
  // P11 core P2: authentic outgoing 4/24/V18; named recorded capital rows advance projection to 25.
  ['sha256:204a71924bd8c2e8ae9af47591226894b3e42f62457da3cc20ed6b106ede611a', 'projection-v24'],
  // projection-v4-early: 720826b "authenticate durable runtime sessions" — the
  // first protocol-4 schema; superseded two days later within the same
  // generator ProjectionVersion=4 label by the entry below.
  ['sha256:ba9cd199704f66d375585d0bec2128c950618a3ba6a8cf0845a5550fde41659f', 'projection-v4-early'],
  // projection-v4: d0223c1 "raw Week-0 founding opening with GUI cast choice" —
  // the identity carried by the Owner's stuck durable profile checkpoint that
  // opened this P04A REOPEN lane.
  ['sha256:f84ae77ec59a0d7ca7cdd89115456504ddecbde2c6e3839936e4951bd65bce61', 'projection-v4'],
  // projection-v5: de32b41 "LL-CP9 founding-arrival view, treasury pulse,
  // founding at Core minimum"
  ['sha256:be7ed660d04ed9b1056f48e946f86f26c10cab42b950a273d57ad9cba372f5bb', 'projection-v5'],
  // projection-v6: 72c373c "projection v6 — Madden-style arrival stats (fame,
  // work ethic, market standing)"
  ['sha256:15033cf9ca43be65abcb25fc6f910f9487ac23056090126ec7d3e2353f6ce587', 'projection-v6'],
  // projection-v7: 57fde6f "projection v7 — the specialty signal and the
  // payroll pulse"
  ['sha256:7e3af4db0d3d18cdeaab00082e0034f304a9141f46ea87e9e64e5a99d985483c', 'projection-v7'],
  // projection-v8: 6761178 "projection v8 — the signed roster becomes
  // authoritative" — this was the P03A single carry-forward slot
  // (PREVIOUS_BRIDGE_RUNTIME_PROTOCOL_4_SCHEMA_ID above); referenced by name
  // here so existing call sites that import that constant keep working.
  [PREVIOUS_BRIDGE_RUNTIME_PROTOCOL_4_SCHEMA_ID, 'projection-v8'],
  // projection-v9-early: a75b20c "projection v9 — the Development board and
  // the commission quote seam" — superseded eleven minutes later within the
  // same generator ProjectionVersion=9 label by the entry below.
  ['sha256:510f08e4a551827a30e0f3d93bbe09fa5ddadbd39366b4dcfa93530500c7979c', 'projection-v9-early'],
  // projection-v9: 2ddf080 "the commission catalog names the genres"
  ['sha256:80f2f0fcd14d1b25e713c2624286a6c05a98c53ea5cfcb2b47612f8c030f5e47', 'projection-v9'],
  // projection-v10: 84c47d4 "P04A — casting projection v10 + quote union +
  // SaveV15 cutover" (also c056f2b, a same-day generator fix that reproduces
  // the identical hash — one P04A-interim value, not two).
  ['sha256:92317ec179456cdc5bd5cc7c4ca47dd066b768a9e2e45519f1263ef921a211a4', 'projection-v10'],
  // projection-v11: the P04A.3-accepted / P05A-static-contract-gate identity —
  // the OUTGOING schema of the P05A W2 projection bump to v12 (the schema-bump
  // law: at every projection/schema bump, append the outgoing identity here so
  // durable checkpoints written under it keep migrating).
  ['sha256:01f15efc8fc33fd810b051242857385ca23b5e1c775b357db1bfe5a70e907e1e', 'projection-v11'],
  // projection-v12-stale-urn: the P05A W2 WIP-branch intermediate — v12
  // content under a canonical $id still reading projection-11 (the W2 range
  // review's F2). Never in any campaign branch or player build; appended per
  // the schema-bump law because checkpoints written by W2–W4 dev/proof runs
  // on the WIP branch carry it.
  ['sha256:a481d14f3810ffbafcba2bbf509db7340263f3f0fd665a059507a1567d98923d', 'projection-v12-stale-urn'],
  // projection-v12: 93895b7..e2ab80d "P05A closed Production projection"
  // through P05A.2 — the identity every P05-era Owner checkpoint carries.
  ['sha256:a6f374596e956800f9547ad538fdd859c01bda3460aac8b877279c67686c6f4b', 'projection-v12'],
  // P06A W2 (the schema-bump law above, obeyed): the P05A.3-sealed identity —
  // the one the final-P05 Owner checkpoint carries — became prior the moment
  // projection 14 minted the P06 identity.
  ['sha256:0474ceafd6c148f329fe99eac328c79ed0b0caf906e0f7442b7f3cf0fe40cb4f', 'projection-v13'],
  // projection-v14: the accepted P06 identity, recorded in the P07 Owner
  // acceptance receipt. P07 omitted it when projection 15 became current;
  // AUD-001 restores the existing governed migration for those durable profiles.
  ['sha256:71529afdcb8e5cf645ab136efb9685256da0039e86d989bfab97b7b2cc5d9a8b', 'projection-v14'],
  // projection-v15: the P07-accepted identity (campaign c4c65db4 / TS da848225,
  // schema ddce1c39…) — the OUTGOING schema of the P08A W2 projection bump to
  // v16 (the schema-bump law, obeyed): every accepted P07 profile and candidate
  // checkpoint carries it and keeps migrating.
  ['sha256:ddce1c399ac4ff58327b296a0600428ac3f3346b84f3639e66e48e53a65fbe99', 'projection-v15'],
  // P08A W2 — projection 16 (Standing & Studio History section); superseded by P09's projection 17.
  ['sha256:85a6d125960dce49b4775f842d7b56d7360c81cef3638cd819057c79c99f0236', 'projection-v16'],
  // projection-v17-early: 71a879be — the first projection-17 identity (placement quote
  // family), superseded within the same ProjectionVersion=17 label by W1b (roads +
  // bare-lot journey beat); a checkpoint written in that window carries this hash.
  ['sha256:c9dad9f3d8bb94445db1a5425d90db3f9894da9354f47a07992ff96261cfc399', 'projection-v17-early'],
  // projection-v17-w1b: 33a362d — roads on the wire + the bare-lot journey beat;
  // superseded within ProjectionVersion=17 by W5 (the Set commission family).
  ['sha256:eb95add0fc06a54d19998c4707dd0b0ba861a22cfee6d8e6631499beeea18e25', 'projection-v17-w1b'],
  // projection-v17: fee206fa — the sealed P09 projection-17 identity (Set commission quote
  // family, lot.setCatalog); superseded by projection 18 (P10A W0, people profiles/roster).
  ['sha256:18de162d1a9da3034378f71cec3d3b3f109ea91df8c1a8d40469924108b36e78', 'projection-v17'],
  // projection-v18: af8c19c — the P10 person route (people profiles / roster / attention);
  // superseded by projection 19 (P10-R1 contract actions on the wire, the contract quote family).
  ['sha256:ea5d645f34a472f4710b9273b225d6f15433d6d17ae8ed1af3c03686a225c8c4', 'projection-v18'],
  // projection-v19: frozen recovery base 1b5eb8f08c81c7d9c639058c3e28b21b9c1f8e84,
  // independently pinned from its generated DTO header. Recovery projection 20
  // widens the hiring context; existing profiles retain the governed prior path.
  ['sha256:6a2c01feaf02c931a8c41bbf2090f8af003b89a492d77135d7aab2b42a8d3dc9', 'projection-v19'],
  // projection-v20: outgoing recovery source 91e760f328adcfd62de6ae576dcb959612af09e3,
  // independently pinned from its generated DTO header and retained public runtime.
  // Owner UX projection 21 uses the existing governed prior-checkpoint migration.
  ['sha256:d3338cb713385cc23414e6a17293a5900871764f0eeaed19698e17634e74740b', 'projection-v20'],
  // P11 outgoing accepted 4/21/V18, pinned by the Owner acceptance receipt.
  ['sha256:1bad05a95c284e64ceaef54c276f2dd0ccad8ca3ef1b12198068bb61b85198c9', 'projection-v23'],
  ['sha256:b779faa92227bd1f2e623ad04d0899c87e7ddc60ce43f9ae9c39a7626c20a83d', 'projection-v22'],
  ['sha256:625377a2804a681da3be209da02850e221ae33ac5f58b727f6395736ad607ad1', 'projection-v21'],
])

// Owner decision 20A (audit L-22 / BRIDGE-03, 2026-10-22 review): projections 32–44 are RETIRED.
// Each identity below shipped 2026-09-16..18 (one per generator bump, read from the
// "Schema identity" header of generated/unity/StudioBridgeDtos.Generated.cs at the named
// commit), but no genuine checkpoint written under any of them exists in the repository or the
// local evidence, so registering one on the governed prior path would mean fabricating its
// fixture. No durable profile from this range is expected to load: the schemaId refusal in
// hydrateAndEncodeBridgeRuntimeCheckpoint names the retired projection instead of migrating it.
// Move an entry into SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS only with a genuine fixture of it.
export const RETIRED_PROTOCOL_4_SCHEMA_IDS: ReadonlyMap<string, string> = new Map<string, string>([
  ['sha256:b3a76d197481175c3a4a615f634cf227ae00b95981625df3f67784b307fc9e5c', 'projection-v32'], // 2906aef5
  ['sha256:9ee4bcff04e06d47fa672f6091d3f9eac98c3a19829260fd9587ab22d06d55f6', 'projection-v33'], // c67d5cd3
  ['sha256:eeebeedefeaa734290081eccb2b8e3701f95df3db2d66fd33a314581b99965b2', 'projection-v34'], // 877aad57
  ['sha256:889c83c6278aaf54fc392282bb555ce03f61f8381e20cc62618e0106cf6f1da3', 'projection-v35'], // c18abe8a
  ['sha256:c2247716204c53ecab8f23d0aa0fae64676fada87d76024487d5f69c56ffe74c', 'projection-v36'], // 8334a3f9
  ['sha256:2158ef1606497912f8589b5ae6496e55d4d73a2ee687e4b1867837c593af7aa8', 'projection-v37'], // aba67618
  ['sha256:baecd21e5fbfd4f13bd08b7af132d4b05fe24a40f1b38cd19d2782d9e2d0851e', 'projection-v38'], // 06f05cf5
  ['sha256:bdd3e666c84dce94c8ae65415fc5878e61c4616574c1a57d1f2951cb793d2213', 'projection-v39'], // 25298f5a
  ['sha256:3283d0fd2117eeb2935711bbc633eb9659c1b228bc9db9ecdf5161b7b196e791', 'projection-v40'], // 66220629
  ['sha256:16b8432222d8cccf08be3fa056db4b4c975f39648ac67cd57d103a4c74663365', 'projection-v41'], // 87aac7de
  ['sha256:a3f8b03c00eee8e7c18b7f7c5d1f56c884f96d6173f5ab59ed7396911f56e981', 'projection-v42'], // 562cdf2d
  ['sha256:95351b9d1af70fd7d890dc6d8dc75ac40430d059f87fec526a42707b1f7bb1c7', 'projection-v43'], // cea19cf2
  ['sha256:05e53f126b28c601a2ed80fb614347da571c90946b65808f111f77bf7bdd5392', 'projection-v44'], // b39e646f
])

export const DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS = Object.freeze({
  // R05 week8791 measured an exact Save receipt of 49.6 MB and a 133.5 MB
  // single-save outer1. Preserve retry bytes with reviewed, bounded headroom.
  // This capacity rebaseline does not satisfy the original save-growth target.
  maxCheckpointBytes: 192 * 1024 * 1024,
  maxJournalEntries: 512,
  maxJournalBytes: 64 * 1024 * 1024,
})

/** Session-facing short name; the longer export remains for format-specific call sites. */
export const DEFAULT_BRIDGE_RUNTIME_LIMITS = DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS

export type BridgeRuntimeCheckpointLimits = {
  maxCheckpointBytes: number
  maxJournalEntries: number
  maxJournalBytes: number
}

export type BridgeRuntimeLimits = BridgeRuntimeCheckpointLimits

export type BridgeRuntimeJournalRoute = 'command' | 'save' | 'load'

export type BridgeRuntimeJournalEntryV1 = {
  route: BridgeRuntimeJournalRoute
  commandId: string
  requestJson: string
  responseJson: string
}

export type BridgeRuntimeJournalEntry = BridgeRuntimeJournalEntryV1

export type BridgeRuntimeCheckpointV1 = {
  format: typeof BRIDGE_RUNTIME_CHECKPOINT_FORMAT
  checkpointVersion: typeof BRIDGE_RUNTIME_CHECKPOINT_VERSION
  protocolVersion: typeof PROTOCOL_VERSION
  schemaId: typeof SCHEMA_ID
  sessionId: string
  stateRevision: number
  currentSaveJson: string
  currentStateDigest: string
  savedSaveJson: string | null
  savedStateDigest: string | null
  journalDigest: string
  journal: readonly BridgeRuntimeJournalEntryV1[]
}

/** A strict checkpoint and its canonical bytes from the same validation pass.
 * Public objects remain mutable; consumers must validate them again on import.
 */
export type EncodedBridgeRuntimeCheckpoint = {
  checkpoint: BridgeRuntimeCheckpointV1
  encoded: string
}

export type BridgeRuntimeJournalResponse =
  | BridgeAcceptedCommandResponse
  | BridgeAcceptedSaveResponse
  | BridgeRejectedResponse

type HydratedEntryBase = BridgeRuntimeJournalEntryV1 & {
  response: BridgeRuntimeJournalResponse
}

export type HydratedBridgeRuntimeJournalEntry =
  | HydratedEntryBase & {
      route: 'command'
      request: BridgeSubmitIntentCommand
      response: BridgeAcceptedCommandResponse | BridgeRejectedResponse
    }
  | HydratedEntryBase & {
      route: 'save'
      request: BridgeControlEnvelope
      response: BridgeAcceptedSaveResponse | BridgeRejectedResponse
    }
  | HydratedEntryBase & {
      route: 'load'
      request: BridgeControlEnvelope
      response: BridgeAcceptedCommandResponse | BridgeRejectedResponse
    }

export type HydratedBridgeRuntimeCheckpoint = {
  checkpoint: BridgeRuntimeCheckpointV1
  currentSave: CurrentEnvelopeSave
  savedSave: CurrentEnvelopeSave | null
  journal: readonly HydratedBridgeRuntimeJournalEntry[]
  checkpointBytes: number
  journalBytes: number
}

export type LoadedBridgeRuntimeCheckpoint = {
  hydrated: HydratedBridgeRuntimeCheckpoint
  migratedFromProtocolVersion:
    | typeof LEGACY_BRIDGE_RUNTIME_PROTOCOL_VERSION
    | typeof PROTOCOL_VERSION
    | null
}

export type CreateBridgeRuntimeCheckpointInput = {
  sessionId: string
  stateRevision: number
  currentSaveJson: string
  savedSaveJson: string | null
  journal: readonly BridgeRuntimeJournalEntryV1[]
}

export class BridgeRuntimeCheckpointError extends Error {
  constructor(
    readonly checkpointPath: string,
    message: string,
  ) {
    super(`${checkpointPath}: ${message}`)
    this.name = 'BridgeRuntimeCheckpointError'
  }
}

export class BridgeRuntimeCheckpointCapacityError extends BridgeRuntimeCheckpointError {
  constructor(checkpointPath: string, message: string) {
    super(checkpointPath, message)
    this.name = 'BridgeRuntimeCheckpointCapacityError'
  }
}

/** The next entry fits an empty journal, so a logical-session rollover can recover safely. */
export class BridgeRuntimeCheckpointHistoryFullError extends BridgeRuntimeCheckpointCapacityError {
  constructor(readonly capacityCause: BridgeRuntimeCheckpointCapacityError) {
    super(
      capacityCause.checkpointPath,
      'the existing replay journal reached its bound; logical-session rollover is required',
    )
    this.name = 'BridgeRuntimeCheckpointHistoryFullError'
  }
}

const CHECKPOINT_KEYS = [
  'format',
  'checkpointVersion',
  'protocolVersion',
  'schemaId',
  'sessionId',
  'stateRevision',
  'currentSaveJson',
  'currentStateDigest',
  'savedSaveJson',
  'savedStateDigest',
  'journalDigest',
  'journal',
] as const

const JOURNAL_ENTRY_KEYS = [
  'route',
  'commandId',
  'requestJson',
  'responseJson',
] as const

const DIGEST_PATTERN = /^[0-9a-f]{64}$/

function fail(path: string, message: string): never {
  throw new BridgeRuntimeCheckpointError(path, message)
}

function capacityFail(path: string, message: string): never {
  throw new BridgeRuntimeCheckpointCapacityError(path, message)
}

function exactRecord(
  value: unknown,
  path: string,
  expectedKeys: readonly string[],
): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return fail(path, 'must be a plain object')
  }
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) {
    return fail(path, 'must be a plain object')
  }
  if (Object.getOwnPropertySymbols(value).length > 0) {
    return fail(path, 'must not contain symbol properties')
  }
  const record = value as Record<string, unknown>
  const actualKeys = Object.getOwnPropertyNames(record)
  for (const key of expectedKeys) {
    if (!Object.prototype.hasOwnProperty.call(record, key)) {
      fail(path, `is missing required field ${JSON.stringify(key)}`)
    }
  }
  const allowed = new Set(expectedKeys)
  const unknown = actualKeys.find((key) => !allowed.has(key))
  if (unknown !== undefined) {
    fail(path, `has unknown field ${JSON.stringify(unknown)}`)
  }
  return record
}

function requireString(value: unknown, path: string, allowEmpty = false): string {
  if (typeof value !== 'string' || (!allowEmpty && value.length === 0)) {
    return fail(path, `must be ${allowEmpty ? 'a' : 'a non-empty'} string`)
  }
  return value
}

function requireRevision(value: unknown, path: string): number {
  if (!Number.isSafeInteger(value) || (value as number) < 0 || (value as number) > 2_147_483_647) {
    return fail(path, 'must be an integer from 0 through 2147483647')
  }
  return value as number
}

function requireDigest(value: unknown, path: string): string {
  const digest = requireString(value, path)
  if (!DIGEST_PATTERN.test(digest)) {
    fail(path, 'must be a lowercase SHA-256 digest')
  }
  return digest
}

function requireNullableString(value: unknown, path: string): string | null {
  if (value === null) return null
  return requireString(value, path)
}

function digest(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex')
}

function validateLimits(limits: BridgeRuntimeCheckpointLimits): BridgeRuntimeCheckpointLimits {
  const positive = (value: number, name: string): number => {
    if (!Number.isSafeInteger(value) || value < 1) {
      fail(`limits.${name}`, 'must be a positive safe integer')
    }
    return value
  }
  const nonNegative = (value: number, name: string): number => {
    if (!Number.isSafeInteger(value) || value < 0) {
      fail(`limits.${name}`, 'must be a non-negative safe integer')
    }
    return value
  }
  return {
    maxCheckpointBytes: positive(limits.maxCheckpointBytes, 'maxCheckpointBytes'),
    maxJournalEntries: nonNegative(limits.maxJournalEntries, 'maxJournalEntries'),
    maxJournalBytes: nonNegative(limits.maxJournalBytes, 'maxJournalBytes'),
  }
}

function parseCanonicalJson(json: string, path: string): unknown {
  let parsed: unknown
  try {
    parsed = JSON.parse(json) as unknown
  } catch (error) {
    fail(path, `is not valid JSON: ${(error as Error).message}`)
  }
  if (canonicalJson(parsed) !== json) {
    fail(path, 'must use canonical JSON with no leading or trailing whitespace')
  }
  return parsed
}

// P06A W2: the W1 compatibility window is CLOSED. The P06 schema identity is
// minted (projection 14) and the P05A.3 identity (`0474ceaf…`) is registered
// prior above — every pre-P06 checkpoint now takes the governed prior path
// (journal discarded as opaque history, saves re-imported through the
// canonical chain). A CURRENT-schema checkpoint is therefore always written
// by this build and always carries live V16 bytes.
type CurrentEnvelopeSave = LiveSaveFile

function validateCanonicalCurrentSave(
  saveJson: string,
  path: string,
  cache: Map<string, CurrentEnvelopeSave>,
): CurrentEnvelopeSave {
  const cached = cache.get(saveJson)
  if (cached !== undefined) return cached
  let imported
  try {
    imported = importSave(saveJson)
  } catch (error) {
    fail(path, `is not a valid TypeScript save: ${(error as Error).message}`)
  }
  if (imported.saveVersion !== LIVE_SAVE_VERSION) {
    fail(path, `must be a current V${LIVE_SAVE_VERSION} save, received V${String(imported.saveVersion)}`)
  }
  // importSave just validated this local JSON object. Compare its exact canonical
  // bytes using the same serializer as exportSave, without a second validation.
  if (stableStringify(imported) !== saveJson) {
    fail(path, `must preserve the canonical V${LIVE_SAVE_VERSION} save bytes exactly`)
  }
  const current = imported as CurrentEnvelopeSave
  cache.set(saveJson, current)
  return current
}

function parseRequest(
  route: BridgeRuntimeJournalRoute,
  json: string,
  path: string,
): BridgeSubmitIntentCommand | BridgeControlEnvelope {
  const parsed = parseCanonicalJson(json, path)
  try {
    return route === 'command'
      ? parseWireValue(BRIDGE_SCHEMA.$defs.StudioBridgeIntentRequest, parsed)
      : parseWireValue(BRIDGE_SCHEMA.$defs.StudioBridgeControlRequest, parsed)
  } catch (error) {
    fail(path, `does not match the ${route} request contract: ${(error as Error).message}`)
  }
}

function parseResponse(
  route: BridgeRuntimeJournalRoute,
  json: string,
  path: string,
): BridgeRuntimeJournalResponse {
  const parsed = parseCanonicalJson(json, path)
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return fail(path, 'must be a bridge response object')
  }
  const accepted = (parsed as Record<string, unknown>)['accepted']
  try {
    if (accepted === false) {
      return parseWireValue(BRIDGE_SCHEMA.$defs.StudioBridgeRejectedResponse, parsed)
    }
    if (accepted !== true) {
      return fail(`${path}.accepted`, 'must be true or false')
    }
    return route === 'save'
      ? parseWireValue(BRIDGE_SCHEMA.$defs.StudioBridgeSaveResponse, parsed)
      : parseWireValue(BRIDGE_SCHEMA.$defs.StudioBridgeAcceptedCommandResponse, parsed)
  } catch (error) {
    if (error instanceof BridgeRuntimeCheckpointError) throw error
    fail(path, `does not match the ${route} response contract: ${(error as Error).message}`)
  }
}

function requireRoute(value: unknown, path: string): BridgeRuntimeJournalRoute {
  if (value === 'command' || value === 'save' || value === 'load') return value
  return fail(path, 'must be command, save, or load')
}

function hydrateEntry(
  value: unknown,
  index: number,
  sessionId: string,
  stateRevision: number,
  saveCache: Map<string, CurrentEnvelopeSave>,
): HydratedBridgeRuntimeJournalEntry {
  const path = `checkpoint.journal[${String(index)}]`
  const record = exactRecord(value, path, JOURNAL_ENTRY_KEYS)
  const route = requireRoute(record['route'], `${path}.route`)
  const commandId = requireString(record['commandId'], `${path}.commandId`)
  const requestJson = requireString(record['requestJson'], `${path}.requestJson`)
  const responseJson = requireString(record['responseJson'], `${path}.responseJson`)
  const request = parseRequest(route, requestJson, `${path}.requestJson`)
  const response = parseResponse(route, responseJson, `${path}.responseJson`)

  if (request.commandId !== commandId) {
    fail(path, 'commandId does not match the canonical request')
  }
  if (request.sessionId !== sessionId) {
    fail(path, 'request sessionId does not match the checkpoint session')
  }
  if (request.schemaId !== SCHEMA_ID) {
    fail(path, 'request schemaId does not match the checkpoint schema')
  }
  if (response.commandId !== commandId) {
    fail(path, 'response commandId does not match the journal identity')
  }
  if (response.sessionId !== sessionId) {
    fail(path, 'response sessionId does not match the checkpoint session')
  }
  if (response.schemaId !== SCHEMA_ID) {
    fail(path, 'response schemaId does not match the checkpoint schema')
  }
  if (response.stateRevision > stateRevision) {
    fail(path, 'response revision is newer than the checkpoint state')
  }
  requireDigest(response.stateDigest, `${path}.responseJson.stateDigest`)

  if (response.accepted) {
    const expectedRevision = route === 'save'
      ? request.expectedStateRevision
      : request.expectedStateRevision + 1
    if (response.stateRevision !== expectedRevision) {
      fail(path, `accepted ${route} response revision does not match its request`)
    }
    if (route === 'save') {
      const acceptedSave = response as BridgeAcceptedSaveResponse
      validateCanonicalCurrentSave(acceptedSave.saveJson, `${path}.responseJson.saveJson`, saveCache)
      if (digest(acceptedSave.saveJson) !== acceptedSave.stateDigest) {
        fail(path, 'accepted save response digest does not match its V15 bytes')
      }
    }
  } else {
    const allowedReasons = route === 'command'
      ? ['STALE_REVISION', 'INTENT_NOT_AVAILABLE', 'ENGINE_REJECTED']
      : route === 'save'
        ? ['STALE_REVISION']
        : ['STALE_REVISION', 'NO_SAVE', 'SAVE_REJECTED']
    if (!allowedReasons.includes(response.reasonCode)) {
      fail(path, `${response.reasonCode} is not a journalable ${route} rejection`)
    }
    if (
      response.reasonCode === 'STALE_REVISION' &&
      response.stateRevision === request.expectedStateRevision
    ) {
      fail(path, 'STALE_REVISION must identify a different authoritative revision')
    }
    if (
      response.reasonCode !== 'STALE_REVISION' &&
      response.stateRevision !== request.expectedStateRevision
    ) {
      fail(path, `${response.reasonCode} must preserve the expected authoritative revision`)
    }
  }

  const base = { route, commandId, requestJson, responseJson, request, response }
  if (route === 'command') {
    return base as HydratedBridgeRuntimeJournalEntry & { route: 'command' }
  }
  if (route === 'save') {
    return base as HydratedBridgeRuntimeJournalEntry & { route: 'save' }
  }
  return base as HydratedBridgeRuntimeJournalEntry & { route: 'load' }
}

function journalEntryBytes(entry: BridgeRuntimeJournalEntryV1): number {
  return Buffer.byteLength(canonicalJson(entry), 'utf8')
}

type SupportedPriorProtocolVersion =
  | typeof LEGACY_BRIDGE_RUNTIME_PROTOCOL_VERSION
  | typeof PROTOCOL_VERSION

// Widened (P04A REOPEN): was the two-member literal union
// `LEGACY_BRIDGE_RUNTIME_SCHEMA_ID | PREVIOUS_BRIDGE_RUNTIME_PROTOCOL_4_SCHEMA_ID`.
// The set of accepted protocol-4 identities is now a runtime map
// (SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS), so it cannot be expressed as a
// closed compile-time literal union; membership is checked at the dispatch
// site (loadBridgeRuntimeCheckpoint) instead.
type SupportedPriorSchemaId = typeof LEGACY_BRIDGE_RUNTIME_SCHEMA_ID | string

// Used only by the protocol-3 legacy path below — protocol-4 prior imports
// never hydrate/parse journal bodies under the current contract (see
// migratePriorProtocol4Checkpoint's compatibility-boundary comment).
function migratePriorContractJson(
  json: string,
  path: string,
  priorProtocolVersion: SupportedPriorProtocolVersion,
  priorSchemaId: SupportedPriorSchemaId,
): string {
  const parsed = parseCanonicalJson(json, path)
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return fail(path, 'must be a bridge contract object')
  }
  const record = parsed as Record<string, unknown>
  if (record['protocolVersion'] !== priorProtocolVersion) {
    fail(`${path}.protocolVersion`, `must be ${String(priorProtocolVersion)}`)
  }
  if (record['schemaId'] !== priorSchemaId) {
    fail(`${path}.schemaId`, 'does not match the supported prior bridge schema')
  }
  return canonicalJson({
    ...record,
    protocolVersion: PROTOCOL_VERSION,
    schemaId: SCHEMA_ID,
  })
}

// Protocol-3 legacy import — UNCHANGED law (kept byte-for-byte from the prior
// single-path implementation; only the two former parameters are now fixed
// `const`s naming what was always their one caller). Still hydrates/parses
// every journal request and response body under the CURRENT contract via
// hydrateEntry, and still cross-checks the terminal journal response against
// the root revision/digest/week and the latest accepted save. Do not change
// this function to "fix" it to match the protocol-4 compatibility boundary
// below — the frozen law is explicit that protocol-3 law stays untouched.
function migrateLegacyProtocol3Checkpoint(
  bytes: string,
  configuredLimits: BridgeRuntimeCheckpointLimits,
  createSessionId: () => string,
): LoadedBridgeRuntimeCheckpoint {
  const priorProtocolVersion = LEGACY_BRIDGE_RUNTIME_PROTOCOL_VERSION
  const priorSchemaId = LEGACY_BRIDGE_RUNTIME_SCHEMA_ID
  const limits = validateLimits(configuredLimits)
  const byteLength = Buffer.byteLength(bytes, 'utf8')
  if (byteLength > limits.maxCheckpointBytes) {
    capacityFail('checkpoint', `uses ${String(byteLength)} bytes; maximum is ${String(limits.maxCheckpointBytes)}`)
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(bytes) as unknown
  } catch (error) {
    fail('checkpoint', `is not valid JSON: ${(error as Error).message}`)
  }
  const record = exactRecord(parsed, 'checkpoint', CHECKPOINT_KEYS)
  if (record['format'] !== BRIDGE_RUNTIME_CHECKPOINT_FORMAT) {
    fail('checkpoint.format', `must be ${JSON.stringify(BRIDGE_RUNTIME_CHECKPOINT_FORMAT)}`)
  }
  if (record['checkpointVersion'] !== BRIDGE_RUNTIME_CHECKPOINT_VERSION) {
    fail('checkpoint.checkpointVersion', `must be ${String(BRIDGE_RUNTIME_CHECKPOINT_VERSION)}`)
  }
  if (record['protocolVersion'] !== priorProtocolVersion) {
    fail(
      'checkpoint.protocolVersion',
      `must be ${String(priorProtocolVersion)} for forward migration`,
    )
  }
  if (record['schemaId'] !== priorSchemaId) {
    fail('checkpoint.schemaId', 'does not match the supported prior bridge schema')
  }

  const legacySessionId = requireString(record['sessionId'], 'checkpoint.sessionId')
  const stateRevision = requireRevision(record['stateRevision'], 'checkpoint.stateRevision')
  const currentSaveJson = requireString(record['currentSaveJson'], 'checkpoint.currentSaveJson')
  const currentStateDigest = requireDigest(record['currentStateDigest'], 'checkpoint.currentStateDigest')
  const savedSaveJson = requireNullableString(record['savedSaveJson'], 'checkpoint.savedSaveJson')
  const savedStateDigest = record['savedStateDigest'] === null
    ? null
    : requireDigest(record['savedStateDigest'], 'checkpoint.savedStateDigest')
  const journalDigest = requireDigest(record['journalDigest'], 'checkpoint.journalDigest')
  if (!Array.isArray(record['journal'])) fail('checkpoint.journal', 'must be an array')
  if (record['journal'].length > limits.maxJournalEntries) {
    capacityFail(
      'checkpoint.journal',
      `contains ${String(record['journal'].length)} entries; maximum is ${String(limits.maxJournalEntries)}`,
    )
  }

  const saveCache = new Map<string, CurrentEnvelopeSave>()
  const currentSave = validateCanonicalCurrentSave(currentSaveJson, 'checkpoint.currentSaveJson', saveCache)
  if (digest(currentSaveJson) !== currentStateDigest) {
    fail('checkpoint.currentStateDigest', 'does not match currentSaveJson')
  }
  if ((savedSaveJson === null) !== (savedStateDigest === null)) {
    fail('checkpoint.savedStateDigest', 'must be null exactly when savedSaveJson is null')
  }
  let savedSave: CurrentEnvelopeSave | null = null
  if (savedSaveJson !== null) {
    savedSave = validateCanonicalCurrentSave(savedSaveJson, 'checkpoint.savedSaveJson', saveCache)
    if (digest(savedSaveJson) !== savedStateDigest) {
      fail('checkpoint.savedStateDigest', 'does not match savedSaveJson')
    }
  }
  if ((priorSchemaId as string) === PREVIOUS_BRIDGE_RUNTIME_PROTOCOL_4_SCHEMA_ID) {
    if (currentSave.state.founding !== null) {
      fail(
        'checkpoint.currentSaveJson',
        'previous protocol-4 production authority cannot contain an open founding draft',
      )
    }
    if (savedSave !== null && savedSave.state.founding !== null) {
      fail(
        'checkpoint.savedSaveJson',
        'previous protocol-4 production authority cannot contain an open founding draft',
      )
    }
  }

  const identities = new Set<string>()
  const normalizedJournal: BridgeRuntimeJournalEntryV1[] = []
  let totalJournalBytes = 0
  let previousResponseRevision = -1
  let lastAcceptedSaveJson: string | null = null
  for (let index = 0; index < record['journal'].length; index++) {
    const path = `checkpoint.journal[${String(index)}]`
    const legacy = exactRecord(record['journal'][index], path, JOURNAL_ENTRY_KEYS)
    const route = requireRoute(legacy['route'], `${path}.route`)
    const commandId = requireString(legacy['commandId'], `${path}.commandId`)
    const requestJson = requireString(legacy['requestJson'], `${path}.requestJson`)
    const responseJson = requireString(legacy['responseJson'], `${path}.responseJson`)
    if (identities.has(commandId)) fail(`${path}.commandId`, 'duplicates an earlier journal identity')

    const hydrated = hydrateEntry({
      route,
      commandId,
      requestJson: migratePriorContractJson(
        requestJson,
        `${path}.requestJson`,
        priorProtocolVersion,
        priorSchemaId,
      ),
      responseJson: migratePriorContractJson(
        responseJson,
        `${path}.responseJson`,
        priorProtocolVersion,
        priorSchemaId,
      ),
    }, index, legacySessionId, stateRevision, saveCache)
    if (hydrated.response.stateRevision < previousResponseRevision) {
      fail(path, 'response revisions must be non-decreasing')
    }
    if (hydrated.response.stateRevision === stateRevision) {
      if (hydrated.response.stateDigest !== currentStateDigest ||
          hydrated.response.gameWeek !== currentSave.state.market.tick) {
        fail(path, 'terminal response does not match the current checkpoint state')
      }
    }
    if (hydrated.route === 'save' && hydrated.response.accepted) {
      lastAcceptedSaveJson = hydrated.response.saveJson
    }
    identities.add(commandId)
    previousResponseRevision = hydrated.response.stateRevision
    const normalized = { route, commandId, requestJson, responseJson }
    normalizedJournal.push(normalized)
    totalJournalBytes += journalEntryBytes(normalized)
    if (totalJournalBytes > limits.maxJournalBytes) {
      capacityFail(
        'checkpoint.journal',
        `uses ${String(totalJournalBytes)} bytes; maximum is ${String(limits.maxJournalBytes)}`,
      )
    }
  }
  if (normalizedJournal.length === 0 && stateRevision !== 0) {
    fail('checkpoint.stateRevision', 'must be 0 when the journal is empty')
  }
  if (normalizedJournal.length > 0 && previousResponseRevision !== stateRevision) {
    fail('checkpoint.stateRevision', 'must equal the terminal journal response revision')
  }
  if (lastAcceptedSaveJson !== null && savedSaveJson !== lastAcceptedSaveJson) {
    fail('checkpoint.savedSaveJson', 'does not match the latest accepted save journal response')
  }
  if (journalDigest !== digest(canonicalJson(normalizedJournal))) {
    fail('checkpoint.journalDigest', 'does not match the canonical journal bytes')
  }

  const normalizedLegacy = {
    format: BRIDGE_RUNTIME_CHECKPOINT_FORMAT,
    checkpointVersion: BRIDGE_RUNTIME_CHECKPOINT_VERSION,
    protocolVersion: priorProtocolVersion,
    schemaId: priorSchemaId,
    sessionId: legacySessionId,
    stateRevision,
    currentSaveJson,
    currentStateDigest,
    savedSaveJson,
    savedStateDigest,
    journalDigest,
    journal: normalizedJournal,
  }
  if (bytes !== `${canonicalJson(normalizedLegacy)}\n`) {
    fail('checkpoint', 'must be canonical JSON followed by exactly one LF')
  }

  const nextSessionId = requireString(createSessionId(), 'migration.sessionId')
  if (nextSessionId === legacySessionId) {
    fail('migration.sessionId', 'must differ from the prior logical session')
  }
  const checkpoint = createBridgeRuntimeCheckpoint({
    sessionId: nextSessionId,
    stateRevision: 0,
    currentSaveJson,
    savedSaveJson,
    journal: [],
  }, limits)
  return {
    hydrated: hydrateBridgeRuntimeCheckpoint(checkpoint, limits),
    migratedFromProtocolVersion: priorProtocolVersion,
  }
}

// Parse then live-migrate a prior save slot through the EXISTING core save
// path — `importSave` then `migrateToV17` (accepts V1..V17, refuses malformed
// or unknown versions loudly; the same two-step chain `bridge/session.ts`'s
// own `importSaveJsonCurrent` wraps, and what the ui adapter's `importSaveJson`
// mirrors) — then re-serialize via `exportSaveJson`. This is the
// ONLY place a prior identity's save bytes are interpreted; the surrounding
// checkpoint envelope and journal are handled as opaque bytes (see
// migratePriorProtocol4Checkpoint below).
function importPriorSaveViaCanonicalChain(
  json: string,
  path: string,
): { json: string; state: LiveSaveFile['state'] } {
  let migrated: LiveSaveFile
  try {
    migrated = migrateToLive(importSave(json))
  } catch (error) {
    fail(path, `is not a save the current save contract can import: ${(error as Error).message}`)
  }
  return { json: exportSaveJson(migrated.state), state: migrated.state }
}

// Unified prior import (P04A REOPEN) for ANY enumerated protocol-4 identity in
// SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.
//
// COMPATIBILITY BOUNDARY: a prior protocol-4 checkpoint's journal is opaque,
// discarded history. This function verifies the checkpoint ENVELOPE and
// journal STRUCTURE against the original bytes exactly (exact keys, exact
// format/checkpointVersion/protocolVersion/schemaId, canonical-JSON-plus-LF
// against the normalized record, array bounds, per-entry exact keys, valid
// route strings, non-empty ids, unique commandIds, and the journalDigest/
// currentStateDigest/savedStateDigest byte digests) — but it never parses or
// hydrates a journal entry's requestJson/responseJson body under the current
// contract, and it never checks savedSaveJson against a journal response.
// Prior journal bodies were shaped under a schema up to seven versions removed
// from the one running now; there is no meaning-preserving way to replay them
// under today's contract, and the documented migration cost already discards
// the journal outright (stateRevision resets to 0, journal becomes []). Only
// the two authoritative V15 save slots are living state, and only they are
// interpreted — via the existing core save path, never invented.
function migratePriorProtocol4Checkpoint(
  bytes: string,
  configuredLimits: BridgeRuntimeCheckpointLimits,
  createSessionId: () => string,
  priorSchemaId: string,
): LoadedBridgeRuntimeCheckpoint {
  const limits = validateLimits(configuredLimits)
  const byteLength = Buffer.byteLength(bytes, 'utf8')
  if (byteLength > limits.maxCheckpointBytes) {
    capacityFail('checkpoint', `uses ${String(byteLength)} bytes; maximum is ${String(limits.maxCheckpointBytes)}`)
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(bytes) as unknown
  } catch (error) {
    fail('checkpoint', `is not valid JSON: ${(error as Error).message}`)
  }
  const record = exactRecord(parsed, 'checkpoint', CHECKPOINT_KEYS)
  if (record['format'] !== BRIDGE_RUNTIME_CHECKPOINT_FORMAT) {
    fail('checkpoint.format', `must be ${JSON.stringify(BRIDGE_RUNTIME_CHECKPOINT_FORMAT)}`)
  }
  if (record['checkpointVersion'] !== BRIDGE_RUNTIME_CHECKPOINT_VERSION) {
    fail('checkpoint.checkpointVersion', `must be ${String(BRIDGE_RUNTIME_CHECKPOINT_VERSION)}`)
  }
  if (record['protocolVersion'] !== PROTOCOL_VERSION) {
    fail(
      'checkpoint.protocolVersion',
      `must be ${String(PROTOCOL_VERSION)} for forward migration`,
    )
  }
  if (record['schemaId'] !== priorSchemaId) {
    fail('checkpoint.schemaId', 'does not match the supported prior bridge schema')
  }

  const priorSessionId = requireString(record['sessionId'], 'checkpoint.sessionId')
  const priorStateRevision = requireRevision(record['stateRevision'], 'checkpoint.stateRevision')
  const currentSaveJson = requireString(record['currentSaveJson'], 'checkpoint.currentSaveJson')
  const currentStateDigest = requireDigest(record['currentStateDigest'], 'checkpoint.currentStateDigest')
  const savedSaveJson = requireNullableString(record['savedSaveJson'], 'checkpoint.savedSaveJson')
  const savedStateDigest = record['savedStateDigest'] === null
    ? null
    : requireDigest(record['savedStateDigest'], 'checkpoint.savedStateDigest')
  const journalDigest = requireDigest(record['journalDigest'], 'checkpoint.journalDigest')
  if (!Array.isArray(record['journal'])) fail('checkpoint.journal', 'must be an array')
  if (record['journal'].length > limits.maxJournalEntries) {
    capacityFail(
      'checkpoint.journal',
      `contains ${String(record['journal'].length)} entries; maximum is ${String(limits.maxJournalEntries)}`,
    )
  }

  // Old-artifact integrity ON THE ORIGINAL BYTES: a plain byte digest, never a
  // schema/version check — the raw currentSaveJson/savedSaveJson may be any
  // pre-V15 canonical save shape.
  if (digest(currentSaveJson) !== currentStateDigest) {
    fail('checkpoint.currentStateDigest', 'does not match currentSaveJson')
  }
  if ((savedSaveJson === null) !== (savedStateDigest === null)) {
    fail('checkpoint.savedStateDigest', 'must be null exactly when savedSaveJson is null')
  }
  if (savedSaveJson !== null && digest(savedSaveJson) !== savedStateDigest) {
    fail('checkpoint.savedStateDigest', 'does not match savedSaveJson')
  }

  // Journal: opaque discarded history for prior identities (see the
  // compatibility-boundary comment above). Verify structure and identity only
  // — never parse requestJson/responseJson, never cross-check against the
  // save slots or the root revision.
  const identities = new Set<string>()
  const normalizedJournal: BridgeRuntimeJournalEntryV1[] = []
  let totalJournalBytes = 0
  for (let index = 0; index < record['journal'].length; index++) {
    const path = `checkpoint.journal[${String(index)}]`
    const raw = exactRecord(record['journal'][index], path, JOURNAL_ENTRY_KEYS)
    const route = requireRoute(raw['route'], `${path}.route`)
    const commandId = requireString(raw['commandId'], `${path}.commandId`)
    const requestJson = requireString(raw['requestJson'], `${path}.requestJson`)
    const responseJson = requireString(raw['responseJson'], `${path}.responseJson`)
    if (identities.has(commandId)) fail(`${path}.commandId`, 'duplicates an earlier journal identity')
    identities.add(commandId)
    const normalized = { route, commandId, requestJson, responseJson }
    normalizedJournal.push(normalized)
    totalJournalBytes += journalEntryBytes(normalized)
    if (totalJournalBytes > limits.maxJournalBytes) {
      capacityFail(
        'checkpoint.journal',
        `uses ${String(totalJournalBytes)} bytes; maximum is ${String(limits.maxJournalBytes)}`,
      )
    }
  }
  if (journalDigest !== digest(canonicalJson(normalizedJournal))) {
    fail('checkpoint.journalDigest', 'does not match the canonical journal bytes')
  }

  const normalizedPrior = {
    format: BRIDGE_RUNTIME_CHECKPOINT_FORMAT,
    checkpointVersion: BRIDGE_RUNTIME_CHECKPOINT_VERSION,
    protocolVersion: PROTOCOL_VERSION,
    schemaId: priorSchemaId,
    sessionId: priorSessionId,
    stateRevision: priorStateRevision,
    currentSaveJson,
    currentStateDigest,
    savedSaveJson,
    savedStateDigest,
    journalDigest,
    journal: normalizedJournal,
  }
  if (bytes !== `${canonicalJson(normalizedPrior)}\n`) {
    fail('checkpoint', 'must be canonical JSON followed by exactly one LF')
  }

  // Save import via the canonical chain (§2b): parse + live-migrate + re-serialize.
  const migratedCurrent = importPriorSaveViaCanonicalChain(currentSaveJson, 'checkpoint.currentSaveJson')
  const migratedSaved = savedSaveJson === null
    ? null
    : importPriorSaveViaCanonicalChain(savedSaveJson, 'checkpoint.savedSaveJson')

  // R05 natively saves unfinished campaigns. Only its verified predecessor
  // may carry an already-V19, strictly validated Hollywood founding draft;
  // the historical production-only guard remains for every earlier schema.
  const nativeR05Draft = (original: string, state: LiveSaveFile['state']): boolean =>
    (priorSchemaId === R05_NATIVE_FOUNDING_SCHEMA_ID || priorSchemaId === ACCEPTED_P12_SCHEMA_ID) &&
    JSON.parse(original).saveVersion === 19 && state.hollywood != null
  if (migratedCurrent.state.founding !== null && !nativeR05Draft(currentSaveJson, migratedCurrent.state)) {
    fail(
      'checkpoint.currentSaveJson',
      'previous protocol-4 production authority cannot contain an open founding draft',
    )
  }
  if (migratedSaved !== null && migratedSaved.state.founding !== null && !nativeR05Draft(savedSaveJson!, migratedSaved.state)) {
    fail(
      'checkpoint.savedSaveJson',
      'previous protocol-4 production authority cannot contain an open founding draft',
    )
  }

  const nextSessionId = requireString(createSessionId(), 'migration.sessionId')
  if (nextSessionId === priorSessionId) {
    fail('migration.sessionId', 'must differ from the prior logical session')
  }
  const checkpoint = createBridgeRuntimeCheckpoint({
    sessionId: nextSessionId,
    stateRevision: 0,
    currentSaveJson: migratedCurrent.json,
    savedSaveJson: migratedSaved === null ? null : migratedSaved.json,
    journal: [],
  }, limits)
  return {
    hydrated: hydrateBridgeRuntimeCheckpoint(checkpoint, limits),
    migratedFromProtocolVersion: PROTOCOL_VERSION,
  }
}

function migratePriorCheckpoint(
  bytes: string,
  configuredLimits: BridgeRuntimeCheckpointLimits,
  createSessionId: () => string,
  priorProtocolVersion: SupportedPriorProtocolVersion,
  priorSchemaId: SupportedPriorSchemaId,
): LoadedBridgeRuntimeCheckpoint {
  if (priorProtocolVersion === LEGACY_BRIDGE_RUNTIME_PROTOCOL_VERSION) {
    return migrateLegacyProtocol3Checkpoint(bytes, configuredLimits, createSessionId)
  }
  return migratePriorProtocol4Checkpoint(bytes, configuredLimits, createSessionId, priorSchemaId)
}

function hydrateAndEncodeBridgeRuntimeCheckpoint(
  value: unknown,
  configuredLimits: BridgeRuntimeCheckpointLimits,
): { hydrated: HydratedBridgeRuntimeCheckpoint; encoded: string } {
  const limits = validateLimits(configuredLimits)
  const record = exactRecord(value, 'checkpoint', CHECKPOINT_KEYS)
  if (record['format'] !== BRIDGE_RUNTIME_CHECKPOINT_FORMAT) {
    fail('checkpoint.format', `must be ${JSON.stringify(BRIDGE_RUNTIME_CHECKPOINT_FORMAT)}`)
  }
  if (record['checkpointVersion'] !== BRIDGE_RUNTIME_CHECKPOINT_VERSION) {
    fail('checkpoint.checkpointVersion', `must be ${String(BRIDGE_RUNTIME_CHECKPOINT_VERSION)}`)
  }
  if (record['protocolVersion'] !== PROTOCOL_VERSION) {
    fail('checkpoint.protocolVersion', `must be ${String(PROTOCOL_VERSION)}`)
  }
  if (record['schemaId'] !== SCHEMA_ID) {
    const retired = typeof record['schemaId'] === 'string' ? RETIRED_PROTOCOL_4_SCHEMA_IDS.get(record['schemaId']) : undefined
    fail('checkpoint.schemaId', retired === undefined
      ? 'does not match the running TypeScript bridge schema'
      : `does not match the running TypeScript bridge schema: ${retired} is retired (Owner decision 20A: ` +
        'projections 32–44 have no genuine checkpoint to migrate from), so a profile written under it does not load')
  }

  const sessionId = requireString(record['sessionId'], 'checkpoint.sessionId')
  const stateRevision = requireRevision(record['stateRevision'], 'checkpoint.stateRevision')
  const currentSaveJson = requireString(record['currentSaveJson'], 'checkpoint.currentSaveJson')
  const currentStateDigest = requireDigest(record['currentStateDigest'], 'checkpoint.currentStateDigest')
  const savedSaveJson = requireNullableString(record['savedSaveJson'], 'checkpoint.savedSaveJson')
  const savedStateDigest = record['savedStateDigest'] === null
    ? null
    : requireDigest(record['savedStateDigest'], 'checkpoint.savedStateDigest')
  const journalDigest = requireDigest(record['journalDigest'], 'checkpoint.journalDigest')
  if (!Array.isArray(record['journal'])) {
    fail('checkpoint.journal', 'must be an array')
  }
  if (record['journal'].length > limits.maxJournalEntries) {
    capacityFail(
      'checkpoint.journal',
      `contains ${String(record['journal'].length)} entries; maximum is ${String(limits.maxJournalEntries)}`,
    )
  }

  const saveCache = new Map<string, CurrentEnvelopeSave>()
  const currentSave = validateCanonicalCurrentSave(currentSaveJson, 'checkpoint.currentSaveJson', saveCache)
  if (digest(currentSaveJson) !== currentStateDigest) {
    fail('checkpoint.currentStateDigest', 'does not match currentSaveJson')
  }
  if ((savedSaveJson === null) !== (savedStateDigest === null)) {
    fail('checkpoint.savedStateDigest', 'must be null exactly when savedSaveJson is null')
  }
  const savedSave = savedSaveJson === null
    ? null
    : validateCanonicalCurrentSave(savedSaveJson, 'checkpoint.savedSaveJson', saveCache)
  if (savedSaveJson !== null && digest(savedSaveJson) !== savedStateDigest) {
    fail('checkpoint.savedStateDigest', 'does not match savedSaveJson')
  }

  const identities = new Set<string>()
  const hydratedJournal: HydratedBridgeRuntimeJournalEntry[] = []
  const normalizedJournal: BridgeRuntimeJournalEntryV1[] = []
  let previousResponseRevision = -1
  let lastAcceptedSaveJson: string | null = null
  let totalJournalBytes = 0
  for (let index = 0; index < record['journal'].length; index++) {
    const hydrated = hydrateEntry(
      record['journal'][index],
      index,
      sessionId,
      stateRevision,
      saveCache,
    )
    if (identities.has(hydrated.commandId)) {
      fail(`checkpoint.journal[${String(index)}].commandId`, 'duplicates an earlier journal identity')
    }
    if (hydrated.response.stateRevision < previousResponseRevision) {
      fail(`checkpoint.journal[${String(index)}]`, 'response revisions must be non-decreasing')
    }
    identities.add(hydrated.commandId)
    previousResponseRevision = hydrated.response.stateRevision
    if (hydrated.response.stateRevision === stateRevision) {
      if (hydrated.response.stateDigest !== currentStateDigest) {
        fail(
          `checkpoint.journal[${String(index)}].responseJson.stateDigest`,
          'does not match the current checkpoint state at the same revision',
        )
      }
      if (hydrated.response.gameWeek !== currentSave.state.market.tick) {
        fail(
          `checkpoint.journal[${String(index)}].responseJson.gameWeek`,
          'does not match the current checkpoint state at the same revision',
        )
      }
    }
    if (hydrated.route === 'save' && hydrated.response.accepted) {
      lastAcceptedSaveJson = hydrated.response.saveJson
    }
    hydratedJournal.push(hydrated)
    const normalized = {
      route: hydrated.route,
      commandId: hydrated.commandId,
      requestJson: hydrated.requestJson,
      responseJson: hydrated.responseJson,
    }
    normalizedJournal.push(normalized)
    totalJournalBytes += journalEntryBytes(normalized)
    if (totalJournalBytes > limits.maxJournalBytes) {
      capacityFail(
        'checkpoint.journal',
        `uses ${String(totalJournalBytes)} bytes; maximum is ${String(limits.maxJournalBytes)}`,
      )
    }
  }
  if (hydratedJournal.length === 0 && stateRevision !== 0) {
    fail('checkpoint.stateRevision', 'must be 0 when the journal is empty')
  }
  if (hydratedJournal.length > 0 && previousResponseRevision !== stateRevision) {
    fail(
      'checkpoint.stateRevision',
      'must equal the terminal journal response revision',
    )
  }
  if (lastAcceptedSaveJson !== null && savedSaveJson !== lastAcceptedSaveJson) {
    fail(
      'checkpoint.savedSaveJson',
      'does not match the latest accepted save journal response',
    )
  }
  const computedJournalDigest = digest(canonicalJson(normalizedJournal))
  if (journalDigest !== computedJournalDigest) {
    fail('checkpoint.journalDigest', 'does not match the canonical journal bytes')
  }

  const checkpoint: BridgeRuntimeCheckpointV1 = {
    format: BRIDGE_RUNTIME_CHECKPOINT_FORMAT,
    checkpointVersion: BRIDGE_RUNTIME_CHECKPOINT_VERSION,
    protocolVersion: PROTOCOL_VERSION,
    schemaId: SCHEMA_ID,
    sessionId,
    stateRevision,
    currentSaveJson,
    currentStateDigest,
    savedSaveJson,
    savedStateDigest,
    journalDigest,
    journal: normalizedJournal,
  }
  const encoded = `${canonicalJson(checkpoint)}\n`
  const totalCheckpointBytes = Buffer.byteLength(encoded, 'utf8')
  if (totalCheckpointBytes > limits.maxCheckpointBytes) {
    capacityFail(
      'checkpoint',
      `uses ${String(totalCheckpointBytes)} bytes; maximum is ${String(limits.maxCheckpointBytes)}`,
    )
  }
  return {
    hydrated: {
      checkpoint,
      currentSave,
      savedSave,
      journal: hydratedJournal,
      checkpointBytes: totalCheckpointBytes,
      journalBytes: totalJournalBytes,
    },
    encoded,
  }
}

export function hydrateBridgeRuntimeCheckpoint(
  value: unknown,
  configuredLimits: BridgeRuntimeCheckpointLimits = DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS,
): HydratedBridgeRuntimeCheckpoint {
  return hydrateAndEncodeBridgeRuntimeCheckpoint(value, configuredLimits).hydrated
}

export function encodeBridgeRuntimeCheckpoint(
  value: unknown,
  limits: BridgeRuntimeCheckpointLimits = DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS,
): string {
  return hydrateAndEncodeBridgeRuntimeCheckpoint(value, limits).encoded
}

export function decodeBridgeRuntimeCheckpoint(
  bytes: string,
  configuredLimits: BridgeRuntimeCheckpointLimits = DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS,
): HydratedBridgeRuntimeCheckpoint {
  const limits = validateLimits(configuredLimits)
  const byteLength = Buffer.byteLength(bytes, 'utf8')
  if (byteLength > limits.maxCheckpointBytes) {
    capacityFail('checkpoint', `uses ${String(byteLength)} bytes; maximum is ${String(limits.maxCheckpointBytes)}`)
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(bytes) as unknown
  } catch (error) {
    fail('checkpoint', `is not valid JSON: ${(error as Error).message}`)
  }
  const prepared = hydrateAndEncodeBridgeRuntimeCheckpoint(parsed, limits)
  if (bytes !== prepared.encoded) {
    fail('checkpoint', 'must be canonical JSON followed by exactly one LF')
  }
  return prepared.hydrated
}

/**
 * Startup-only compatibility boundary. Prior response bytes cannot be replayed under the
 * current closed contract, so a valid checkpoint is rolled into a fresh logical session while
 * preserving both authoritative V15 save slots exactly.
 */
export function loadBridgeRuntimeCheckpoint(
  bytes: string,
  configuredLimits: BridgeRuntimeCheckpointLimits = DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS,
  createSessionId: () => string = randomUUID,
): LoadedBridgeRuntimeCheckpoint {
  let parsed: unknown
  try {
    parsed = JSON.parse(bytes) as unknown
  } catch {
    return {
      hydrated: decodeBridgeRuntimeCheckpoint(bytes, configuredLimits),
      migratedFromProtocolVersion: null,
    }
  }
  if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
    const record = parsed as Record<string, unknown>
    if (record['protocolVersion'] === LEGACY_BRIDGE_RUNTIME_PROTOCOL_VERSION ||
        record['schemaId'] === LEGACY_BRIDGE_RUNTIME_SCHEMA_ID) {
      return migratePriorCheckpoint(
        bytes,
        configuredLimits,
        createSessionId,
        LEGACY_BRIDGE_RUNTIME_PROTOCOL_VERSION,
        LEGACY_BRIDGE_RUNTIME_SCHEMA_ID,
      )
    }
    if (record['protocolVersion'] === PROTOCOL_VERSION &&
        typeof record['schemaId'] === 'string' &&
        SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.has(record['schemaId'])) {
      return migratePriorCheckpoint(
        bytes,
        configuredLimits,
        createSessionId,
        PROTOCOL_VERSION,
        record['schemaId'],
      )
    }
  }
  return {
    hydrated: decodeBridgeRuntimeCheckpoint(bytes, configuredLimits),
    migratedFromProtocolVersion: null,
  }
}

export function createBridgeRuntimeCheckpoint(
  input: CreateBridgeRuntimeCheckpointInput,
  limits: BridgeRuntimeCheckpointLimits = DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS,
): BridgeRuntimeCheckpointV1 {
  return createEncodedBridgeRuntimeCheckpoint(input, limits).checkpoint
}

/** Validate once against both authority and caller bounds, then retain the exact
 * canonical representation already built to enforce the checkpoint byte limit.
 * No result is cached across calls or trusted at a later mutable input boundary.
 */
export function createEncodedBridgeRuntimeCheckpoint(
  input: CreateBridgeRuntimeCheckpointInput,
  sessionLimits: BridgeRuntimeCheckpointLimits = DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS,
  callerLimits: BridgeRuntimeCheckpointLimits = sessionLimits,
): EncodedBridgeRuntimeCheckpoint {
  const own = validateLimits(sessionLimits)
  const caller = validateLimits(callerLimits)
  const limits = {
    maxCheckpointBytes: Math.min(own.maxCheckpointBytes, caller.maxCheckpointBytes),
    maxJournalEntries: Math.min(own.maxJournalEntries, caller.maxJournalEntries),
    maxJournalBytes: Math.min(own.maxJournalBytes, caller.maxJournalBytes),
  }
  const journal = [...input.journal]
  const candidate: BridgeRuntimeCheckpointV1 = {
    format: BRIDGE_RUNTIME_CHECKPOINT_FORMAT,
    checkpointVersion: BRIDGE_RUNTIME_CHECKPOINT_VERSION,
    protocolVersion: PROTOCOL_VERSION,
    schemaId: SCHEMA_ID,
    sessionId: input.sessionId,
    stateRevision: input.stateRevision,
    currentSaveJson: input.currentSaveJson,
    currentStateDigest: digest(input.currentSaveJson),
    savedSaveJson: input.savedSaveJson,
    savedStateDigest: input.savedSaveJson === null ? null : digest(input.savedSaveJson),
    journalDigest: digest(canonicalJson(journal)),
    journal,
  }
  const prepared = hydrateAndEncodeBridgeRuntimeCheckpoint(candidate, limits)
  return { checkpoint: prepared.hydrated.checkpoint, encoded: prepared.encoded }
}

/**
 * Validate a prospective append against the complete checkpoint and all count/byte limits.
 * The caller can replace its journal with the returned normalized value only after this succeeds.
 */
export function appendBridgeRuntimeJournalEntry(
  checkpoint: BridgeRuntimeCheckpointV1,
  entry: BridgeRuntimeJournalEntry,
  limits: BridgeRuntimeLimits = DEFAULT_BRIDGE_RUNTIME_LIMITS,
): BridgeRuntimeCheckpointV1 {
  const journal = [...checkpoint.journal, entry]
  return hydrateBridgeRuntimeCheckpoint({
    ...checkpoint,
    journalDigest: digest(canonicalJson(journal)),
    journal,
  }, limits).checkpoint
}

export function createBridgeRuntimeJournalEntry(
  route: 'command',
  request: BridgeSubmitIntentCommand,
  response: BridgeAcceptedCommandResponse | BridgeRejectedResponse,
): BridgeRuntimeJournalEntryV1
export function createBridgeRuntimeJournalEntry(
  route: 'save',
  request: BridgeControlEnvelope,
  response: BridgeAcceptedSaveResponse | BridgeRejectedResponse,
): BridgeRuntimeJournalEntryV1
export function createBridgeRuntimeJournalEntry(
  route: 'load',
  request: BridgeControlEnvelope,
  response: BridgeAcceptedCommandResponse | BridgeRejectedResponse,
): BridgeRuntimeJournalEntryV1
export function createBridgeRuntimeJournalEntry(
  route: BridgeRuntimeJournalRoute,
  request: BridgeSubmitIntentCommand | BridgeControlEnvelope,
  response: BridgeRuntimeJournalResponse,
): BridgeRuntimeJournalEntryV1 {
  const candidate = {
    route,
    commandId: request.commandId,
    requestJson: canonicalJson(request),
    responseJson: canonicalJson(response),
  }
  const maxRevision = Math.max(request.expectedStateRevision + 1, response.stateRevision)
  const hydrated = hydrateEntry(candidate, 0, request.sessionId, maxRevision, new Map())
  return {
    route: hydrated.route,
    commandId: hydrated.commandId,
    requestJson: hydrated.requestJson,
    responseJson: hydrated.responseJson,
  }
}
