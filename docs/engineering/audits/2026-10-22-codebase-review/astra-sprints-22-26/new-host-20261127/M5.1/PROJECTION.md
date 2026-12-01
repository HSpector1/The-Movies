# Television commission catalog

The original week-428 campaign had an operational sound chain. The M5 native form tried to discover that installation through a Laboratory equipment query. With no Laboratory on the lot, the query could not supply a choice. The browser already had a player-scoped catalog in the core.

The Industry Television response now calls `tvCommissionChoices(state)` for the current player and requires a null target. Properties carry permission or refusal, each profession has its own candidate list, and sound installations identify both facilities and whether the chain is operational. The native form displays those rows and submits the selected IDs through the existing reviewed quote. A changed week, revision, state digest or session invalidates the review. The core continues to validate the draft at quote and commit.

| Wire identity | Projection | Schema SHA-256 |
|---|---:|---|
| Outgoing | 71 | `3ce933d743ecbcdd15f4eec9c6d243599957393ce3e8aab90875303923a14441` |
| Published | 72 | `0b12594dfa16eb25f247bcc26661ab67d3c6d5c689782895be7db6a5ce26201a` |

Both use Bridge protocol 4 and Save51. Before integration, engine `18c3e8cf` executed a real save. The resulting raw projection-71 checkpoint hashes to `22cf99152c2c8bd4d4f46515f15ac3a67ed81cca01d70639998a29e144dcfb65`. Its regression test loads both original save payloads, checks the recorded digest, retires the obsolete journal and reopens the migrated checkpoint. [Capture source](capture71.ts) · [Original capture and receipt](https://github.com/HSpector1/The-Movies/tree/35886986d66393f95c69021535f12013edb9c5a3/tests/fixtures/bridge/genuine-projection71-runtime)

The official `generate:bridge-contract` and `generate:bridge-contract:fixtures` commands produced the consumer artifacts. The generated C# contract hashes to `57bd0e28264a7549980444805c892cc3cafd64af805fa67d04f96439f8f03a9f` in both repositories. The P11 and current PlayMode producers also ran against the new engine. Six M2–M5 producer sets replayed the historical scenarios and compared all available independent campaign controls. The M5 week-428 and Laboratory inputs retain their original hashes. [Fixture migration](FIXTURE-MIGRATION.json) · [Reproduction inputs](fixture-replay/origins.json)
