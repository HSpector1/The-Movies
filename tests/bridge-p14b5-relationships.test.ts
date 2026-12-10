import { withEmptyRecovery } from './helpers/recovery-migration-expectation.js'
// 654-T (record 653 NEXT653; plan T1 "independent test-author RED against accepted predecessor").
// P14B.5 First Shared-Work Bond Core — the BRIDGE RED: family 11 (projection 48, THIN — forced by the closed
// six-member `priorityOrder` enum, plan "Scope — bridge") and family 12 (the R-D5 natural-chain LEDGER, measured
// on unchanged source and pinned as the frozen control; scratchpad/654-T-ledger.md is the record). Authored at
// HEAD 74bd325b on a clean tree; no production, helper, fixture, generated artifact or timeout is touched.
//
// RED-BY-VALUE (the thin surface needs no bridge module, so nothing here imports an absent bridge file):
//   (a) the `priorityOrder` wire enum gains `relationships` (bridge-schema.ts :2320-2324);
//   (b) `DESCRIPTOR_LABEL` gains a phrase for it (people.ts :866-875) — observable only as the `line` staying
//       total and unchanged, since `relationships` sits at index 2/3 and the line reads [0]/[1];
//   (c) the OUTGOING 47 identity is registered as `projection-v47` (runtime-checkpoint.ts :59-63) and the
//       registry holds the 35 accepted prior ids PLUS it;
//   (d) the generator artifacts stay in sync with the running identity (law, stable across the bump);
//   (e) `preferences.priorityOrder` publishes SEVEN members on a genuine open case and the D5 settlement sentence
//       reaches `settlementReasons` VERBATIM (people.ts :998, free text, no enum);
//   (f) the leak law extends to the new facts: no `closeness`, no edge, no `recent` delta on any serialized DTO.
// The FROZEN SIDE (R-VERSION class, re-expressed by the 700-T2 sweep after P14B.6, re-swept by P14B.8): projection 50
// (49 outgoing), `SCHEMA_ID` = sha256:e2d354dc… (60af24c5… outgoing), 38 prior ids, `LIVE_SAVE_VERSION` 32, the
// projection-47 checkpoint taking the governed prior path.
//
// Anything that needs the engine's new module is reached through a DYNAMIC import inside the case, so this file
// loads and its frozen pins and ledger controls run today; those cases reject (RED) until T2 creates the module,
// and the first assertion in each of them is that the import resolved (memory rule: never a spurious pass).
//
// FAMILY 12 — THE LEDGER (R-D5 pre-declaration, 647-B D1/R2/A2; measured 2026-09-22 on HEAD 74bd325b, four seeds,
// 416 ticks each): settlement receipts fall at the SYNCHRONIZED CHURNS 208 and 416 only (the plan's "404" is the
// week the second-cycle cases OPEN; they settle at 416). At 208 EVERY survivor's roster under the D1 predicate is
// EMPTY on every seed (D1 CONFIRMED: churn receipts are NOT exposed). At 416 the only rows active under the predicate
// are r01's four `replacement` rows 265→473 (`*-supply-265-6..9`, research supply staff), and NONE of them shares a
// first take with any subject. Hence ZERO receipts on the four seeds are exposed to D5 through 416, and the four
// chain digests below MUST NOT MOVE at T2. After T2 the same routine recomputes the D5 bands at W for every
// settlement (647-B R2) from the engine's own tiers and rosters, so a lawful movement anywhere is attributed on
// the spot: the D5 sentence is REQUIRED iff the winner's band strictly exceeds every other survivor's.

import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it, vi } from 'vitest'
import { PROJECTION_VERSION, PROTOCOL_VERSION, SCHEMA_ID } from '../bridge/protocol.ts'
import { BRIDGE_SCHEMA } from '../bridge/schema/bridge-schema.ts'
import { canonicalJson, schemaIdentity } from '../bridge/schema/canonical.ts'
import { parseWireValue } from '../bridge/schema/runtime.ts'
import { loadBridgeRuntimeCheckpoint, SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS } from '../bridge/runtime-checkpoint.ts'
import { marketCaseProjection, peopleProjection } from '../bridge/people.ts'
import { marketPage } from '../bridge/market.ts'
import { applyActions } from '../src/core/actions.js'
import { hiringMarketIds } from '../src/core/employment.js'
import { tick } from '../src/core/tick.js'
import * as marketModule from '../src/core/talentMarket.js'
import { submitProposal } from '../src/core/talentMarket.js'
import { attachPromise } from '../src/core/promises.js'
import { exportSave, importSave, LIVE_SAVE_VERSION, makeSave, migrateToLive, migrateToV33, validateSaveV30 } from '../src/core/save.js'
import type { GameStateV30 } from '../src/core/types.js'

// 1309-X3 ruling 4: convertV40ToV41 (src/core/save.ts:10479) adds a zero
// `termination` movement to every rival finance period; the OLD (V30-vintage)
// state never carried it, so an expected migrated-state comparison must
// build it the same way, never a bare `old.state`.
// P15B (1370-ar): the P15B step gives every rival finance period the three loan money kinds at zero; a genuine
// V45-or-older old.state never carried them.
function withZeroLoanMovements<T extends { hollywood: { businesses: readonly { account: { periods: readonly { movements: Record<string, number> }[] } }[] } | null }>(state: T): T {
  if (state.hollywood === null) return state
  return { ...state, hollywood: { ...state.hollywood, businesses: state.hollywood.businesses.map((business) => ({
    ...business, account: { ...business.account, periods: business.account.periods.map((period) => ({
      ...period, movements: { ...period.movements, loanPrincipal: 0, loanInstallment: 0, claimPayment: 0, rightsConsideration: 0, dueDiligenceFee: 0, acquisitionOutlay: 0, estateSaleProceeds: 0 } })) },
  })) } }
}
function withRivalTermination<T extends { hollywood: GameStateV30['hollywood'] }>(state: T): T {
  if (state.hollywood === null) return state
  return { ...state, hollywood: { ...state.hollywood, businesses: state.hollywood.businesses.map((business) => ({
    ...business, account: { ...business.account, periods: business.account.periods.map((period) => ({
      ...period, movements: { ...period.movements, termination: 0 } })) },
  })) } }
}

// convertV42ToV43 (src/core/save.ts:10678-10686) adds the empty shelving state to every
// rival business; the OLD (V30-vintage) state never carried it, so an expected
// migrated-state comparison must build it the same way, never a bare `old.state`.
function withEmptyScreenplayShelving<T extends { hollywood: GameStateV30['hollywood'] }>(state: T): T {
  if (state.hollywood === null) return state
  return { ...state, hollywood: { ...state.hollywood, businesses: state.hollywood.businesses.map((business) => ({
    ...business, screenplayShelving: { version: 1 as const, rejections: [] as const, shelved: [] as const, commissionHoldUntilWeek: 0 as const },
  })) } } as T
}
import { advanceTo, fund, p13aGeneratedStudio, player, poachingFixture } from './helpers/p14b2-fixtures.js'
import type { GameState, RelationshipEdge, TalentMarketCaseV36, TalentMarketReceipt } from '../src/core/types.js'
import { EXPECTED_LIVE_SAVE_VERSION } from './helpers/live-era.js'
import { advanceCorporateConditionWeek } from '../src/core/corporateConditionLive.js'
import { advanceStudioClosureWeek } from '../src/core/studioClosure.js'

const OUTGOING_46 = 'sha256:584bdd8565030f049d548b1af4fcbf8c517ca7c9150016736f632f1ef8fcb98c'
const OUTGOING_47 = 'sha256:6f6b48805aadcf14d456614d87bf1571eb1ce0d9aa0bc44f604e7976f4f85538' // T0 MANIFEST authority.schemaId
// P14B.6 (700-T2 sweep): the OUTGOING projection-48 identity, minted at 43817117 and frozen in
// tests/fixtures/p14/genuine-projection48-runtime/MANIFEST.json; registered as projection-v48 by ad49031f.
const OUTGOING_48 = 'sha256:00c0075bef257634956da7d16d117a145d203047e7169c643156b7971c4c7fec'
// P14B.8: the outgoing projection-49 identity, retired by the B.8 bump.
const OUTGOING_49 = 'sha256:60af24c58bc4bea8f04e7fc818f8401daeadd87da91252e60cfcf3ee028d8e1b'
const OUTGOING_51 = 'sha256:a690e6f9e6f93f3a78f8eed8eaa20a1532a9ebd82812b0bc9414a04fdcb5968f' // 875/914: genuine outgoing51
const OUTGOING_52 = 'sha256:f036ccdd62c4ac2a700a27796631e1c4f8c85f9cccfb14ac6850083fb8dba5f2' // genuine953 outgoing52; C.3 projection53
const OUTGOING_53 = 'sha256:d59e144e4077f669804ca87dd6184ef23bd44c9d93e44eb795f2b66350926a4d' // P3: genuine1117 outgoing53
const OUTGOING_54 = 'sha256:9c5bba3fcc58e857fe57e33623a86f096cd04e00547bea8f2dae3a656025b302' // P4/P5: genuine1221 outgoing54
const OUTGOING_55 = 'sha256:2c377b6fa3c559eee753e7a9d91d4956399cca1a5693edb15adb3de7c4f27158' // R2/R3: genuine1307 outgoing55
const OUTGOING_56 = 'sha256:349b2d3ec0614f2c9a6c481888e826651c230c6bcc9c84b2b13a82b566bfcec1' // 1358-N P2: outgoing56, projection-v56 at bridge/runtime-checkpoint.ts:64
const OUTGOING_57 = 'sha256:74826ef419bfa816647b3de156de3e24fb50327879e207c844c1e1a12b9c1253' // P15B: actual shipped projection57 becomes prior under current58
// P16 (candidate current200): the outgoing identities 58-61 bridge/runtime-checkpoint.ts registers beneath current62.
// 58 is main's shipped manifest at 8792de52; 59 the F40 manifest bridge-contract-generator.test.ts pins; 61 the
// candidate's generated C# header (PATCH.diff d59d331b). 60 has no generated header in this repository: the
// candidate's registry is its only record (audit: "decide identities 59-61").
const OUTGOING_58 = 'sha256:13b7933fdd1e3dc9851dd08630e46efd43e70227f5e0c6f6cf130d885752ab74'
const OUTGOING_59 = 'sha256:6347433150a8ed3988573840bfa22621d5f5aa35b3d053b25ff5e6700ad02dcd'
const OUTGOING_60 = 'sha256:8bf350135c7a8b69b4fc2258d1082f452047d37964d0d58b6cc8ceefc87153e4'
const OUTGOING_61 = 'sha256:7d23fdb9a710175afb88208170cfe5692510febe06fb898a3ccd95edc9c53306'
const OUTGOING_62 = 'sha256:2b94e6df66cd5b45e398861c8130085434d4bb9c4d0cf9bdcb97607699799604' // authentic generated outgoing62
const OUTGOING_63 = 'sha256:23a3092f1aadae0a5796fcfab93af36fe5551260685cdc2df128a93e670e24c1' // actual original-runtime outgoing63
const OUTGOING_64 = 'sha256:57f12ee28d21aa47c7514afa1c058105a10f10a9e76d400d664e97c23dc90272' // Sprint 11: the P16 build's outgoing64, prior beneath current65 (review S1)
const OUTGOING_65 = 'sha256:d57642ad971a0682ae587c8d9c73fdf8b251f28749dd156e53a5c8487b4e6df8' // Sprint 11 slice B: outgoing65, prior beneath current66
const OUTGOING_66 = 'sha256:589380869e1329a8027b8339b88646761ce6d791376df5fd793e77ae9dd3b96a' // P18 Sprint 12: outgoing66 (the P17 checkpoint's identity) registered beneath current67
const OUTGOING_67 = 'sha256:8bd45eec049c6105ed2efee3899cfbb2a440c1b40f536a899b332ffbde3003f0' // P18 Sprint 13 slice B: outgoing67 (the Sprint 12 checkpoint's identity) registered beneath current68
const OUTGOING_68 = 'sha256:b91efc9c632b2503a0f5ca0f33a243164e97775b2c13f566746ba004d7835851' // Projection69 (playtest-response slice): outgoing68 (the b3c179b0 snapshot's identity) registered beneath current69
const OUTGOING_69 = 'sha256:6cdb8065eedbfe81d794f6e0a17db71570729ac5701f688ea033b2175bfe4a5a' // ASTRA Sprint 20 (projection 70): outgoing69 (the edb1cee4 snapshot's identity, tag p18-sprint19-checkpoint-20261029) registered beneath current70
const OUTGOING_70 = 'sha256:aaafd0bdf597d3538acc5cb77568dd38de43dd50c7f052767ee40bb8e16ea448' // ASTRA Sprint 27 (projection 71): outgoing70 (the 6ddeeb00 snapshot's identity, tag p18-sprint26-candidate-20261030) registered beneath current71
const OUTGOING_71 = 'sha256:3ce933d743ecbcdd15f4eec9c6d243599957393ce3e8aab90875303923a14441'
const OUTGOING_72 = 'sha256:0b12594dfa16eb25f247bcc26661ab67d3c6d5c689782895be7db6a5ce26201a'
const OUTGOING_73 = 'sha256:33b1ddb1df8b5666ed8818815c51eb04eb4ab6f82b7167cb8ec175c625249e4b'
const OUTGOING_74 = 'sha256:401e3978d88fc8722cdd5f087e92ac7072197ba855203e53c5b08d64535c657a'
const OUTGOING_75 = 'sha256:74229ef2ed01a0b4a27867e6c52248e74263413bf756a0e637f47bbed0b6d287'
const OUTGOING_76 = 'sha256:b28cae3a53668d679f92fd65d10ada24224675c9126d6c2b40516010ce337557'
const OUTGOING_77 = 'sha256:a45155cd4a2a01c400289297f0f996559bcb650dee9cdb98dda8a8467dcd9965'
const OUTGOING_78 = 'sha256:eb78fa162f65f5b4d953a2b7c7f22d150a0b11a6416c70b46df6cd9f2badb384'
const OUTGOING_79 = 'sha256:394025be78356301d389a242a3646df372ab3dd45bb1bab29c5106d25c7b37b4'
const OUTGOING_80 = 'sha256:ad07fa0f59b2cab4ea1291798aa3a33555bf475a0cab520edb06476e32eaa46f'
const OUTGOING_81 = 'sha256:a4dccad2105a9bc89a8282e15757d52eb3fcf92a6a89d6d848a3138dd4ae594a'
const OUTGOING_82 = 'sha256:9b433a36a5c9dc47e0e7961ed2d05afaedaa7dea87ea9a2ae4994bd120ef6cd8'
const OUTGOING_83 = 'sha256:a9da72ae366dc7224387d460e5876bf21bf7d8623f18b16b1af309a4d94037d9'
const OUTGOING_84 = 'sha256:eed312b58cfcd6f4540c5028a43646e2f5aba60e3866bd091bfdf3521282b6a4'
const OUTGOING_85 = 'sha256:f5092bfa2d6130a47e5b87d3a20f3f72ef894843d9d161d2ba4829a46986f3b7'
const OUTGOING_86 = 'sha256:f737781beed3a4240f08c36b3b9adac70319f5a8f30ca3a0c5d18ca9e478f667'
const OUTGOING_87 = 'sha256:7b8f54dd9f99a65b49ba43196ad52e5f349a618bac66f13950a748b55d8a944d'
const OUTGOING_88 = 'sha256:86acb8cf9932b306287355d3ec908fa00ad2622c550806aa9670a11d4b1a3c5b'
const OUTGOING_89 = 'sha256:118bb59b60a3d1abbe7bf8fd63d50b1b07b667139b710505d247026cad1146ba'
const OUTGOING_90 = 'sha256:62af383c5f6bff1a820c1ea305d12ba8a513b19066198cdf3b159b1fb973df63'
const OUTGOING_91 = 'sha256:afdce47a4cfe3bc4b6b68803a55926569e8ef681f716e0b382dc13579f15f2c4'
const OUTGOING_92 = 'sha256:c1c7eadbc78fee78b38915dda6e3b2c8bc3206da728bb6115b7313456ccea2ed'
const OUTGOING_93 = 'sha256:a96a5735fc40d62f2c44ae826f664c267fb1f5d0749c556573090230bac5650c'
const OUTGOING_94 = 'sha256:2f7bef62894772d05bcf5c7e11a7922c851d4a8050771e2e8bb58474da692581'
const OUTGOING_95 = 'sha256:b9ee8b76b3029d00addc4fa0d4a55d397692f1be21ce211dd7cefd54170b5711'
const OUTGOING_PROJECTION = 47
// The 35 accepted prior literals (tests/bridge-p14b4-runtime47-compatibility.test.ts :41-83); never derived from the registry.
const EXPECTED_35_PRIOR_IDS = [
  'sha256:01f15efc8fc33fd810b051242857385ca23b5e1c775b357db1bfe5a70e907e1e', 'sha256:0285e92f32c27cd2960df802b3f7ea156a15372f05001ad1f4964c2f25db55b5',
  'sha256:0474ceafd6c148f329fe99eac328c79ed0b0caf906e0f7442b7f3cf0fe40cb4f', 'sha256:15033cf9ca43be65abcb25fc6f910f9487ac23056090126ec7d3e2353f6ce587',
  'sha256:18de162d1a9da3034378f71cec3d3b3f109ea91df8c1a8d40469924108b36e78', 'sha256:1bad05a95c284e64ceaef54c276f2dd0ccad8ca3ef1b12198068bb61b85198c9',
  'sha256:204a71924bd8c2e8ae9af47591226894b3e42f62457da3cc20ed6b106ede611a', 'sha256:2b339a6a8b3e5add0726b7eaac9ce8746e235d8b6111a6816f890ff56afdffd1',
  'sha256:510f08e4a551827a30e0f3d93bbe09fa5ddadbd39366b4dcfa93530500c7979c', 'sha256:584bdd8565030f049d548b1af4fcbf8c517ca7c9150016736f632f1ef8fcb98c',
  'sha256:5b2a4ca93d930e90a288db55bb5cc3fdc8eea070ef51fa1450a193a325bd755d', 'sha256:625377a2804a681da3be209da02850e221ae33ac5f58b727f6395736ad607ad1',
  'sha256:6a2c01feaf02c931a8c41bbf2090f8af003b89a492d77135d7aab2b42a8d3dc9', 'sha256:71529afdcb8e5cf645ab136efb9685256da0039e86d989bfab97b7b2cc5d9a8b',
  'sha256:7e3af4db0d3d18cdeaab00082e0034f304a9141f46ea87e9e64e5a99d985483c', 'sha256:80f2f0fcd14d1b25e713c2624286a6c05a98c53ea5cfcb2b47612f8c030f5e47',
  'sha256:85a6d125960dce49b4775f842d7b56d7360c81cef3638cd819057c79c99f0236', 'sha256:8b2569b1f925bedf214ee556841fe28b61e544f1f13bb4741c84a0a318e81a85',
  'sha256:92317ec179456cdc5bd5cc7c4ca47dd066b768a9e2e45519f1263ef921a211a4', 'sha256:97940e51e0566bed80231b223e5b7303a45d62db8d698f693e525eb244775211',
  'sha256:a481d14f3810ffbafcba2bbf509db7340263f3f0fd665a059507a1567d98923d', 'sha256:a6f374596e956800f9547ad538fdd859c01bda3460aac8b877279c67686c6f4b',
  'sha256:b779faa92227bd1f2e623ad04d0899c87e7ddc60ce43f9ae9c39a7626c20a83d', 'sha256:ba9cd199704f66d375585d0bec2128c950618a3ba6a8cf0845a5550fde41659f',
  'sha256:be7ed660d04ed9b1056f48e946f86f26c10cab42b950a273d57ad9cba372f5bb', 'sha256:c6ab1b2f181b7cbbd1b873a276f0be0516a505f258c3c9ad996042e43e096712',
  'sha256:c9c07d6febe4afee7f7c27c991acdfa1c86b6c3a7f5dff8528d7fa5ad72e43a1', 'sha256:c9dad9f3d8bb94445db1a5425d90db3f9894da9354f47a07992ff96261cfc399',
  'sha256:d3338cb713385cc23414e6a17293a5900871764f0eeaed19698e17634e74740b', 'sha256:ddce1c399ac4ff58327b296a0600428ac3f3346b84f3639e66e48e53a65fbe99',
  'sha256:e64a3b659e4247b98631f1caa1f0e9eb0b6016aac92b0f46be590360ff9cee48', 'sha256:ea5d645f34a472f4710b9273b225d6f15433d6d17ae8ed1af3c03686a225c8c4',
  'sha256:eb95add0fc06a54d19998c4707dd0b0ba861a22cfee6d8e6631499beeea18e25', 'sha256:f84ae77ec59a0d7ca7cdd89115456504ddecbde2c6e3839936e4951bd65bce61',
  'sha256:fe9bf4558dc12abc5f258ba8b8f581242e06361cfbae8ae31d8c676f6c7a6460',
] as const
const CHECKPOINT = {
  gz: '38275e91d083651f232a2845b1bd8b738ac996c63523c65203c4ca8f72703d11', raw: 'c7e3cd2a56ef0871b8a8754ce1a75b06d095916f9aeb71e57229fc2aeee6496b',
  current: '6788225135a0c7a2eca94faaf6d0d068b8dac1ba00e7b6b8ad29c7d4338c7388', saved: 'b7a32680df6f002c10829e7edd644a394b9b0cdac1427a7af0aef5395501aebe',
  journal: '5cad726588c2caf2514c13bf75de5eaa66747b345441a20c83ad9e620b3f7d99', sessionId: 'p14b5-genuine-outgoing47', week: 45, talentId: 't-act-09',
} as const
const CURRENT_P1 = { gz: 'a13704632d58909b9edc330f2f6d946f3e3fe7bfc1d9d2adb3ab2a430fd540fd', raw: CHECKPOINT.saved, week: 45 } as const
// Companion §2.1.7 :120 — the seven-member public orders.
const UNPROVEN_ORDER = ['opportunity', 'compensation', 'relationships', 'term', 'trust', 'standing', 'incumbency'] as const
const WIRE_ENUM_7 = ['opportunity', 'compensation', 'term', 'trust', 'standing', 'incumbency', 'relationships'] as const
// Measured on unchanged source (bridge/people.ts :991 reads [0]/[1] only): the line does NOT move with the bump.
const CURRENT_P1_LINE = 'Prefers terms of 1 year · Weighs the opportunity offered first, then compensation'
// The eight FROZEN settlement sentences (talentMarket.ts :671-678, :877, :885) and the nine FROZEN drop templates (:1022-1032).
const FROZEN_REASONS: ReadonlySet<string> = new Set([
  'their compensation band ranked above the others', 'their term matched what this person prefers', 'they offered an opportunity',
  'their record with this person ranked above the others', 'their studio standing ranked higher', 'they are the current employer',
  'theirs was the only proposal on the table', 'their proposal ranked above the others overall',
])
const FROZEN_DROP_TEMPLATES: readonly RegExp[] = [
  /^.+ had not entered the industry by the decision week\.$/, /^.+'s offer lapsed — this person was already committed elsewhere by the decision week\.$/,
  /^.+'s offer named a start week that no longer matches this decision\.$/, /^.+'s offer fell below this person's reservation for that term\.$/,
  /^.+'s terms changed since submission\.$/, /^.+ could not fund the signing bonus\.$/, /^.+ had no seat open for this person's role at the decision week\.$/,
  /^.+'s attached promise no longer had a feasible path by the decision week\.$/, /^.+ holds a record this person distrusts\.$/,
]
const TIE_SENTENCE = 'this person could not separate 2 equally ranked proposals.'
const POACHING_REASONS = ['their compensation band ranked above the others', 'their term matched what this person prefers'] // p14b2-fixtures.ts :200-201
// P14C.2b (817 §2, approved_behavioral_change): the ONE seed-b extension row (above) carries
// a real new sentence outside FROZEN_REASONS. Admitted here BY NAME — this exact seed, event
// and sentence only — never added to FROZEN_REASONS and never loosened for any other row.
const KNOWN_EXTENSION_ROW = {
  seed: 'seed-b', eventId: 'talent-market-event-296', sentence: 'they accepted the one final extension before retiring',
} as const

// ── the ledger seeds and their frozen controls (654-T ledger §B; 416 ticks from p13aGeneratedStudio(seed)) ──
const LEDGER_END_WEEK = 416
const CHURN_WEEKS = new Set([208, 416])
const LEDGER_SEEDS = {
  // P14C.1 (record 771, approved_behavioral_change): the `employment` digest on
  // every seed below moves because the pricing chain it hashes is
  // age-sensitive — ageFactor(offerForTalent) prices every genesis hire's
  // annualSalary/signingBonus off the now-floored-at-genesis stored age
  // (contract 762 §12 F3) rather than the pre-C.1 raw float. Measured (record
  // 771 family-12 entries): settlementDigest, receipts, rngState and takes are
  // UNMOVED for p13a-core-causal-01 (no rival casting decision changed); for
  // the other three seeds the repriced cash also moves which package
  // chooseIndustryPackage can afford, so `takes` moves too — its new value is
  // read here from the same deterministic run these `employment` values came
  // from (this file's own it.each; row counts, settlementDigest, receipts and
  // rngState below are all confirmed UNMOVED from their pre-C.1 pins).
  'p13a-core-causal-01': { role: 'default', rows: 40, settled: 16, declined: 8, expired: 16,
    settlement: '706e54c6ec9728df1664025982ebbafeb0fc36afb245b6bd0b983305f6a10a77', receipts: 'af8c4d1325ecb350dbc07fbf2f762dd8257db04075b8030bf7bd975b4cb2a766',
    employment: '4cffcb410893395f8ee93da2d7d6146f35db2369962fe333e02de8d2fc7c0b58', takes: '8af116b1687ed210c02953b5b506456e638a64482e8042b0e549b0d57e428694',
    rng: '2598418427,508725886,1318803286,3129010527' },
  // `takes` also moves on these three seeds (unlike p13a-core-causal-01): the
  // repriced genesis cash changes which package chooseIndustryPackage can
  // afford, so rival casting moves. Value re-derived by running this same
  // it.each with the (now-fixed) `employment` pin in place, so the run first
  // reaches the `takes` assertion; every earlier pin (rows/settled/declined/
  // expired/settlementDigest/receipts/rngState) stays unmoved, confining the
  // change to exactly what contract 762 §12 F3 predicts.
  // P14C.2a (record 788, approved_behavioral_change): ONE row left this seed's chain, dropping rows
  // 48 -> 47 and settled 48 -> 47 (declined/expired unmoved at 0). The row that left is
  // `416:settled:person-studio-bc14baf6-r02-3` (event `talent-market-event-280` now falls where
  // `-281` used to; the whole `-r02-*` sequence is otherwise intact, `-0,-1,-2,-4,-5` all still
  // settle at 416). Cause (788): that rival actor crosses the actor hard-boundary at week 358 and
  // its 208-week contract's own end (E) is week 416 — the SAME week this ledger's natural chain
  // would have opened a renewal-market case for it — so under D8 no market case opens for an
  // announced (retiring) person, and the case that used to settle at 416 never opens. Intended law
  // (C.2a idle/hard-boundary retirement), measured, not a defect. `takes` and `rng` are CONFIRMED
  // UNMOVED (re-measured byte-identical to the pre-C.2a pins below) since the removed case never
  // touched casting or consumed any RNG draw; only the two digests that hash settlement/receipt/
  // employment rows move, and only because one row is now absent from each.
  // P14C.2b (record 817, approved_behavioral_change): the ONE row 788/C.2a's D8 hard
  // boundary dropped (416:settled:person-studio-bc14baf6-r02-3) returns under 806 §4/
  // §8.1: this same person's own announced record reaches its own extension window at
  // week 404 (E − 12 for its E = 416), and the incumbent studio-bc14baf6-r02 takes the
  // one final retirementExtension (case [404, retirementExtension, settled, 416]; the
  // record moves E 416 → 468, extendedFromWeek 416, extensionUsed true). rows/settled
  // move 47 → 48 (declined/expired unmoved at 0). Every week-416 event id shifts by +2
  // from the 788 pins (the extension's own discovery and proposal receipts at week 404
  // draw from the shared event counter); the other 47 rows keep kind, week, person,
  // winner, reasons and dropped, matching 788's own row-for-row account. The new row's
  // reason, "they accepted the one final extension before retiring", is a REAL sentence
  // outside FROZEN_REASONS — admitted below BY NAME as the one exempted extension row
  // (event talent-market-event-296), never added to FROZEN_REASONS itself and never
  // loosened for any other row on any seed. `takes` and `rngState` are CONFIRMED
  // measured BYTE-IDENTICAL to the pre-C.2b (788) pins — the extension settled by the
  // sole incumbent proposer, consuming no RNG draw and casting no one — so only
  // `settlement`, `receipts` and `employment` move, and only because one row is now
  // present that the 788 chain did not have.
  'seed-b': { role: 'seed-b (the seating/outcomes witness seed)', rows: 48, settled: 48, declined: 0, expired: 0,
    settlement: '417ee6240b548c753c4177338fbe336da7d50d062799af4557b0a3747ba0af1a', receipts: '21481d0f594d9bcabbd62ff475116dc0fdff55ea238c6c7c854629d6043256b7',
    employment: '52789533ee8c67c922e8566dda63e0611432582d4a076c90e64a6f3ddc178c18', takes: '1d9395b7c8408fb73d1eaff037297661e95326bd3cb9e70711effb6abba3b2a1',
    rng: '1640490702,2161102015,891615888,2071390822' },
  'p13b-s8-bridge-probe-01': { role: 'the bridge seed (plain campaign; the s8 file adds a laboratory placement it does not share)', rows: 48, settled: 48, declined: 0, expired: 0,
    settlement: 'f8b0d3a7a9d15b30ce65b3b90c291d29189aabd5f445621c7996117b4fd178c2', receipts: '4aa12d2b3e68a02ad2bdd663c668f59cd041139d8b86b3071d13858ea4d3c024',
    employment: '33623e8e79bcafd89ea08a93dbb7c8c6aef9cd27b8294370bd78c2cfb43a9cc2', takes: 'a4a704cb90dc3af612aaf2eb9cc92f13c9018734f72a25161cd4f92cfbe8debc',
    rng: '2343039306,887634093,2940629248,1402597496' },
  'p13-public-commercial-adoption': { role: 'the adoption seed (B.1 T1 ruling (v); the D3/poaching seed)', rows: 48, settled: 36, declined: 12, expired: 0,
    settlement: 'c034f2fb5a8e5f454a475020cec9de1ac764d742ce121a6cd8d2bc3b641eb544', receipts: 'be7310b6d73124dab34723644f7cf16c52a4b193e67a4b85d9c20e7f60e47850',
    employment: '94e3a1066c95b3b3dc0046b2a09ae32109b2d529297af5eb0d2f7e06bac51049', takes: '83a53d5b52dd7ffbb851c38fc508c70ac3af7da925457358c18a61bd5c04d871',
    rng: '3069080245,1730081600,660681499,2741201056' },
} as const
type LedgerSeed = keyof typeof LEDGER_SEEDS

const artifact = (path: string) => new URL('./fixtures/p14/' + path, import.meta.url)
const sha = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex')
const clone = <T>(value: T): T => structuredClone(value)
const SLOTS = ['lead', 'antagonist', 'support'] as const
type Relationships = {
  currentTier: (edge: unknown, week: number) => string
  relationshipsReasonSentence: (band: 0 | 1 | 2) => string
  RELATIONSHIP_TIER_FLOOR: Record<string, number>
  RELATIONSHIP_RECENT_CAP: number
}
type Edge = { edgeId: string; a: string; b: string; closeness: number; firstSharedWeek: number; lastEventWeek: number; sharedProductions: number
  sharedSuccesses: number; sharedFailures: number; sharedCancellations: number
  // 1320-A S6: Save42 adds this exact counter to every edge at the live validator (era 42).
  sharedCompetitions: number
  peakTier: string; peakTierWeek: number; recent: readonly { kind: string; week: number; ref: string; delta: number }[]
  // 1358-N S6: Save44 adds the competitions log and the romance track to every edge (era 44).
  competitions: RelationshipEdge['competitions']; romance: RelationshipEdge['romance'] }
// The archived record retains only the fields this audit reads. Live GameState is
// structurally compatible, so the settlement checks run identically on each era.
type LedgerWorld = Pick<GameState, 'firstTakes' | 'rngState' | 'relationships'> & {
  market: Pick<GameState['market'], 'tick'>
  hollywood: Pick<NonNullable<GameState['hollywood']>, 'identities' | 'employment'> | null
  talentMarket: Pick<GameState['talentMarket'], 'cases' | 'receipts'>
}
const edges = (state: LedgerWorld): readonly Edge[] => (state as unknown as { relationships?: readonly Edge[] }).relationships ?? []
/** The engine's new module, reached dynamically so the frozen pins of this file run before it exists. */
async function relationships(): Promise<Relationships | null> {
  try { return await import('../src/core/relationships.js') as unknown as Relationships } catch { return null }
}
/** The D1 predicate (plan scope (5); 647-B D1): strict at W on both ends, subject excluded. */
function rosterAt(state: LedgerWorld, issuer: string, subject: string, week: number): string[] {
  return state.hollywood!.employment
    .filter((e) => e.studioId === issuer && e.terms.talentId !== subject && e.terms.startWeek < week && (e.endedWeek === null || week < e.endedWeek))
    .map((e) => e.terms.talentId)
}
const sharesTake = (state: LedgerWorld, x: string, y: string): boolean =>
  state.firstTakes.some((t) => { const seats = [t.directorId, ...SLOTS.map((s) => t.cast[s])]; return seats.includes(x) && seats.includes(y) })
/** D5 band at W for one issuer (plan scope (5)): 2 close ties here, 0 enemies here, 1 none. */
function d5Band(rel: Relationships, state: LedgerWorld, subject: string, issuer: string, week: number): 0 | 1 | 2 {
  const roster = new Set(rosterAt(state, issuer, subject, week))
  const tiers = edges(state).filter((e) => e.a === subject || e.b === subject).filter((e) => roster.has(e.a === subject ? e.b : e.a))
    .map((e) => rel.currentTier(e, week))
  if (tiers.some((t) => t === 'CloseFriends' || t === 'Inseparable')) return 2
  if (tiers.some((t) => t === 'Enemies' || t === 'Nemeses')) return 0
  return 1
}
const settlementRows = (state: LedgerWorld) => state.talentMarket.receipts.filter((r) => r.kind === 'settled' || r.kind === 'declined' || r.kind === 'expired')
const settlementDigest = (state: LedgerWorld) => sha(JSON.stringify(settlementRows(state).map((r) => [r.eventId, r.kind, r.week, r.talentId, r.studioId, r.reasons, r.dropped])))
type Row = { week: number; eventId: string; kind: string; talentId: string; subjectStudioId: string; winner: string | null; reasons: readonly string[]; dropped: readonly string[]
  survivors: { issuer: string; roster: string[]; sharedTakeCounterparts: string[]; band: 0 | 1 | 2 | null }[]; churn: boolean; exposed: boolean; newSentences: string[] }
/** One deterministic pass; every settlement is classified AT ITS WEEK from receipts, employment and takes (receipt-derived, never assumed). */
function* liveWeeks(seed: string) {
  let state = p13aGeneratedStudio(seed)
  while (state.market.tick < LEDGER_END_WEEK) {
    state = tick(state)
    yield state
  }
}

function runLedger(weeks: Iterable<LedgerWorld>, rel: Relationships | null): { state: LedgerWorld; rows: Row[] } {
  const rows: Row[] = []
  let seen = 0
  let final: LedgerWorld | undefined
  for (const state of weeks) {
    final = state
    const week = state.market.tick
    const receipts = state.talentMarket.receipts
    for (let i = seen; i < receipts.length; i++) {
      const r = receipts[i]!
      if (r.kind !== 'settled' && r.kind !== 'declined' && r.kind !== 'expired') continue
      expect(r.week).toBe(week)
      const kase = state.talentMarket.cases.find((c) => c.talentId === r.talentId && c.closedWeek === r.week && c.outcome === r.kind)
      assert.ok(kase, `ledger: no case for receipt ${r.eventId}`)
      const names = new Map(state.hollywood!.identities.map((s) => [s.name, s.studioId] as const))
      const droppedIssuers = r.dropped.map((sentence) => {
        const hit = [...names.keys()].filter((n) => sentence.startsWith(n)).sort((a, b) => b.length - a.length)[0]
        assert.ok(hit, `ledger: a dropped sentence names no studio: ${sentence}`)
        expect(FROZEN_DROP_TEMPLATES.some((t) => t.test(sentence))).toBe(true) // nemesisOnRoster (or any tenth template) is never emitted
        return names.get(hit)!
      })
      const submitted = [...new Set(receipts.filter((q) => q.kind === 'proposalSubmitted' && q.talentId === r.talentId && q.week >= kase.openedWeek && q.week <= r.week).map((q) => q.studioId!))]
      const survivors = submitted.filter((s) => !droppedIssuers.includes(s)).map((issuer) => {
        const roster = rosterAt(state, issuer, r.talentId, r.week)
        return { issuer, roster, sharedTakeCounterparts: roster.filter((p) => sharesTake(state, r.talentId, p)), band: rel === null ? null : d5Band(rel, state, r.talentId, issuer, r.week) }
      })
      const newSentences = r.kind === 'settled' ? r.reasons.filter((s) => !FROZEN_REASONS.has(s)) : []
      rows.push({ week: r.week, eventId: r.eventId, kind: r.kind, talentId: r.talentId, subjectStudioId: kase.subjectStudioId, winner: r.kind === 'settled' ? r.studioId : null,
        reasons: r.reasons, dropped: r.dropped, survivors, churn: CHURN_WEEKS.has(r.week), exposed: survivors.length >= 2 && survivors.some((s) => s.sharedTakeCounterparts.length > 0), newSentences })
      // 647-B R2 — the receipt facts a lawful D5 movement must show, checked on EVERY settlement once the engine ranks on D5.
      if (rel !== null && r.kind === 'settled' && survivors.length >= 2) {
        const winner = survivors.find((s) => s.issuer === r.studioId)
        assert.ok(winner, `ledger: the winner of ${r.eventId} is not among the survivors`)
        const strictlyBest = survivors.every((s) => s === winner || winner.band! > s.band!)
        // Later features also publish settlement reasons. Only the relationship
        // descriptor is evidence for a strict tie advantage at this freeze.
        const tieReasons = r.reasons.filter(reason => reason === rel.relationshipsReasonSentence(1) ||
          reason === rel.relationshipsReasonSentence(2))
        expect(tieReasons).toEqual(strictlyBest ? [rel.relationshipsReasonSentence(winner.band!)] : [])
      }
    }
    seen = receipts.length
  }
  assert.ok(final, 'Ledger audit requires a settled campaign')
  return { state: final, rows }
}

// ── the family-6 world for the wire (the engine RED's construction, duplicated here because helpers are frozen) ──
const F6 = { seed: 'p13-public-commercial-adoption', subject: 'person-studio-5a47d054-r04-3', incumbent: 'studio-5a47d054-r04', W: 208 } as const
function signActor(state: GameState, termWeeks: number, exclude: readonly string[] = []) {
  const id = hiringMarketIds(state, state.market.tick).map((i) => state.talent.find((t) => t.id === i)).find((t) => t?.role === 'actor' && !exclude.includes(t.id))?.id
  if (id === undefined) throw new Error('fixture premise failed: no signable actor')
  return { state: applyActions(state, [{ kind: 'signContract', talentId: id, termWeeks }]), id }
}
function f6Base(): { at207: GameState; playerId: string; r01: string; offCycle: string } {
  let state = fund(p13aGeneratedStudio(F6.seed))
  const reliable = signActor(state, 52); state = reliable.state
  const closedAtW = signActor(state, 208, [reliable.id]); state = closedAtW.state
  state = advanceTo(state, 60)
  const offCycle = signActor(state, 156, [reliable.id, closedAtW.id]); state = offCycle.state
  state = advanceTo(state, 195)
  let preMarket196: GameState | undefined
  const real = marketModule.advanceTalentMarketWeek
  const capture = vi.spyOn(marketModule, 'advanceTalentMarketWeek').mockImplementation((input) => {
    if (input.market.tick === 196) preMarket196 = clone(input)
    return real(input)
  })
  try { tick(state) } finally { capture.mockRestore() }
  if (preMarket196 === undefined) throw new Error('F6 premise: no real week-196 market input captured')
  state = preMarket196
  // P15B (1370-ar): the captured input predates the tick's end-of-tick P15 steps for week 196, so the condition
  // step and the closure phase run on it here (the weekly evaluation the next tick requires), from its own cash.
  state = advanceStudioClosureWeek(advanceCorporateConditionWeek(state))
  const playerId = player(state)
  const row = state.hollywood!.employment.find((e) => e.studioId === F6.incumbent && e.terms.talentId === F6.subject && e.endedWeek === null)!
  expect(row.terms.endWeekExclusive).toBe(F6.W)
  const counter = state.talentMarket.receipts.length
  const kase: TalentMarketCaseV36 = { talentId: F6.subject, subjectStudioId: F6.incumbent, contractId: row.contractId, openedWeek: 196, outcome: null, closedWeek: null, reason: null, variant: 'expiry' }
  const discovery: TalentMarketReceipt = { eventId: `talent-market-event-${String(counter)}`, kind: 'discovered', week: 196, talentId: F6.subject, studioId: F6.incumbent, reasons: [], dropped: [] }
  state = { ...state, talentMarket: { ...state.talentMarket, cases: [...state.talentMarket.cases, kase], receipts: [...state.talentMarket.receipts, discovery] } }
  const entered = state.hollywood!.identities.filter((s) => s.enteredWeek !== null)
  for (const issuer of entered) state = submitProposal(state, { talentId: F6.subject, issuerStudioId: issuer.studioId, termWeeks: 208, premiumTier: 1 })
  state = advanceTo(marketModule.advanceTalentMarketWeek(state), 207)
  const r01 = entered.find((s) => s.studioId.endsWith('-r01'))!.studioId
  for (const issuer of entered.filter((s) => ![playerId, r01].includes(s.studioId))) {
    state = attachPromise(state, F6.subject, issuer.studioId, { family: 'APPEARANCE_COUNT', predicate: { count: 999 }, windowStartWeek: 415, dueWeekExclusive: 416 })
  }
  const standing = state.hollywood!.businesses.find((b) => b.studioId === r01)!.standing
  state = { ...state, studio: { ...state.studio, standing: { ...standing } } }
  return { at207: state, playerId, r01, offCycle: offCycle.id }
}
const settlementAt208 = (state: GameState) => {
  const receipt = state.talentMarket.receipts.find((r) => r.talentId === F6.subject && r.week === F6.W && (r.kind === 'settled' || r.kind === 'declined'))
  assert.ok(receipt, 'F6: no settlement receipt at 208')
  return receipt
}
function currentP1(): GameState {
  const compressed = readFileSync(artifact('genuine-v30-pre-b5/genuine-v30-current-p1.json.gz'))
  expect(sha(compressed)).toBe(CURRENT_P1.gz)
  const raw = gunzipSync(compressed).toString('utf8')
  expect(sha(raw)).toBe(CURRENT_P1.raw)
  return migrateToLive(validateSaveV30(JSON.parse(raw))).state
}
type HistoricalCheckpoint = { format: string; protocolVersion: number; schemaId: string; sessionId: string; currentSaveJson: string; savedSaveJson: string; journalDigest: string }
function checkpoint(): { raw: string; prior: HistoricalCheckpoint } {
  const compressed = readFileSync(artifact('genuine-projection47-runtime/genuine-projection47-runtime.checkpoint.json.gz'))
  expect(sha(compressed)).toBe(CHECKPOINT.gz)
  const raw = gunzipSync(compressed).toString('utf8')
  expect(sha(raw)).toBe(CHECKPOINT.raw)
  const prior = JSON.parse(raw) as HistoricalCheckpoint
  expect(canonicalJson(prior) + '\n').toBe(raw)
  expect(prior).toMatchObject({ format: 'project-studio-bridge-runtime-checkpoint', protocolVersion: 4, schemaId: OUTGOING_47, sessionId: CHECKPOINT.sessionId, journalDigest: CHECKPOINT.journal })
  expect(sha(prior.currentSaveJson)).toBe(CHECKPOINT.current)
  expect(sha(prior.savedSaveJson)).toBe(CHECKPOINT.saved)
  return { raw, prior }
}
const wireEnum = (): string[] => {
  const schema = BRIDGE_SCHEMA as unknown as { $defs: Record<string, { properties: Record<string, { items: { enum: string[] } }> }> }
  return schema.$defs['StudioMarketPreferencesSnapshot']!.properties['priorityOrder']!.items.enum
}

// ─────────────────────────────────────────────────────────────────────────────────────────────────────
describe('P14B.5 frozen side — the OUTGOING wire identities (R-VERSION class, re-expressed by 700-T2 after P14B.8 landed projection 50 / Save V32 unchanged)', () => {
  it('live projection52/Save37 and literal current hash retain all40 independent prior identities (875)', () => {
    expect(PROTOCOL_VERSION).toBe(4)
    expect(PROJECTION_VERSION).toBe(96)
    expect(OUTGOING_PROJECTION).toBe(47)
    // 1309-X3 ruling 5: SCHEMA_ID tracks the LIVE (projection56) schema now,
    // not projection53's identity (OUTGOING_53) -- states the received value.
    // 1358-N P2 supplied outgoing56; P15B serves current58 and retains actual shipped57 as OUTGOING_57.
    // Current63 independently measured by p63-declaration-measurement.ts at0e0cdfde;
    // preserve authentic generated outgoing62 separately in the exact prior roster.
    // Current64 is measured by the actual contract64 generator output; authentic63 remains prior.
    // Current65 (Sprint 11): computed statically by canonical sha256, confirmed by the lane generator (manifest schemaId
    // d57642ad…, f8aa097a). The P16 build's 64 remains prior.
    // Current66 (Sprint 11 slice B): computed statically from the post-image schema JSON by the same canonical sha256
    // (the method reproduces d57642ad from the parent's file); the lane generator check must confirm it. Outgoing65 is prior.
    // Current67 (P18 Sprint 12): computed statically from the post-image schema JSON by the same canonical sha256 (the
    // method reproduces 58938086 from the parent's file); the lane generator check must confirm it. Outgoing66 is prior.
    // Current68 (P18 Sprint 13 slice B): measured by the lane generator run green-r6 (regenerated manifest schemaId,
    // b7357aeb); outgoing67 is prior.
    // Current69 (playtest-response slice): the checked-in manifest's schemaId after the generator regenerated it on the slice commit.
    // Current70 (ASTRA Sprint 20): the intent option's `confirmation` field; the checked-in manifest's schemaId after the
    // generator regenerated it on the slice commit aa4c335f; outgoing69 is prior (its genuine capture, bridge-runtime-checkpoint.test.ts).
    // Current71 (ASTRA Sprint 27): the Rights desk and the estates on the wire; the checked-in manifest's schemaId after the
    // generator regenerated it on the slice tree; outgoing70 is prior (its genuine capture, bridge-runtime-checkpoint.test.ts).
    // Projection 87 adds practice evidence to delivered television credits.
    expect(SCHEMA_ID).toBe('sha256:7cde28824658e083fb92b4e341408785cbe8b69cdea032daab4fde4b786b2b12')
    expect(SCHEMA_ID).not.toBe(OUTGOING_72)
    expect(SCHEMA_ID).not.toBe(OUTGOING_74)
    expect(SCHEMA_ID).not.toBe(OUTGOING_75)
    expect(SCHEMA_ID).not.toBe(OUTGOING_70)
    expect(SCHEMA_ID).not.toBe(OUTGOING_69)
    expect(SCHEMA_ID).not.toBe(OUTGOING_67)
    expect(SCHEMA_ID).not.toBe(OUTGOING_68)
    expect(SCHEMA_ID).not.toBe(OUTGOING_47)
    expect(LIVE_SAVE_VERSION).toBe(EXPECTED_LIVE_SAVE_VERSION)
    expect([...SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.keys()].sort()).toEqual([...EXPECTED_35_PRIOR_IDS, OUTGOING_47, OUTGOING_48, OUTGOING_49, 'sha256:e2d354dcbae1a6dc93a2367756512c14243b11be202a26107de0c81a4f3e0698', OUTGOING_51, OUTGOING_52, OUTGOING_53, OUTGOING_54, OUTGOING_55, OUTGOING_56, OUTGOING_57, OUTGOING_58, OUTGOING_59, OUTGOING_60, OUTGOING_61, OUTGOING_62, OUTGOING_63, OUTGOING_64, OUTGOING_65, OUTGOING_66, OUTGOING_67, OUTGOING_68, OUTGOING_69, OUTGOING_70, OUTGOING_71, OUTGOING_72, OUTGOING_73, OUTGOING_74, OUTGOING_75, OUTGOING_76, OUTGOING_77, OUTGOING_78, OUTGOING_79, OUTGOING_80, OUTGOING_81, OUTGOING_82, OUTGOING_83, OUTGOING_84, OUTGOING_85, OUTGOING_86, OUTGOING_87, OUTGOING_88, OUTGOING_89, OUTGOING_90, OUTGOING_91, OUTGOING_92, OUTGOING_93, OUTGOING_94, OUTGOING_95].sort())
    expect(SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.get(OUTGOING_51)).toBe('projection-v51')
    expect(SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.get(OUTGOING_52)).toBe('projection-v52')
    expect(SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.get(OUTGOING_57)).toBe('projection-v57')
    expect(SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.get(OUTGOING_46)).toBe('projection-v46')
    expect(SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.get(OUTGOING_47)).toBe('projection-v47')
  })

  it('the genuine projection-47 checkpoint is no longer the CURRENT identity: it takes the governed prior path exactly once (family 11 pins the slot bytes)', () => {
    const { raw } = checkpoint()
    const createSession = vi.fn(() => 'p14b5-frozen-side-prior-path')
    const loaded = loadBridgeRuntimeCheckpoint(raw, undefined, createSession)
    expect(loaded.migratedFromProtocolVersion).toBe(4)
    expect(createSession).toHaveBeenCalledTimes(1)
  })

  it('the checked-in generator artifacts equal the running identity (law: stable across the bump once the generator runs)', () => {
    const schemaJson = JSON.parse(readFileSync(new URL('../bridge/schema/project-studio-bridge.schema.json', import.meta.url), 'utf8')) as { $id: string; 'x-project-studio': { projectionVersion: number } }
    const manifest = JSON.parse(readFileSync(new URL('../generated/unity/project-studio-bridge.contract-manifest.json', import.meta.url), 'utf8')) as { schemaId: string; projectionVersion: number }
    const csharp = readFileSync(new URL('../generated/unity/StudioBridgeDtos.Generated.cs', import.meta.url), 'utf8')
    expect(schemaIdentity(BRIDGE_SCHEMA)).toBe(SCHEMA_ID)
    expect(schemaJson.$id).toBe(`urn:project-studio:bridge:protocol-4:projection-${String(PROJECTION_VERSION)}`)
    expect(schemaJson['x-project-studio'].projectionVersion).toBe(PROJECTION_VERSION)
    expect(BRIDGE_SCHEMA.$id).toBe(schemaJson.$id)
    expect(manifest).toMatchObject({ schemaId: SCHEMA_ID, projectionVersion: PROJECTION_VERSION })
    expect(csharp).toContain(`// Schema identity: ${SCHEMA_ID}`)
    expect(csharp).toContain('string[] priorityOrder') // a JSON-schema enum widening, never a C# enum (647-B 14(b))
  })

  it('the `line` on a genuine open case reads [0]/[1] only and the six landed members parse against the wire enum today', () => {
    const state = currentP1()
    const block = marketCaseProjection(state, CHECKPOINT.talentId, player(state))
    assert.ok(block, 'T0 premise: no market case for t-act-09 on current-p1')
    expect(block.status).toBe('proposals_open')
    expect(block.preferences.line).toBe(CURRENT_P1_LINE)
    expect(parseWireValue(BRIDGE_SCHEMA.$defs.StudioMarketPreferencesSnapshot, block.preferences)).toEqual(block.preferences)
  })
})

// ─────────────────────────────────────────────────────────────────────────────────────────────────────
describe('family 11 — projection 48 THIN (RED by value): the enum, the registry, the seven-member order, the D5 sentence on the wire', () => {
  it('the priorityOrder wire enum gains `relationships` (seven members, closed)', () => {
    expect([...wireEnum()].sort()).toEqual([...WIRE_ENUM_7].sort())
  })

  it('the running identity moves off the outgoing 47 and 47 is registered as projection-v47 beside the 35 accepted priors and the outgoing 48 (37)', () => {
    expect(PROJECTION_VERSION).toBeGreaterThan(OUTGOING_PROJECTION)
    expect(SCHEMA_ID).not.toBe(OUTGOING_47)
    expect(SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.has(SCHEMA_ID)).toBe(false)
    expect(SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.get(OUTGOING_47)).toBe('projection-v47')
    expect([...SUPPORTED_PRIOR_PROTOCOL_4_SCHEMA_IDS.keys()].sort()).toEqual([...EXPECTED_35_PRIOR_IDS, OUTGOING_47, OUTGOING_48, OUTGOING_49, 'sha256:e2d354dcbae1a6dc93a2367756512c14243b11be202a26107de0c81a4f3e0698', OUTGOING_51, OUTGOING_52, OUTGOING_53, OUTGOING_54, OUTGOING_55, OUTGOING_56, OUTGOING_57, OUTGOING_58, OUTGOING_59, OUTGOING_60, OUTGOING_61, OUTGOING_62, OUTGOING_63, OUTGOING_64, OUTGOING_65, OUTGOING_66, OUTGOING_67, OUTGOING_68, OUTGOING_69, OUTGOING_70, OUTGOING_71, OUTGOING_72, OUTGOING_73, OUTGOING_74, OUTGOING_75, OUTGOING_76, OUTGOING_77, OUTGOING_78, OUTGOING_79, OUTGOING_80, OUTGOING_81, OUTGOING_82, OUTGOING_83, OUTGOING_84, OUTGOING_85, OUTGOING_86, OUTGOING_87, OUTGOING_88, OUTGOING_89, OUTGOING_90, OUTGOING_91, OUTGOING_92, OUTGOING_93, OUTGOING_94, OUTGOING_95].sort())
    expect(LIVE_SAVE_VERSION).toBeGreaterThan(30) // the governed inner-save step rides the same wave (R22 :610)
  })

  it.each(['currentSaveJson', 'savedSaveJson'] as const)('the genuine projection-47 checkpoint takes the governed prior path and %s lands on the live save through migrateToV32', (slot) => {
    expect(typeof migrateToV33).toBe('function')
    const { raw, prior } = checkpoint()
    const loaded = loadBridgeRuntimeCheckpoint(raw, undefined, () => 'p14b5-new48-' + slot)
    expect(loaded.migratedFromProtocolVersion).toBe(4)
    const actualBytes = loaded.hydrated.checkpoint[slot]
    assert.ok(typeof actualBytes === 'string')
    // 776-S9 (P14C.2a bridge sweep): this "expected" is the LIVE lift, not the
    // frozen V33 step — migrateToV33 STAYS above only as an existence guard.
    const expected = migrateToLive(importSave(prior[slot]))
    expect(expected.saveVersion).toBe(LIVE_SAVE_VERSION)
    expect(actualBytes).toBe(exportSave(expected))
    const actual = importSave(actualBytes)
    expect(actual.saveVersion).toBe(LIVE_SAVE_VERSION)
    // 662-T2b (657 REFINE): narrow the SaveFile union to the live V31 member (the runtime47 :201 guard) so the
    // root reads below typecheck; the literal is R-VERSION class and the pin above already holds the value.
    // 735-T (P14B.7 bridge sweep): the live member is V32 now, one step further.
    // 776-S9 (P14C.2a bridge sweep): the live member is V34 now, two steps further.
    if (actual.saveVersion !== LIVE_SAVE_VERSION) throw new Error('slot did not reach the live version')
    expect(actual.state.market.tick).toBe(CHECKPOINT.week)
    expect((actual.state as unknown as { relationships: unknown }).relationships).toEqual([])
    const old = validateSaveV30(JSON.parse(prior[slot]))
    // 735-T: re-expressed to include the ONE additive field the V31->V32 step
    // adds (nothing else recomputed) -- the same device as runtime47's sibling case.
    expect(actual.state.promises).toEqual(old.state.promises.map((p) => ({ ...p, supersededByPromiseId: null })))
    expect(actual.state.firstTakes).toEqual(old.state.firstTakes)
    // P14C.2b: re-expressed to include the ONE additive field the V35->V36 step
    // adds to every case (`variant: 'expiry'`; nothing else recomputed) -- the
    // same device as runtime47's sibling case.
    expect(actual.state.talentMarket).toEqual({
      ...old.state.talentMarket,
      cases: old.state.talentMarket.cases.map((kase) => ({ ...kase, variant: 'expiry' })),
    })
    expect(actual.state.hollywood).toEqual(withZeroLoanMovements(withEmptyRecovery(withEmptyScreenplayShelving(withRivalTermination(old.state)))).hollywood)
    expect(sha(raw)).toBe(CHECKPOINT.raw)
  })

  it('preferences.priorityOrder publishes SEVEN members on a genuine open case with the `line` unchanged, and the value parses against the widened enum', () => {
    const state = currentP1()
    const block = marketCaseProjection(state, CHECKPOINT.talentId, player(state))!
    expect(block.preferences.priorityOrder).toEqual([...UNPROVEN_ORDER])
    expect(block.preferences.line).toBe(CURRENT_P1_LINE)
    expect(parseWireValue(BRIDGE_SCHEMA.$defs.StudioMarketPreferencesSnapshot, block.preferences)).toEqual(block.preferences)
    const profile = peopleProjection(state).profiles.find((p) => p.talentId === CHECKPOINT.talentId)!
    expect(profile.marketCase!.preferences).toEqual(block.preferences)
    expect(marketPage(state, { view: 'market', targetId: CHECKPOINT.talentId }).selected!.rail.preferences).toEqual(block.preferences)
  })

  it('the D5 settlement sentence reaches settlementReasons VERBATIM on the family-6 world, and no closeness, edge or driver leaks onto any serialized DTO', async () => {
    const rel = await relationships()
    assert.ok(rel, 'RED: src/core/relationships.ts does not exist yet')
    expect(typeof rel.currentTier).toBe('function')
    const base = f6Base()
    const [a, b] = F6.subject < base.offCycle ? [F6.subject, base.offCycle] : [base.offCycle, F6.subject]
    const closeness = rel.RELATIONSHIP_TIER_FLOOR['CloseFriends']!
    const edge: Edge = { edgeId: `relationship-edge-${String(edges(base.at207).length)}`, a, b, closeness, firstSharedWeek: 207, lastEventWeek: 207,
      sharedProductions: 1, sharedSuccesses: 0, sharedFailures: 0, sharedCancellations: 0, sharedCompetitions: 0, peakTier: 'CloseFriends', peakTierWeek: 207,
      recent: [{ kind: 'sharedProduction', week: 207, ref: 'staged-production', delta: 1 }], competitions: [], romance: null }
    const staged = makeSave({ ...base.at207, relationships: [...edges(base.at207), edge] } as unknown as GameState) // validator-admitted staging
    expect(staged.saveVersion).toBe(LIVE_SAVE_VERSION)
    const after = tick(staged.state as GameState)
    const receipt = settlementAt208(after)
    expect(receipt.kind).toBe('settled')
    expect(receipt.studioId).toBe(base.playerId)
    const sentence = receipt.reasons.filter((s) => !FROZEN_REASONS.has(s))
    expect(sentence).toHaveLength(1)
    expect(sentence[0]).not.toMatch(/\d/)
    for (const viewer of [base.playerId, base.r01, F6.incumbent]) {
      const block = marketCaseProjection(after, F6.subject, viewer)
      assert.ok(block)
      expect(block.status).toBe('settled')
      expect(block.settlementReasons).toEqual([...receipt.reasons]) // people.ts :998 — verbatim, free text, no enum
      const dto = JSON.stringify({ block, people: peopleProjection(after), market: marketPage(after, { view: 'market', targetId: F6.subject }) })
      // 662-T2 amendment (658-W item 3): the leak law is "no relationship ROOT/record on a DTO", so every probe is
      // the KEY form `"name":` — the bare value `"relationships"` is now the lawful seventh `priorityOrder` member.
      // 657-B REFINE (a): the `String(closeness) + '"'` substring probe is dropped (any DTO string ending in the
      // floor value tripped it for a non-law reason); the `"closeness":` key probe is the law's check.
      for (const leak of ['"closeness":', '"edgeId":', 'relationship-edge-', '"recent":', '"relationships":', '"lastEventWeek":', '"peakTier":']) expect(dto).not.toContain(leak)
    }
    // the control (no edge) declines by the tie sentence on its RECEIPT and carries no D5 sentence on the wire
    const controlState = tick(base.at207)
    const control = settlementAt208(controlState)
    expect(control.kind).toBe('declined')
    expect(control.reasons).toEqual([TIE_SENTENCE])
    // 662-T2b amendment (RED-side; frozen law d49cc274, pre-B.5, untouched by 658-W): `caseDisclosure` publishes
    // `settlementReasons` from the latest SETTLED receipt only, so a DECLINED case shows `[]` on the wire — the tie
    // sentence lives on the receipt (asserted above), never on this DTO. The wire pin is the law's own read (the
    // bridge-p14a2-market :479 device) and "no D5 sentence" on it; the original `[TIE_SENTENCE]` was unsupported.
    const controlWire = marketCaseProjection(controlState, F6.subject, base.playerId)!.settlementReasons
    expect(controlWire).toEqual([...marketModule.caseDisclosure(controlState, F6.subject, base.playerId).settlementReasons])
    expect(controlWire).toEqual([])
    expect(controlWire.filter((s) => !FROZEN_REASONS.has(s))).toEqual([])
  }, 180_000)
})

// ─────────────────────────────────────────────────────────────────────────────────────────────────────
describe('family 12 — the R-D5 natural-chain LEDGER (measured; the frozen controls MUST NOT move at T2; after T2 every settlement is checked against the D5 receipt facts)', () => {
  it.each(Object.keys(LEDGER_SEEDS) as LedgerSeed[])('%s: chain digests, row counts, churn rosters empty under D1, zero exposed rows through 416; the nine frozen drop templates only', async (seed) => {
    const rel = await relationships()
    const control = LEDGER_SEEDS[seed]
    // These hashes belong to the recorded P14C.3 simulation. Subsequent studio
    // closures, additional professions and prospect intake change the market.
    const archive: { seed: string; snapshots: LedgerWorld[] }[] = JSON.parse(gunzipSync(readFileSync(
      new URL('./fixtures/p14/genuine-relationship-controls/week208-and416.json.gz', import.meta.url))).toString('utf8'))
    const history = archive.find(entry => entry.seed === seed)
    assert.ok(history)
    expect(history.snapshots.map(state => state.market.tick)).toEqual([208,416])
    const { state, rows } = runLedger(history.snapshots, rel)
    expect(state.market.tick).toBe(LEDGER_END_WEEK)
    expect(rows).toHaveLength(control.rows)
    expect(rows.filter((r) => r.kind === 'settled')).toHaveLength(control.settled)
    expect(rows.filter((r) => r.kind === 'declined')).toHaveLength(control.declined)
    expect(rows.filter((r) => r.kind === 'expired')).toHaveLength(control.expired)
    expect(rows.every((r) => r.churn)).toBe(true) // every settlement on these seeds sits at a synchronized churn (208 / 416)
    // 647-B D1 measured: at 208 every survivor's roster under the predicate is EMPTY; at 416 only r01's supply-265 replacement rows survive, sharing no take.
    for (const r of rows.filter((x) => x.week === 208)) expect(r.survivors.every((s) => s.roster.length === 0)).toBe(true)
    for (const r of rows.filter((x) => x.week === 416)) {
      for (const s of r.survivors) {
        expect(s.roster.every((p) => /-supply-265-\d$/.test(p))).toBe(true)
        expect(s.sharedTakeCounterparts).toEqual([])
      }
    }
    expect(rows.filter((r) => r.exposed)).toEqual([]) // NOT EXPOSED: no survivor holds a roster member who shares a take with the subject
    // no D5 sentence can lawfully appear where no close tie can exist, except the one named
    // C.2b extension row (817 §2, KNOWN_EXTENSION_ROW) — admitted by name, not by blanket drop.
    const unexpectedNewSentences = rows.flatMap((r) => r.newSentences.map((s) => ({ eventId: r.eventId, s })))
      .filter(({ eventId, s }) => !(seed === KNOWN_EXTENSION_ROW.seed && eventId === KNOWN_EXTENSION_ROW.eventId && s === KNOWN_EXTENSION_ROW.sentence))
    expect(unexpectedNewSentences).toEqual([])
    if (rel !== null) expect(rows.every((r) => r.survivors.every((s) => s.band === 1))).toBe(true)
    // the frozen controls (CANNOT-MOVE class until a first moved settlement, of which this window has none)
    expect(settlementDigest(state)).toBe(control.settlement)
    expect(sha(JSON.stringify(state.talentMarket.receipts))).toBe(control.receipts)
    expect(sha(JSON.stringify(state.hollywood!.employment))).toBe(control.employment)
    expect(sha(JSON.stringify(state.firstTakes))).toBe(control.takes)
    expect(state.rngState).toBe(control.rng)
    if (rel !== null) expect(edges(state).every((e) => e.recent.length <= rel.RELATIONSHIP_RECENT_CAP && e.sharedSuccesses + e.sharedFailures <= e.sharedProductions)).toBe(true) // 657-B REFINE (b): the cap read through the module
  }, 300_000)

  it.each(Object.keys(LEDGER_SEEDS))('%s: current gameplay marks each settled relationship advantage at its actual decision week', async (seed) => {
    const rel = await relationships()
    assert.ok(rel)
    const {state, rows} = runLedger(liveWeeks(seed), rel)
    expect(state.market.tick).toBe(LEDGER_END_WEEK)
    expect(rows.some(row => row.kind === 'settled' && row.survivors.length >= 2)).toBe(true)
    expect(new Set(rows.map(row => row.eventId)).size).toBe(rows.length)
    expect(rows.map(row => row.eventId)).toEqual(settlementRows(state).map(row => row.eventId))
    expect(edges(state).every(edge => edge.recent.length <= rel.RELATIONSHIP_RECENT_CAP)).toBe(true)
  }, 300_000)

  it('the MOST EXPOSED shared fixture, poachingFixture (p14b2-fixtures.ts :145-211; consumers bridge-p14b2-trust, p14b2-fixture-preconditions): the week-208 reasons pin and endedWeek 208 hold, and under D1 no survivor holds a shared-take counterpart', async () => {
    const rel = await relationships()
    const { bound, talentId, incumbentId } = poachingFixture()
    const receipt = bound.talentMarket.receipts.find((r) => r.kind === 'settled' && r.talentId === talentId && r.week === 208)
    assert.ok(receipt)
    const historical = JSON.parse(readFileSync(new URL(
      './fixtures/p14/genuine-relationship-controls/player-poach-week208.json', import.meta.url), 'utf8'))
    expect(historical.receipt).toMatchObject({ kind: 'settled', week: 208, talentId, studioId: player(bound), reasons: POACHING_REASONS })
    // This veteran also values the appearance promise made with the long player offer.
    expect(receipt.reasons).toEqual([...POACHING_REASONS, 'they offered an opportunity'])
    expect(receipt.studioId).toBe(player(bound))
    expect(bound.hollywood!.employment.some((e) => e.studioId === incumbentId && e.terms.talentId === talentId && e.endedWeek === 208)).toBe(true) // :204
    expect(rosterAt(bound, incumbentId, talentId, 208)).toEqual([]) // the churned incumbent: closed AT W
    const playerRoster = rosterAt(bound, player(bound), talentId, 208)
    expect(playerRoster).toHaveLength(1) // the writer signed at 196 (:171), the one off-cycle row
    expect(bound.talent.find((t) => t.id === playerRoster[0])!.role).toBe('writer')
    expect(playerRoster.filter((p) => sharesTake(bound, talentId, p))).toEqual([]) // no take shared with the subject: D5 `none` for every bidder
    if (rel !== null) {
      for (const issuer of new Set(bound.talentMarket.receipts.filter((r) => r.kind === 'proposalSubmitted' && r.talentId === talentId).map((r) => r.studioId!))) {
        expect(d5Band(rel, bound, talentId, issuer, 208)).toBe(1)
      }
    }
  }, 180_000)
})
