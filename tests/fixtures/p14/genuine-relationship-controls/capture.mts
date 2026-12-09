// Extract src/ at aa9acec52f4e6a393358cedd2f72689f0476938e with git archive.
// STUDIO_ARCHIVE_SRC=/absolute/path/to/extracted/src node_modules/.bin/vite-node <this file>
import { gzipSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const source = process.env.STUDIO_ARCHIVE_SRC
if (!source) throw new Error('Set STUDIO_ARCHIVE_SRC to the extracted record-1094 source directory.')
const { p13aGeneratedStudio, advanceTo } = await import(resolve(source, 'harness/p13a/fixtures.ts'))
const { makeSave } = await import(resolve(source, 'core/save.ts'))
const histories = []
for (const seed of ['p13a-core-causal-01','seed-b','p13b-s8-bridge-probe-01','p13-public-commercial-adoption']) {
  let world = p13aGeneratedStudio(seed)
  const snapshots = []
  for (const week of [208, 416]) {
    world = advanceTo(world, week)
    const save = makeSave(world)
    if (save.saveVersion !== 38 || save.seed !== seed || save.state.market.tick !== week) throw new Error('Wrong archive')
    const state = save.state
    snapshots.push({ market: { tick: week }, rngState: state.rngState, relationships: state.relationships,
      firstTakes: state.firstTakes, hollywood: { identities: state.hollywood.identities, employment: state.hollywood.employment },
      talentMarket: { cases: state.talentMarket.cases, receipts: state.talentMarket.receipts } })
  }
  histories.push({ seed, snapshots })
}
const file = new URL('./week208-and416.json.gz', import.meta.url)
writeFileSync(file, gzipSync(JSON.stringify(histories),{ level:9 }))
