# Studio new-host setup receipt — 2026-11-27

The pinned toolchain is operational. Hub 4.0.2 deployed Unity 6000.3.22f1 on November 29 at 18:02 EST and recorded one installed Editor on its subsequent scan. Spotlight and the installed-Editor query both found that installation. The Editor binary is arm64, reports 6000.3.22f1 and identifies revision 1c726e1fb402 in its bundle. The terminal runs under Rosetta. The lanes used native arm64. Unity Personal is active and the Editor resolved its entitlements. Built-in MacStandaloneSupport includes Mono development and release players for arm64, x86_64 and universal builds. See [M1a results](M1a/RESULTS.md).

**Verified executable** `/Applications/Unity/Hub/Editor/6000.3.22f1/Unity.app/Contents/MacOS/Unity`

The preserved Apple Silicon installer is 5,107,849,173 bytes. Its digest matches Unity's release API for the exact revision. SHA-256 is `a60e4a44c2463edd63a6d172361c873e7e57d4c6e7eb443da2a95602cc598d6a`. Hub passed its notarized Developer ID assessment. The saved Editor assessment identifies Unity Technologies SF and reports an unnotarized Developer ID. This session found the working Hub installation and made no changes to macOS security settings. [Official Unity release](https://unity.com/releases/editor/whats-new/6000.3.22f1)

The remaining sections record the original November 27 setup.

## Host and tools

| Check | Observed |
|---|---|
| Hardware and OS | Apple M5 Max, 64 GiB unified memory, 2 TB internal SSD. macOS 27.0, build 26A428. On AC power. |
| Architecture | Native ARM64. The migrated Codex shell reports x86_64 and Rosetta translation. |
| Xcode tools | Command Line Tools 27.2.0.0.1792721180 at `/Library/Developer/CommandLineTools`. Native Apple clang 21.0.0 and macOS SDK 27.2. Full Xcode absent from the standard Applications paths. |
| Git | Apple Git 2.54.0 (Apple Git-157). The x86_64 Git shim could not load the ARM64 `libxcrun`. ARM64 shells and the native Command Line Tools Git binary worked. |
| GitHub | gh 2.93.0, authenticated as HSpector1. Explicit HTTPS remote ref resolution worked using the existing gh credential helper. Git author and committer resolve to Zachery Spector <howardzspector@yahoo.com>. |
| Node | Existing nvm 0.39.7 and migrated x86_64 Node 22.23.2. Installed checksum-verified Node 20.20.2 ARM64 with npm 10.8.2 for Studio. |
| Python | Existing Python 3.14.4 x86_64 for workflow and lane helpers. Fresh standard-library-only `.venv` environments use that interpreter in engine and records. |
| Browser | Installed Google Chrome 150.0.7871.125, universal binary. The pinned Playwright 1.62.0 ran its installed Chrome channel. |
| Claude Code | Existing 2.1.329. The transferred handoff skill, hooks and general rules are present. Fresh Claude and Codex project discovery remains unverified. |
| Unity | Hub and the pinned editor are absent from the checked install paths. Licence activation and installed build support are unverified. The project pin is 6000.3.22f1 (1c726e1fb402). |

## Checkout identity

| Role | Branch | Restored commit |
|---|---|---|
| Engine, browser and Bridge | `p18-season-20261028` | `18c3e8cfe11d0e294bef5e64aff362907ec2c627` |
| Unity | `sprint15-consumer-20261028` | `4c4167671360fdfa13bad06594e64be075dfa2b8` |
| Records input | `wip/headless-program-20260916-ts` | `2710f4c8ae64e144257e67f395eae0179fe938ce` |

Explicit remote refs matched those commits before restoration. The transferred clones and worktrees remain in their original locations. Three fresh trees share the parent `~/Studio-M1a`, with the two launcher-required folder names `The Movies - Unity Production Convergence 80H` and `Project Studio - Unity Production Convergence 80H`. The sibling records worktree is `The-Movies-headless-program`. The engine checkout is full with zero skip-worktree entries. Both source trees were clean before and after the engine lane. PR #20 is open, draft and unmerged with auto-merge disabled. The Owner's recorded browser verdict is KEEP.

## Workflow restoration

- `studio-workflow-setup.py --check` exited 0 with instruction integrity true, 28 present items, zero missing and zero mismatches. `--plan` exited 0 with no conflicts, missing links or downloads. The pinned transferred engine worktree lacked the inventory file in its sparse checkout, so its read-only check exited 2. The successful check and plan used the fresh full checkout.
- Retained the existing hook code. Added the three new roots and lane lock to the shared handoff-guard configuration. The existing snapshot commands resolve native Git under Rosetta. The engine and records project-local settings pass the new lock path to the tracked Claude lane guard. Updated this Mac's facts and kept copies of the replaced host notes outside Git.
- `npm ci` added 205 packages from the pinned lockfile. The post-restore helper check exited 0 and found the exact expected TypeScript, Vitest, Vite, vite-node and Playwright versions. Engine checks ran through the recovered one-shot lane wrapper and equipment preflight with unchanged resource floors and AC requirement.
- The six lane tools were recovered from the records. Local copies bind the new roots and M1a selection. The three classification baselines are present in their recorded locations and were hashed. This minimum lane did not rerun the full suites those baselines describe.
- The lane's tracked source, index and HANDOFF hashes matched at its start and end. A real Claude hook snapshot attempt under a protected run remains unobserved.

## External inputs and Unity packages

All three genuine Save48 files and `CAPTURE-MANIFEST.json` transferred intact in the recorded source directory, `~/studio-scratch/1370-astra-takeover-20261012/p16-original48-closure-capture-r2-run/`. Their four recorded SHA-256 values matched. The private `save48-env.sh` rebinds the verified pre162 and actual163 captures in place. The files stay outside Git.

The historical P13A review library and selected research-active checkpoint remain **MISSING-INPUT**. M1b-P retains the Owner's choice of bounded recovery or a separately authorized, current-contract fixture. Their absence does not prevent first import or compilation.

The Unity package manifest and lockfile remain at the pinned commit (`manifest.json` SHA-256 `72d3dc768ad31f94df7227822b00cb6f06d2df38a33f3114b4f008938c7de564`, `packages-lock.json` SHA-256 `a44ed4c5f21654b8e824f77b161d209a0a1fe45c75859af9829de00df8d45a3a`). The Editor has yet to resolve them. Standalone uses the default Mono backend. The official Apple silicon macOS release lists IL2CPP as an add-on. Check for the built-in Mac Standalone/Mono support after installing the pinned Editor. [Unity 6.3 scripting backends](https://docs.unity.com/en-us/engine/6000.3/manual/programming-environment/scripting-backends/intro) · [6000.3.22f1 release](https://unity.com/releases/editor/whats-new/6000.3.22f1)

Local evidence is under `~/Studio-M1a/evidence`, including helper output, original and adapted lane files, private captures binding and checks, and `engine-r2/lane.log`. The records contain the receipt, classified outcomes and pair seal.
