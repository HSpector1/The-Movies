# Project Studio handoff

Last writer: Codex, December 9, 2026. The owner wants each expansion playable in the ordinary game, reviewed, published to public main and recorded in the full plan.

## Start here

- [Full rollout with sources, acceptance criteria, status and dependencies](docs/design/OWNER-ROLLOUT.md). Update the individual feature ID at each checkpoint.
- [Recovered Stars, family television and expansion plans](docs/design/OWNER-ROLLOUT.md#recovered-stars-tv-and-expansion-plans). The seven September talent documents, four other expansion concepts, July governance archive, original Stars package and 58-candidate facility catalogue are indexed by revision. The July inventory names a v2 design spec and four contracts that are still missing.
- [Player guide with screenshots](docs/design/STAFF-ROSTER.md). It covers the free-agent comparison board, employee development and release, background casting, laboratories and buying land.
- Public engine and browser at `~/Studio-Roster/engine`. The [private Unity companion](https://github.com/HSpector1/project-studio-unity-visual-spike/tree/feature/staff-roster) is at `~/Studio-Roster/unity`. Use the verified owner identity for author and committer. [Earlier handoff and evidence locations](https://github.com/HSpector1/The-Movies/blob/9197cb9abd55a5880fa58e76e7374b06ff250ead/HANDOFF.md).
- On this Mac open `~/Studio-Roster/Play Studio Release.command`. Its release profile includes “Studio opening — 1920” and “Sound laboratory — 1925”. For verification use a disposable profile copy. Browser development uses Node 20.20.2, `npm ci` and `npm run dev`.

## Shipped milestones

**Recruitment and employee review.** The annual intake, arrival reports and backstories, generated and player-created crossover performers, role/genre skills, Looks, potential, work ethic and contracts use the same persistent talent identities across clients. From My Studio review paid work and change in rating over 52 weeks before renewing or releasing someone. Reopening a real Mac campaign retained Leslie Underwood’s film credit after release, the $22,871 weekly payroll reduction and Dolores Rourke’s Builder assignment.

**Land.** Public 89376380 and native 3e223ccb shipped projection 78. Both standard starting maps can purchase East Yard ($240,000), South Backlot ($300,000) and Outer East Yard ($288,000 after East Yard), adding 312 buildable cells plus access roads. Custom maps keep their surveys. Chrome placed a laboratory on East Yard and saved its Builder assignment. Mac placed a $400,000 Craft Services Annex at (28, 9), then reloaded the 40 × 26 property, one land debit and $12,063,692.55 cash. Local evidence is under `~/Studio-Roster/checks/land78-*`.

**Actor careers.** Projection 79 introduced the $250 background call. In the packaged game Alma Nakamura was booked and filmed on *Song of the Meridian*, kept the released credit and renewed from $149,891 to $231,439 a year. Run `npm run proof:background-career` for her 31-film progression. T01 covers four matched film releases with researched or purchased sound and basic lighting.

## Current release

Published release: protocol 4, projection 89, Save51. [Canonical public source](https://github.com/HSpector1/The-Movies/commit/ddd2d3012a8965fc9656a441ee24e282e48b15d2) · [Signed Mac release](https://github.com/HSpector1/project-studio-unity-visual-spike/commit/6e561ce5128356dca7dc647a3b56746d07ab58a6) · [Screenplay character guide and screenshots](docs/design/SCREENPLAY-CHARACTERS.md).

- Both clients authored Mara Vale for *The Crimson Archipelago*, reviewed omission, cast Fredric Ravel for $15,155 and credited his week-five performance when the film released in week nine. Fredric’s first acting work left his overall at 34. Chrome paid $56,784 to release him, imported the week-ten campaign, and reopened the credit from his public profile. The Mac reopened the film and employee career with one role fee and the three original principal actors.
- All 133 bridge suites passed (1,261 tests and two existing todos), all 223 UI suites passed (2,804 tests and five skips), and the signed Mac build passed 740 EditMode tests and one PlayMode test. All 184 installed files matched the signed build. The real previous-88 working and named saves reopened on Mac with their distinct training histories. Test output, receipts and screenshots are under `checks/named-parts89`, `checks/p19a89`, `checks/named-parts89-retained`, `checks/named-parts89-native-play` and `checks/named-parts89-native-88-restore`.

## Other released player journeys

- [Roster comparisons and paid coaching](docs/design/ADULT-ACTOR-TRAINING.md). Enter several names separated by commas to keep them together while sorting. My Studio can book an employed adult for four weeks on a real stage at $4,000. Vera gained one point of Comic timing, or received a $2,000 refund in the alternative midway cancellation. Both clients recovered the course after ending her contract. [Projection-88 handoff](https://github.com/HSpector1/The-Movies/blob/541bdf4a065b08a700e54f6710eab184983e8da9/HANDOFF.md).

- [Television careers](docs/design/TELEVISION-CAREERS.md). Vera gained acting ability on a paid pilot and commanded a higher renewal quote. Buster gained craft on a returning season. The two new performances and a legacy credit reopened on both clients. [Projection-87 handoff](https://github.com/HSpector1/The-Movies/blob/779f1788eb573f7d1f5da2e043250686882f60be/HANDOFF.md).

- [One-screen free agency, employee review, research, annual arrivals and land](docs/design/STAFF-ROSTER.md). [Historical prospects and long campaigns](docs/design/HISTORICAL-PROSPECT-CLASSES.md).
- [Two films at once](docs/design/TWO-PICTURE-STUDIO.md). Carole and Vera led separate films, shot on different stages and reopened after release. The independent queue test admitted a third project and stopped at the first cash shortfall.
- [Roads and staff access](docs/design/LOT-ROADWORK.md). The player can connect an actual workplace, examine a detour and expand into an owned parcel. The archived [projection-86 handoff](https://github.com/HSpector1/The-Movies/blob/daeb01c976ff2b5b158c97f0abf7c55a3eff316f/HANDOFF.md) keeps the earlier paired commits, playthroughs and local diagnostic locations.

## In progress and next work

1. L03a, named staff walking on actual roads and footpaths, is in `~/Studio-Roster/employee-walks`, branch `feature/named-workplace-walks`. Projection 90 simulation and Bridge are ready for the companion build. The 82 focused domain tests and 12 focused native tests passed. Browser presentation, signed Mac play, full regression and publication are in flight. In the normally funded campaign, Ramon Pemberton begins at (9,23). A $2,000 connector opens a 34-step walk to the Research Laboratory on East Yard. Reassignment from (10,23) changes his destination to the Development & Casting Annex at (2,8). Run the normal Chrome and signed Mac controls and verify the actual drawn worker, report the funded save and gate results, then publish. `tests/helpers/staff-walks.ts` builds the ordinary opening. `checks/staff-walks90/route.json` records the inputs. `checks/employee-walks` holds browser evidence. The retained 89 working and named slots are in `checks/named-parts89-native-play/performed-working-6-named-1.runtime.json`. The working slot contains Fredric’s paid shoot. The named opening has no character history.
2. P02’s two-film extra shortage is assigned from the normal continuing studio in `checks/f02-overlap/both-greenlit.save.json`. Verify hiring, day fees and the incremental payroll once for two simultaneous shoots. D04c still needs audience recognition from actual exhibition and subsequent outside offers. D04b tracks episode scheduling. P08’s late-founding fix is tracked in the separate age-aware-hiring worktree. A 2041 opening still offered six uncontracted people over 100, including a 174-year-old actor. Preserve their actual credits and commitments when correcting new hiring. H10 is the owner’s playtest.
3. Use the [full expansion rollout](docs/design/OWNER-ROLLOUT.md) for later work, including the Stars and family television proposals. Keep feature IDs stable and update this file and the matching row when publishing each playable milestone.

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
