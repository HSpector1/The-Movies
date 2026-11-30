# M3 native Estates — qualified

The native player bought *Portrait of a Meridian* from the Silver Current Pictures estate for **$9,528**. The closed estate, named save and reloaded campaign all matched the independent R04 control’s complete state digest. [Closed estate](screens/closed176.jpg) · [Independent review](REVIEW.md)

M3 shipped on Unity `7d8a2deb1597d47f161891ded06b75b0998dd19b` against engine `18c3e8cfe11d0e294bef5e64aff362907ec2c627`. Unity commit `9b8e036b` added the bid quote driver, authority checks and genuine R04 fixtures. Commit `7d8a2deb` added the native desk and its presentation tests. In the game, open **Administration → Open Industry → Estates**. The desk reads each lot’s subject, minimum, encumbrances and the player’s own bid from the Bridge. The public closing record supplies the buyer, price, disposition and claims. [Entry and scope](ENTRY.md)

## What happened in the native player

| Campaign point | Observed on screen and in the campaign |
| --- | --- |
| Week 163, estate opened | Unity applied 43 scene objects. Silver Current Pictures offered 20 lots. The first lot had a $9,528 minimum, no recorded encumbrances and a week-176 close. [Opening](screens/open163.jpg) |
| Week 163, refusal | The player entered $9,527. The Bridge returned `belowMinimumBid`. The desk explained the minimum and offered no confirmation. The campaign digest stayed at its opening value. [Refused review](screens/refused163.jpg) |
| Week 163, lawful review | At $9,528 the desk showed $17,555,000 spendable before sealing, $17,545,472 afterward and a $390,000 reserve. [Review](screens/lawful163.jpg) |
| Week 164, stale review | Advancing a week withdrew confirmation and returned the player to the list with “The studio changed. Review the current terms again.” The player’s bid list was empty. [Stale review](screens/stale164.jpg) |
| Week 164, bid sealed | The fresh quote showed $17,540,000 available before sealing and $17,530,472 afterward. Confirming once recorded `estate-bid-21` for $9,528. The lot stayed open, and the desk explained why a duplicate bid was unavailable. The desk displayed only the player’s sealed bid. [Fresh quote](screens/lawful164.jpg) · [Sealed bid](screens/sealed164.jpg) |
| Week 176, settlement | Your Studio won at $9,528. Transaction `rights-tx-27` settled the sale. The other 19 lots were archived. Six employment claims showed $0 paid and $1,963,676 unpaid. [Sale](screens/closed176.jpg) · [Claims](screens/claims176.jpg) |
| Week 176, save and reload | The player saved via **Save active campaign**, chose **Load selected** and resumed. The named save and fresh runtime session retained the closing digest `bf34f10591e4d64cf786c2fefea41e1cb7331f7cda5f8a2ec8e1e37da5a75790`. The player quit normally and postflight passed. [Settlement](ACTUAL-CLOSURE.json) · [Named save](RELOADED-CLOSURE.json) · [Window and working-state receipts](NATIVE-JOURNEY.json) |

The route used the supervised macOS player’s mouse and keyboard controls. After an initial Accessibility denial, input resumed in the original session. A requested pause occurred at week 164 before the bid. The native evidence includes the three quote exchanges, frozen player-bid states and the complete state comparison to the separately generated week-164 control. [Launch](NATIVE-LAUNCH.json) · [Bridge actions](BRIDGE-ACTIONS.txt) · [Bid and sale readback](BID-STATES.json)

## Qualification

| Check | Result |
| --- | --- |
| Wire-only EditMode at `9b8e036b` | 355 of 355 passed |
| Focused EditMode at `7d8a2deb` | 365 of 365 passed |
| Full EditMode | 2,083 of 2,083 passed, including the F12 generated-fixture sentinel |
| Affected displayed-intent PlayMode | 159 of 159 passed |
| Published-pair CF09 seal | PASS, protocol 4, projection 71 |
| macOS player | Built with Unity 6000.3.22f1 and launched by the production supervisor through `npm run play` |

The candidate added 75 Estates-specific EditMode cases. PlayMode exercised the shared displayed-intent suites. The clone recorded the known QualitySettings change during PlayMode. The canonical source freezes matched before and after every completed lane. The build reused the prior admission for 24 unused character GLB imports. [Gate receipts](GATES.json) · [CF09 pair verification](PAIR-VERIFICATION.json)

## R04 provenance

The original Save48 week-162 input matched SHA-256 `cd11f369558e09f1d65d8e848374ea028f4c5f666c168b5527e48c098cfdfb19`. The generator used the unchanged Sprint 27 `actualEstateClosure()` helper and engine `18c3e8cf`. The admitted generator command was `node "$run/producer/generate.mjs" "$engine" "$run/generated"` on Node 20.20.2 ARM64 with the host's pinned Save48 input. It produced three public Estates pages and six actual bid quote exchanges covering a lawful bid, an amount below the minimum, an unknown lot or estate, a duplicate bid and a closed estate. The Unity wire fixture SHA-256 is `800961cc7e0a5ae6b042853082f0be89d24c2fc33b384a8dd416edc25a55c3d7`. [Provenance and source hashes](FIXTURE-PROVENANCE.json) · [Producer](fixture-producer/generate.mjs)

## Limits

R04 produced a win and employment claims. Lost and disqualified bids, television refunds and television charges were checked in source only. The native session observed no rival sealed bid. PR #20 remained draft and unmerged. M4 was outside this milestone.
