# 25 native playtest iterations

I played 25 scenarios through the supervised macOS player using isolated campaign copies. The first 20 used the qualified Rights desk at `56ce805f`. The last five ran on the improved Unity build `486d8b5628174a3bd0184bec56e09bd6ea6cf1c3`. Every session used the pinned engine `18c3e8cfe11d0e294bef5e64aff362907ec2c627`. [Per-iteration capture names, window hashes, game digests and revisions](PLAYTEST-25.json)

The sale price had no visible input boundary. Its generic whole-dollar instruction left the player without a reason when a whole number exceeded the engine’s safe integer range. The revised form has a bordered field with a minimum 44-unit target, an explicit range error and a direct label when only one buyer is eligible. A corrected value clears the error and restores review. The range, engine-selected buyers and quote authority are unchanged. [Original price form](screens/price-before.jpg) · [Revised form with the out-of-range value](screens/price-after.jpg)

The final full EditMode run passed **2,008 of 2,008**. The displayed-intent PlayMode subset passed **159 of 159**. The static pair seal, macOS build, two final player launches and readback passed their existing preflight and postflight checks. Full M1b PlayMode evidence remains 227 passes and two historical skips. The form’s multiple-buyer test uses explicitly synthetic presentation data, since the native scenario projects one eligible buyer. A transient input-harness modifier was cleared before the form checks were repeated. [Gate receipts](GATES.json) · [Qualified M2 checkpoint](../RESULTS.md)

In the final run the player confirmed the sale at 200% text size, advanced two weeks and matched the complete cancellation and settlement prediction in the persisted campaign. The sale closed in week 429. In week 430 the $120,000 refund and $120,000 charge had both been paid, leaving $0 outstanding. Text size was restored to 100%. [Native sale review](screens/final-sale.jpg) · [Persisted season and transaction](ACTUAL-SEASON.json)

The separate Crown Gate campaign copy loaded the original Week 15 theatrical save. Film Result showed *City of Reverie*’s opening gross of $5.2M and audience score of 64/100. The picture advanced to its second week in theaters. The source campaign library kept SHA-256 `25f722e5325bc9ac2c32901e011a48f5ecc0fb0df18addf53c33d37c8ade8e25`. [Reloaded campaign](screens/crown-campaign.jpg)

| Iteration | Player action | Observed result |
| --- | --- | --- |
| 1 | Withdraw an outgoing offer | One click withdrew it. The journal recorded one command and no transfer. |
| 2 | Reject an incoming offer | One click rejected it. There was no transfer. |
| 3 | Clear the sale price and recover | An empty value withheld the quote. Entering zero restored a willing review. The empty input had no visible outline. |
| 4 | Enter invalid prices | Negative, fractional and above-limit values withheld the quote. The form gave the same generic instruction for an above-limit whole number. A $1 price restored review. |
| 5 | Back out of a priced sale review | The form retained the buyer and $1 price. Reopening the review returned the same buyer decision. |
| 6 | Choose the only eligible buyer | The popup offered only Rose Lantern Films and crowded the price label. Selecting it returned the correct quote. |
| 7 | Read a sale review at 150% | The buyer decision and commit action remained available. |
| 8 | Read the season outcome at 200% | The enlarged review showed the season and the confirm action after disclosure. |
| 9 | Cover and resume a priced review | The system menu covered the desk. Resume restored the same terms without a transaction. |
| 10 | Return from Movie Charts to Rights | The tabs reopened the chart and the studio’s holdings. |
| 11 | Switch from Industry Pulse to Studio Charts | The appropriate Industry views and rival listing appeared. |
| 12 | Inspect the rival studio | Opening Rose Lantern Films showed its studio page. Back returned to the chart. |
| 13 | Repeat an outstanding sale proposal | The desk showed the duplicate refusal with no commit action. |
| 14 | Advance time with a lawful review open | The old confirmation disappeared. The next review showed terms for week 429. |
| 15 | Submit an offer above the rival bid | The game accepted the $1 offer for submission. The rival rejected it at the next boundary. |
| 16 | Buy a rival’s film title | Review made no change. Confirm transferred $100,000 from the player for the title. |
| 17 | Grant the rival a licence | Review identified the licence grant. Confirm paid the player $1. |
| 18 | Accept a rival bid on the player’s title | The player reviewed the season disclosure before the incoming sale closed. |
| 19 | Save and reload an open sale | The named slot restored the same game digest and open offer. |
| 20 | Save and reload the settled sale | After two weeks, save and load restored the same digest and transferred title. |
| 21 | Reload the existing theatrical campaign | The isolated copy loaded Crown Gate M1b and City of Reverie in theaters. |
| 22 | Inspect the released picture in the native lot | The picture card opened Film Result for City of Reverie, with opening gross of $5.2M and an audience score of 64/100. |
| 23 | Advance the released-film campaign | The clock advanced to calendar week 16 and the picture entered the second week of its six-week theatrical run. |
| 24 | Correct an invalid price on the revised form | A visible price input and explicit range error allowed correction. The sole buyer appeared directly on the form. |
| 25 | Complete the sale through the revised form | The willing offer opened and closed. The stored season matched the prior disclosure after two weeks. |

The independent reviewer accepted the source and execution for `486d8b56`. They checked all 25 activities against 53 recorded frames, including the screenshot, OCR and state-receipt hashes, and verified the final test counts and saved season.
