# Sprint 27 Rights fixture reproduction and native season readback

Run the tools under the admitted native Node 20.20.2 arm64 lane against clean engine commit `18c3e8cfe11d0e294bef5e64aff362907ec2c627`. The scripts load that checkout’s installed Vite/ViteNode dependencies. Outputs go to a fresh private evidence directory, and the Vite cache is local to that directory.

```bash
node "$tools/generate.mjs" "$engine" "$run/generated"
```

The generator writes the Unity fixture and manifest under `generated/unity/Assets/Studio/Tests/EditMode/Fixtures`. The fixture contains complete requests and accepted query envelopes for the eight named scenarios. `accepted:true` at the query level can contain `ok:false` at the business level. The willing, purchase and licence entries additionally contain complete correlated Rights Industry requests and responses. The incoming licence is a rival buy offer on the player’s R1 for an exclusive sequel licence. Its direct accept has a real required-confirmation grant token. The two title accept scenarios distinguish a player's sale to an incoming buyer from a player's purchase from an incoming seller.

`PROVENANCE.json` binds the source files, requests, fixture file, season premise and private native libraries. Its `referenceOnly` values are independently computed expectations for the interactive journey. The libraries contain immutable starting states, including the documented P18 cash bootstrap and the ordinary core `makeOffer` device for rival-initiated offers. The combined supervisor profile begins at the willing sale and has separate named slots for each scenario. The native campaign menu must load the intended slot between branches. Copy the combined profile to a new private launch root before starting the supervisor.

```bash
cp -R "$generation/profiles/all-scenarios" "$fresh_native_profile"
```

At Week 428 the lawful willing sale of The Fading Impresario is priced at its actual valuation of $0. The rival's limit is also $0. A $1 offer therefore remains lawful and is expected to be rejected at Week 429. Its published expiry is Week 432. The willing sale predicts closure Week 429 and the rights cancellation of season `tv-season-2` at Week 430. An unknown buyer is representable on the protocol; a native picker restricted to the current authoritative counterparty list does not originate that invalid identifier. The duplicate slot is the reachable native refusal.

After the native willing-sale confirmation and exactly two player week advances, capture the Rights screen and read the **working checkpoint** before switching slots. This does not require a Television workspace. The reader loads a single immutable read of the persisted file through the production campaign loader, checks the accepted sale and transaction, and compares the complete consequence with a new read of the production Bridge Television Industry row. If the actual native quote envelope was captured, supply it as the last argument; otherwise the comparison uses the separately bound Sprint 27 disclosure and the native screenshots document what was displayed.

```bash
node "$tools/read-season.mjs" "$engine" \
  "$native_profile/bridge-runtime/bridge-runtime-v1.json" \
  "$generation/PROVENANCE.json" "$run/readback"
```

A successful read writes `ACTUAL-SEASON.json`. It establishes the observed engine result for that native campaign. The native UI screenshot and Bridge action log establish the separate interaction and display claims.
