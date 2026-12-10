# Becoming a Star

The industry calls a person a **Star** when their Star Power goes above 70 on the 0–100 scale. Exactly 70 still falls below the title. A small gain counts immediately. The comparison board displays **70+** when rounding would hide the crossing. The title follows current commercial drawing power. Comedy, Drama, role skills, Looks, potential and work ethic keep their own ratings.

## Compare people on one screen

In **Free Agents** or **My Studio**, tick the box beside each person you want to compare. You can pick someone, change your search or job filter, and pick someone else. Choose **Compare selected** to put them together. Sort by Age, Star Power, a scouting column or pay. **Back to filtered list** restores the search. **Stars only** finds everyone in the current list who holds the title.

Free Agents compares weekly asks and signing bonuses for a common one-year term. Open a candidate’s terms to see the other commitments. My Studio shows signed pay, assignment, contract time and recorded development. For a pair of 18-year-old actors, choose Actor, enter 18 as the maximum age, and leave Comedy and Drama as the two scouting columns. You can switch a column to a particular skill such as Comic timing.

In a Chrome studio, Arden Hale arrived from the stage with 70 Star Power. Nora Finch arrived from music with 85. Only Nora qualified for the title. The studio signed both for 52 weeks. Arden received $218,507 up front and Nora received $258,685. The studio reopened both contracts and compared their signed salaries. [Before signing](star-free-agents-chrome.png) · [After signing](star-employees-chrome.png)

## See the film that made someone a Star

When a film first takes a contracted performer across the line, a notice appears on the lot for four campaign weeks. Open it to see the person, the film and the release date. Their career keeps that first milestone through later changes in reputation or employer. Someone who arrives famous through the crossover creator has the title immediately. Their profile can show a dated film breakthrough when a recorded performance actually took them across the threshold.

Inez Mercer entered with 70 Star Power and signed for $1,236,920 a year plus a $222,646 bonus. She played the lead in *The Crimson Archipelago*. Its release lifted her Star Power to 70.2969. Her profile shows the film and the tenth week of 1920. [Inez’s profile after reopening Chrome](star-earned-film-chrome.png) · [Dated career after restarting the signed Mac player](star-earned-film-mac.png) · [Playable release regression](../../tests/bridge-star-recognition.test.ts) · [Threshold and career history](../../tests/star-recognition.test.ts)

### How common is a Star on the opening market?

In 100 seeded studios with the same founding roster size, **160 of 2,500 available actors (6.4%)** held the title. Thirteen of those studios opened without a Star on the free-agent board. The largest opening market had four Stars among 25 available actors. These counts describe the starting market. Hiring, crossover arrivals and released films change who qualifies as the studio ages. Run `npx --no-install vite-node scripts/check-opening-stars.ts` to repeat the sample. [Sample and founding rules](../../scripts/check-opening-stars.ts)

### An extra’s 45-credit career

Alma Nakamura was 18 and had 3 Star Power when the studio booked her for a $250 background call on *Song of the Meridian*. The studio moved her into supporting and leading roles, renewed her, and hired a new writer and craft lead for its later slate. Her 44th acting credit left her at 69.9700 Star Power. Her 45th, playing the lead in *Return to Regiment*, took her to **70.1030** at age 28. Her acting rating was 72. She was earning $951,361 a year and asked $1,178,278 for her next one-year deal. The studio had $563,444 left. Reopening her studio in Chrome showed the original background credit, her Star breakthrough, and her signed $18,295 weekly salary with six weeks left. [Alma’s reopened career](star-alma-career-chrome.png)

Run `npm run proof:background-career` to play through the two studio slates that started with Alma’s first 15 films. To open the Star campaign yourself, run `ALMA_STAR_SAVE_PATH=alma-star.save.json npm run proof:background-career`, then import that save in the browser. [Reproducible studio decisions, credits and salaries](../../scripts/prove-background-career.ts)

Run `npx --no-install vite-node scripts/prove-star-breakthrough.ts` to replay Inez’s release.

In the signed Mac player, the studio also selected Nell Aldermere and Tomas Fenwick from separate searches. Signing Nell removed her from the Free Agents comparison. My Studio showed the $41,912 cost to release her. Cancelling preserved the treasury. Confirming charged it once and removed her from the employee comparison.

Earlier saves use the film career records they already contain. A film credit with no recorded before-and-after reputation can still appear in a filmography. Only a recorded crossing supplies the name and date of a breakthrough. The rollout tracks contractual perks and industry honours separately. [Expansion plan](OWNER-ROLLOUT.md)
