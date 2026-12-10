# Project Studio handoff

Updated December 10, 2026 by Codex. Publish reviewed expansions to public `main`, keep the Mac companion paired and update the individual item in the full rollout.

## Start here

- [Full rollout with sources, acceptance criteria, status and dependencies](docs/design/OWNER-ROLLOUT.md). Update the individual feature ID at each checkpoint.
- [Recovered Stars, family television and expansion plans](docs/design/OWNER-ROLLOUT.md#recovered-stars-tv-and-expansion-plans). The seven September talent documents, four other expansion concepts, July governance archive, original Stars package and 58-candidate facility catalogue are indexed by revision. The July inventory names a v2 design spec and four contracts that are still missing.
- [Player guide with screenshots](docs/design/STAFF-ROSTER.md). It covers the free-agent comparison board, employee development and release, background casting, laboratories and buying land.
- Public engine and browser at `~/Studio-Roster/engine`. The [private Unity companion](https://github.com/HSpector1/project-studio-unity-visual-spike/tree/feature/staff-roster) is at `~/Studio-Roster/unity`. Use the verified owner identity for author and committer. [Earlier handoff and evidence locations](https://github.com/HSpector1/The-Movies/blob/9197cb9abd55a5880fa58e76e7374b06ff250ead/HANDOFF.md).
- On this Mac open `~/Studio-Roster/Play Studio Release.command`. Its release profile includes “Studio opening — 1920” and “Sound laboratory — 1925”. For verification use a disposable profile copy. Browser development uses Node 20.20.2, `npm ci` and `npm run dev`.

## Current release

**Stars and hiring.** The two directories compare selected Free Agents or My Studio employees together by age, job, rating, two chosen skills, Looks, potential, work ethic, Star Power and pay. Exactly 70 earns no Star title. A small gain above 70 qualifies immediately. Inez’s release moved her from 70 to 70.2969. Her four-week lot notice opened the named profile on the Mac. [Played lot notice](docs/design/star-breakthrough-lot-mac.png) In a 100-studio opening sample, 160 of 2,500 available actors qualified (6.4%). Players can develop a $250 extra into a Star or recruit a crossover with an established following. Alma’s 45th credit took her from 69.97 to 70.10. Dana North chose the player’s dressing trailer over her incumbent’s matched contract. [Star guide and screenshots](docs/design/STAR-RECOGNITION.md) · [Projection 94 release, prior milestones and exact contract payments](https://github.com/HSpector1/The-Movies/blob/a93eae94bedc09c18e37078335fb968ec50f8bcb/HANDOFF.md)

**Six-episode calendar.** Open the browser Dashboard or the Mac Industry → Television desk. Select a paid season, choose **Schedule six episodes**, then file a weekly run or pair episodes into double bills. During delivery week the player can still revise the running order. Once that week closes, the desk shows the earned air dates. *After the Last Reel Television* completed its $600,000 contract. Pairing episodes 1–2 and 4–5 moved the finale from week 6329 to 6327. A $12,058 upstream sale before delivery cancelled the season without a broadcast. A sale after premiere preserved the outlet’s independent licence. [Played browser schedules](docs/design/TELEVISION-CAREERS.md#schedule-six-episodes-on-the-broadcasters-service) · [Saved season and payment receipt](tests/fixtures/television/episode-calendar-receipt.json)

**Career peak on the browser.** My Studio and Talent Hub expose the highest available Star Power reading separately from the current title. Olive Hart’s *The Restless Estuary* records 47.41 and her later current rating is 47.33. Cecil Arden’s breakthrough was *Return to Boulevard* at 70.10, followed by a 75.73 high on *The Wild Cascade*. An older three-film retiree has a current 25 and an unknown earlier peak. [Played careers and guide](docs/design/STAR-RECOGNITION.md#recorded-peak-star-power)

**Returning studios.** Projection 95 uses protocol 4 and Save51. Ten prior studios reopened with 20 working and named slots. Their saved game state, names and catalogue receipts survived, including Dana’s single $210,367 bonus and Gene’s scientist contract. [Canonical public gameplay and schema](https://github.com/HSpector1/The-Movies/commit/8338c5dddecc7d1716b3064304c418d07a4c3041) · [Bridge compatibility tests](tests/bridge-runtime-checkpoint.test.ts)

**Release evidence.** The [browser career source](https://github.com/HSpector1/The-Movies/commit/6771ea040fe9f876fc20ddbbeff1eda8dc6d384c) replayed all 57 calendar packets with identical game fields. The [signed Mac release](https://github.com/HSpector1/project-studio-unity-visual-spike/commit/cce83394bc18b8cf821e2a1f6fb07236846abb73) passed 871 EditMode cases and one PlayMode case. The four-week calendar and the studio’s earned Star notice both passed a physical save, quit and reopen. Local records include `checks/tv-episode95-native-play/verified-play.json`, `checks/star-breakthrough-native95/played.json` and `checks/peak-star-career/verification.json`. The public checks passed 1,296 bridge and career cases (two existing todos) and 2,824 UI cases (five existing skips).

**Wider simulation suite.** With the genuine Save48 archive environment loaded, 5,084 core cases passed and 114 failed across 44 files, with six skips and nine todos. Every remaining failing case also failed in the earlier projection 93 default run. Running without the original archive environment gave 209 failures on this release and 210 on that earlier version. The new catalog assertions and paid trailer test pass. The 114 historical cases remain open. [Reproduction and work items Q07–Q09](docs/design/OWNER-ROLLOUT.md#historical-simulation-tests)

The final public package and private signed app reopened both disposable studios again. Inez’s lot announcement and profile returned to the same week-10 save. The week-6328 calendar showed six aired episodes and $0 outstanding. Both read-only copies retained their exact file hashes. See `checks/star-peak-final-mac/paired-smoke.json` and `checks/tv-episode95-final-paired/final-paired.json`.

## In progress and next work

1. **People.** Projection 96 publishes the unrounded current and highest observed Star Power on each person profile. The dated film includes its actual ratings before and after release. Older credits can have no ratings. The engine reads all preserved performances independently of the 24 displayed career rows. Four named strict profiles were checked, including Olive Hart’s 47.41 high and 47.33 current rating and the acting retiree’s three unmeasured credits. [Source policy and played careers](docs/design/STAR-RECOGNITION.md#recorded-peak-star-power)

   New and earlier registry checks passed 307 cases. Two original signed 95 libraries recovered all four working/named slots, including both week-6328 copies with their six actual broadcasts. [Authentic archived inputs](tests/fixtures/bridge/genuine-projection95-runtime/README.md) · [Peak profile tests](tests/bridge-recorded-star-power.test.ts). Local captures are in `~/Studio-Roster/checks/peak-projection96`. Regenerate retained native fixtures from this checkpoint, prove an early high outside 24 rows, and complete the signed Mac career screen before promoting it. Protocol 4 and Save51 remain current.

2. **Television.** The remaining D04b decisions cover the showrunner’s authority and how recorded audiences affect an outlet’s renewal offer. Later family-label and owned-outlet work has its own sourced rows. [TV program](docs/design/OWNER-ROLLOUT.md#television-and-the-family-studio)
3. **Studio expansion.** Follow the individual rows for future workload, coaching and representation, research eras, facilities, distribution, awards and owner playtesting. Annual arrivals, applicant backstories, the working laboratory, adjoining land purchases and a 52-week employee review are already playable. [Full program and source inventory](docs/design/OWNER-ROLLOUT.md) · [Roster, research and land controls](docs/design/STAFF-ROSTER.md)

Public `main` and `feature/staff-roster` share the deployed commit. Read it with `git ls-remote origin refs/heads/main` from the public checkout. The generated snapshot below belongs to the checkout last stamped by the handoff hook.

The dated receipts and screenshots for earlier releases remain in the [previous complete handoff](https://github.com/HSpector1/The-Movies/blob/db6d699c16a189cd08278997de1c9be722512c0c/HANDOFF.md).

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
