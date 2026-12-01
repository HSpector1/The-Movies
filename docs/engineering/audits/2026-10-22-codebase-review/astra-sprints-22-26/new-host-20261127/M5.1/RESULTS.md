# M5.1 Television commission choices

The player in the **original week-428 campaign** commissioned *The Long Night* using its existing **Soundstage 7 with Post Building**. The studio had no Laboratory. The player selected the property and all six participants, read the engine quote, confirmed, advanced one week, saved, loaded the named campaign and resumed. The Laboratory campaign completed the same route. [Player journeys and screenshots](NATIVE.md)

| Original campaign | Cash on commission | After one week | Reload result |
|---|---:|---:|---|
| Week 428, no Laboratory | $30,120,000 | $29,800,803 in week 429 | 1/12 units; both slots match the independent full-state digest |
| Week 440, with Laboratory | $25,689,636 | $25,367,439 in week 441 | 1/12 units; both slots match the independent full-state digest |

## Published source

| Repository | Commit | Change |
|---|---|---|
| Engine | [35886986d](https://github.com/HSpector1/The-Movies/commit/35886986d66393f95c69021535f12013edb9c5a3) | Projects the player’s existing `tvCommissionChoices` on the Television page, registers projection 71 for migration, and generates projection 72. |
| Unity | [eac76351](https://github.com/HSpector1/project-studio-unity-visual-spike/commit/eac76351a908110409c9fb38a05af4d30edae5c4) | Uses the generated catalog for property, installation and participant picks. Preserves the engine’s refusal and the displayed quote’s session, revision, week and digest. |

The engine branch `m51-native-television-choices` starts at `18c3e8cf`. The Unity commit follows `b2b39a7a` on `sprint15-consumer-20261028`. Protocol 4, Save51 and the original campaign inputs were preserved. PR #20 remains open and draft at its original engine commit. [Schema evolution and producer evidence](PROJECTION.md)

## Qualification

| Gate | Actual result |
|---|---|
| Engine types and generated contracts | Root/UI and Bridge typechecks passed. Official contract and fixture drift checks passed. |
| Focused engine | 300 distinct cases passed across nine files. The original run passed 230. All 70 failures occurred when the host Git hook rejected the verifier’s fabricated identity before its assertions. The affected verifier file passed 78/78 with the Owner author/committer supplied to its temporary Git processes. Owner hooks stayed active. |
| Focused Unity EditMode | 552/552 passed. |
| Full Unity EditMode | 2,232/2,232 passed, including both F12 generated-fixture checks. [Original XML, compressed](contract-gate-editmode.xml.gz) |
| Full Unity PlayMode | 227 passed, zero failed, two historical IMGUI skips. All 204 cases originally blocked on the wire fixture passed. The isolated clone recorded the known AA-setting change; the canonical project, HEAD and index passed the freeze checks. [Original XML, compressed](playmode.xml.gz) |
| macOS build and player | Unity 6000.3.22f1 built the native player. Both complete supervised sessions exited with code 0. |
| Exact-pair CF09 | Independently accepted, emitted from the full native EditMode XML/log and verified against the exact published pair. [Attestation](CF09-ATTESTATION.json) · [Reverification](CF09-REVERIFICATION.txt) · [Gate receipts](GATES.json) |

The raw full EditMode log remains in the bound host evidence directory named in GATES.json. It contains Unity licensing session and machine identifiers. The attestation records its SHA-256. The compressed XML above expands to the original attested bytes.

## Broad Bridge results

The complete Bridge run exited with 21 failures across 116 files. Of 1,179 cases, 1,156 passed and two were TODO. All 21 failures already failed in both Sprint 27 and Sprint 26. Twenty have the same first error. The remaining historical test expects projection 53 and now reads 72; it previously read 71 and 70. Fifteen Sprint 27 failures did not reproduce. Twenty-two passing cases exceeded the comparison report’s five-second threshold. The original test and timing budgets were used. [Complete raw report](BRIDGE-RAW.json.gz) · [Failed case identities](BRIDGE-CLASSIFICATION.json) · [Sprint 27 comparison](CLASSIFIED-SPRINT27.txt) · [Sprint 26 comparison](CLASSIFIED-SPRINT26.txt)

The published comparisons align the local checkout path with the recorded paths before applying the existing classifier. Both original baseline files and the raw new report retain their original bytes. The broad suite remains red. The M5.1 review accepted the native commissioning route and its exact source pair. Prior M5 cancellation and settlement evidence remains in the M5 record. [Independent review](REVIEW.md) · [M5 results](../M5/RESULTS.md)
