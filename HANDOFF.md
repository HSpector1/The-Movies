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

Projection 92 · Protocol 4 · Save51. [Public simulation](https://github.com/HSpector1/The-Movies/commit/f12b92b8456ca8283c428014bd26c2e1a4108cbc) · [Browser implementation](https://github.com/HSpector1/The-Movies/commit/0539d64ffadad957fe0147afb098d6aa9be8a66a) · [Signed Mac source](https://github.com/HSpector1/project-studio-unity-visual-spike/commit/4bc997479a45a37462c8bbed9e1d11d10c6975e9).

- **Television.** Vera Fenwick’s pilot earned $150,000 on delivery in week 6301. At the opening of week 6302, 570 of 1,000 viewers had watched the first licensed week, 371 liked the show and 355 recognized Vera. Chrome and the relaunched Mac player displayed the four groups on the Television desk and her personal career. [Played careers and screenshots](docs/design/TELEVISION-CAREERS.md#who-watched-the-first-broadcast).
- **Returning studios.** Chrome reopened an earlier paid pilot with its original credit. The Mac recovered both genuine projection-91 Inez saves, including her earlier exactly-70 point and her later Star breakthrough. The new 92 working and named pair at `checks/tv-first-airing92-native-play/aired-working-6302-delivered-named-6301.runtime.json` retains the measured and earlier delivered states. SHA-256 `77d1827fb264ed2c5dd38aaceffb92ef3e9fa4799c91e7c8c74e67c52c04320f`.
- **Verification.** 136 Bridge suites passed 1,270 tests with two existing todos. All 224 UI suites passed 2,812 tests with five skips. Both production Chrome journeys passed. Native qualification passed 772 EditMode tests and one PlayMode test. All 184 signed Mac files matched the staged bundle. Release evidence is under `~/Studio-Roster/checks/{tv-first-airing92,tv-first-airing92-retained,tv-first-airing92-final-browser,tv-first-airing92-native-play}`. Current schema `sha256:c1c7eadbc78fee78b38915dda6e3b2c8bc3206da728bb6115b7313456ccea2ed`.

## Other released player journeys

- [Projection 91 · Stars and one-screen roster comparisons](docs/design/STAR-RECOGNITION.md). Exactly 70 has no title. A performer above 70 earns **Star**. Inez crossed on release, and Alma went from a $250 extra with 3 Star Power to 70.1030 in 45 film credits. Both clients also signed and released employees from the comparison board. [Release handoff and long-campaign checks](https://github.com/HSpector1/The-Movies/blob/91c4a65a814f70416ccff3f0f3a05a102df3908b/HANDOFF.md).

- [Projection 90 workplace routes](docs/design/LOT-ROADWORK.md#following-a-named-employee). Ramon laid a $2,000 connection and walked to an assigned facility on purchased land. [Release handoff](https://github.com/HSpector1/The-Movies/blob/ddc5de648d3ad66200ca303177d3e31102dc9035/HANDOFF.md).

- [Screenplay characters](docs/design/SCREENPLAY-CHARACTERS.md). The studio wrote Mara Vale, hired Fredric Ravel for the role, filmed his performance and kept the credit after releasing him. [Projection-89 receipt](https://github.com/HSpector1/The-Movies/blob/e30f74585db705768c1a7e62f8020750d5f6e70e/HANDOFF.md).

- [Roster comparisons and paid coaching](docs/design/ADULT-ACTOR-TRAINING.md). Enter several names separated by commas to keep them together while sorting. My Studio can book an employed adult for four weeks on a real stage at $4,000. Vera gained one point of Comic timing, or received a $2,000 refund in the alternative midway cancellation. Both clients recovered the course after ending her contract. [Projection-88 handoff](https://github.com/HSpector1/The-Movies/blob/541bdf4a065b08a700e54f6710eab184983e8da9/HANDOFF.md).

- [Television careers](docs/design/TELEVISION-CAREERS.md). Vera gained acting ability on a paid pilot and commanded a higher renewal quote. Buster gained craft on a returning season. The two new performances and a legacy credit reopened on both clients. [Projection-87 handoff](https://github.com/HSpector1/The-Movies/blob/779f1788eb573f7d1f5da2e043250686882f60be/HANDOFF.md).

- [One-screen free agency, employee review, research, annual arrivals and land](docs/design/STAFF-ROSTER.md). [Historical prospects and long campaigns](docs/design/HISTORICAL-PROSPECT-CLASSES.md).
- [Two films at once](docs/design/TWO-PICTURE-STUDIO.md). Carole and Vera led separate films, shot on different stages and reopened after release. The independent queue test admitted a third project and stopped at the first cash shortfall.
- [Roads and staff access](docs/design/LOT-ROADWORK.md). The player can connect an actual workplace, examine a detour and expand into an owned parcel. The archived [projection-86 handoff](https://github.com/HSpector1/The-Movies/blob/daeb01c976ff2b5b158c97f0abf7c55a3eff316f/HANDOFF.md) keeps the earlier paired commits, playthroughs and local diagnostic locations.

## In progress and next work

1. **D04c later television casting offer.** Candidate at `~/Studio-Roster/tv-outside-role93-canonical`, based on public release `9fa70cce4`. Chrome exercised acceptance, a separate decline, delivery and recovery. Vera received $4,640 on signing. Her studio received $150,000 plus $6,960 on delivery. The new supporting credit drew recognition from 176 of 561 viewers. All 97 television regression cases passed. [Steps and screenshots](docs/design/TELEVISION-CAREERS.md#when-the-broadcaster-asks-for-a-performer-on-a-different-pilot).
   - **Next action.** The two new Bridge choices and the outgoing 92 real studio pair are covered by `tests/bridge-tv-outside-role.test.ts` and `tests/fixtures/bridge/genuine-projection92-runtime`. Qualify the matching private `tv-outside-role-native93` build against this exact source, play the paid and declined choices, restart and check the two previous saves. Then install and publish both releases. Verification logs are in `checks/tv-outside-role93-canonical`. Wire schema `sha256:a96a5735fc40d62f2c44ae826f664c267fb1f5d0749c556573090230bac5650c`.
2. **P02 shared support.** In `~/Studio-Roster/support-recruitment`, annual trade recruitment candidate `b8af897e7` passed the 104-week regression. Play the named arrivals and the work of paid Cleaners and Builders while two pictures share sets. The mature studio has a condition-28 stage and a condition-91 stage, with separate repair and cleaning jobs.
3. **Other open work.** P08 needs opening career provenance and later-life events. P01b covers status-related contract perks. D04b covers episode scheduling. H10 is the owner’s hands-on playtest. The [full rollout](docs/design/OWNER-ROLLOUT.md) retains the remaining features, original plans and specific acceptance cases.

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
