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

Protocol 4, projection 90, Save51. [Canonical engine](https://github.com/HSpector1/The-Movies/commit/2f490cc58d14bfed279d761cc8c00e9946a64508) · [Browser and guide](https://github.com/HSpector1/The-Movies/commit/c02087f0a7efcb0a059f11d6f1f72966919f6b8c) · [Signed Mac handoff](https://github.com/HSpector1/project-studio-unity-visual-spike/commit/32dd3c8810f34c03d6103d9ce9549647290d98a7).

- In both clients a $2,000 road connected the purchased East Yard. Ramon Pemberton took one step from (9,23), saved at (10,23) and could reach the Research Laboratory or be reassigned to the Development & Casting Annex on West Lawn. Chrome observed his sprite following the avenue and he arrived at the Annex on the next advance. The Mac independently restored both the second workplace and the paid 89 named performance. [Player controls, evidence and screenshots](docs/design/LOT-ROADWORK.md#following-a-named-employee).
- All 134 Bridge suites passed (1,264 tests and two earlier todos), all 224 UI suites passed (2,807 tests and five skips), and 752 native EditMode tests plus one PlayMode test passed. The 184 installed Mac files matched the signed candidate. Local sources and receipts are in `checks/employee-walks`, `checks/staff-walks90`, `checks/employee-walks90`, `checks/employee-walks90-native-play` and `checks/employee-walks90-retained`.

## Other released player journeys

- [Screenplay characters](docs/design/SCREENPLAY-CHARACTERS.md). The studio wrote Mara Vale, hired Fredric Ravel for the role, filmed his performance and kept the credit after releasing him. [Projection-89 receipt](https://github.com/HSpector1/The-Movies/blob/e30f74585db705768c1a7e62f8020750d5f6e70e/HANDOFF.md).

- [Roster comparisons and paid coaching](docs/design/ADULT-ACTOR-TRAINING.md). Enter several names separated by commas to keep them together while sorting. My Studio can book an employed adult for four weeks on a real stage at $4,000. Vera gained one point of Comic timing, or received a $2,000 refund in the alternative midway cancellation. Both clients recovered the course after ending her contract. [Projection-88 handoff](https://github.com/HSpector1/The-Movies/blob/541bdf4a065b08a700e54f6710eab184983e8da9/HANDOFF.md).

- [Television careers](docs/design/TELEVISION-CAREERS.md). Vera gained acting ability on a paid pilot and commanded a higher renewal quote. Buster gained craft on a returning season. The two new performances and a legacy credit reopened on both clients. [Projection-87 handoff](https://github.com/HSpector1/The-Movies/blob/779f1788eb573f7d1f5da2e043250686882f60be/HANDOFF.md).

- [One-screen free agency, employee review, research, annual arrivals and land](docs/design/STAFF-ROSTER.md). [Historical prospects and long campaigns](docs/design/HISTORICAL-PROSPECT-CLASSES.md).
- [Two films at once](docs/design/TWO-PICTURE-STUDIO.md). Carole and Vera led separate films, shot on different stages and reopened after release. The independent queue test admitted a third project and stopped at the first cash shortfall.
- [Roads and staff access](docs/design/LOT-ROADWORK.md). The player can connect an actual workplace, examine a detour and expand into an owned parcel. The archived [projection-86 handoff](https://github.com/HSpector1/The-Movies/blob/daeb01c976ff2b5b158c97f0abf7c55a3eff316f/HANDOFF.md) keeps the earlier paired commits, playthroughs and local diagnostic locations.

## In progress and next work

1. P01a engine/contract checkpoint [7baefb9e](https://github.com/HSpector1/The-Movies/commit/7baefb9e3962ba85deb1d79be44106d2b618a24f) implements **strictly above 70 raw Star Power**. In the browser checkpoint the two desks have exact-person picks, sortable comparison and Stars only. The [Star guide](docs/design/STAR-RECOGNITION.md) records a paid Inez Mercer film (70 to 70.29689347894464), her saved breakthrough, and a contrasting famous crossover. Run `npm run proof:star-breakthrough`. Source and combined browser build are in `~/Studio-Roster/star-recognition91-canonical`. Receipts are in `checks/star-breakthrough-proof`, `checks/star-recognition-chrome` and `checks/roster-click-compare`. Browser type checks, the build and all 224 UI suites passed (2,811 tests, five skipped). Compare the earned lot notice and private final signed receipts before promotion. Outgoing 90 Mac working/named pair survives independent import. 199 older packets have been regenerated. Private 91 checkout is `~/Studio-Roster/star-recognition-native91`.
2. P08 late founding is in the engine checkpoint. Six offerable people aged 142–185 were excluded from the week-6299 hiring pool. A saved 2040 founding draft kept the signed employee and refreshed 23 unsigned applicants. Paid work, cash and credits survived. [Market and legacy regressions](tests/late-career-hiring.test.ts). Opening career provenance remains a separate part of P08.
3. P02 cross-picture extras passed in the normal browser and signed Mac player. Gary Vance and Loretta Cabral earned separate $250 calls and reopened their released credits. Weekly payroll rose by $5,573 for the one-year browser deal or $5,160 for the two-year Mac deal. Run `npm run proof:two-extra-calls`. [Two-picture study](docs/design/TWO-PICTURE-STUDIO.md#when-both-pictures-need-a-background-actor). Shared support capacity remains open.
4. D04c is assigned in `~/Studio-Roster/tv-broadcast-audience` as a later runtime. Prove segment-specific television recognition from an actual licensed airing and a subsequent outside offer. D04b episode scheduling and H10 owner acceptance remain open. `checks/alma-star-career` contains the separate attempts to grow a playable extra beyond the formal 70-point threshold. Inez has a proven threshold crossing and entered with 70.
5. Use the [full expansion rollout](docs/design/OWNER-ROLLOUT.md) for later work, including the Stars and family television proposals. Keep feature IDs stable and update this file and the matching row when publishing each playable milestone.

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
