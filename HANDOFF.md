# Project Studio handoff

Updated December 11, 2026 by Codex.

## Current player feedback and checkpoint

- December 11. The owner identified the game shown to their brother around Thanksgiving. Open **The Movies Reconstruction Lab** on the desktop for the November 20 Godot build. Its app and sibling data passed an isolated launch through the new shortcut. **The Movies** opens Project Studio with the newer hiring, roster and contract systems. Each game uses its own saves. The two November Project Studio gameplay commits are ancestors of the current Mac and engine releases.
- The Mac screenshot placed Drama 76 pixels away from its heading. The bridge sent candidates only for the first unmet founding job. Changes in `~/Studio-Roster/tutorial-native` and `~/Studio-Roster/tutorial-web` align the table and expose offers across needed roles. Browser work adds one-click market and role access. The owner's running Project Studio release remains the December 10 binary.
- Continue in `~/Studio-Roster/checks/hiring-alignment`. First PlayMode run passed 22 of 23. The remaining fixture's viewport collapsed after the test disabled flex growth. Its corrected fixture needs a fresh PlayMode run. EditMode, full UI and bridge runs are writing `edit-hiring.xml`, `fullui-2.log` and `bridge-2.log`. Read results and fix failures. Source changes span both development checkouts and remain in progress.
- Then build using `bash gate.sh build-hiring` from the checks directory, run `sign-candidate.py`, build the engine in tutorial-web, and run `journey.py`. It must sign a Director and Writer first, verify terms and complete a film across save/reopen. Use `../paired-release.py` to stage. Clone the signed candidate into frozen-native, rehearse, and queue with `promote.py`. Keep the open game running. Publish both release refs only after verification.
- A fresh operating studio can open the browser Free agents board from the lot. Verify the new role buttons, pricing and follow-through against a real contract. The future gameplay target is an owner choice. Do not infer a project migration or move saves from identification of the Thanksgiving build.

## Player release

- **First-film tutorial.** In the browser choose **Play first-film tutorial**. On Mac open **First film guide** or press **3**. Hiring, a screenplay, auditions, packaging, production, release commitment and the actual first result are connected through live game state. Existing browser studios can turn on coaching and resume. An opening-day result belongs to the exact released picture.
- **Hiring and accessibility.** Founding and Free Agents have sortable attributes, real terms and paid actions on the comparison screen. Browser founding now returns keyboard focus to a named receipt after a signature. The Mac guide and job/attribute pickers support keyboard navigation. Land reviews restore focus to the originating parcel. Changed studio finances invalidate TV cancellation reviews. [Screenshot and interface audit](docs/design/GAME-UI-REVIEW.md) · [Staff and free-agent guide](docs/design/STAFF-ROSTER.md)
- The desktop icon points to the locally installed [Mac b6758272 release](https://github.com/HSpector1/project-studio-unity-visual-spike/commit/b6758272c5c22d5f1c583d77c564e65e3044c051). Its 184 files match the signed stage. Installation receipt is `~/Studio-Roster/checks/first-film-ux/installed.json`. The live profile is `~/Studio-Roster/Release Player Profile`.

## Qualification

Chrome signed six founders and released *A Season of Archipelago*, production `prod-0002` at tick 10. The saved studio reopened at tick 11 with the film result and next screenplay action. The continuous fresh campaign passed in Chrome in 7.9 minutes with no browser errors. Its regression is [first-movie-golden-path-v1](ui/e2e/first-movie-golden-path-v1.spec.ts). Four separate browser scenarios cover founding recovery, release on an existing first film and later careers. The full UI suite passed 2,836 checks, with five historical skips. The focused core suite passed 17.

Mac passed 1,009 EditMode and 21 PlayMode checks. A foreground mouse click on the signed guide opened the actual founding comparison board with its $6M fund unchanged. Receipt: `~/Studio-Roster/checks/first-film-ux/foreground-visual-r8jnrmh2`. A signed headless player reconnected during writing and after releasing *Under the Inheritance* in week 11. The engine executed 26 ordinary commands, including six signatures. Repeatable results are under `~/Studio-Roster/checks/first-film-ux/first-release-bx00xiwr` and `~/Studio-Roster/checks/first-movie-tutorial`. The user's personal campaign was separate.

## Pick up here

1. **One-building start, ON02.** The [sourced plan](docs/design/ONE-BUILDING-START.md) reuses Administration as the single Staff Office. Start by exposing sparse versus established lots at campaign creation on both clients. Then qualify paid development, scenery, a mounted set, stage and post on starting land. The tested bridge route released in week 37 with cash above $8.86M. The plan covers default rollout and older saves.
2. **Player feedback, H10 and UX01.** Compare two similarly rated actors, sign one, and revisit the roster. Check how easily a new player finds the Mac guide, then check Retina text size and VoiceOver. Use the task-based protocol in the [interface review](docs/design/GAME-UI-REVIEW.md).
3. **Expansion backlog.** The [owner rollout](docs/design/OWNER-ROLLOUT.md) indexes the Stars, TV, land, research and historical plans. D04b.2 and D04b.3 cover showrunner decisions and renewal terms. Q08–Q09 track unresolved simulation regressions. The last historical full-simulation run recorded 112 failures across 43 files. [Archived handoff](https://github.com/HSpector1/The-Movies/blob/f3f2192dc36fefcc3859cde6804d1bcef8f608c8/HANDOFF.md)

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
