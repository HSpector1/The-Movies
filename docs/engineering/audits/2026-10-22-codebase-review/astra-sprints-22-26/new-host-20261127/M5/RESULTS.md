# M5 native Television

In supervised macOS play, the studio commissioned *The Long Night*, produced its first unit and cancelled the season after reviewing the refund and charge. A separate P18 campaign settled an existing television liability. Both outcomes survived saving and reloading with the same full campaign digest as the independently replayed engine. The original week-428 campaign exposes a separate commission-choice limitation described below.

## What happened in the player

| Player action | Observed result |
| --- | --- |
| Administration → Open Industry | A physical click reached Industry at 100%, 150% and 200% text. At 200%, OCR grouped the adjacent heading and button. The player clicked the visible Industry button directly. All visits retained the campaign digest. [100%](screens/nav-card-100.jpg) · [150%](screens/nav-lot-150.jpg) · [200%](screens/nav-card-200.jpg) · [Desk reached at 200%](screens/nav-opened-200.jpg) · [Journal](navigation-journey.json) |
| Television → Commission a season | Using the Laboratory campaign, the player selected *The Fading Impresario*, the installed synchronized-sound chain and six named people. The engine refused a blank series title. Back preserved the draft. The lawful quote showed $6,363,940 required, a $600,000 fee and a $120,000 advance. A week change withdrew confirmation. [Form](screens/tv-commission-form.jpg) · [Refusal](screens/tv-blank-refusal.jpg) · [Review](screens/tv-valid-review.jpg) · [Stale review](screens/tv-stale-after-week.jpg) |
| Confirm commission → Advance one week | The player restored the opening, obtained fresh terms and confirmed once in week 440. The advance brought studio cash to $25,689,636. At week 441 the Television desk showed one of twelve units credited. The season, agreement, work and ledger matched the engine control. [Commission](tv-commissioned-readback.json) · [Progress](screens/tv-progress.jpg) · [Week-441 state](tv-progress-readback.json) |
| Review cancellation → Confirm | The review disclosed a $120,000 refund and a separate $120,000 charge. Back retained the live season. A week change cleared the stale confirmation. After restoring the week-441 save, the player reviewed the terms again and confirmed. One unit of work remained on record, no debt remained, and cash was $25,127,439. [Fresh terms](screens/tv-cancel-final-terms.jpg) · [Cancelled](screens/tv-cancelled.jpg) · [Named save](tv-cancel-reloaded-named-readback.json) · [Reload](tv-cancel-reloaded-readback.json) |
| Review settlement → Confirm | The separate payable campaign had $100,000 cash and $190,000 outstanding. Back and a week change left the settlement unposted. After restoration, a fresh confirmation paid $70,000 toward the outstanding refund and $30,000 toward the charge, leaving $0 cash and $90,000 owed. [Fresh terms](screens/pay-settlement-fresh.jpg) · [Settlement](screens/pay-settled.jpg) · [Named save](pay-settled-reloaded-named-readback.json) · [Reload](pay-settled-reloaded-readback.json) |

The players launched through the standard supervisor with isolated copies of the input campaigns. The journals bind screenshots, OCR, campaign state and mouse/keyboard input to their original hashes. Each supervisor exited normally and its canonical source and index hashes matched at postflight. [Stale-review controls](STALE-REVIEWS.json) · [Commission and cancellation journal](television-journey.json) · [Settlement journal](payable-journey.json) · [Commission and cancellation Bridge actions](television-bridge-actions.txt) · [Settlement Bridge actions](payable-bridge-actions.txt)

## Qualification

Unity `b2b39a7a17bcaf56d03a262d43cd3a6dcb0b7aa1` and engine `18c3e8cfe11d0e294bef5e64aff362907ec2c627` passed 539/539 focused EditMode, 159/159 affected displayed-intent PlayMode and 2,219/2,219 full EditMode cases, including the F12 generated-fixture sentinel. All three test runs recorded zero skips. The isolated PlayMode project captured the known QualitySettings change. The canonical Unity project passed its postflight. The CF09 pair seal, native macOS build and one independent read-only review passed. PR #20 remained open and draft. [Gates](GATES.json) · [CF09 pair seal](PAIR-VERIFICATION.json) · [Review](REVIEW.md)

## Source and inputs

The native client uses the existing Industry Television query, Bridge protocol 4 and projection 71. The engine calculates eligibility, prices, schedule, milestone fees, cancellation terms and settlement. A commission binds its displayed terms to the complete draft, session, state revision, digest and week. The native cancel and settle buttons require both the season-row offer and the current snapshot’s matching confirmation-required intent.

| Unity commit | Change |
| --- | --- |
| `a76afbf4` | Kept the enlarged Administration heading below the painted next-step band. |
| `6129efd0` | Added the Television quote driver, authority checks and the original P18 wire fixture. |
| `1ef11a47` | Added the Television workspace, season and agreement rows, commission draft and confirmed actions. The initial integrated candidate passed 536 focused tests. |
| `b2b39a7a` | Followed every Rights offer page under the same authority so a property from an older licence can appear. Three regression cases cover success, a stale digest and a later-page failure. |

The original Sprint 13 route starts at week 428 with $30 million. Its independently replayed fixture was produced by engine `18c3e8cf` and has SHA-256 `f8cb13259fb5cdd35614a884262725aa0e311641f43bd47553327f3a98af01a9`. The payable profile reproduces the historical P18 cash setup used to exercise refund-first settlement. The separately labeled Laboratory campaign starts from the exact original save, pays $900,000 through a lawful placement, then advances twelve normal weeks. The same property, sound chain and six people qualified at week 440. Its captured fixture SHA-256 is `82e638118b3354a39c6df355697cf9190ff83cdd02c39f6c0f06c6b1cb28565e`. [Original bindings](FIXTURE-PROVENANCE.json) · [Laboratory provenance](LABORATORY-PROVENANCE.json) · [Control identities](CONTROL-IDENTITIES.json)

## Player-facing limits

In the original week-428 campaign the studio has operational sound and no Laboratory. The current Bridge exposes the owned installation in a Laboratory equipment query, which requires an existing Laboratory. The Television page omits the browser’s authoritative commission-choice catalog. The native form explains when it cannot identify a sound chain. Players in that state cannot select it from this version of the Television desk. The engine can accept the commission when given the correct draft.

The prepared journeys cover the first credited unit, voluntary cancellation and a partial settlement. They do not assess natural campaign progression through broadcast delivery or an Owner play session.

The supervised player opened the original Television form and found no selectable sound chain. Back returned to the season list with the opening digest intact. [Original campaign form](screens/orig-missing-chain.jpg) · [Opening form readback](orig-missing-chain-readback.json) · [Exit readback](orig-exit-readback.json) · [Journal](opening-journey.json)
