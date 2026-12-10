# Signed Mac episode-calendar studio

These are original protocol 4, projection 95 campaign libraries from the signed Mac player's save, quit and reopen journey for *After the Last Reel Television*. Each contains the working slot, the player's named slot and the original command receipts. The surrounding gzip preserves the source library bytes.

| Library | Working / named week | Observed broadcasts | Decompressed SHA-256 |
| --- | --- | --- | --- |
| midrun.library.json.gz | 6325 / 6323 | Episodes 1 and 2 aired in the working studio. The earlier named studio has yet to file a calendar. | c2416e1605d0d58fd404f642d02a6c20c81ee14b3142dc876c7d75d5932092b7 |
| finale.library.json.gz | 6328 / 6328 | Both saved copies have six dated episodes. The finale aired in week 6327. | 103da90ce40c47bfb9efec39b8167ee161526cfd92a518442be4d43370f487b7 |

The [recovery regression](../../../bridge-runtime-checkpoint.test.ts) opens all four slots, checks the Save51 byte strings and compares the dated broadcasts after the live reader regenerates the person profiles.
