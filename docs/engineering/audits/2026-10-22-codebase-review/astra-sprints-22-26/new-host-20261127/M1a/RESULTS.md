# M1a results — 2026-11-27

**Partial.** The engine baseline and CF09 pairing completed. On resume the Owner reported Unity 6000.3.22f1 installed and activated. The pinned Editor executable could not be located from this session. There is no native compiler or test result yet.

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

## Native execution

| Step | Outcome |
|---|---|
| Unity 6000.3.22f1 editor and module | **BLOCKED · TOOLCHAIN DISCOVERY.** The Owner reports installation and activation. The expected ARM64 executable and macOS support could not be inspected. Licence readiness remains unverified from this session. |
| Package resolution and compile | **UNRUN.** No Editor invocation or compiler diagnostics. Package versions are committed and resolution is pending. |
| EditMode | **UNRUN.** No NUnit XML or executed cases. Sprint 15's predicted commission-profile failures remain predictions. |
| PlayMode | **UNRUN.** No NUnit XML or executed cases. The projection-32 embedded wire dependency affects the 14 of 22 files identified by Revision 2. Actual failures and unaffected coverage still require measurement. |
| macOS diagnostic build | **UNRUN.** No .app in the pinned checkout. Compile and any applicable cold-import admission evidence are required first. |
| Supervised launch, Bridge and save | **UNRUN.** The native player was unavailable. No native Bridge session, studio founding, week advance or save was observed. |

## Native resume — 2026-11-27, 19:54 EST

The shell reports the same Apple M5 Max and macOS 27.0 build 26A428 recorded during setup. The default editor binary, both Applications folders, the Unity Hub data directory, Spotlight, LaunchServices and package receipts supplied no editor path. The local and remote source refs still match the published checkpoints, and the two source trees were clean. No Unity command ran and no heavy lane was acquired. The completed engine evidence was reused.

## Exact continuation

Get the path to `Unity.app` from the installed editor in Unity Hub's Installs view or Finder's Get Info. Verify the installed ARM64 editor and Mac Standalone support at that location, then take a fresh lane and run the first cold import and compile of the pinned project. Use that verified path for `U` if Hub installed it outside the default folder. In the admitted lane use the following command with a fresh external evidence folder:

```sh
U='/Applications/Unity/Hub/Editor/6000.3.22f1/Unity.app/Contents/MacOS/Unity'
P="$HOME/Studio-M1a/Project Studio - Unity Production Convergence 80H"
EV="$HOME/Studio-M1a/evidence/native-r1"
"$U" -batchmode -nographics -projectPath "$P" -quit -logFile "$EV/compile.log"
```

Read the Unity exit status and compilation lines before starting the existing NUnit runners. If compile permits, run EditMode and PlayMode, apply the documented build admission when the measured cold imports require it, then try the diagnostic .app through `npm run play`.

No source repair is evidenced yet. The next prompt should resume M1a at the cold compile. Under a later M1b authorization, fix the first demonstrated compile or full-suite EditMode cause, resolve the M1b-P input with the Owner or carry the measured coverage limit, then obtain clean full EditMode evidence, independent ACCEPT review and CF09 attestation. Finish by rebuilding and verifying supervised native save and reload. The first repair file depends on the recorded Unity diagnostics.

No source branches or package manifests changed. PR #20 remains draft. This checkpoint contains a static seal and the minimum engine run. Unity qualification remains open.
