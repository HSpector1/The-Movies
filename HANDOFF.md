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

Projection 83 pairs the [engine and browser](https://github.com/HSpector1/The-Movies/commit/10e12078287d657e863f8d7487f94b8490c333ce) with the [signed Mac player](https://github.com/HSpector1/project-studio-unity-visual-spike/commit/ca12ff4a2ef344897d560cdf49db3c5fee3be9a1). In Free Agents, compare adult crossover performers, invite one to read for a particular screenplay and part, wait for their reply and review the tape before making an employment offer. Both clients retained the named audition after signing and restarting. Protocol 4 and Save51 continue to load earlier campaigns.

In Chrome, wrestler Hedy Brandt signed for 52 weeks with a $120,748 bonus and $670,800 guaranteed salary. On Mac, recording artist Riley King’s concert delayed the supporting-role tape for *The Crimson Archipelago* until week 4. The studio received a 48/100 result (42–54) in week 5, then signed Riley for 104 weeks at $15,241 per week with a $142,659 bonus. [Mac tape after reopening](docs/design/crossover-signed-tape-mac.png) · [Chrome employee roster](docs/design/crossover-signed-roster-chrome.png)

The full browser suite passed 2,791 tests with five skipped. The Part selector regression uses an anchored accessible name compatible with the project’s Testing Library types. All 78 bridge consumer checks passed. The native build passed 565 EditMode tests, one PlayMode test and deep signing checks. All 184 files in the installed player matched the staged build. The migration test restores a genuine working week-525 campaign and its week-500 named save from projection 82.

## Previous releases

Projection 82 / protocol 4 / Save51. Both clients now support outside pilot pitches, reviewed offers, paid pilot delivery, a first-season order and recasting. The [canonical engine](https://github.com/HSpector1/The-Movies/commit/204c254825411982db683e2098a10696aa3c182b) and [Mac companion](https://github.com/HSpector1/project-studio-unity-visual-spike/commit/6a41e5017cc71d98f53956d2cd1421aa3c326c24) are paired. The browser suite passed 2,788 with five skips. The Mac passed 531 EditMode tests, one PlayMode test and its signed build. All 78 bridge consumer checks passed.

**Outside broadcaster.** The studios made *Fourth Street* with Evelyn Shore in the one-episode pilot and Nora Blythe in the six-episode season. The Mac signed at week 500 and delivered in 506, then ordered Season 1 in week 516 and delivered it in week 529. The two signed fees totaled $750,000. A fresh process loaded the work, contracts and both leads. Chrome also exercised the late branch. *After Hours* arrived one week late, earned $147,000 and retained its six credited participants when the outlet passed. [Casting on Mac](docs/design/returning-pilot-cast-mac.png) · [Credits in Chrome](docs/design/outside-series-credits-chrome.png) · [Late delivery](docs/design/outside-pilot-outlet-pass-chrome.png)

Projection 81 added the original-film workflow. The [engine](https://github.com/HSpector1/The-Movies/commit/9c357886ee5117ec5377dc619a3a15a5078c7cbf) and [Mac companion](https://github.com/HSpector1/project-studio-unity-visual-spike/commit/7cdf2c7a992ce11944c73bfd801e2d4847dbe65b) support reviewed screenplay titles and directly packaging an original even in a campaign with inactive camera tests. The signed player passed 522 native EditMode tests and one PlayMode case. Browser tests passed 2,783 with five skipped. A genuine prior-generation campaign retained both weeks of the two-scientist research project on upgrade.

**Original screenplays.** In the 2040 studio with $236.46 million, 12 earlier films and all 30 catalogue premises claimed, Fay Castellano wrote *The Quiet Prizefighter*. Both clients retitled it *After the Last Reel*, requested a rewrite, greenlit it in week 6274 and reopened a released film in week 6283. Fay’s next commission was *The Broken Cartel* in Chrome and *The Wayward Cartel* on Mac. The Mac save retained the original property and released-film link; the Casting Office scrolled to the thirtieth ready title and opened that package. [Regression](tests/original-screenplay-release.test.ts) · [Browser](docs/design/original-film-after-reload.png) · [Mac](docs/design/original-film-in-theaters-mac.png)

**Research.** In the prepared 1955 campaign, Chrome and Mac assigned Leslie Radcliffe to Hedy Emerson’s project and recovered both names, 3.71 units and $10,000 spent after one week. Mac finished in week 1846 with 64 units and $180,000 spent. The simulation fitted the controller and released the ballroom picture. [Tests, game screens and exact prerequisites](docs/design/OWNER-ROLLOUT.md). Disposable samples and receipts are under `~/Studio-Roster/checks/t03-player` and `t03-browser`.

**Television.** D03 is verified in Chrome and on Mac. The funded week-428 studio commissioned *The Long Night*, finished 12 production units across six episodes in week 441 and received the entire $600,000. Reload preserved distribution through week 492. The older save also opened on projection 80 and showed Sylvia Lane’s named lead credit. D04c covers both film and TV credits after contract release. TV work has no new salary or Star Power effect yet. Mac evidence is in `checks/d03-dec9`. [Delivered season](docs/design/limited-season-mac.png) · [Sylvia’s career](docs/design/sylvia-television-credit-mac.png)

## In progress and next work

Projection 84 is in native qualification. The engine, browser and bridge are in `~/Studio-Roster/d04-wire84`. The native project is in `d04-native84`. The released pair remains projection 83. The browser played the opening, negotiated all three roles, ordered Season 2 in week 6383 and reopened the delivered season in week 6396. Its $600,000 agreement and six named credits were distinct from the earlier works. [Negotiation](docs/design/outside-season-return-counter-chrome.png) · [Reopened credits](docs/design/outside-three-season-credits-chrome.png)

Use `checks/d04-renewal/mature-season-one-live.save.json` to begin the packaged Mac journey in week 6311. It was built from player actions and an existing film property. The distribution grant ends at the start of week 6383. `checks/d04-renewal/wire84` has 55 original packets from the same campaign, including the roster and quote for $19,430 in role fees. Run the native fixture, editor and build gates, play through the signed application and recover all three sets of credits on a fresh launch before promoting the pair. The full 84 browser suite passed 2,794 with five skips. The mature casting-office fix preserves the exact saved state and wire reply across three weeks. Its release checkout is `~/Studio-Roster/d04-performance84`. The native fixture source stays `e40c431f`. [Timings and remaining F05 work](docs/design/OWNER-ROLLOUT.md#casting-office-performance-in-the-mature-studio).

Projection 85 adds incoming submissions and representative recommendations to the existing free-agent table. The browser imported an ordinary week-51 studio, crossed the year boundary, received Bette’s week-53 submission, requested a supporting-role recommendation, signed Sylvia and dismissed Bette. Both histories survived a full browser restart. [Player guide and screenshots](docs/design/STAFF-ROSTER.md#incoming-submissions-and-representative-recommendations)

The 85 engine and wire are in `~/Studio-Roster/p19-wire85`, browser contribution in `p19-inbound-browser` and native project in `p19-native85`. `checks/p19-inbound/outgoing-week51.save.json` is the natural starting point for Mac. `checks/p19-inbound-wire85/packets` holds the actual messages for two people. The 85 browser suite passed 2,797 cases with five skips and all 78 consumer checks passed. A genuine 84 named week-6311 save and later week-6312 working studio retained their distinct option histories after migration.

Complete 84’s packaged TV playthrough before promoting it to main. Then finish 85’s native editor, signed build, inbound comparison, standard hiring and named restart, update P19 and promote the paired 85 clients. The separate L03 land/road work starts in `~/Studio-Roster/lot-roads`. Historical prospect classes (P19b), any additional fame conversion and the H10 owner playtest remain outstanding. [Full expansion and original plans](docs/design/OWNER-ROLLOUT.md)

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
