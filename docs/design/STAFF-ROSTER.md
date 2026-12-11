# Studio roster and free agents

A studio head deciding between two hires needs to see who does the job, how well they do it, and what it will cost to put them on payroll. That comparison should fit on one screen and work with ordinary clicks or a keyboard.

## Hiring from the comparison board

**Opening a studio.** On the Mac, choose **Compare founding applicants** in the opening memo or **Compare applicants** on a gate applicant or Administration card. Search by name or genre, filter by overall or a scouted attribute, and click a column heading to sort. **Review offer** shows the exact applicant, term, signing bonus, weekly pay and remaining recruitment fund. **Sign** hires that person. Choose any job the founding team still needs, even before signing your first actor. Each job button shows how many applicants have an available offer. A fully staffed opening team can proceed to Administration or sign the optional reserve actor. In the browser, the founding board also has an **All jobs** tab and a choice of contract lengths.

**Running a studio.** Open **Free agents** from the lot. On the Mac you can also use **Find Talent** in the Casting Office. Choose **Actor**, set the maximum age to **18**, and compare the published acting attributes. Sort one skill high to low, then switch skills to see whether a different performer leads. Names, ratings, Looks, potential, work ethic, Star Power and pay stay on the board. A missing scouting grade stays unknown. Use **Hire** on the Mac or **Review terms** in the browser to choose a term and check the signing bonus before committing. The wider people directory also lists people who already work for another studio. Their profile explains their current employment.

[Opening-day hiring board with sortable ratings and contract asks](founding-hiring-comparison.png)

## Design references

| Game | Pattern to bring to the studio |
| --- | --- |
| Madden NFL 27 | Keep roster management and free agency close together. Show ratings while the player decides whom to sign. [Franchise overview](https://www.ea.com/games/madden-nfl/madden-nfl-27/news/madden-27-franchise-mode) |
| NHL 27 | Choose a candidate, inspect the terms, then submit the offer. Explain an affordability refusal where the decision takes place. [Connected Franchise guide](https://help.ea.com/en/articles/nhl/connected-franchise-mode-trades/) |
| NBA 2K27 | Give contract commitments their own review step. [MyNBA overview](https://newsroom-uk.2k.com/news/nbar-2k27-mynba-answers-the-community-with-a-back-to-basics-franchise-overhaul-and-modern-cba-rules) |
| MLB The Show player databases | Search across the roster, narrow by position and overall, then filter an individual attribute. [Play Now player ratings](https://www.showdd.io/play-now/players) |
| Out of the Park Baseball | Filter available personnel by occupation and see the asking price for that job. [Personnel contracts](https://manuals.ootpdevelopments.com/index.php?man=ootp24&page=personnel_contracts) |
| Football Manager | Use role-specific attributes to compare staff. [FM26 staff guide](https://www.footballmanager.com/the-dugout/delegating-success-football-manager-26) |

## Implementation plan

1. Put the entire eligible free-agent pool on one sortable screen. Keep the one-film freelancer rotation separate. Bring the studio roster and contract market together. Show one comparable row per person with name, job, age, scouted rating and pay. Keep a person's identity stable when changing the order.
2. Use a common contract term to compare asking prices. Let the player inspect a specific term, signing bonus and recurring pay before committing. Show signed terms on the roster. Keep one-film freelancer fees distinct from ongoing payroll.
3. Introduce cleaners and builders as named, seeded applicants. Route their hiring, renewal, release and wages through existing employment rules. Give each an ongoing set-care assignment and reserve film seats for the creative team.
4. Exercise the player journey on the M8 engine and its paired Unity client. Verify that browsing is free, a successful signature debits the quoted amount once, hired staff move to the roster, a week's payroll reflects their wages, and save/reload retains the hire.
5. Guarantee an intake each year independently of population vacancies. Give newcomers stable identities and varying abilities. Let players sign and cast them through the same career and payroll systems as other actors.
6. Put age, job rating, estimated potential, work ethic, star power and contract costs on the comparison board. Let the player compare perceived ability in the same two genres for every candidate. Use a separate Looks rating for on-camera casting. The original StarMaker treated looks as part of a star’s image. [The Movies manual](https://cdn.steamstatic.com/steam/apps/7900/manuals/manual_english.pdf#page=18)
7. Add a crossover creation form for a player-named performer. Apply the chosen professional background to their starting skills, let the player choose starting fame, and put them in the market to negotiate an ordinary contract.

A contracted newcomer can also take a named role in an owned screenplay. Add a character in Development, select an actor in Casting, and call the take in the reserved week. The film and performer show the completed credit at release. [Casting a named screenplay character](SCREENPLAY-CHARACTERS.md)

## Playtest question

Starting from your studio, can you find the cheapest available person for a particular job, understand the commitment, sign them and find them on your roster without dragging anyone across the lot? Can you distinguish two 18-year-old actors with similar overall ratings by their comedy and drama ability?

## Using the directory

In the native player, click **Free agents** on the Employees rail to open the full market directly. In the browser, click **Staff** on the lot and **Browse free agents**. Filter by job and compare the one-year weekly ask. Review a person's offers to see the other terms. Signing pays the bonus immediately and puts the person on weekly payroll.

Tick people in the directory and choose **Compare selected**. Your picks follow each person through sorting or a new search. **Stars only** shows the people whose Star Power is above 70. [Comparing free agents and employees, with screenshots](STAR-RECOGNITION.md) **My Studio → Training** lets you buy four weeks of coaching for a contracted adult actor, see their expected and observed skill change, or cancel the unused weeks. [Comparison and training controls on both clients](ADULT-ACTOR-TRAINING.md)

A newly founded studio gets two cleaners and two builders in its labor market. An older founded campaign adds those candidates on its next weekly advance. Cleaners maintain idle, shootable standing sets. Builders restore idle standing sets that are too damaged to shoot. Construction requirement P09-REQ-039 now uses those named people. On a managed lot, select an unfinished new building to assign one contracted Builder. Each assigned week finishes one extra ordinary week of construction. The confirmation shows paid capital, the existing wage, the earlier opening and its weekly operating cost. Returning a Builder to repairs, releasing their contract or demolishing the project ends future shifts and preserves completed work. Ratings affect the amount of upkeep each employee completes. Staff begin receiving wages under the ordinary contract and payroll rules.

### Paid set upkeep and annual hiring

In **My Studio**, compare the next shifts of two employees. Each paid Builder or Cleaner can work on one idle set per week. The assignment names the set and shows its projected condition after the shift. A set below 35 needs a Builder. From 35 through 99, it needs a Cleaner. Each worker takes the lowest-condition eligible set after earlier shifts have been allocated. A film using a set, a television production holding its stage, or a Builder assigned to construction can change that forecast. Standby employees keep their contracted wages. The annual labor intake restores up to two available applicants per trade when the market runs short.

In the studio’s week 6358, Basil Beaumont earned $1,326 a week and raised Stage 7 from 28 to 32. Rita Fairbanks earned $696 and raised Stage 12 from 91 to 93 in the same week. Both wages were included in the studio’s single $64,035 weekly payroll. At the next annual intake the market added Cleaner Myrna Sunderland and Builder Vivien Marchetti. Choose **This year’s prospects**, tick both names and click **Compare selected** to review their asking prices together. [Paid shifts on My Studio](support-two-paid-shifts-chrome.png) · [Annual applicants in Free Agents](support-annual-arrivals-chrome.png) · [Both employees on Mac](support-two-paid-shifts-mac.png) · [Two new applicants on the Mac board](support-annual-arrivals-mac.png)

The recurring class includes two 18-year-old background performers and young writers and directors. Established performers from professional wrestling, football, music or the stage also enter the market periodically. A player can introduce a named performer at any time after founding through the crossover form. The entered age and star power are campaign choices. Signing puts that person on payroll. Casting them in successful supporting or lead roles grows their filmography, skills and audience recognition.

Comic timing and emotional range describe individual acting skills. The Comedy and Drama ratings weight the scouted skills using the production model for each genre. A new actor can be talented at comedy before they have any comedy credits. Looks is a scouting attribute for actors. The role rating, genre scores, wages and audience recognition use their existing independent rules.

![Two 18-year-old free agents compared by weekly ask, drama, comedy, looks, potential and work ethic](staff-prospect-comparison.png)

In this campaign Alma Vasquez is the stronger drama prospect (67), while Gloria Merrick leads in comedy (69). Both are 18. Gloria asks $90 less per week and has a higher estimated ceiling. Alma has the higher current job rating and work ethic.

### Keeping selected people on one screen

Tick a person, change the search and tick another person. Choose **Compare selected** to keep both in view. On Mac, the heading shows how many people you selected. The two skill selectors and table headers still work, and the saved search returns when you choose **Back to filtered list**. In the 2043 class, Myrna Sunderland asked $861 a week plus an $8,055 bonus. Vivien Marchetti asked $1,157 a week plus a $10,831 bonus. Both 52-week offers fit on the same screen. My Studio uses the same controls for current pay, progress and upcoming work. [Free agents](staff-selected-arrivals-mac.png) · [Current employees](staff-selected-shifts-mac.png)

## Reading someone’s earliest career record

In **My Studio**, open the employee’s profile. In **Free Agents**, choose **Review terms** to read the candidate’s background alongside their contract. Barbara Salazar revised dialogue at rehearsals before bringing an original screenplay to the studio. Her opening register lists her as a writer, age 30 in the first week of 1920. A year later, Victor Thorne entered the same studio’s market as an 18-year-old background performer with experience making a live audience laugh. His starting Star Power was 1. [Barbara’s employee profile](career-register-writer-chrome.png) · [Victor’s free-agent terms](career-register-prospect-chrome.png)

On the signed Mac, **People → Vera Fenwick → Open profile** showed that Vera started in crowd scenes and entered the register at 18 in week 2 of 2040. [Vera’s career record](career-register-actor-mac.png)

The date and age come from the studio’s saved register. In an older research campaign, the first surviving age record for scientist Otto Salazar is 56 in the first week of 1925. That date is labeled as the beginning of the surviving record. Film and television credits keep their own production and delivery dates. [New studio, later intake and older save tests](../../ui/src/engine/recorded-career-background.test.ts)

## Following a career into retirement

Open a person's profile from **My Studio** or the **Talent Hub**, then expand **Career dates**. It shows the most recent birthday that the campaign can date, the profession's retirement rules and any public announcement. The announced week and the expected retirement boundary have different meanings. A performer can finish a commitment after that boundary. Older studios disclose when career recording began. An age at import alone supplies no earlier birthday.

From **Free Agents**, open **Career updates** for recent announcements, then **Find alumni** to look up someone after the news period ends. The record follows a performer who leaves acting and continues in another profession. On Mac, open **Roster → Find alumni**, enter part of a name and choose the person to open their full profile. Back returns to the same search. The list includes people who left the industry and people working in a new profession after leaving an earlier one. You can also visit someone from a credit in **Administration → Studio History → People** or Industry. Open **Career dates** for their profession history and **Commercial** for recorded Star Power. [Browser career and alumni route](../../ui/e2e/career-retirement.spec.ts) · [Mac alumni search after returning from the profile](find-alumni-mac.png)

A preserved three-film studio illustrates the decision. Its lead actor turned 70 and announced retirement in 1922, week 1. Before the existing contract expired in campaign week 208, the studio could propose one final 52-week term. The simulation regression accepted a proposal and extended the boundary to week 260. The Mac profile displays those terms; submitting a proposal from the Mac is tracked under P05. In the branch that let the existing term end, the actor retired from acting at 72. The profile retained three campaign film credits, including the lead role in *The Fading Confession*, released in 1920, week 35. Advancing that studio from week 207 under the current rules also recorded a change to directing in week 208. Importing its historical week-208 record directly preserved the pending profession decision recorded there. [Final contract in My Studio](retirement-final-terms-chrome.png) · [Reopened director and prior acting credit](retirement-alumnus-chrome.png) · [Archived campaign and source provenance](../../tests/fixtures/p14/genuine-v37-c3-corpus/MANIFEST.json) · [Both contract outcomes and restored profile](../../tests/bridge-career-dates.test.ts)


On Mac, the incumbent’s offer ran from week 208 through week 259. At age 72, the same performer reappeared as a Director. After reopening the named studio, the player could still trace their three earlier acting credits. [Final contract option](retirement-final-option-mac.png) · [Former actor’s latest film](retirement-latest-film-mac.png)

## Comparing a new historical class

Click the **new prospects** notice to open that class in Free Agents. In the 1920 opening studio you can compare Nell Aldermere, a touring physical comic, with Tomas Fenwick, a silent melodrama performer. In one campaign both started with 5 Star Power. Nell had 61 comic timing and 44 emotional range. Tomas had 44 comic timing and 65 emotional range. Choose the skills you want to see in adjacent columns, then review the selected person’s backstory, bonus and weekly ask. Signing brings them onto the payroll. Cast them in a film to give them their first screen credit.

Two original actors arrive at the opening of each decade from 1920 through 2010. The ordinary annual classes of performers, writers and directors continue beyond that date. [Mac comparison](historical-prospect-comparison-mac.png) · [All twenty prospects and their career results](HISTORICAL-PROSPECT-CLASSES.md)

## Auditioning an outside performer

Open **Free Agents → Crossover auditions** in the browser or **Free Agents → Casting invitations** on Mac, choose a ready screenplay, then choose Lead, Antagonist or Supporting. Compare the candidates and click **Invite to audition** on the person you want. The casting office checks one enquiry or self-tape at a time. A reply arrives the following week and can disclose a wrestling appearance, football engagement, concert tour or theatre run. A willing performer can send a self-tape once available.

In a 2040 studio, recording artist Marlowe Rivers and wrestler Hedy Brandt both scored 57 in Comedy. Rivers led in Drama, 60 to 54. Brandt had the higher Looks rating, 75 to 58, and the lower weekly ask, $12,900 to $15,053. Brandt read for a supporting part in *The Iron Insurgent*. The tape scored 37 with an estimated range of 31–43. Use **Review terms** to see the bonus due now, salary and term before signing. Brandt signed for 52 weeks with a $120,748 bonus and $670,800 in guaranteed salary. After reopening she appeared in My Studio with the original audition still on file. [Comparison board](crossover-free-agent-comparison.png) · [Saved audition](crossover-audition-after-reload.png)


On Mac, Riley King was on a concert tour through week 3. The studio requested a supporting-role tape in week 4 and received a 48/100 estimate (42–54) in week 5. Riley signed for two years at $15,241 per week with a $142,659 bonus. The casting desk kept the result after reopening. [Mac casting desk](crossover-signed-tape-mac.png) · [Browser employee roster after signing](crossover-signed-roster-chrome.png)

## Incoming submissions and representative recommendations

The lot and period summary announce recent submissions. Open **Free Agents → Talent submissions** to read them. A performer may submit after joining the annual class. If you need someone for a particular part, choose a ready screenplay and a part and request a recommendation. The casting office replies the following week. A recommendation gives a dated assessment of the role and genre. You can compare performers using your selected scouting columns and review ordinary contract terms from the same screen. Dismissing a submission files it away and keeps the person in the free-agent market if they are still available.

In Chrome and on the signed Mac, Bette Everhart submitted in week 53. The studio asked for a supporting actor for *The Crimson Archipelago*. Sylvia Petrov’s week-54 recommendation recorded 74 for the part and 85 for Crime. Her profile showed age 27, Looks 67, potential 95–99 and work ethic 53. She signed for 52 weeks with $108,246 due immediately and $601,380 in guaranteed salary. After restarting, the inbox recorded Sylvia’s signing and Bette’s dismissal. [Compare the performers](talent-submissions-comparison-chrome.png) · [Reopened Chrome submissions](talent-submissions-after-restart-chrome.png) · [Mac side-by-side comparison](talent-submissions-comparison-mac.png) · [Reopened Mac inbox](talent-submissions-after-restart-mac.png)

## Reviewing the current roster

Open **My Studio** from the lot. Pick a job and compare people against the same two genre or skill columns. The browser includes OVR change and credited films in the main table. On Mac, select **Development · 52 weeks** to sort by those columns. The period counts each employee's primary-role film work at any studio. A performer can have no credits, a measured zero change, or a partial older record. **Worked without a gain** includes employees whose complete record shows a flat or declining OVR on credited work. Select the employee and review the actual release charge and next payroll before confirming.

![Six employees with credited work and zero OVR gain in the packaged Mac game](staff-employee-development.png)

In the played campaign, Leslie Underwood kept the credit for *Dawn of the Widow* after a $594,646 early release. The studio saved $22,871 per week in payroll and Leslie appeared in Free Agents. Reopening the campaign retained the credit and cash change. A contracted Builder at the same studio, Dolores Rourke, moved the opening of a funded research laboratory from week 21 to week 15.

### When another studio wants your employee

On **My Studio**, look for the contract decision date under a person’s name. Choose **Review** to see which studios have filed offers, their published lengths and the person’s preferences. Set the contract length and percentage of the ask. An actor can receive a commitment to a film appearance and a director can receive a directing commitment. The studio checks whether it can deliver the work before it files. You can revise or withdraw before the decision. A final retirement extension has a fixed end date and offers pay only.

Bright Meridian Studios offered Gloria Halberstam 208 weeks. In week 6395, her employer proposed 104 weeks at 125% of ask and promised one film appearance. The filing left cash at $219,507,419.95. Gloria chose her employer in week 6396 at $990,816 a year with a $178,347 bonus. After reopening, **Work commitments** showed zero of one appearances fulfilled and an end date for the work. In a separate replay, withdrawing the proposal sent Gloria to Bright Meridian. [Competing offer](employee-negotiation-competing-chrome.png) · [Signed deal and commitment](employee-negotiation-renewed-chrome.png)

## Giving a new actor their first credit

During shooting, open the active film and select **Background casting**. Choose a contracted actor with 20 Star Power or less who is free that week and outside the film’s principal cast. The review names the actor, picture, workweek and $250 day fee. Withdrawing before the shoot refunds the fee. A missed shoot also returns it. When the film releases, someone who worked the shoot receives a named background credit, acting and genre experience, and a share of the film’s effect on Star Power. Cast that person in supporting and leading roles on later pictures and compare the resulting track record and next contract ask. [Career and contract tests](../../tests/background-calls.test.ts)

When a picture reaches **Release Ready** on Mac, open its **Production** screen. Choose **Review release commitment**, check the forecast and costs, then confirm and advance one studio week. The performer’s profile links to **Public Credits & Studio Record**, where you can reopen the film. [Alma’s first screen credit in the packaged Mac game](actor-first-screen-credit.jpg)

Alma Nakamura started with 3 Star Power at age 18. After a background credit, supporting work and a run of leads, *The Forgotten Undertaker* took her to 60.65 at age 26. At 60 the forecast treats a lead as having an established track record. Across three renewals her signed annual salary rose from $149,891 to $843,798. Replay the 31-film career with `npm run proof:background-career`. [Campaign decisions and saved career](../../scripts/prove-background-career.ts)

## Following a television performer

After a season is delivered, open a participant’s talent profile to see the series, season number, job and delivery week. On Mac, **Public Credits & Studio Record** opens their paged history alongside later films. The season credit stays when their employment contract ends. The screen also credits the writer, director and craft lead. [Sylvia Lane’s lead credit in the Mac game](sylvia-television-credit-mac.png)

### Returning for another season

Open **Industry → Television → Series renewals**. During Season 1, you can offer a returning actor an option on their part. Review the service dates, the premium payable on signing, and the role fee payable if the studio orders Season 2. After Season 1 delivers, negotiate fresh offers with the returning cast or approach replacement actors. The desk shows each response and lets you accept a counteroffer or waive the deal. Review all three signed performers and the full cash requirement before ordering.

In both played campaigns, Loretta Cortland signed a $2,574 option for the supporting role. Vera Fenwick declined the lead fee, and Gary Fairbanks took the part for $7,935. Gary Vance countered at $5,060 for the antagonist. Season 2 delivered six episodes in week 6396. Opening the three credit lists after restarting showed Vera on the pilot and first season, and Gary Fairbanks on Season 2. [Negotiations](outside-season-return-counter-chrome.png) · [Chrome credits](outside-three-season-credits-chrome.png) · [Loretta’s three credits on Mac](outside-second-season-mac.png) · [Mac distribution and receipts](outside-season-distribution-mac.png)

A delivered television order also develops the credited actor, writer, director or craft lead. Open the person’s profile to see which skills changed, or compare employee development in **My Studio**. [Television careers](TELEVISION-CAREERS.md)

## Putting the Research Laboratory to work

[Technology forecasts, competition and commercial purchases](TECHNOLOGY-COMPETITION.md)

Open a placed **Research Laboratory**, compare scientists for the project, assign a seat and choose a budget. Synchronized sound rewards acoustics skill. Lighting control rewards engineering. After research, pay to equip the facility and use the equipment on a new picture. In two matched campaigns, early research brought sound and lighting into operation 126 weeks before commercial purchase. Lighting cut preparation for a ballroom reveal from four units to two. An ordinary interior still took one. [Research and purchase playthroughs in the simulation](../../tests/bridge-technology-acquisition-to-release.test.ts)

An operating lab introduces its first eight research recruits. As their careers approach retirement, new scientists aged 23–28 enter the market with a recorded arrival date. Filter **Free Agents** by Scientist, or compare project fit at the Laboratory. Each studio can employ eight scientists at once. When a contract ends, the scientist stops drawing pay and doing research. You can rehire them for their reserved seat or release it for a replacement. When a different studio hires and assigns them, the old seat closes and the old lab keeps its work.

In one long-running studio, Gene Ferro entered at age 23 with a scouted Research rating of 45, estimated potential of 64–72 and work ethic of 61. The studio hired him at $2,000 a week with an $18,720 signing bonus for four years. His paid contract reopened in My Studio. [Gene’s Research rating in the signed hiring review](scientist-primary-research-mac.png) · [Gene’s reopened contract in Chrome](scientist-successor-chrome.png) · [Laboratory offer on Mac](scientist-successor-lab-mac.png) · [Reopened employee on Mac](scientist-successor-employee-mac.png) · [Two generations of laboratory hiring](../../tests/bridge-scientist-succession.test.ts)

Open **Research requirements and commercial release dates** in the Laboratory to compare every technology. From 1955, two employed scientists with electrical instruments and earlier Lighting control knowledge can research **Programmable lighting cues**. If one leaves, the team keeps its verified work. Refill the seat and resume. Once the controller is fitted to a wired stage, the same ballroom reveal takes one setup week. Studios that wait can buy the knowledge in 1960 for $125,000 and pay for stage work and equipment separately. [Requirements in Chrome](laboratory-lighting-requirements.png) · [Hedy and Leslie working in the Mac Laboratory](laboratory-lighting-team-mac.png)

## Making room for a new facility

On the browser lot, open **Expand studio land**. On Mac, open **Build → Buy neighboring land**. Choose a parcel to see its surveyed ground, area, price and cash after purchase. East Yard and South Backlot are available first. Buying East Yard opens the route to Outer East Yard. After purchase, inspect the owned parcel and choose **Build here**. Facilities use the ordinary construction budget, schedule and Builder assignment. The gate and existing buildings keep their addresses. [Parcels, prices and played examples](OWNER-ROLLOUT.md)

To extend the gate road, lay footpaths and review access to new facilities, see the [road and footpath guide](LOT-ROADWORK.md).

Public `main` contains the engine and browser. The Mac interface uses the paired Unity `feature/staff-roster` branch. [Unity client](https://github.com/HSpector1/project-studio-unity-visual-spike/tree/feature/staff-roster)
