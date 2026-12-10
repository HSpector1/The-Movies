# Becoming a Star

The industry calls a person a **Star** when their Star Power goes above 70 on the 0–100 scale. At exactly 70, the person is still on the threshold. A small gain counts immediately. The comparison board displays **70+** when rounding would hide the crossing. The title follows current commercial drawing power. Comedy, Drama, role skills, Looks, potential and work ethic keep their own ratings.

## Compare people on one screen

In **Free Agents** or **My Studio**, tick the box beside each person you want to compare. You can pick someone, change your search or job filter, and pick someone else. Choose **Compare selected** to put them together. Sort by Age, Star Power, a scouting column or pay. **Back to filtered list** restores the search. **Stars only** finds everyone in the current list who holds the title.

Free Agents compares weekly asks and signing bonuses for a common one-year term. Open a candidate’s terms to see the other commitments. My Studio shows signed pay, assignment, contract time and recorded development. For a pair of 18-year-old actors, choose Actor, enter 18 as the maximum age, and leave Comedy and Drama as the two scouting columns. You can switch a column to a particular skill such as Comic timing.

In a Chrome studio, Arden Hale arrived from the stage with 70 Star Power. Nora Finch arrived from music with 85. Only Nora qualified for the title. The studio signed both for 52 weeks. Arden received $218,507 up front and Nora received $258,685. The studio reopened both contracts and compared their signed salaries. [Before signing](star-free-agents-chrome.png) · [After signing](star-employees-chrome.png)

## See the film that made someone a Star

When a film first takes a contracted performer across the line, a notice appears on the lot for four campaign weeks. On Mac it appears at the top of the **Employees** panel. Clicking the performer and film opens that person’s full profile, and Back takes you to the lot. [Inez Mercer’s clickable Mac notice](star-breakthrough-lot-mac.png) Open it to see the person, the film and the release date. Their career keeps that first milestone through later changes in reputation or employer. Someone who arrives famous through the crossover creator has the title immediately. Their profile can show a dated film breakthrough when a recorded performance actually took them across the threshold.

Inez Mercer entered with 70 Star Power and signed for $1,236,920 a year plus a $222,646 bonus. She played the lead in *The Crimson Archipelago*. Its release lifted her Star Power to 70.2969. Her profile shows the film and the tenth week of 1920. [Inez’s profile after reopening Chrome](star-earned-film-chrome.png) · [Dated career after restarting the signed Mac player](star-earned-film-mac.png) · [Playable release regression](../../tests/bridge-star-recognition.test.ts) · [Threshold and career history](../../tests/star-recognition.test.ts)

### How common is a Star on the opening market?

In 100 seeded studios with the same founding roster size, **160 of 2,500 available actors (6.4%)** held the title. Thirteen of those studios opened without a Star on the free-agent board. The largest opening market had four Stars among 25 available actors. These counts describe the starting market. Hiring, crossover arrivals and released films change who qualifies as the studio ages. Run `npx --no-install vite-node scripts/check-opening-stars.ts` to repeat the sample. [Sample and founding rules](../../scripts/check-opening-stars.ts)

### An extra’s 45-credit career

Alma Nakamura was 18 and had 3 Star Power when the studio booked her for a $250 background call on *Song of the Meridian*. The studio moved her into supporting and leading roles, renewed her, and hired a new writer and craft lead for its later slate. Her 44th acting credit left her at 69.9700 Star Power. Her 45th, playing the lead in *Return to Regiment*, took her to **70.1030** at age 28. Her acting rating was 72. She was earning $951,361 a year and asked $1,178,278 for her next one-year deal. The studio had $563,444 left. Reopening her studio in Chrome showed the original background credit, her Star breakthrough, and her signed $18,295 weekly salary with six weeks left. [Alma’s reopened career](star-alma-career-chrome.png)

Run `npm run proof:background-career` to play through the two studio slates that started with Alma’s first 15 films. To open the Star campaign yourself, run `ALMA_STAR_SAVE_PATH=alma-star.save.json npm run proof:background-career`, then import that save in the browser. [Reproducible studio decisions, credits and salaries](../../scripts/prove-background-career.ts)

Run `npx --no-install vite-node scripts/prove-star-breakthrough.ts` to replay Inez’s release.

In the signed Mac player, the studio also selected Nell Aldermere and Tomas Fenwick from separate searches. Signing Nell removed her from the Free Agents comparison. My Studio showed the $41,912 cost to release her. Cancelling preserved the treasury. Confirming charged it once and removed her from the employee comparison.

Earlier saves use the film career records they already contain. A film credit with no recorded before-and-after reputation can still appear in a filmography. Only a recorded crossing supplies the name and date of a breakthrough. The rollout tracks contractual perks and industry honours separately. [Expansion plan](OWNER-ROLLOUT.md)

## Recorded peak Star Power

Open a profile from **My Studio**, **Free Agents** or the **Talent Hub** to see the highest Star Power observed in the campaign. A dated film record shows the title, release week and whether the reading came before or after release. The profile also shows the current rating when it has fallen. The first Star breakthrough keeps its own film and date even when a later performance sets a higher mark.

Writer Olive Hart earned $488,850 a year with another studio. Her Star Power reached **47.41** on *The Restless Estuary* in week 36 of 1921. After *The Golden Prizefighter* and *Portrait of a Automaton*, she was at **47.33**. In another career, Cecil Arden first crossed 70 on *Return to Boulevard* and reached **75.73** more than two years later on *The Wild Cascade*. [Olive’s reopened Chrome profile](olive-peak-star-power-chrome.png) · [Olive’s Mac profile after the decline](olive-career-peak-mac.png) · [Cecil’s first breakthrough and later peak](cecil-peak-star-power-chrome.png) · [Inez’s paid lead and first breakthrough](inez-peak-star-power-chrome.png)

On Mac, open **My Studio**, select the person and open their full profile. The **Commercial** section shows the recorded high and source film. The Mac profile shows the 24 most recent credit changes. The recorded high draws on every film in the saved career.

Rowan Vail arrived from professional wrestling with 100 Star Power. The studio signed him for $1,726,050 per year and a $310,689 bonus, renewed him and released 25 films with him in the lead. The first film, *The Iron Insurgent*, recorded 100 in week 6303. At week 6523 the most recent 24 credits began with *The Last Wilderness*, but the profile still named *The Iron Insurgent* as the earliest film to record his high. To play that studio, decompress the save and import the JSON from the browser’s save menu. [Rowan’s Mac profile](rowan-career-peak-mac.png) · [Rowan’s Chrome profile](rowan-career-peak-chrome.png) · [Week-6523 studio save](../../tests/fixtures/bridge/recorded-star-power/rowan-25.save.json.gz) · [25 paid releases](../../tests/fixtures/bridge/recorded-star-power/rowan-25-receipt.json)

A previous campaign can contain a film credit without a Star Power reading. A retiree whose only surviving rating is 25.00 sees that value and **Recorded peak unknown**. The game keeps earlier credits without assigning them a reputation change. [Archived Stars plan, §35](https://github.com/HSpector1/The-Movies/blob/6a5d41ec233152ecbe8cc3bfc960c31514b6cded/docs/design/CODEX-STARS-CAREERS-STAFF-PACKAGE-10.md#L1091-L1114) · [Retired actor’s three credits on Mac](retired-career-peak-mac.png) · [Played film and retirement cases](../../tests/recorded-star-power.test.ts)

## A private trailer in a contract offer

From **Build**, place a Star Dressing Trailer on two by two road-served cells. Its price is **$250,000**, with four construction weeks and **$1,200 per operating week**. The operating charge starts when the trailer opens and continues while it stands empty. Each finished trailer has a distinct number and room for one contract. The Craft Services Annex continues to serve the crew through its existing freelancer terms. [Placement review on the West Lawn](star-trailer-build-chrome.png)

When a Star’s contract enters its ordinary decision window, open **My Studio → Review** for an employee or **Talent Hub → Profile → Review contract proposals** for someone employed elsewhere. Choose a term, compensation and any work commitment, then select a numbered trailer. Submitting the offer holds that trailer for the proposed weeks. Another person can receive the same trailer for a nonoverlapping term. Withdrawing, dropping the benefit or losing the offer releases its hold. A winning contract has exclusive use up to its end date, and an early release frees the slot immediately. Build shows the named holder if the studio tries to move or demolish committed accommodation.

Among eligible offers, the Star considers the trailer when the offers tie on every personal priority ahead of staying with the current employer. A better compensation or work band ranked earlier still decides the comparison. The studio pays the ordinary salary and signing bonus on the underlying contract. The benefit adds no signing fee. Rival compensation, promised work and private accommodation stay confidential. The ordinary instant signing and fixed final retirement extension have their existing terms. [Original Stars package, §33](https://github.com/HSpector1/The-Movies/blob/6a5d41ec233152ecbe8cc3bfc960c31514b6cded/docs/design/CODEX-STARS-CAREERS-STAFF-PACKAGE-10.md#L1057-L1071)

At week 415, Silver Current Pictures offered to keep Dana North for four years. With matching pay and duration, Dana stayed there in the simulation. In the second run, the player's studio offered its trailer and won the same decision. Chrome reopened the awarded four-year contract at $1,168,708 per year and a $210,367 signing bonus. Releasing Dana returned trailer #1 to the studio. [Dana’s competing offers](star-trailer-offers-chrome.png) · [Dana’s signed accommodation](star-trailer-signed-chrome.png)


In the Mac game, open **Industry → Studio Charts**, select a studio, choose a member of its roster and open their full Profile. In **Contract negotiations**, the studio offers a percentage of the performer’s ask. At week 415, 100% of Dana’s ask estimated $1,171,256 a year and $210,826 on signing. Both dollar amounts are recalculated in the decision week. The winning offer paid $1,168,708 a year and one $210,367 signing bonus. Dana’s saved Profile showed the signed amount beside exclusive use of trailer #1 through week 623. Selecting the trailer on the lot showed her name and the $1,200 weekly operating cost. The other studio kept her when the player offered the same percentage and duration without the trailer. [Choose the benefit on Mac](star-contract-choice-mac.png) · [Reopened signed pay and accommodation](star-contract-signed-mac.png)
