# Casting a named screenplay character

A small scripted role gives a new actor a way to get a named screen credit. For example, the lead, antagonist and supporting actor on *The Crimson Archipelago* keep their own roles while a fourth actor can play Mara Vale.

## From the script to casting

In Development, open the screenplay and select **Add a named character**. Write the character's name while the studio controls the script. Once the script is ready, choose an adult actor already under contract or select **Leave character out**. You can change that decision until greenlight. Existing screenplays work as before until you choose to write a character into them.

In Casting, review the role alongside the main package. Each actor's offer shows their scouted acting rating, fee and shooting week. An actor already playing another part in this picture is unavailable. A conflicting job or a studio contract that ends before the shoot also prevents the booking. The package review includes the character fee in the total due at greenlight. An omitted role costs nothing.

## Shooting and career records

The actor must work an actual take in the booked week to earn the performance. If the call is cancelled before filming, the performer keeps the reservation portion shown in the offer and the studio recovers the remainder. The release record names the character, performer, film and shoot week. The performer’s own career record shows their observed acting rating before and after the work. A credited performance can leave the displayed overall unchanged.

In the simulation of *The Crimson Archipelago*, the studio chose Fredric Ravel as Mara Vale. His week-five call cost $15,155 at greenlight, including a $3,789 reservation. Filming earned his first acting credit on the week-nine release. His displayed acting overall stayed at 34. [Core tests](../../tests/named-screenplay-parts.test.ts) · [Casting and release packets](../../tests/bridge-named-parts.test.ts) · [Original smaller-role proposal](https://github.com/HSpector1/The-Movies/blob/b8862bdcb66343d524793ea736d8ee66d647d9f3/docs/design/future-talent/TALENT-DEVELOPMENT-OUTREACH-AND-CASTING-INTEGRATION-PLAN.md#L400-L459)

## Playing the role in both clients

The signed Mac studio wrote Mara Vale into the screenplay, omitted her, then returned to Casting and chose Fredric Ravel. The review quoted $15,155 and a week-five shoot. It showed that $11,366 could be refunded before performance and $3,789 was reserved. The studio also committed $4,141,168 to production and $460,113 to marketing. At Soundstage 7 the player called director Reginald Fenwick and scheduled the take. After the week-nine release and a full restart, both the Film Result and Fredric’s employee profile named him as Mara Vale. The week-ten campaign kept one $15,155 engagement and $15,345,510.52 cash. Ruth Brandt, Claude Ravel and Errol Loewenthal retained the three main parts. [Casting offer](screenplay-character-offer-mac.png) · [Released film](screenplay-character-film-mac.png) · [Fredric’s career](screenplay-character-career-mac.png)

In Chrome, a principal actor could not also take Mara’s part. At greenlight the studio could leave the character out for no fee or select Fredric. The difference between the two package totals was exactly $15,155. Opening the released-film chronicle after restarting led directly to Fredric’s credit. [Casting offer](screenplay-character-offer-chrome.png) · [Credit from the film](screenplay-character-profile-chrome.png)

After release, the Chrome studio paid $56,784 to end Fredric's employment in week ten. The exported campaign was imported again through the Saves screen. His public Talent Hub profile still showed Mara Vale, the film and both dates. His credited role was Actor, with scouted acting still at 34. The saved ledger held one engagement fee for the picture. [Former employee’s credit](screenplay-character-former-employee-chrome.png) · [Repeat the full browser journey](../../ui/e2e/named-screenplay-part.spec.ts)
