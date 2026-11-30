# M1a results — 2026-11-27

**M1a executed.** The pinned project compiled, produced a diagnostic macOS player and rendered the 3D lot with a live engine snapshot. Both native test suites failed. Hands-on campaign and save evidence remains open.

## Engine and pairing evidence

Native ARM64 Node 20.20.2 and npm 10.8.2 ran the following commands in the full engine checkout. Elapsed time is recorded to whole seconds in the lane log.

| Step | Command | Exit / elapsed |
|---|---|---|
| Lockfile restore | `npm ci` | 0 / 5 s |
| Exact pinned pair | `node node_modules/vite-node/vite-node.mjs scripts/verify-bridge-contract-consumer.ts --verify-only` with explicit roots, commits and refs | 0 / 3 s |
| Engine and UI types | `npm run -s typecheck` | 0 / 15 s |
| Bridge types | `npm run -s typecheck:bridge` | 0 / 6 s |
| Bridge contract | `npm run -s check:bridge-contract` | 0 / <1 s at log resolution |
| Bridge fixtures | `npm run -s check:bridge-contract:fixtures` | 0 / <1 s at log resolution |
| Browser build | `npm run -s build` | 0 / 4 s |
| Browser identity | `shasum -a 256 ui/dist/index.html` | 0 / <1 s at log resolution |
| Chrome smoke | `node node_modules/@playwright/test/cli.js test --config ui/playwright.config.ts ui/e2e/smoke.spec.ts` | 0 / 8 s |
| Supervisor bundle | `node scripts/build-studio.mjs` | 0 / <1 s at log resolution |
| Packaged graph audit | `node scripts/audit-studio-packaged.mjs` | 0 / <1 s at log resolution |
| Node 20 syntax | `node --check dist/studio/studio.mjs` | 0 / <1 s at log resolution |
| Node 20 loads supervisor CLI | `node dist/studio/studio.mjs --help` | 0 / <1 s at log resolution |

The [CF09 seal](PAIR-VERIFICATION.json) proves the static pairing of engine `18c3e8cfe11d0e294bef5e64aff362907ec2c627` and Unity `4c4167671360fdfa13bad06594e64be075dfa2b8`, protocol 4, projection 71, schema `sha256:3ce933d743ecbcdd15f4eec9c6d243599957393ce3e8aab90875303923a14441`. The browser index SHA-256 matched the prior launch receipt, `4f3ec83d0100b2c876adf54d22416b558e968d92f8266b1a12470f00ecf3da76`. Installed Chrome passed 1 of 1 journeys in 7.7 s including browser startup, covering assembly, greenlight, release, autopsy and browser save round-trip. The packaged graph built successfully as targeted and the supervisor help path ran on the pinned Node. Worker startup, native connection and gameplay through the packaged graph require a supervised app launch.

The first local binding attempt stopped before preflight because eight tracked skill-directory symlinks were rejected by a regular-file assertion. The fresh engine-r2 attempt hashes symlink target text as well as regular file bytes, bound all 24,661 paths and exited 0. The runtime floor and launch thresholds were unchanged. The local [audit](REVIEW.md) records the evidence limits.

## Native execution, November 29–30

Hub deployed the Apple Silicon Editor on November 29. The November 27 discovery blocker is preserved at records commit `d426e952`. On November 30 the supervised player and its original lane were still live. We used their logs, the running player and its own window for postflight. The engine tests and cold import ran once.

The local evidence root is `~/Studio-M1a/evidence`. The Editor executable is `/Applications/Unity/Hub/Editor/6000.3.22f1/Unity.app/Contents/MacOS/Unity`. All four native lanes ran against `~/Studio-M1a/Project Studio - Unity Production Convergence 80H`.

| Lane and command | Exit and wall time | Measured outcome |
|---|---|---|
| r1 · `Unity -batchmode -nographics -projectPath "$P" -quit -logFile "$EV/compile.log"` | 0 in 42 s | Cold project, no Library, clean tree at 4c41676. The preflight bound all 1,608 tracked paths. UPM registered 40 packages in 10.26 s. Every registered name and version matches packages-lock.json, including CoplayDev v10.1.2. Tundra succeeded with 820 items updated. Script compilation took 12.94 s, with zero C# errors and one distinct CS8321 unused-function warning. Before/after freeze snapshots matched. |
| r2 · `Unity -batchmode -nographics -projectPath "$P" -runTests -testPlatform EditMode` | 2 in 22 s | 1,949 cases. **1,879 passed, 70 failed, 0 skipped.** |
| r2 · `Unity -batchmode -projectPath "$P" -runTests -testPlatform PlayMode` | 2 in 36 s | 229 cases. **23 passed, 204 failed, 2 skipped.** The subsequent source check stopped this lane before its build stage. |
| r3 · `Studio.Editor.Automation.StudioPlayabilityBuildAdmission.VerifyAndBuildMacOS` | 0 in 103 s | The runner supplied the 24 failed imports and an external evidence root. The scene check found 240 dependencies, zero affected paths and 128 loaded character meshes. Full scene validation passed. Build report recorded 164,047,065 bytes in 97.02 s. The macOS app contains arm64 and x86_64. |
| r4 · `npm run play` from the engine checkout | Player, supervisor and wrapper exited 0. Supervised session lasted 56,149 s across the overnight idle period. | The emitted engine served protocol 4, projection 71. Its native client applied revision 0, week 0, creating 37 objects. Metal initialized on the M5 Max. The screenshot shows Crown Gate Studios, waiting applicants, $20M and the player-facing Week 1. |

The cold import reported 24 distinct character GLB failures in glTFast while reading bone weights before job completion. The admission report checked these exact paths against `Assets/Studio/Scenes/StudioLot.unity`. They remain failed imports. The pinned build output is `Builds/macOS/Project Studio Visual Spike.app`.

## Test failures and coverage

| EditMode cases | First observed failure | Classification |
|---:|---|---|
| 37 | Profile JSON serialization requires a non-null `collaborators` field. | Obsolete fixture premise. The commission suite accounts for 16 cases, roster workspace for 15 and foundation recovery for six. This confirms the predicted profile problem at the first field the serializer rejected. |
| 27 | Snapshot supplies schema `aaafd0bd…` to a client requiring `3ce933d7…`. | Obsolete wire premise. Includes all 20 production-location cases, six Bridge protocol cases and one placement case. The location assertions remain unreached. |
| 4 | Bridge quote union rejects casting quote examples in `StudioBridgeProtocolTests`. | Contract/fixture mismatch. The validator reports missing fields in the supplied variants. Production impact remains undetermined. |
| 1 | `PlayerPanelSource_HidesDiagnosticsAndRoutesOnlyRenderedControlsThroughWorkflowSeam` expects three `PlayerWorkflowButton(` occurrences and finds four. | Source-count assertion differs. Whether the extra occurrence is lawful remains open. |
| 1 | `ASnapshotMoveDisarmsVisiblyAndSendsNothing` observes “Ready · Week 8” after disarm where it requires “nothing was sent”. | Visible-feedback assertion failed. The preceding disarm assertion passed. The following pending-post assertion was unreached. |

All **204 PlayMode failures across 14 test classes** rejected the embedded projection-32 schema `b3a76d19…` before exercising the intended behavior. Two IMGUI text-entry cases in the R3N2 suite were explicitly skipped by the Editor harness. Of the eight other source files, six supplied the 23 passes: casting compare navigation (3), finance gamepad navigation (5), laboratory gamepad navigation (2), production scroll return (4), production set inspection (5) and shared text size (4). Laboratory clone activation and memo GUI repaint are helper probes with no standalone NUnit cases.

After PlayMode, the source guard found a tracked change to `QualitySettings.asset` (antiAliasing 4 → 0). It exited 1 before the build. The original file, the emitted file and the one-line patch survive in `native-r2`. The fresh r3 admission bound the restored pinned bytes. No setting or test expectation changed in Git.

## Player evidence and remaining work

The engine recorded a 559,800-byte initial snapshot. The player recorded 37 creates and a frame sample with 1,026 renderers and seven people. It also warned about a missing PanelSettings theme, logged two withheld stage rows and reported a possible prematurely finalized thread during orderly exit. The game window rendered the lot and its HUD. [Native game window](NATIVE-LOT.jpg)

The observed profile had zero campaign records and no active campaign. macOS permitted capture of the player window and denied automated input. Studio founding, week advance, memo confirmation and a native save/reload remain unverified. No Bridge requests substituted for player input. The player quit normally, the supervisor shut down its engine, and the wrapper released its lock.

M1b requires separate Owner authorization. Its first inputs are the measured EditMode failures above, the projection-32 fixture and missing historical P13A inputs for M1b-P. Native qualification still requires full clean EditMode evidence, independent ACCEPT and CF09 attestation, followed by the required native campaign and save/reload evidence. Browser KEEP remains scoped to the prior browser playtest.

## Post-publication player handback, November 30

The original player and supervisor had exited normally so the records freeze could close. The coordinator requested that quit before checking whether the host still had AC power. The fresh r5 preflight measured 96% on battery, adequate disk and zero competing jobs. It denied the return-to-player launch before lock acquisition. The successful r4 launch and screenshot above remain the verified result. A one-shot r6 retry waits for AC and uses fresh admission evidence before opening the same app. Check `native-r6/startup.log` for its disposition.

## Local evidence

Lane scripts preserve full commands, including test result and log flags. Logs, NUnit XML, canonical admission reports, the original game-window PNG and the isolated profile remain outside Git. The following SHA-256 values identify the measured artifacts.

| Relative to the evidence root | SHA-256 |
|---|---|
| `native-r1/compile.log` | `6b0ccfafdc5020ab06ffaf093e8bc528c5e72357b601c635a1cc5baf2b03bcfe` |
| `native-r2/editmode-m1a.xml` | `519253974fed3df47da4c3a4af24baa45439b243b916b7820d474084d0899431` |
| `native-r2/playmode-m1a.xml` | `d7ee39910f8d1c871d687490440cf670a33d599c307f34262521aed8bc60f5cb` |
| `native-r3/PerformanceCaptures/Unity/cold-import-admission.json` | `a115caafc8ec0d3819c5ad1ef54838766066ff78fe713c2d9b3654cfac4b690a` |
| `native-r3/build-m1a.log` | `3d25a23015dfd3e8e2f60eeec17d8f63608eae35037a958463981f0a8baa4613` |
| `native-r4/lane.log` | `248badd19f4823e2a58da7ed99f7b89029c403ead9c72639abcd1e3967357a63` |
| `native-r4/player-window.png` | `68ccece0776f4acc9a2d88a7439b957c6d57047f5d5406aeef6423a5460e04d9` |
