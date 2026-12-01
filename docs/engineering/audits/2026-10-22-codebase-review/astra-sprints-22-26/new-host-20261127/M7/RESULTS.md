# M7 cross-platform save parity

**M7 closed.** Both supervised journeys transferred a full Save51 campaign through the normal game controls and continued play. Unity and Chrome wrote byte-identical prints at the transfer boundaries. Independent engine continuation matched both clients through the final weeks. [Player journeys, source files and screenshots](JOURNEYS.md) · [Complete state digests](CONTROL-COMPARISONS.json)

| Journey | Player result |
|---|---|
| Unity → Chrome → Unity | The qualified M6 studio exported at week 1885. Chrome advanced it to 1886. Unity imported it under a new name, advanced to 1887, saved and reloaded. The original remained at week 1885. |
| Chrome → Unity → Chrome | A separately founded studio exported at week 1. Unity loaded its new named record, advanced to week 2, saved and reloaded. Chrome recovered those bytes after a page reload and advanced to week 3. |

## Implementation and source

The engine exports its current Save51 bytes without writing a named checkpoint. Import validates a selected file through the existing engine migration and admission path, checks the caller’s session, revision and catalogue, and atomically adds a separate record. Retrying the same request binds its exact file bytes. Unity exposes **Export save file** and **Import save file** in the campaign menu. The player chooses a new destination for export and uses **Load selected** to enter an imported record. Chrome previews file picks and drops, explicitly identifies autosave replacement and refuses malformed UTF-8.

| Component | Published source |
|---|---|
| Engine and Chrome | [42c0e6519 on m7-cross-platform-saves](https://github.com/HSpector1/The-Movies/commit/42c0e651968829346f6c3ac6cc883c6ceded452a) |
| Unity | [aaa1e06d on sprint15-consumer-20261028](https://github.com/HSpector1/project-studio-unity-visual-spike/commit/aaa1e06d774738800654bc46bb37946cef049e6f) |
| Contract | Protocol 4, projection 73, Save51. Schema `33b1ddb1df8b5666ed8818815c51eb04eb4ab6f82b7167cb8ec175c625249e4b`. Generated C# SHA-256 `d88201a2181412ca50e31698a47e0731eead4f29158c8f6583a36794faa2f9a6`. |

Projection 72 is registered as a supported predecessor. The old engine `35886986d` produced an actual outgoing checkpoint with current and saved Save51 payloads and a real save receipt. The official generators produced the new contract. The P11, embedded PlayMode and M2–M6 scenario producers ran against `b892739c3`. Later engine commits changed browser file handling, help copy and tests. The two gameplay loops ran on `53bfe8751`. The only subsequent changes were one expected test-list ordering and a browser help label. The final pair reopened the library and performed native export and Chrome import/reload again. [Capture and migration](OUTGOING72-RECEIPT.json) · [Scenario fixture migration](FIXTURE-MIGRATION.json) · [Static pair verification](PAIR-VERIFICATION.json)

## Qualification

| Gate | Measured result |
|---|---|
| Engine, browser and Bridge typechecks, contract and generated fixtures | Passed. The final native and producer generated DTOs have identical hashes. |
| Focused engine and browser | 194 distinct engine and 76 browser cases passed across the initial complete-file selection and corrected full files. The final recovery rerun passed 121/121 core and 19/19 browser cases. Coverage includes current and genuine Save45 migration, invalid or truncated files, stale and duplicate requests, dirty working state, named reload, storage failure and recovery after restart. |
| Unity EditMode | 103/103 focused. Full EditMode on the final pair passed 2,252/2,252, including both F12 checks. [Attested XML](m7-full-aaa1e06d774738800654bc46bb37946cef049e6f-r2-contract-gate-editmode.xml.gz) |
| Unity PlayMode and macOS | Full isolated PlayMode passed 231 with two existing skips, zero failures. The clone retained the known anti-aliasing setting change. The canonical project passed integrity checks. Unity 6000.3.22f1 built the macOS player and all three supervised native sessions exited cleanly. Headed Chrome was 158.0.8127.38. |
| Independent review and CF09 | One independent **ACCEPT**. The verifier emitted the attestation from the full native EditMode XML and log, then reverified it against the published engine and Unity commits. [Review](REVIEW.md) · [Attestation](CF09-ATTESTATION.json) · [Reverification](CF09-REVERIFICATION.txt) |
| Broad Bridge | 1,163 passed, 21 failed, two TODO. All 21 failing identities match M5.1. The historical test that expects projection 53 now reads 73. [Failure and timing comparison](BRIDGE-COMPARISON.json) |

Initial focused evidence includes a raw JavaScript negative-zero comparison against decoded JSON, an incomplete historical-key assertion and a navigation test that cleared its own dashboard setup. The complete corrected files preserve the exact bytes, all historical IDs and the real App navigation assertion. An intermediate rerun exposed the ordering of the newly added key in the independently pinned list. Its final position matches the sorted registry.

The **first broad run** also recorded a new failed outcome in R8 durable Save As at 5.730 s against its 5 s budget. The complete file passed 8/8, with R8 at 3.416 s. The final broad runner reported R8 passed in 6.773 s, still over budget. The M5.1 broad run reported it passed in 6.711 s. Final broad had 21 passing cases over the five-second reporting threshold, all previously above it. No timing budget was changed. [First broad comparison](BRIDGE-FIRST-COMPARISON.json) · [All gate identities](GATES.json)

## Limits

Native file transfer takes an explicit JSON file path and accepts up to 8 MiB, matching the browser file picker. Historical control states lacking Hollywood authority remain ineligible for native play. The measured parity starts from an actual exported studio. Creating a new world independently from the same seed in different runtimes produced small floating-point differences at founding. Existing, exported state and subsequent actions matched exactly on the two played routes.

Original libraries, game prints and raw machine logs remain private. PR #20 is draft and unmerged at `18c3e8cf`. M8 did not start.
