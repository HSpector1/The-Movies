# Project Studio handoff

Last writer: Codex, December 10, 2026. The owner wants each expansion playable in the ordinary game, reviewed, published to public main and recorded in the full plan.

## Start here

- [Full rollout with sources, acceptance criteria, status and dependencies](docs/design/OWNER-ROLLOUT.md). Update the individual feature ID at each checkpoint.
- [Recovered Stars, family television and expansion plans](docs/design/OWNER-ROLLOUT.md#recovered-stars-tv-and-expansion-plans). The seven September talent documents, four other expansion concepts, July governance archive, original Stars package and 58-candidate facility catalogue are indexed by revision. The July inventory names a v2 design spec and four contracts that are still missing.
- [Player guide with screenshots](docs/design/STAFF-ROSTER.md). It covers the free-agent comparison board, employee development and release, background casting, laboratories and buying land.
- Public engine and browser at `~/Studio-Roster/engine`. The [private Unity companion](https://github.com/HSpector1/project-studio-unity-visual-spike/tree/feature/staff-roster) is at `~/Studio-Roster/unity`. Use the verified owner identity for author and committer. [Earlier handoff and evidence locations](https://github.com/HSpector1/The-Movies/blob/9197cb9abd55a5880fa58e76e7374b06ff250ead/HANDOFF.md).
- On this Mac open `~/Studio-Roster/Play Studio Release.command`. Its release profile includes “Studio opening — 1920” and “Sound laboratory — 1925”. For verification use a disposable profile copy. Browser development uses Node 20.20.2, `npm ci` and `npm run dev`.

## Recorded career peaks

The browser Talent Hub and My Studio profile show current Star Power, the first earned Star milestone, and the highest rating in this campaign’s available dated film records. Olive Hart’s paid work in *The Restless Estuary* records 47.41. Her current rating after two later films was 47.33. Cecil Arden became a Star on *Return to Boulevard*, then reached 75.73 on *The Wild Cascade*. Older alumni without dated film ratings display the gap. This read-only feature preserves Save51 and the projection 95 contract. [Career guide and genuine Chrome captures](docs/design/STAR-RECOGNITION.md)

## Browser episode calendar

December 10, 2026. From the browser Dashboard, a studio can file or revise the running order for a paid six-episode season until its delivery week closes. Select the following week for another broadcast date, or pair an episode with its predecessor to finish sooner. The running order follows the actual delivery, and each episode earns its dated airing only inside the commissioner’s existing P16 licence. The number of occupied weeks and finale date are visible together. [Guide and both screenshots](docs/design/TELEVISION-CAREERS.md#schedule-six-episodes-on-the-broadcasters-service)

*After the Last Reel Television* Season 1 fully earned its $600,000 in week 6324. Double bills aired in weeks 6324 and 6326, with the finale in 6327. A matched weekly run finished in 6329. A fresh Chrome session imported the downloaded week-6328 studio and displayed all six dated episodes. The download exactly matches the independent simulation, SHA-256 `43b7e73c59f4679f459d3c3b889145b3e386efb9441496f3ec76279bd650f9b6`. [Playable named save](tests/fixtures/television/after-last-reel-episode-calendar.save.json.gz) · [Receipt](tests/fixtures/television/episode-calendar-receipt.json)

A real $12,058 title sale during production cancelled the season with no airings. A sale after premiere preserved the independent outlet licence and recorded broadcasts, including after its week-6383 expiry. The closing-week check uses the same rights resolver as existing distribution. The outgoing 94 reader at `15d4e79f93ab500aea137a539f3c1560a25cf38b` round-tripped the unfiled Save51 byte-identically and explicitly refused the newer filed and completed calendar. Existing seasons gain episode rows only by an affirmative filing while eligible.

Verification passed 90 TV core/bridge cases, 19 browser component cases, the production build, both TypeScript checks, generated wire check, and the ordinary Chrome export/import journey. Reproduce with `ui/e2e/television-episode-schedule.spec.ts`; additional local evidence is in `~/Studio-Roster/checks/tv-episode-scheduling` and `~/Studio-Roster/checks/tv-episode-review`. Projection 95 supplies six reviewed broadcast dates to the native Television desk. The 57 live packets include the paid season before filing, after filing, after premiere and after a cold reopening. The previous projection 94 studio retained both the signed Dana North deal and the earlier named slot. Native UI and packaged qualification are in progress in ~/Studio-Roster/episode-calendar-native95 and checks/episode-calendar95-retained. Showrunner responsibilities and audience-based renewal remain open.

## Shipped milestones

**Recruitment and employee review.** The annual intake, arrival reports and backstories, generated and player-created crossover performers, role/genre skills, Looks, potential, work ethic and contracts use the same persistent talent identities across clients. From My Studio review paid work and change in rating over 52 weeks before renewing or releasing someone. Reopening a real Mac campaign retained Leslie Underwood’s film credit after release, the $22,871 weekly payroll reduction and Dolores Rourke’s Builder assignment.

**Land.** Public 89376380 and native 3e223ccb shipped projection 78. Both standard starting maps can purchase East Yard ($240,000), South Backlot ($300,000) and Outer East Yard ($288,000 after East Yard), adding 312 buildable cells plus access roads. Custom maps keep their surveys. Chrome placed a laboratory on East Yard and saved its Builder assignment. Mac placed a $400,000 Craft Services Annex at (28, 9), then reloaded the 40 × 26 property, one land debit and $12,063,692.55 cash. Local evidence is under `~/Studio-Roster/checks/land78-*`.

**Actor careers.** Projection 79 introduced the $250 background call. In the packaged game Alma Nakamura was booked and filmed on *Song of the Meridian*, kept the released credit and renewed from $149,891 to $231,439 a year. Run `npm run proof:background-career` for her 31-film progression. T01 covers four matched film releases with researched or purchased sound and basic lighting.

## Current release

The installed Star contract update uses projection 94, protocol 4 and Save51. The signed Mac build reopened both week-416 outcomes and the earlier week-415 named studio. [Public engine](https://github.com/HSpector1/The-Movies/commit/15d4e79f93ab500aea137a539f3c1560a25cf38b) · [Signed Mac gameplay source](https://github.com/HSpector1/project-studio-unity-visual-spike/commit/234bcc040522b1d0da03ac34eca15e0c2f938b13).

- **Star careers.** Exactly 70 Star Power earns no title. A fraction above does. Both directories support **Stars only** and named side-by-side comparisons. In 100 opening studios, 160 of 2,500 available actors qualified. The week-566 career replay followed Alma Nakamura from a $250 extra at age 18 with 3 Star Power to a 70.10 Star at age 28 on her 45th credit, the lead in *Return to Regiment*. [Replay and career](docs/design/STAR-RECOGNITION.md#an-extras-45-credit-career).
- **Competing deals.** The studio can offer a completed $250,000 private trailer to one Star. It costs $1,200 per week while operating. Dana North stayed with Silver Current Pictures or signed with the player for weeks 416–623 at the same 100% of ask and four-year term. Her signed Profile and the actual lot showed the exclusive reservation. The final pay was $1,168,708 a year with one $210,367 bonus. [Contract guide with Chrome and Mac screenshots](docs/design/STAR-RECOGNITION.md#a-private-trailer-in-a-contract-offer).
- **Qualification.** All 141 Bridge suites passed 1,288 tests with two existing todos. All 228 UI suites passed 2,823 with five existing skips. The Mac player passed 847 EditMode cases and one PlayMode case. Eighteen working and named slots from nine played studios retained their full game state, including the once-paid scientist and television fees. Local evidence is in `checks/star-contract-readable94`, `checks/star-trailer94-native-play/paired-play.json` and `checks/star-trailer-native94/archived-studios.json`.

**Preceding retirement and hiring release.** A retired three-film lead became a director while retaining their acting credits. Gene Ferro’s contract review showed Research 45. Vera Fenwick retained both television roles. [Played projection 93 release](https://github.com/HSpector1/The-Movies/blob/cce801cb8dfb0ef650601c24be7aa5f26e379775/HANDOFF.md).

**Preceding long-running recruitment and negotiation update.** [Public handoff](https://github.com/HSpector1/The-Movies/blob/bc023efe3197a84c6de9ee613e125d3141574bca/HANDOFF.md). A 2060 lab recruited its next generation. Bright Meridian Studios competed with the player for Gloria Halberstam. The previous handoff records the two outcomes and both clients’ saved hiring receipts.

**Preceding research and television update.** [Public handoff with signed playthroughs](https://github.com/HSpector1/The-Movies/blob/0a2e6268847945728ae31bd9f29fb328983f7bd8/HANDOFF.md). A funded rival beat the player to an invention. Both studios had access to the same commercial catalogue. Vera’s profile records two separate TV credits. The signed roster retains selected people, sorting and search filters.

**Preceding roster update** · [Public handoff](https://github.com/HSpector1/The-Movies/blob/b253046949ce1ae518878fb09268d9806252800e/HANDOFF.md).

- **Paid staff and annual recruitment.** Rita Fairbanks and Basil Beaumont signed 52-week contracts. Their next shifts appeared together in My Studio and added $2,022 a week. The following week, a single $64,035 payroll paid for both jobs. Stage 7 improved from 28 to 32 and Stage 12 from 91 to 93. At the 2043 intake, the player compared new applicants Myrna Sunderland and Vivien Marchetti on one screen. [Played Chrome and Mac boards](docs/design/STAFF-ROSTER.md#paid-set-upkeep-and-annual-hiring).
- **Dated backgrounds.** In Chrome, Barbara Salazar’s founding register recorded a 30-year-old writer in 1920 and Victor Thorne arrived as an 18-year-old actor in 1921. On Mac, Vera Fenwick’s profile retained her recorded arrival in 2040 at 18. An older scientist’s earliest surviving entry stays dated to 1925. [Career register](docs/design/STAFF-ROSTER.md#reading-someones-earliest-career-record).
- **Qualification.** All 138 Bridge suites passed 1,275 tests with two todos. All 226 UI suites passed 2,817 tests with five skips. The three combined production Chrome journeys passed. The native working and named saves from the preceding paid TV release reopened with the same hashes. Local evidence is in `checks/roster-careers-operations` and `checks/p02-support-mac`.

**Preceding television update** · [Public release and evidence](https://github.com/HSpector1/The-Movies/blob/5f27389317acbaf8d70a8cc3b593073760cbf0e7/HANDOFF.md).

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

1. **Broadcast schedules for individual episodes, D04b.** The independent `tv-episode-scheduling` checkout adds a player-filed six-part calendar. A double bill changes actual licensed air dates and the week of the finale. The core’s $600,000 commission, 52-week right and original first-airing survey continue to apply. The initial studio and two alternative runs are in `checks/tv-episode-scheduling`. A separate rights-sale and expiry audit is in `checks/tv-episode-review`. Qualify the ordinary browser campaign and saved restart. Follow with the isolated `episode-calendar-wire95` and `episode-calendar-native95` checkouts for the signed Mac controls.
2. **Remaining program.** The [full source-indexed rollout](docs/design/OWNER-ROLLOUT.md) tracks later career options, workload and recovery, expanded research eras, showrunner duties, audience-based renewals, syndication and owner playtesting (H10). The existing annual talent intake, newcomer biographies and alerts, studio land purchases and useful laboratory projects are in the [roster and studio guide](docs/design/STAFF-ROSTER.md).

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
