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

Protocol 4, projection 87, Save51. The engine and browser share the [TV career rules](https://github.com/HSpector1/The-Movies/commit/bc8d6526a2396ed9fc54582b86ce625c6f11f473). The [signed Mac build](https://github.com/HSpector1/project-studio-unity-visual-spike/commit/717e2b96343c060c19278796b6733ec1354c3989) reopens the same role, performer and skill evidence. [Player guide and screenshots](docs/design/TELEVISION-CAREERS.md)

- Vera Fenwick’s paid lead in the pilot of *After the Last Reel Television* raised acting from 39 to 40. Her next 104-week quote rose from $134,034 to $137,212 per year. Her existing contract and Star Power stayed the same.
- Buster Underwood returned as craft lead. Seven units of season work moved his scouted craft from 23 to 24. The week-6396 archive kept its older credit history. Both Chrome and Mac reopened all three campaigns.
- Verification passed 2,801 browser tests with five skipped, 229 engine and compatibility tests in the combined gate, 689 native EditMode tests and one PlayMode test. The signed application matched all 184 qualified files. Native implementation and installed-build identifiers are also in the companion handoff. Local evidence is under `checks/d04c`, `checks/d04c-native87` and `checks/d04c-native87-play`, including `verified.json` with save digests and screenshots.

## Other released player journeys

- [One-screen free agency, employee review, research, annual arrivals and land](docs/design/STAFF-ROSTER.md). [Historical prospects and long campaigns](docs/design/HISTORICAL-PROSPECT-CLASSES.md).
- [Two films at once](docs/design/TWO-PICTURE-STUDIO.md). Carole and Vera led separate films, shot on different stages and reopened after release. The independent queue test admitted a third project and stopped at the first cash shortfall.
- [Roads and staff access](docs/design/LOT-ROADWORK.md). The player can connect an actual workplace, examine a detour and expand into an owned parcel. The archived [projection-86 handoff](https://github.com/HSpector1/The-Movies/blob/daeb01c976ff2b5b158c97f0abf7c55a3eff316f/HANDOFF.md) keeps the earlier paired commits, playthroughs and local diagnostic locations.

## In progress and next work

**Projection 88 candidate.** Source is on `feature/actor-training-wire88`. The released build above is projection 87. Paid actor training is integrated with both casting desks, payroll release checks, the calendar, stage occupancy and named save recovery. The full browser suite passed 2,803 tests with five skipped, and 271 targeted compatibility checks passed across the broad run and corrected historical intent test. A real projection-87 pilot save and pre-delivery named print are checked into the prior-runtime fixtures. Native integration uses this public source as its fixture input. Record browser and signed Mac player evidence before promoting 88. The last source review fixed the contract release preview for an actor attending class, retained course receipts in the public Talent Hub, and corrected the number of matches when a directory only filters by name. The wider bridge review also recovered the original Save48 estate fixture and updated earlier test assumptions about the market, contract trust, technology catalogue and save migrations. All 132 bridge suites passed (1,257 tests and two existing todos). All 2,803 UI tests passed with five skips. Chrome completed the course, cancellation and post-release history and both name comparisons. The signed Mac player is finishing both branches before promotion. [Chrome receipts and screenshots](docs/design/ADULT-ACTOR-TRAINING.md)

1. P03 adult actor training is staged in `~/Studio-Roster/p03-wire88` (canonical public candidate), `p03-native88` (private companion) and `adult-training` (initial gameplay and Chrome proof). Book four weeks of a named skill on a real soundstage for $4,000. The course blocks film/TV bookings, holds the stage and can be cancelled. After two weeks the unused tuition is $2,000. The browser and native comparison screens also support finding several names together. Verify the named working and restored campaigns, actual Mac controls, retained office fixtures, previous-87 TV saves, signing and promotion. Evidence is in `checks/p03-training`, `checks/p03-wire88` and `checks/p03-name-comparison`.
2. D04c still needs a measured audience response from a real broadcast and the later commercial effects. D04b tracks episode scheduling. L03a tracks named workers walking along the purchased and edited route network. H10 is the owner’s playtest.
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
