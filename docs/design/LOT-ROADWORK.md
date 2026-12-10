# Player-built roads and footpaths

L03 implements the editable road and path network specified in P09-REQ-034. A studio can reroute its entrance, give a previously inaccessible site vehicle frontage and show how staff reach a physical worksite after the change. The founding gate stays at its surveyed location. [Owner rollout, L01–L03](OWNER-ROLLOUT.md) · [Property and people requirements](../operations/P08-P10-DEFERRED-NOT-DROPPED-REGISTER.md)

## Placing a segment

Open **Build paths and roads** from the browser lot or **Build → Paths and roads** on Mac. Choose Road, Footpath or Clear, click a start cell, then click an end cell in the same row or column. Clicking the same cell twice selects a single cell. Review the highlighted cells, charge, remaining cash and any changes in staff access. Confirm to pay and change the surface. A bend takes two straight segments. Build the replacement connection before removing the old one.

| Surface | Current price per changed cell | Access |
| --- | ---: | --- |
| Road | $1,000 | Workers and vehicles |
| Footpath | $250 | Workers |
| Clear | $100 | Removes either surface |

These are initial tuning values. Each action charges once for the cells that change. Replacing a road with a path costs the current path rate. A running facility retains its operating costs.

## Land and access

The studio may change circulation inside its original perimeter or on an independently purchased tract and its access strip. The expanded survey rectangle can contain land the studio does not own. Buildings, work in progress, protected terrain and reserved construction plots block surface changes. Neighboring tracts retain the road approaches they had when the owner started editing. Older custom lots retain their own bounds.

Roads join the fixed gate using orthogonally adjacent road cells. Staff can use roads and footpaths. They may cross the destination's own accessible parcel to reach the building entrance area. A road-dependent facility needs a vehicle-served parcel. A proposed cut shows which workplace would lose access, and an isolated remnant requires a detour. Some historical endowed studios start with a gap between the entrance boulevard and a production avenue. The player can reconnect them. Existing work schedules, wages and production durations continue to follow their own rules.

## Repeatable acceptance

On a funded bare lot, first review clearing (21,22) through (23,22). Build the road from (20,21) to (20,23), then clear the old segment and add a footpath from (19,23) to (15,23). Reopen the campaign and inspect Administration’s walk. The studio pays $4,550 and retains a single receipt for each of its three edits.

In the historical endowed campaign, connect (10,21) to (14,21). A footpath at (21,6) opens pedestrian access to Stage A. Upgrade that cell to road, build a laboratory on the North Back Lot, reopen the studio and buy East Yard. Verify the new facility, paid roadwork, original gate and parcel receipts. [Core campaigns and save checks](../../tests/lot-roadwork.test.ts)

In Chrome, the $2,000 connection added a 27-step walk from the gate to Administration. On reopening, the survey still showed that route. [Roadwork review](lot-road-review-chrome.png) · [Staff route after reload](lot-staff-route-chrome.png)

The week-54 Mac studio paid $2,000 to connect the gate, gained a 27-step route to Administration, and declined a cut that would disconnect it. After restarting, it paid $1,000 for a connection serving Stage A in 29 steps, $500 for a two-cell footpath and $240,000 for East Yard. Another fresh launch retained $15,044,916, three roadwork receipts, one land purchase and Sylvia Petrov’s 52-week employment. In Chrome the same Administration route survived a reload. Look in the Build panel for an individual worksite’s route length. The background crowd follows its authored routes. [Stage A quote on Mac](lot-roadwork-quote-mac.png) · [Reopened Administration route](lot-admin-route-mac.png)

## Following a named employee

Open **Build paths and roads** and choose **Follow an employee**. On Mac open **Build → Paths and roads** and choose the employee by name. The route starts at their saved cell and ends at the entrance of their actual assignment. Select **Take one step** to move one cell or **Walk to work** to take the whole route. Advancing the week also completes a connected walk. Reduced motion puts the person directly at the recorded endpoint. Walking costs nothing. Their employment, wages and construction or production schedule follow the usual rules.

Builders appear while assigned to construction. Researchers need an active laboratory seat, writers need a commission, trainees need a booked class, and a shooting company needs a reserved stage. If an employee has no route, inspect the underlying road or footpath before spending money. Select an unfinished building or its parcel to reassign a Builder.

Ramon Pemberton started at the gate at (9,23) with $18,848,427 remaining after the studio bought East Yard, hired him and placed its Research Laboratory. In Chrome a $2,000 connection opened a 34-step route. He took one step, reopened at (10,23) and walked the remaining 33 steps to (28,8). The visible lot sprite followed the turn on the production avenue. [Saved route to the lab](employee-laboratory-route-chrome.png) · [Browser playthrough](../../ui/e2e/employee-commute.spec.ts) · [Rendered employee check](../../ui/e2e/employee-commute-world.spec.ts)

With a second building under construction, returning Ramon to set repairs and then assigning him to the Development & Casting Annex on West Lawn changed his destination. From (10,23) he had 29 steps to (2,8). In Chrome he arrived on the next weekly advance. On the signed Mac the player confirmed his walk, saved the campaign and reopened him at the Annex with $18,066,427. [Reassignment on Chrome](employee-reassigned-chrome.png) · [Reopened employee on Mac](employee-arrival-mac.png) · [Simulation and persistence tests](../../tests/staff-commutes.test.ts)
