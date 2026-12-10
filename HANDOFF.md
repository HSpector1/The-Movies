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

Protocol 4, projection 88, Save51. [Engine and browser source](https://github.com/HSpector1/The-Movies/commit/3d2dd8f6f09aed8f9826c9c60370f72aa4b1af36) · [Signed Mac source](https://github.com/HSpector1/project-studio-unity-visual-spike/commit/a8e0f617c674a0010138bfb279d79ef5073d5b88) · [Player guide and screenshots](docs/design/ADULT-ACTOR-TRAINING.md).

- In Free Agents or My Studio, enter several names separated by commas to compare them while sorting. Chrome compared Nell and Tomas, then restored 56 candidates or eight employees. Mac compared Vera and Carole by weekly pay, then restored fourteen employees.
- In My Studio book a contracted adult actor and available soundstage for four weeks of coaching in a named skill for $4,000. Both clients exercised the $2,000 halfway refund and completed a course. Vera’s Comic timing rose from 86 to 87 while her scouted acting stayed at 39. After paying $60,320 to release her and reopening the studio, both clients showed the completed course on her free-agent profile.
- Verification passed 2,803 UI tests with five skipped, 1,257 bridge tests with two existing todos, 728 native EditMode tests and one PlayMode test. All 184 installed files match the signed build. Evidence is under `checks/p03-training`, `checks/p03-wire88`, `checks/p03-name-comparison`, `checks/p03-native88-retained` and `checks/p03-native-play` beside the warm checkouts.

## Other released player journeys

- [Television careers](docs/design/TELEVISION-CAREERS.md). Vera gained acting ability on a paid pilot and commanded a higher renewal quote. Buster gained craft on a returning season. The two new performances and a legacy credit reopened on both clients. [Projection-87 handoff](https://github.com/HSpector1/The-Movies/blob/779f1788eb573f7d1f5da2e043250686882f60be/HANDOFF.md).

- [One-screen free agency, employee review, research, annual arrivals and land](docs/design/STAFF-ROSTER.md). [Historical prospects and long campaigns](docs/design/HISTORICAL-PROSPECT-CLASSES.md).
- [Two films at once](docs/design/TWO-PICTURE-STUDIO.md). Carole and Vera led separate films, shot on different stages and reopened after release. The independent queue test admitted a third project and stopped at the first cash shortfall.
- [Roads and staff access](docs/design/LOT-ROADWORK.md). The player can connect an actual workplace, examine a detour and expand into an owned parcel. The archived [projection-86 handoff](https://github.com/HSpector1/The-Movies/blob/daeb01c976ff2b5b158c97f0abf7c55a3eff316f/HANDOFF.md) keeps the earlier paired commits, playthroughs and local diagnostic locations.

## In progress and next work

1. **P19a in qualification.** Projection 89 on `feature/screenplay-named-parts` adds an optional character authored before greenlight. [Player controls and worked example](docs/design/SCREENPLAY-CHARACTERS.md). The public core, bridge and browser use the same named person, screenplay, fee and shoot date. Seven new core tests cover omission, booking, conflicting principals, an independent original, full studio capacity, refunds and credit after release. In a newly founded studio Fredric Ravel played Mara Vale in *The Crimson Archipelago*. The studio paid $15,155 once, filmed in week five, and credited Fredric with his first acting work on the week-nine release. His scouted acting stayed at 34.
   - Continue from `~/Studio-Roster/named-parts89` (public) and `named-parts-native89` (private). The active projection-88 warm builds and commits above remain the release. Use the recorded projection-88 working studio two weeks into training and the separate named slot before booking to qualify the upgrade.
   - All 133 bridge suites passed (1,261 cases and two existing todos), as did the 223 browser suites (2,804 cases and five skips), 740 native EditMode tests and one PlayMode test. Native source is `f59b515f` and all 184 signed files are staged. In Chrome the studio wrote the character, tried omission, booked the actor, filmed and reopened the released-film/profile credit. The returning Hub now labels a first, lower-rated part as a credited role. Finish the Chrome post-employment and signed Mac playthroughs, check the installed files, and publish both clients. Inputs, tests and receipts are under `checks/named-parts89`, `checks/p19a89` and `checks/p03-native-play`. [Original casting proposal](https://github.com/HSpector1/The-Movies/blob/b8862bdcb66343d524793ea736d8ee66d647d9f3/docs/design/future-talent/TALENT-DEVELOPMENT-OUTREACH-AND-CASTING-INTEGRATION-PLAN.md#L400-L459)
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
