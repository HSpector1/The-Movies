# Historical prospect classes

Two fictional actors enter Free Agents in 1920 and at the opening of each following decade through 2010. A studio can scout, sign, cast or pass on either person at the regular asking price. The July roadmap proposed historical seeds competing for scarce film work and a test in which the same century can produce different stars. The linked historical talent contract was unavailable. The fictional roster, cadence and skill profiles below are design choices for this release. [July roadmap](https://github.com/HSpector1/The-Movies/blob/13f51d934e1d367bb92f123ec14d9ea644617fa9/ROADMAP.md#L37-L69) · [Source inventory and rollout](OWNER-ROLLOUT.md)

| Class | Prospects and their starting crafts |
| --- | --- |
| 1920 | Nell Aldermere, physical comic · Tomas Fenwick, silent melodrama |
| 1930 | Iona Calderay, radio dialogue · Remy Ashby, revue dance |
| 1940 | Cora Bellhaven, radio mystery · Rafe Elwood, stock theatre |
| 1950 | Elsie Mirrenfield, live television comedy · Dario Kell, location stunts |
| 1960 | Alma Terrell, workshop acting · Nico Cairn, small-gauge film |
| 1970 | Mina Ossory, ensemble improvisation · Ellis Ravencourt, location drama |
| 1980 | Vera Pennywell, practical effects · Tobin Quade, video sketch comedy |
| 1990 | Nessa Corven, independent drama · Gideon Valeux, ensemble voice acting |
| 2000 | Ari Davenby, performance capture · Luca Senley, digital shorts |
| 2010 | Juno Elver, web sketch comedy · Marek Winterby, interactive drama |

## Playing a class

The regular arrivals notice opens the same comparison board that lists other free agents. The prospect’s origin and biography describe their prior craft. Scouting shows current skills and estimated potential alongside the usual contract terms. The game’s 52-week campaign calendar sets the arrival date. Everyone enters at age 18–24, with zero paid screen credits and 0–5 Star Power. Previous experience favours two starting acting skills. The campaign seed separately determines initial ability, skill ceilings, scouting variation and starting fame. Real assignments and released pictures determine subsequent development and credits. Names and identities recur across campaigns, so the same performer can be compared across different histories. [Campaign calendar](../../src/core/calendar.ts) · [Roster and generation](../../src/core/historicalProspects.ts) · [Scouting reports](../../src/core/scouting.ts)

Individual crossover creation and the ordinary annual intake continue. Hiring a historical prospect is optional. After the 2010 pair, the ordinary population and prospect systems continue to supply actors, writers and directors. Existing saves keep their people, contracts, previous classes and exact recorded arrivals. A studio opened past a class gets its next scheduled class in the future. Reopening a completed class never mints a duplicate.

In the 1920 playthrough, Nell’s comic timing was 61 and her emotional range was 44. Tomas had 44 comic timing and 65 emotional range. Both had 5 Star Power. Open **New prospects**, filter to Actors and choose the two skills you want from the column menus. Review terms to see the biography and the total cost of employment. Nell asked $2,115 a week and a $19,796 signing bonus. In My Studio you can follow her development and credits after she signs. [Mac comparison](historical-prospect-comparison-mac.png) · [Chrome comparison](historical-prospect-comparison-chrome.png)

## Checks

An ordinary 1920 studio signed Tomas Fenwick and Nell Aldermere to 52-week contracts. *The Wandering Ballroom* released in week 8 with Tomas as lead and Nell in support. Both have permanent individual credits. The signed Mac displayed the release as 1920, Week 9, corresponding to stored tick 8. Both individual profiles and the film record reopened. [Mac film credits](historical-prospect-released-film-mac.png) Independently, an existing week-51 studio reopened and received Bette Everhart’s submission in week 53 after her arrival in week 52, still a newcomer without a screen credit. A funded historical career also advanced from 2040 to 2120 using ordinary weekly ticks, received its next four ordinary newcomers and retained its original people. [Intake, signing and historical-save regression](../../tests/historical-prospects.test.ts)

The headless career comparison runs twenty seeds through all 5,200 weeks from 1920 to 2020. It uses the same additional $4 billion opening research budget in each studio to sustain the full experiment. The studio signs each pair, selects the lead by the scouted genre fit of the scheduled picture and offers the other performer the supporting role. Studio contracts, availability, production, release, development and resulting Star Power go through the game. The result for each person contains released credits, first and last credited acting OVR and the highest recorded Star Power following a release. “Leader” means the performer with the highest observed post-release Star Power in that run.

From the repository root, run `node_modules/.bin/vite-node --script scripts/benchmark-historical-prospects.ts` to print one JSON record per seed. Append a seed index from 0 to 19 to reproduce one history. [Century benchmark](../../scripts/benchmark-historical-prospects.ts)


## Twenty simulated centuries

Twenty distinct seeds completed all 104,000 weekly advances. The studios released 4,800 pictures in total. The historical performers accumulated 12,796 individual screen credits across player and rival studios. Seven different actors led their own histories. Seven histories had a performer reach 70 Star Power and four reached 90. The highest peaks by seed ranged from 36.9 to 98.5. A seed identifies the final two digits of `historical-century-00` through `historical-century-19`.

| Seed | Highest credited Star Power | Peak | Released credits |
| --- | --- | ---: | ---: |
| 00 | Tomas Fenwick | 36.9 | 24 |
| 01 | Tomas Fenwick | 50.8 | 24 |
| 02 | Alma Terrell | 97.9 | 292 |
| 03 | Cora Bellhaven | 98.5 | 294 |
| 04 | Tomas Fenwick | 47.1 | 24 |
| 05 | Nell Aldermere | 56.5 | 24 |
| 06 | Nell Aldermere | 43.5 | 24 |
| 07 | Mina Ossory | 88.7 | 124 |
| 08 | Tomas Fenwick | 94.1 | 119 |
| 09 | Nell Aldermere | 52.1 | 24 |
| 10 | Tomas Fenwick | 46.5 | 24 |
| 11 | Nell Aldermere | 51.5 | 27 |
| 12 | Nell Aldermere | 64.3 | 33 |
| 13 | Alma Terrell | 76.4 | 88 |
| 14 | Rafe Elwood | 91.3 | 137 |
| 15 | Tomas Fenwick | 47.2 | 24 |
| 16 | Tobin Quade | 55.7 | 35 |
| 17 | Nell Aldermere | 70.2 | 39 |
| 18 | Tomas Fenwick | 62.5 | 24 |
| 19 | Tomas Fenwick | 54.8 | 24 |

The [twenty campaign records](historical-prospect-results.jsonl) include every prospect’s credited performances, acting rating and peak Star Power for each seed.
