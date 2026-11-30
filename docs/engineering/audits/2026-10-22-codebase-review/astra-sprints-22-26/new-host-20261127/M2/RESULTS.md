# M2 native Rights desk

The native Rights desk runs against the pinned engine `18c3e8cfe11d0e294bef5e64aff362907ec2c627`. The published Unity consumer is `56ce805f9fc4c3b17f6ca4b5d7cd16cb2ed7b04f`. M1b qualified on the earlier Unity pair `be049435`, including a real named campaign reload and a verified CF09 v2 attestation. [M1b qualification](../M1b/RESULTS.md) · [M1b attestation](../M1b/CF09-ATTESTATION.json)

## Native verification

| Gate | Final result |
| --- | --- |
| Unfiltered EditMode | 2,006 passed, zero failed or skipped, including the F12 sentinel. |
| Displayed-intent PlayMode | 159 passed, zero failed or skipped. M1b's full PlayMode result was 227 passed with two historical IMGUI typing skips. |
| Consumer/engine pair | CF09 static pair verification passed with explicit published origin refs. [Seal](PAIR-SEAL.json) |
| Standalone build | The pinned 6000.3.22f1 Apple Silicon Editor rebuilt the macOS player through the existing admission. |
| Independent review | The reviewer accepted the final source pair. [Findings and fixes](REVIEW.md) |

The PlayMode injection ran in its own project copy. Its tracked quality-setting mutation was recorded there. The canonical project retained its original setting and index. The 24 unused character GLB import failures and CS8321 warning remain recorded.

## Implementation history

| Unity commit | Change |
| --- | --- |
| `739f5c00` | Captured the original seven authoritative Rights request/response pairs. |
| `104de51c` | Added validation, quote transport and displayed-authority checks. The three focused EditMode classes passed all 255 cases. |
| `75b1d1bf` | Added the native Rights tab, holdings, counterparties, projected offers and separate sale review. |
| `cb21e606` | Repaired two existing EditMode assumptions exposed by the additional quote family and Industry constructor. |
| `c7d2f2d2`, `940c2dce` | Bound confirmation to visible disclosure text, preserved the engine's accept label, cancelled covered reservations and invalidated reads on disable. Added rendered-control tests and the producer's incoming licence case. |
| `56ce805f` | Repaired a false “could not request the sale terms” error observed twice in the player during routine authority polls. |

## Producer and evidence

The unchanged engine produced the Week 428 campaign through its existing P18 season-world builder. Revision 2 captures eight quote exchanges and three correlated Industry pages. A generated, isolated campaign library supplied the actual player profiles. The provenance records the source commits, generation command, test-world setup and output hashes. [Original provenance](FIXTURE-PROVENANCE.json) · [Expanded provenance](FIXTURE-PROVENANCE-R2.json) · [Reproduction and independent season readback](fixture-producer/README.md)

Raw XML, full-window captures, input receipts, the three supervisor logs and byte-exact persisted campaign snapshots remain under `~/Studio-M1a/evidence`. [Gate hashes, screenshots and persisted action identities](NATIVE-RESULTS.json) · [Bridge action log](BRIDGE-ACTIONS.txt) · [Observed season and settlement](ACTUAL-SEASON.json)

## What happened in the player

The supervisor launched the rebuilt game with an isolated eight-slot campaign library. All transactions below used the player's normal Industry tab, mouse, keyboard, campaign menu and time controls. Switching slots isolated the outcomes. The screenshots show the actual native window. The Bridge log and persisted journals identify the commands each gesture sent.

| Player action | Result |
| --- | --- |
| Offered *The Fading Impresario* at its $0 valuation, reviewed the season terms, confirmed, then advanced two weeks | Rose Lantern Films accepted in week 429. In week 430 the studio had lost the title. The production engine's read of the persisted *The Long Night* season matched the preview, including cancellation for loss of rights, one credited unit, $0 earned, $120,000 refunded, a $120,000 cancellation charge paid and $0 outstanding. [Sale preview](screens/willing-quote.jpg) |
| Offered the same title for $1 | The desk displayed the $0 limit and predicted rejection. Confirm remained available. The offer went from open in week 428 to rejected in week 429. There was no transaction. [Unwilling buyer](screens/unwilling-quote.jpg) |
| Asked for a second open offer on the same terms | The desk showed the engine's duplicate refusal and offered no confirmation. The selectable buyers come from the engine. The separate unknown-studio refusal was exercised by the generated wire and native EditMode cases. [Refusal](screens/duplicate-quote.jpg) |
| Advanced a week with a lawful sale review open | The desk removed Confirm and asked for new terms. The week-429 checkpoint contained only the week advance and zero offers. A fresh quote restored Confirm at the new week. [Stale review](screens/stale-obsolete.jpg) · [Fresh review](screens/stale-requoted.jpg) |
| Accepted a rival's incoming title sale, licence proposal and title purchase in separate slots | The first purchase and licence gestures each left the campaign at revision 0. The second gestures produced a $100,000 title purchase paid by the player and a $1 R3 licence fee received by the player. The incoming title purchase used the separate quoted player-sale disclosure before acceptance. [Purchase](screens/purchase-review.jpg) · [Licence grant](screens/licence-review.jpg) · [Incoming sale review](screens/accept-review.jpg) |
| Withdrew an outstanding sale and rejected an incoming title offer | Each required one click. The persisted offer reached withdrawn or rejected respectively, with no payment or transfer. [Withdrawal](screens/withdraw-completed.jpg) · [Rejection](screens/reject-completed.jpg) |

The season readback used the existing engine Television projection on the actual persisted campaign. The season's detailed settlement was verified there. The native Rights desk showed the prior disclosure and subsequent sale status. Player-originated buy or licence proposals, Estates and the native Television desk belong outside this milestone. PR #20 remains open in draft.

The Owner’s follow-on playtest produced a separately tested form improvement at Unity `486d8b56`. [25 native iterations and final results](playtest-25/RESULTS.md)
