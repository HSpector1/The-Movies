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

Projection 91 · Protocol 4 · Save51. [Canonical public simulation](https://github.com/HSpector1/The-Movies/commit/7baefb9e3962ba85deb1d79be44106d2b618a24f) · [Browser comparison checkpoint](https://github.com/HSpector1/The-Movies/commit/428c6b566c1fc180db3fcdfc155a6339e5c9d504) · [Signed Mac source](https://github.com/HSpector1/project-studio-unity-visual-spike/commit/e00c61e575915b20866fe230056339291b1e3a2e).

- **Free Agents and My Studio.** Tick people across searches, sort the chosen rows together and restore the previous filter. **Stars only** uses actual Star Power strictly above 70. Chrome signed two crossover performers and recovered their contracts. The signed Mac selected Nell and Tomas, charged the quoted signature and termination amounts and removed people from the right comparison. [Player controls and screenshots](docs/design/STAR-RECOGNITION.md).
- **Stars.** Inez Mercer signed with exactly 70. Her lead in *The Crimson Archipelago* took her to 70.2969 and triggered the lot announcement. Both clients reopened the dated breakthrough. Alma Nakamura started at 18 with 3 Star Power and a paid background call. Her 45th acting credit raised her to 70.1030 at age 28. Run `npm run proof:background-career`. To generate her playable campaign, set `ALMA_STAR_SAVE_PATH=alma-star.save.json` before that command. [Career replay and terms](docs/design/STAR-RECOGNITION.md#an-extras-45-credit-career).
- **Long campaigns and concurrent pictures.** A 2041 studio kept its employees, cash and film credits while six people beyond ordinary retirement left the hiring market. A saved 2040 founding draft kept an earlier signed employee and refreshed 23 unsigned applicants. In the 2041 two-picture studio, Gary and Loretta worked separate $250 background calls. The one-year Chrome deal added $5,573 to weekly payroll, the two-year Mac deal added $5,160. [Paid production and the two deals](docs/design/TWO-PICTURE-STUDIO.md#when-both-pictures-need-a-background-actor).
- **Verification.** The active schema is `sha256:afdce47a4cfe3bc4b6b68803a55926569e8ef681f716e0b382dc13579f15f2c4`. The 135 Bridge suites passed 1,267 tests with two existing todos. All 224 UI suites passed 2,812 tests with five skips. The three hiring, release and late-founding production Chrome journeys passed, and the full 45-credit Alma career reopened with its signed pay. All 129 checked career/retirement cases pass, including six inherited historical fixture cases repaired in this checkpoint. Native qualification passed 764 EditMode and one PlayMode test. The 184 installed app files matched the signed 91 candidate. Receipts are under `~/Studio-Roster/checks/{star-recognition91,star-recognition91-native-play,star-recognition91-retained,star-recognition-chrome,alma-star-career,p02-two-extras-native,p08-age}`.
- **Incoming save for 92.** `checks/star-recognition91-native-play/earned-w10-working-w9-named.runtime.json` has the real Inez release in the working copy and her earlier exactly-70 named save. The signed 91 player also reopened both copies of Ramon’s outgoing projection-90 walk and its $18,066,427 treasury.

## Other released player journeys

- [Projection 90 workplace routes](docs/design/LOT-ROADWORK.md#following-a-named-employee). Ramon laid a $2,000 connection and walked to an assigned facility on purchased land. [Release handoff](https://github.com/HSpector1/The-Movies/blob/ddc5de648d3ad66200ca303177d3e31102dc9035/HANDOFF.md).

- [Screenplay characters](docs/design/SCREENPLAY-CHARACTERS.md). The studio wrote Mara Vale, hired Fredric Ravel for the role, filmed his performance and kept the credit after releasing him. [Projection-89 receipt](https://github.com/HSpector1/The-Movies/blob/e30f74585db705768c1a7e62f8020750d5f6e70e/HANDOFF.md).

- [Roster comparisons and paid coaching](docs/design/ADULT-ACTOR-TRAINING.md). Enter several names separated by commas to keep them together while sorting. My Studio can book an employed adult for four weeks on a real stage at $4,000. Vera gained one point of Comic timing, or received a $2,000 refund in the alternative midway cancellation. Both clients recovered the course after ending her contract. [Projection-88 handoff](https://github.com/HSpector1/The-Movies/blob/541bdf4a065b08a700e54f6710eab184983e8da9/HANDOFF.md).

- [Television careers](docs/design/TELEVISION-CAREERS.md). Vera gained acting ability on a paid pilot and commanded a higher renewal quote. Buster gained craft on a returning season. The two new performances and a legacy credit reopened on both clients. [Projection-87 handoff](https://github.com/HSpector1/The-Movies/blob/779f1788eb573f7d1f5da2e043250686882f60be/HANDOFF.md).

- [One-screen free agency, employee review, research, annual arrivals and land](docs/design/STAFF-ROSTER.md). [Historical prospects and long campaigns](docs/design/HISTORICAL-PROSPECT-CLASSES.md).
- [Two films at once](docs/design/TWO-PICTURE-STUDIO.md). Carole and Vera led separate films, shot on different stages and reopened after release. The independent queue test admitted a third project and stopped at the first cash shortfall.
- [Roads and staff access](docs/design/LOT-ROADWORK.md). The player can connect an actual workplace, examine a detour and expand into an owned parcel. The archived [projection-86 handoff](https://github.com/HSpector1/The-Movies/blob/daeb01c976ff2b5b158c97f0abf7c55a3eff316f/HANDOFF.md) keeps the earlier paired commits, playthroughs and local diagnostic locations.

## In progress and next work

1. **D04c first television airing.** The complete protocol-4 projection-92 candidate is in `~/Studio-Roster/tv-first-airing92-canonical`. Published source 91 is `91c4a65a814f70416ccff3f0f3a05a102df3908b` and the matched native 91 is `e00c61e575915b20866fe230056339291b1e3a2e`. New contract `sha256:c1c7eadbc78fee78b38915dda6e3b2c8bc3206da728bb6115b7313456ccea2ed` publishes the program survey and per-performer recognition. The genuine prior Mac W10/W9 earned/unearned pair is checked in as `tests/fixtures/bridge/genuine-projection91-runtime`.  The next public core is `~/Studio-Roster/tv-broadcast-audience`, local commit `f741e3438de24c7a59214b5677d6005dadeba882`. It requires a new commission, actual delivery, and an open distribution licence for a complete service week. Across a 1,000-person panel, 570 watched Vera’s pilot, 371 liked it and 355 recognized her in the lead. Existing credits and fees survive untouched. Seven core suites passed 75 tests. Browser integration and production play live in `tv-first-airing-browser` and `checks/tv-first-airing-browser`. New public wire and signed native UI are in `tv-first-airing-wire92` and `tv-first-airing-native92`. Complete the earlier-save and ordinary client checks before promoting this release. [TV rollout](docs/design/OWNER-ROLLOUT.md#recovered-stars-tv-and-expansion-plans).
2. **D04c later outside offer.** `~/Studio-Roster/tv-outside-role` starts from the television airing. A different-property pilot can propose the named performer after observing that earlier audience. Keep audition, acceptance or refusal, money, availability and actual credit separate. D04b individual episode scheduling remains open.
3. **Other open work.** P02 still needs shared support capacity. P08 still needs opening career provenance and more later-life events. P01b covers status-related contract perks. H10 is the owner’s hands-on playtest. Use the [full expansion rollout](docs/design/OWNER-ROLLOUT.md) for the remaining features, sources, dependencies and acceptance cases. Update the named row at each checkpoint.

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
