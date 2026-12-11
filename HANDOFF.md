# Project Studio handoff

Updated December 10, 2026 by Codex.

## Active work

1. **Playable first-film tutorial.** Carry a new studio through founding hires, opening the studio, commissioning and reviewing a script, casting, production decisions, release and the first result. The browser and Mac must link the next legal action to the corresponding screen. Verify a new game and a resumed game using ordinary controls. Worktrees are `~/Studio-Roster/tutorial-web` and `~/Studio-Roster/tutorial-native`, both on `expansion/first-movie-tutorial`. Browser work belongs in `ui/src`, native work in `Assets/Studio/Runtime`. The existing engine read model is `src/core/firstFilmJourney.ts`. Keep the opening draft's hiring and the release confirmation explicit.
2. **One-building studio start.** Deliver a sourced plan for this step. Check the original Staff Office and gate against the owner's [research repository](https://github.com/HSpector1/the-movies-rea-research-20261014), then audit our existing bare-lot rules, costs, construction sequence and save compatibility. The requested deliverable at this checkpoint is the plan. The starting layout stays on its existing release schedule.
3. **Next checkpoint.** Review the two interfaces, play the entire first film from an ordinary fresh save, record the first picture and week of release, then publish the paired changes. Keep proof under `~/Studio-Roster/checks/first-movie-tutorial`. The owner's personal player uses `~/Studio-Roster/Release Player Profile`. Run qualification on disposable profiles.

## Shipped and still awaiting feedback

Hiring shipped at [public f3f2192d](https://github.com/HSpector1/The-Movies/commit/f3f2192dc36fefcc3859cde6804d1bcef8f608c8) and [Mac d7f0770f](https://github.com/HSpector1/project-studio-unity-visual-spike/commit/d7f0770fc2fcc2ec695be1cef8b963b090f276d6). The two comparison boards show explicit contract actions. Two paid signings persisted after restart. H10 remains open for the owner's playtest. [Player guide](docs/design/STAFF-ROSTER.md#hiring-from-the-comparison-board)

The desktop icon opens the paired release. The prior game was open at delivery, so the hiring update was queued for the next cold launch. Check `~/Studio-Roster/checks/hiring-filters/installed.json` before replacing it. Preserve the queued candidate until the next qualified release takes its place.

## Where to resume the expansion

The [owner rollout](docs/design/OWNER-ROLLOUT.md) carries feature status, source documents and acceptance criteria. D04b.2 and D04b.3 cover showrunner decisions and renewal terms. Q08–Q09 cover unresolved simulation regressions. The last full simulation run recorded 112 failures across 43 files. Projection 96, protocol 4 and Save51 are the current contracts. Earlier release details and qualification evidence are in the [archived handoff](https://github.com/HSpector1/The-Movies/blob/f3f2192dc36fefcc3859cde6804d1bcef8f608c8/HANDOFF.md).

Public `main` and `feature/staff-roster` move together from `~/Studio-Roster/engine`. The private Mac release uses `feature/staff-roster` in `~/Studio-Roster/unity`. Verify both Git identities before commits and inspect all outgoing commit metadata before publishing.

## Auto snapshot

<!-- AUTO:BEGIN (handoff_guard.py rewrites this block) -->
- Stamped: 2026-10-25 09:12 CDT by **claude** on SessionEnd (session 9cc1c978-4c1c-4700-a984-2931170871a6)
- Branch: `wip/headless-program-20260916-ts` @ `99e3af62b7333b65c5bad5e10b78173f6a2ae370`
- Upstream: `none`, unpushed commits: ?
- Uncommitted files: 0
- Last commits:
  - 99e3af62 Records: the fifteen audit domain reports beside the ledger
  - 12e05bdc Records: wave 3 checkpoint (rounds 4–7, third review, full gate wave3f) and the takeover handoff
  - d7f2be0a Records: wave 3 (P16 rebase) rounds 1-3 recorded; 18A folded into projection 62 on the candidate branch
  - 9f36dd23 TycoonScene: the key-capture comment states the 17A rule
  - 8792de52 Records: waves 1 and 2 landed, PR 19 merged, handoff current
<!-- AUTO:END -->
