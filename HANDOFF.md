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

Projection 80 / protocol 4 / Save51. Public engine `96964a51` is the canonical source for the regenerated M2–M6, P11 and PlayMode fixtures on the [Mac companion](https://github.com/HSpector1/project-studio-unity-visual-spike/commit/adab89ab180515367cb8a1935be52cc3fc937f64). A genuine outgoing-79 campaign recovered both save slots. The Mac passed 474 selected EditMode cases, the Laboratory PlayMode and the application build. The integrated browser suite passed 2,783 with five skips. The technology runs passed 567 with one todo and the follow-up Laboratory bridge cases passed 141 with one todo.

**Research.** In the prepared 1955 campaign, Chrome and Mac assigned Leslie Radcliffe to Hedy Emerson’s project and recovered both names, 3.71 units and $10,000 spent after one week. Mac finished in week 1846 with 64 units and $180,000 spent. The simulation fitted the controller and released the ballroom picture. [Tests, game screens and exact prerequisites](docs/design/OWNER-ROLLOUT.md). Disposable samples and receipts are under `~/Studio-Roster/checks/t03-player` and `t03-browser`.

**Television.** D03 is verified in Chrome and on Mac. The funded week-428 studio commissioned *The Long Night*, finished 12 production units across six episodes in week 441 and received the entire $600,000. Reload preserved distribution through week 492. The older save also opened on projection 80 and showed Sylvia Lane’s named lead credit. D04c covers both film and TV credits after contract release. TV work has no new salary or Star Power effect yet. Mac evidence is in `checks/d03-dec9`. [Delivered season](docs/design/limited-season-mac.png) · [Sylvia’s career](docs/design/sylvia-television-credit-mac.png)

## In progress

**Original screenplays (F01).** The public [mature-studio regression](tests/original-screenplay-release.test.ts) and the Chrome player both released Fay Castellano’s *After the Last Reel* after a rewrite and title change. Reopening week 6283 retained Fay’s writing credit, the original property, the released film and her next commission, *The Broken Cartel*. The studio began at week 6270 with $236.46 million, all 30 market premises claimed and 12 prior releases. The unchanged starting save and player receipts are in `~/Studio-Roster/checks/f01`. [Browser after reload](docs/design/original-film-after-reload.png)

**Mac candidate.** Projection 81 now supports title review on the Development desk. The Mac player commissioned Fay’s *The Quiet Prizefighter*, renamed it *After the Last Reel*, requested a rewrite and accepted the revised script. The earlier candidate then showed an empty Casting desk at week 6274. The corrected bridge offers the real package to studios that have activated script development and kept camera tests inactive. The regression greenlit the original under those conditions. The same Mac studio is being played onward from `checks/f01/ready-after-rewrite.save.json`.

**Browser and save checks.** The Lot’s strict screenplay reader now recognizes the added concept ID. All 2,783 browser unit tests passed with five skips. The genuine 80-to-81 restart preserved Hedy and Leslie’s research across distinct working and named weeks. The native title gate passed 492 EditMode tests, Laboratory PlayMode and the Mac build. A typed casting regression also verifies the accepted quote. Regenerate the fixture receipts and rerun the native gates after the Casting correction.

## Next work

Verify the packaged Mac’s normal casting, release, fresh reload and second original, then publish the paired release. Keep the owner’s usual Release Player Profile separate from every proof run. D04a work is isolated in `d04-pilot`, `d04a-browser` and `d04-wire82`. The first pilot and season-order tests include separate receipts and credits, a replaced lead, late delivery, outlet refusal and real distribution rights. The native pilot desk is pending.

D04a covers an outside pilot, returning cast option and recast. P19 covers role-specific invitations and auditions for adult outsiders. L03 is editable roads and frontage. H10 needs the owner’s own playtest. Youth work and an owned TV channel each retain their separate scope and source. [Full rollout and recovered plans](docs/design/OWNER-ROLLOUT.md#recovered-stars-tv-and-expansion-plans)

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
