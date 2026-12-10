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

Projection 93 · Protocol 4 · Save51. [Public simulation and browser](https://github.com/HSpector1/The-Movies/commit/167af14596b3283f591bc1c01eb5dbed91ded718) · [Signed Mac source](https://github.com/HSpector1/project-studio-unity-visual-spike/commit/d54bf49a5d28ac417b2a5876433f492a7b18e7f3).

- **Paid TV casting.** An outside broadcaster asked for Vera Fenwick on a second property after 109 of 184 adults remembered her earlier lead. In both clients the studio paid her $4,640 on acceptance. Delivery earned the $150,000 pilot fee plus $6,960. Vera’s profile reopened both the earlier lead and later supporting credit. The decline path retained the original cast and price. [Played choices and screenshots](docs/design/TELEVISION-CAREERS.md#when-the-broadcaster-asks-for-a-performer-on-a-different-pilot).
- **Returning studios.** The signed Mac player recovered both outgoing 92 saves and their original hashes, including the earlier paid pilot and the later broadcast. The new paid/open 93 pair is `checks/tv-outside-role93-native-play/paid-support-working-earlier-named.runtime.json`, SHA-256 `6675287809b5b09506d288ed894ef2c36dc486b65ffa7a687981594f76f336ce`. Use disposable copies.
- **Verification.** 137 Bridge suites passed 1,274 tests with two existing todos. All 225 UI suites passed 2,814 tests with five existing skips. All 97 television regression cases and both played Chrome paths passed. Native qualification passed 778 EditMode tests and one PlayMode test. Four signed Mac launches exercised both choices and recovery. All 184 staged files matched the signed candidate. Current schema `sha256:a96a5735fc40d62f2c44ae826f664c267fb1f5d0749c556573090230bac5650c`.
- **Evidence.** `~/Studio-Roster/checks/{tv-outside-role93-canonical,tv-outside-role93,tv-outside-role93-retained,tv-outside-role93-native-play,tv-outside-role-browser}`. The Mac play receipt is `tv-outside-role93-native-play/played.json`. [Earlier first-broadcast release](https://github.com/HSpector1/The-Movies/blob/9fa70cce42556d4941dd31fba0c74109ce3a3e0b/HANDOFF.md).

## Other released player journeys

- [Projection 91 · Stars and one-screen roster comparisons](docs/design/STAR-RECOGNITION.md). Exactly 70 has no title. A performer above 70 earns **Star**. Inez crossed on release, and Alma went from a $250 extra with 3 Star Power to 70.1030 in 45 film credits. In 100 seeded opening markets, 160 of 2,500 available actors qualified (6.4%). The two clients also exercised signing and release from the comparison board. [Release handoff and long-campaign checks](https://github.com/HSpector1/The-Movies/blob/91c4a65a814f70416ccff3f0f3a05a102df3908b/HANDOFF.md).

- [Projection 90 workplace routes](docs/design/LOT-ROADWORK.md#following-a-named-employee). Ramon laid a $2,000 connection and walked to an assigned facility on purchased land. [Release handoff](https://github.com/HSpector1/The-Movies/blob/ddc5de648d3ad66200ca303177d3e31102dc9035/HANDOFF.md).

- [Screenplay characters](docs/design/SCREENPLAY-CHARACTERS.md). The studio wrote Mara Vale, hired Fredric Ravel for the role, filmed his performance and kept the credit after releasing him. [Projection-89 receipt](https://github.com/HSpector1/The-Movies/blob/e30f74585db705768c1a7e62f8020750d5f6e70e/HANDOFF.md).

- [Roster comparisons and paid coaching](docs/design/ADULT-ACTOR-TRAINING.md). Enter several names separated by commas to keep them together while sorting. My Studio can book an employed adult for four weeks on a real stage at $4,000. Vera gained one point of Comic timing, or received a $2,000 refund in the alternative midway cancellation. Both clients recovered the course after ending her contract. [Projection-88 handoff](https://github.com/HSpector1/The-Movies/blob/541bdf4a065b08a700e54f6710eab184983e8da9/HANDOFF.md).

- [Television careers](docs/design/TELEVISION-CAREERS.md). Vera gained acting ability on a paid pilot and commanded a higher renewal quote. Buster gained craft on a returning season. The two new performances and a legacy credit reopened on both clients. [Projection-87 handoff](https://github.com/HSpector1/The-Movies/blob/779f1788eb573f7d1f5da2e043250686882f60be/HANDOFF.md).

- [One-screen free agency, employee review, research, annual arrivals and land](docs/design/STAFF-ROSTER.md). [Historical prospects and long campaigns](docs/design/HISTORICAL-PROSPECT-CLASSES.md).
- [Two films at once](docs/design/TWO-PICTURE-STUDIO.md). Carole and Vera led separate films, shot on different stages and reopened after release. The independent queue test admitted a third project and stopped at the first cash shortfall.
- [Roads and staff access](docs/design/LOT-ROADWORK.md). The player can connect an actual workplace, examine a detour and expand into an owned parcel. The archived [projection-86 handoff](https://github.com/HSpector1/The-Movies/blob/daeb01c976ff2b5b158c97f0abf7c55a3eff316f/HANDOFF.md) keeps the earlier paired commits, playthroughs and local diagnostic locations.

## In progress and next work

1. **P02 and P08, employee review candidate.** Combined implementation in `~/Studio-Roster/paid-staff-career-release`, based on public 93 `5f2738931`. Chrome played both paid shifts, annual trade replenishment and the career records of Barbara Salazar and Victor Thorne. The previous signed paid/open 93 campaign reopened with the same cash, both original save hashes and its original one-entry journal. [Paid shifts](docs/design/TWO-PICTURE-STUDIO.md) · [Dated personnel records](docs/design/STAFF-ROSTER.md#reading-someones-earliest-career-record).
   - **Next action.** Use the existing signed 93 Mac app and this candidate’s packaged runtime. Follow `checks/p02-support-mac/PLAY.md` to hire, compare and reopen employees, advance the annual intake, and inspect the dated career profile in People. `checks/roster-careers-operations` has the combined test, contract, package and prior-save receipts. Finish the broad suite, record the player evidence here, then fast-forward public main.
2. **T02, Research Laboratory.** `research-technology-competition` is tracing real announcement, research, competing spending, commercial release and first-use evidence. The lighting and sound histories must name the correct technology. The owner’s design leaves any universal standard date open. Show use-specific requirements and observed adoption.
3. **TV profile and other open work.** `tv-career-identity` addresses a career heading for people with paid television credits. P08 later-life events, P01b Star contract perks and D04b individual episode scheduling are also open. H10 is the owner’s hands-on playtest. The [full expansion plan](docs/design/OWNER-ROLLOUT.md) carries each original source, status and acceptance case.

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
