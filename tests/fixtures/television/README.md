# Outside pilot opening

`after-first-airing.save.json.gz` is a playable Save51 studio in week 6302. Its uncompressed SHA-256 is `b949a537e0da51f18fed8cf317bae14a7cddb3d8823bbcb971ef8023e794aed4`. To import it into the game, decompress the file and choose the resulting JSON through the normal save importer.

The 2041 studio originally pitched *After the Last Reel Television* on the property of its released original feature. It accepted the pilot in week 6295 and earned $150,000 on delivery in week 6301. The new pilot reached 570 members of the simulated 1,000-person panel in its first licensed week. Of 184 adult viewers, 109 recognized lead Vera Fenwick. This snapshot retains her existing employment, the other five credited participants, the distribution licence and the actual panel counts. The follow-up tests use a normal greenlight, production decisions and release to acquire the next television property. [Playable setup](../../helpers/tv-outside-role.ts) · [Booking and payment checks](../../television-outside-role.test.ts)

The episode scheduling journey reads the same archived pilot, waits for its existing licence to end, and purchases a six-episode first season with the returning participants. The helper in `tests/helpers/episode-season.ts` performs those ordinary actions. The browser test downloads the completed season calendar and imports it in a fresh session.

`after-last-reel-episode-calendar.save.json.gz` is the studio’s actual week-6328 browser download. Decompress and import it to reopen the four-week run. The uncompressed bytes exactly match an independent core run. The dates, amounts and save digest are in `episode-calendar-receipt.json`.
