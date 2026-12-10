# Making two pictures at once

Open a ready screenplay in the Writers’ Room or the Mac Casting Office. Review the cast, director, crew, production budget and marketing before greenlighting. Open a second ready screenplay and inspect the first film’s lead. The casting desk names the competing film. The estimated return week depends on the production schedule. A film held for release has no fixed return week until you authorize release. You can wait for the performer or book an available actor for the second picture. A writer becomes available once their writing assignment ends and retains the screen credit.

A television booking also occupies a real seat. In the film picker an actor, director or craft lead stays booked until delivery or cancellation. The writer becomes available when the show’s scripts finish. [Casting availability](../../src/core/castingPackageReadModel.ts) · [Browser regression](../../ui/src/screens/assembly-legality.test.tsx)

## A 2041 studio

A studio with $230.87 million in earned capital and two staffed teams opened *The Iron Insurgent* and *The Wayward Cartel* in the same week. The first cast Carole Ravel. In the second film’s picker Carole was busy on *The Iron Insurgent*, with an estimated return in week 6303. The studio booked Vera Fenwick instead. The original 2041 save contains no active productions and no extra cash for this exercise. [Mac casting desk](two-pictures-carole-conflict-mac.png) · [Playable browser regression and starting save](../../ui/e2e/overlapping-pictures.spec.ts)

| Signed Mac picture | Lead | Director and shooting stage | Paid production and marketing | Released |
| --- | --- | --- | ---: | --- |
| The Iron Insurgent | Carole Ravel | Ingrid Cabral, Soundstage 7 | $4,960,884 | Week 6303 |
| The Wayward Cartel | Vera Fenwick | Clark Ashcombe, Soundstage 12 | $4,341,355 | Week 6303 |

In week 6299 the studio called each director to their assigned stage and scheduled each take. At release it authorized each film separately. The saved week-6304 studio had $221,797,691.31. A fresh Mac process reopened each actor’s career with a different named lead credit. Chrome reopened both released titles and each separate film chronicle, with Carole and Vera in their signed roles. Each client used its own reviewed production budgets. [Mac second shooting call](two-pictures-stage-12-mac.png) · [Carole’s credit](two-pictures-carole-credit-mac.png) · [Vera’s credit](two-pictures-vera-credit-mac.png) · [Chrome releases](two-pictures-released-chrome.png)

The lot showed both crews at work. In Chrome, selecting each shooting group opened the matching director, stage and shoot controls. A separate studio started two films with a third queued. One press ran at least twelve weeks, opened the scenery shop, admitted the waiting picture and paused automatically when cash went negative. On Mac, six uninterrupted weeks at the fastest speed took a median 5.08 seconds apiece. Pictures → Find also kept the active search usable when changing between full titles, fragments and a search with no matches. [Both shooting crews in Chrome](two-pictures-shoot-chrome.png) · [Queue and cash-pause regression](../../ui/e2e/c2a-m5-living-turn-v1.spec.ts)

## When both pictures need a background actor

The Production Board opens background casting when a film reaches shooting. A contracted actor with 20 Star Power or less can take one available day call. Each call costs $250 on top of regular payroll. Review the other picture’s casting list before booking. In the browser, a booked actor stays listed with the reason. On Mac, the Background casting desk offers the remaining eligible people.

In the 2041 studio above, Gary Vance was the only available background performer when both pictures reached shooting in week 6299. Casting him in *The Iron Insurgent* disabled his entry on *The Wayward Cartel*. The studio signed Loretta Cabral, a 24-year-old free agent, to a 52-week contract for the second film.

| Cost in the shoot week | Amount |
| --- | ---: |
| Gary’s background call on *The Iron Insurgent* | $250 |
| Loretta’s signing bonus | $52,164 |
| Loretta’s background call on *The Wayward Cartel* | $250 |
| Additional weekly payroll for Loretta’s $289,800 annual salary | $5,573 |

Each production scheduled its director and completed the take on its own soundstage. At release in week 6303 Gary retained a horror credit and Loretta retained a comedy credit. Both acting ratings held steady while each gained experience in the film’s genre. The same studio running both shoots without the extra hire paid $65,583 in weekly payroll. With Loretta on the roster it paid $71,156.

The Mac studio signed Loretta for two years instead. Its offer was $268,333 a year, with a $48,300 signing bonus. Weekly payroll rose to $70,743. Her shooting call also cost $250. After reopening the named studio, each actor’s Career showed the matching picture, the background role and the 2041 release date. [Loretta’s one-year contract in Chrome](two-extra-calls-contract-chrome.png) · [Loretta’s released film credit on Mac](two-extra-calls-credit-mac.png)

Run `npx --no-install vite-node scripts/prove-two-extra-calls.ts` from the repository root to repeat both branches from the archived playable campaign and verify the saved credits. [Reproducible playthrough](../../scripts/prove-two-extra-calls.ts)

## Shared set upkeep after the shoots

During concurrent filming, Stage 7 was occupied by *The Iron Insurgent* and Stage 12 by *The Wayward Cartel*. Eight releases over the campaign eventually left Stage 7 below shooting condition. In week 6358 the studio signed Builder Basil Beaumont and Cleaner Rita Fairbanks to 52-week contracts and compared their next shifts in My Studio. After one weekly advance and a restart, the paid crew’s work was visible on both sets. In week 6359, Stage 7 was at 32 and Stage 12 at 93. Stage 7 still needed another repair before filming could resume. [Mac employee comparison](support-two-paid-shifts-mac.png) Assigning Basil to the Development & Casting Annex instead left Stage 7 at 28 while Rita still cleaned Stage 12. [Trade assignments, payroll and the annual intake](STAFF-ROSTER.md#paid-set-upkeep-and-annual-hiring)
