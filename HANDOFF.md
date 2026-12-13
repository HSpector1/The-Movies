# Project Studio handoff

Updated December 13, 2026 by Codex.

## Player release

- **Hiring from the lot.** Open **Free agents**, select a job and sort the comparison. On Mac, founding offers now include every unfilled job that has an affordable 104-week contract. A Director or Writer can sign before the first Actor. Founding still requires three Actors, a Director, a Writer and a craft lead. A reserve Actor is optional. The operating roster uses the same one-click role controls.
- **Owner’s chosen game.** On December 13 the owner chose the Thanksgiving Godot Reconstruction Lab for expanded rosters, free agents, contracts, TV shows and the wider studio ideas. The desktop **The Movies Reconstruction Lab** opens that game. **The Movies** opens Project Studio. Each has its own saves. The [Reconstruction Lab expansion plan](https://github.com/HSpector1/the-movies-rea-research-20261014/blob/plan/reconstruction-studio-expansion/docs/development/reconstruction-studio-expansion.md) is the implementation handoff.
- **Mac release.** The signed 184-file candidate was installed on December 13. Manifest `dfbab4fcc881c36380a65604c63ea8fc848b176662c3b2593c6b5f485c974136`. The install and rollback receipts are under `~/Studio-Roster/checks/hiring-alignment`. The live profile remains `~/Studio-Roster/Release Player Profile`.

[Mac release source](https://github.com/HSpector1/project-studio-unity-visual-spike/commit/33a9617b8bd0fa763758b4868c5b3e382474ae79) · [Expansion rollout](docs/design/OWNER-ROLLOUT.md) · [Hiring guide](docs/design/STAFF-ROSTER.md) · [First-film walkthrough](docs/design/GAME-UI-REVIEW.md)

## Verification

- The old Mac screenshot placed Drama 76 pixels from its heading. New attached-panel tests compare both edges of every visible column and the text alignment at 600, 720 and 1,440 points, including scrollbar changes. EditMode passed 1,010, PlayMode passed 23. The signed private playthrough hired director Edward Rourke for a $48,043 bonus, then a writer. It released *The Quiet Debt* in week 11 and reopened the result. Receipt: `~/Studio-Roster/checks/hiring-alignment/first-release-z9da3djy/played.json`.
- Chrome kept the selected sort through Director/Actor switches, charged the selected actor's quoted bonus, and kept column edges aligned at 390, 740 and 1,440 pixels. The browser UI suite passed 2,839 tests with five skipped. The owner still needs to judge Retina readability and the hiring flow in their own studio.

## Pick up here

1. **First Lab release.** Follow the linked plan starting with a protected save and the Staff Office hiring/roster board. Test one paid hire through the actual lot and a cold reload. The Lab already starts with one Staff Office.
2. **Project Studio reference, ON02.** The [sourced plan](docs/design/ONE-BUILDING-START.md) reuses Administration as the single Staff Office. It describes sparse and established starts for these clients. The tested bridge route released in week 37 with cash above $8.86M. The plan covers default rollout and older saves.
3. **Player feedback, H10 and UX01.** Compare two similarly rated actors, sign one, and revisit the roster. Check how easily a new player finds the Mac guide, then check Retina text size and VoiceOver. Use the task-based protocol in the [interface review](docs/design/GAME-UI-REVIEW.md).
4. **Expansion backlog.** The [owner rollout](docs/design/OWNER-ROLLOUT.md) indexes the Stars, TV, land, research and historical plans. D04b.2 and D04b.3 cover showrunner decisions and renewal terms. Q08–Q09 track unresolved simulation regressions. The last historical full-simulation run recorded 112 failures across 43 files. [Archived handoff](https://github.com/HSpector1/The-Movies/blob/f3f2192dc36fefcc3859cde6804d1bcef8f608c8/HANDOFF.md)

Public `main` and `feature/staff-roster` move together from `~/Studio-Roster/engine`. Mac uses private `feature/staff-roster` in `~/Studio-Roster/unity`. Development checkouts for this delivery are `~/Studio-Roster/tutorial-web` and `~/Studio-Roster/tutorial-native`. Verify the owner identity before commits and inspect every outgoing commit before publishing.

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
