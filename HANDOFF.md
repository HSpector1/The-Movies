# Project Studio handoff

Updated December 10, 2026. Projection 96 pairs the full career history on the browser and Mac. The full rollout below tracks the expansion work still to deliver.

## Start here

- [Full rollout with sources, acceptance criteria, status and dependencies](docs/design/OWNER-ROLLOUT.md). Update the individual feature ID at each checkpoint.
- [Recovered Stars, family television and expansion plans](docs/design/OWNER-ROLLOUT.md#recovered-stars-tv-and-expansion-plans). The seven September talent documents, four other expansion concepts, July governance archive, original Stars package and 58-candidate facility catalogue are indexed by revision. The July inventory names a v2 design spec and four contracts that are still missing.
- [Player guide with screenshots](docs/design/STAFF-ROSTER.md). It covers the free-agent comparison board, employee development and release, background casting, laboratories and buying land.
- Public engine and browser at `~/Studio-Roster/engine`. The [private Unity companion](https://github.com/HSpector1/project-studio-unity-visual-spike/tree/feature/staff-roster) is at `~/Studio-Roster/unity`. Use the verified owner identity for author and committer. [Earlier handoff and evidence locations](https://github.com/HSpector1/The-Movies/blob/9197cb9abd55a5880fa58e76e7374b06ff250ead/HANDOFF.md).
- On this Mac double-click **The Movies** on the Desktop. The Finder app calls `~/Studio-Roster/Play Studio Release.command` and opens the existing Release Player Profile. Browser development uses Node 20.20.2, `npm ci` and `npm run dev`.

## Current release

**Mac desktop icon.** The gold clapperboard starts the paired engine in `~/Studio-Roster/engine` and the player in `~/Studio-Roster/unity`. New installed releases use this same icon. When the launcher or artwork changes, the Mac release installer runs `scripts/macos/install-desktop-launcher.sh --refresh-installed` and refreshes the signed app in place. The installer can also restore a removed icon when run without that option. Finder opened a disposable week-208 studio in the foreground, and a second opening returned to the same running game. [Installer and source](scripts/macos/install-desktop-launcher.sh)

**Stars and hiring.** The two directories compare selected Free Agents or My Studio employees together by age, job, rating, two chosen skills, Looks, potential, work ethic, Star Power and pay. Exactly 70 earns no Star title. A small gain above 70 qualifies immediately. Inez’s release moved her from 70 to 70.2969. Her four-week lot notice opened the named profile on the Mac. [Played lot notice](docs/design/star-breakthrough-lot-mac.png) In a 100-studio opening sample, 160 of 2,500 available actors qualified (6.4%). Players can develop a $250 extra into a Star or recruit a crossover with an established following. Alma’s 45th credit took her from 69.97 to 70.10. Dana North chose the player’s dressing trailer over her incumbent’s matched contract. [Star guide and screenshots](docs/design/STAR-RECOGNITION.md) · [Projection 94 release, prior milestones and exact contract payments](https://github.com/HSpector1/The-Movies/blob/a93eae94bedc09c18e37078335fb968ec50f8bcb/HANDOFF.md)

**Six-episode calendar.** Open the browser Dashboard or the Mac Industry → Television desk. Select a paid season, choose **Schedule six episodes**, then file a weekly run or pair episodes into double bills. During delivery week the player can still revise the running order. Once that week closes, the desk shows the earned air dates. *After the Last Reel Television* completed its $600,000 contract. Pairing episodes 1–2 and 4–5 moved the finale from week 6329 to 6327. A $12,058 upstream sale before delivery cancelled the season without a broadcast. A sale after premiere preserved the outlet’s independent licence. [Played browser schedules](docs/design/TELEVISION-CAREERS.md#schedule-six-episodes-on-the-broadcasters-service) · [Saved season and payment receipt](tests/fixtures/television/episode-calendar-receipt.json)

**Career peak on browser and Mac.** From My Studio open a person’s full profile. On Mac, find Commercial. Olive Hart’s current 47.33 follows a 47.41 career high on *The Restless Estuary*. Cecil Arden’s first Star film and his later 75.73 high have separate dates. A retiree with three unrated films keeps an unknown earlier peak. The studio signed athlete Rowan Vail, a wrestler with 100 Star Power, renewed him and released 25 films with him in the lead. His profile still credits the first film, *The Iron Insurgent*, after it leaves the Mac profile’s 24 recent credit changes. [Guide and screenshots](docs/design/STAR-RECOGNITION.md#recorded-peak-star-power) · [Playable studio and all 25 releases](tests/fixtures/bridge/recorded-star-power/README.md)

**Find alumni.** In the Mac Roster, use **Find alumni** to search anyone who completed a profession. The installed Play Studio Release launcher reopened the week-208 studio. The former lead’s profile kept all three film credits and reported the gap in their early Star Power readings. Back restored the same full name, the dated retirement row and “1 of 2 alumni”. A separate regression covers a retiree with zero studio credits and a former actor now working as a director. [Retirement controls and Mac lookup](docs/design/STAFF-ROSTER.md#following-a-career-into-retirement)

**Returning studios.** Projection 96 uses protocol 4 and Save51. Both working and named slots reopened across 17 studios. The 345 historical requests retained their expected results, including the six broadcasts and $600,000 payment in week 6328. Comparing 533 people across five campaigns preserved their previous profile fields. [Public engine and bridge](https://github.com/HSpector1/The-Movies/commit/1b394122226b5ccc3aaca27776450d1272481868) · [Signed Mac source](https://github.com/HSpector1/project-studio-unity-visual-spike/commit/bfc1ab9fffbc0222b330b92c1b490a8bc8548ad7) · [Original projection-95 saves](tests/fixtures/bridge/genuine-projection95-runtime/README.md)

**Release evidence.** The signed Mac passed 879 EditMode cases and one PlayMode case. The 184-file bundle manifest has SHA-256 `51ee9a1c6e4c66ce516169cb65264eec685251d5edcf0eec98455b1cabed58bf`. The public bridge and career suite passed 1,306 checks with two existing todos, and the browser component suite passed 2,824 with five existing skips. Three production Chrome playthroughs repeated crossover signing, the first earned Star and the older-studio market. The 100-studio opening sample and Alma’s 45-film extra-to-Star career also reproduced on the release runtime. Four cold Mac sessions opened five profiles and preserved both saved slots in each studio. The ordinary Chrome player also reopened Rowan’s 25-film career. Saved inputs, signed-build results and player evidence are under `~/Studio-Roster/checks/{peak-profile-native96,peak-profile96-retained,peak-profile96-native-play,peak-alumni-readable96,peak-profile96-final-play,peak-profile96-alumni-legibility}`. [Whole-career regression](tests/bridge-recorded-star-power.test.ts) · [Browser profile journeys](ui/e2e/recorded-star-power.spec.ts)

**Wider simulation suite.** With the original Save48 archives, the full suite passed 5,086 cases and reported 112 failures across 43 files, six skips and nine todos. All 112 failures also occurred in projection 95. Correcting the estate proof closed two of its 114 failures. [Reproduction, original archive locations and work items Q07–Q09](docs/design/OWNER-ROLLOUT.md#historical-simulation-tests)

## In progress and next work

1. **Television.** Start with D04b.2. Give a named showrunner a decision on a paid season, show its effect on the produced episodes, and reopen that saved season. D04b.3 then ties outlet renewal terms to actual audience results. Both rows link the original TV charter. Later family-label and owned-outlet work has separate rows. [TV program](docs/design/OWNER-ROLLOUT.md#television-and-the-family-studio)
2. **Studio expansion.** Annual arrivals and their backstories, adult training, laboratory research, adjacent land and the 52-week employee review are playable. The tracker lists remaining workload, representation, research eras, facilities, distribution, awards and owner playtesting separately. [Full program and source inventory](docs/design/OWNER-ROLLOUT.md) · [Roster, research and land controls](docs/design/STAFF-ROSTER.md)
3. **Historical simulation tests.** Q07 now passes all 105 estate archive cases. Q08 and Q09 track rival-career examples and older save formats. Protect earlier paid work and recorded prospects when exercising old readers. [Testing work and reproduction](docs/design/OWNER-ROLLOUT.md#historical-simulation-tests)

Public `main` and `feature/staff-roster` share the deployed commit. Read it with `git ls-remote origin refs/heads/main` from the public checkout. The generated snapshot below belongs to the checkout last stamped by the handoff hook.

The dated receipts and screenshots for earlier releases remain in the [previous complete handoff](https://github.com/HSpector1/The-Movies/blob/f11a1c1c27e5399981cc1becdaa9427488fd64ee/HANDOFF.md).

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
