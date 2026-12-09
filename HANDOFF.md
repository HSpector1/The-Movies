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

Projection 82 / protocol 4 / Save51. Both clients now support outside pilot pitches, reviewed offers, paid pilot delivery, a first-season order and recasting. The [canonical engine](https://github.com/HSpector1/The-Movies/commit/204c254825411982db683e2098a10696aa3c182b) and [Mac companion](https://github.com/HSpector1/project-studio-unity-visual-spike/commit/6a41e5017cc71d98f53956d2cd1421aa3c326c24) are paired. The browser suite passed 2,788 with five skips. The Mac passed 531 EditMode tests, one PlayMode test and its signed build. All 78 bridge consumer checks passed.

**Outside broadcaster.** The studios made *Fourth Street* with Evelyn Shore in the one-episode pilot and Nora Blythe in the six-episode season. The Mac signed at week 500 and delivered in 506, then ordered Season 1 in week 516 and delivered it in week 529. The two signed fees totaled $750,000. A fresh process loaded the work, contracts and both leads. Chrome also exercised the late branch. *After Hours* arrived one week late, earned $147,000 and retained its six credited participants when the outlet passed. [Casting on Mac](docs/design/returning-pilot-cast-mac.png) · [Credits in Chrome](docs/design/outside-series-credits-chrome.png) · [Late delivery](docs/design/outside-pilot-outlet-pass-chrome.png)

Projection 81 added the original-film workflow. The [engine](https://github.com/HSpector1/The-Movies/commit/9c357886ee5117ec5377dc619a3a15a5078c7cbf) and [Mac companion](https://github.com/HSpector1/project-studio-unity-visual-spike/commit/7cdf2c7a992ce11944c73bfd801e2d4847dbe65b) support reviewed screenplay titles and directly packaging an original even in a campaign with inactive camera tests. The signed player passed 522 native EditMode tests and one PlayMode case. Browser tests passed 2,783 with five skipped. A genuine prior-generation campaign retained both weeks of the two-scientist research project on upgrade.

**Original screenplays.** In the 2040 studio with $236.46 million, 12 earlier films and all 30 catalogue premises claimed, Fay Castellano wrote *The Quiet Prizefighter*. Both clients retitled it *After the Last Reel*, requested a rewrite, greenlit it in week 6274 and reopened a released film in week 6283. Fay’s next commission was *The Broken Cartel* in Chrome and *The Wayward Cartel* on Mac. The Mac save retained the original property and released-film link; the Casting Office scrolled to the thirtieth ready title and opened that package. [Regression](tests/original-screenplay-release.test.ts) · [Browser](docs/design/original-film-after-reload.png) · [Mac](docs/design/original-film-in-theaters-mac.png)

**Research.** In the prepared 1955 campaign, Chrome and Mac assigned Leslie Radcliffe to Hedy Emerson’s project and recovered both names, 3.71 units and $10,000 spent after one week. Mac finished in week 1846 with 64 units and $180,000 spent. The simulation fitted the controller and released the ballroom picture. [Tests, game screens and exact prerequisites](docs/design/OWNER-ROLLOUT.md). Disposable samples and receipts are under `~/Studio-Roster/checks/t03-player` and `t03-browser`.

**Television.** D03 is verified in Chrome and on Mac. The funded week-428 studio commissioned *The Long Night*, finished 12 production units across six episodes in week 441 and received the entire $600,000. Reload preserved distribution through week 492. The older save also opened on projection 80 and showed Sylvia Lane’s named lead credit. D04c covers both film and TV credits after contract release. TV work has no new salary or Star Power effect yet. Mac evidence is in `checks/d03-dec9`. [Delivered season](docs/design/limited-season-mac.png) · [Sylvia’s career](docs/design/sylvia-television-credit-mac.png)

## In progress and next work

The projection 83 release candidate adds outbound casting enquiries to Free Agents. The week-6270 Chrome studio compared Hedy Brandt and Marlowe Rivers, invited Hedy to the supporting role in *The Iron Insurgent*, waited for her outside engagement and obtained a 37/100 reading with a 31–43 range. Reload preserved the exact role and result. The simulation also signed recording artist Riley King and released a film with that person’s credit. [Player instructions and comparison](docs/design/STAFF-ROSTER.md#auditioning-an-outside-performer)

The canonical source checkout for projection 83 is `~/Studio-Roster/p19-release83`. Match it to `p19-native83`, which starts at the released Mac 82 build. The new projection restores an actual native week-525 television campaign with its week-500 named slot, both works and the replacement lead. The ordinary owner installation stays on the paired release until qualification. Native input and packet evidence are in `checks/p19-wire`; the measured Chrome journey is in `checks/p19-browser`.

Next, regenerate all native fixtures against this source, run the editor and signed-player gates, and use Free Agents to invite, wait, tape, sign and reopen the same person. Update P19 and publish to public main once both clients pass. D04a Season 2 and binding return options are in design/development in `d04-renewal`. Inbound talent recommendations, editable roads and the owner's own playtest remain open. [Full expansion and source index](docs/design/OWNER-ROLLOUT.md)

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
