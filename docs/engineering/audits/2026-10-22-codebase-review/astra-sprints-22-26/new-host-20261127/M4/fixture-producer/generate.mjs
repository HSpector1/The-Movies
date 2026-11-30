import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, symlinkSync, unlinkSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
import {engineCommit, freshOutput, sha} from './engine-runtime.mjs'

const [enginePath, outputPath, recordsPath] = process.argv.slice(2)
assert(enginePath && outputPath, 'usage: node generate.mjs <pinned-engine> <fresh-private-output> [records-repo]')
const engine = realpathSync(enginePath)
const producer = dirname(fileURLToPath(import.meta.url))
const git = (...args) => execFileSync('/usr/bin/arch', ['-arm64', '/Library/Developer/CommandLineTools/usr/bin/git',
  '-c', 'gc.auto=0', '-c', 'maintenance.auto=0', '--no-optional-locks', '-C', engine, ...args], {encoding:'utf8'}).trim()
assert.equal(git('rev-parse', 'HEAD'), engineCommit)
assert.equal(git('status', '--porcelain'), '')
assert.equal(process.version + ' ' + process.arch, 'v20.20.2 arm64')
assert(process.env.P16_JOIN_PREC48_PATH, 'source the host save48-env.sh')
assert.equal(sha(readFileSync(process.env.P16_JOIN_PREC48_PATH)), 'cd11f369558e09f1d65d8e848374ea028f4c5f666c168b5527e48c098cfdfb19')
const records = realpathSync(recordsPath ?? join(dirname(engine),'The-Movies-headless-program'))
const output = freshOutput(outputPath)
const root = join(output, 'runner')
mkdirSync(root, {mode:0o700})
for (const script of ['financial-producer.test.mjs','engine-runtime.mjs']) copyFileSync(join(producer,script),join(root,script))
const modules = join(root, 'node_modules')
symlinkSync(join(engine, 'node_modules'), modules)
try {
  // The original Save42 loader and Save48 predecessor helper imports Vitest. Execute that unmodified module
  // under the pinned, installed runner. All discovery, logs and Vite caches stay private.
  const {startVitest} = await import(pathToFileURL(join(engine,'node_modules/vitest/dist/node.js')).href)
  const ctx = await startVitest('test', ['financial-producer.test.mjs'], {
    config:false, root, include:['financial-producer.test.mjs'], environment:'node', run:true,
    watch:false, cache:false, fileParallelism:false, maxWorkers:1, minWorkers:1,
    pool:'forks', poolOptions:{forks:{singleFork:true}}, passWithNoTests:false,
    env:{M4_ENGINE:engine, M4_OUTPUT:output, M4_PRODUCER:producer, M4_RECORDS:records},
  }, {cacheDir:join(output,'vite-cache'), resolve:{alias:{'@m4-engine':engine}},
      server:{watch:null, fs:{allow:[root,engine]}}})
  assert(ctx && !process.exitCode && existsSync(join(output,'PROVENANCE.json')), 'fixture worker did not finish')
} finally {
  unlinkSync(modules)
}
