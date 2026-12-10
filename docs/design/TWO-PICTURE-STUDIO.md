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
