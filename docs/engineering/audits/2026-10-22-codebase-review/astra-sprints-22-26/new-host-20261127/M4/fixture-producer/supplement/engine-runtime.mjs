import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const engineCommit = '18c3e8cfe11d0e294bef5e64aff362907ec2c627'
export const sha = bytes => createHash('sha256').update(bytes).digest('hex')
export const json = value => JSON.stringify(value, null, 2) + '\n'

export function freshOutput(path) {
  const requested = resolve(path)
  const parent = realpathSync(dirname(requested))
  const evidence = realpathSync(join(process.env.HOME, 'Studio-M1a/evidence'))
  assert(parent === evidence || parent.startsWith(evidence + '/'), 'output must be under private evidence')
  process.umask(0o077)
  const output = join(parent, basename(requested))
  mkdirSync(output, { mode: 0o700 })
  return output
}

export function write(output, name, bytes) {
  const file = join(output, name)
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
  writeFileSync(file, bytes, { flag: 'wx', mode: 0o600 })
  return { file: name, sha256: sha(bytes), bytes: Buffer.byteLength(bytes) }
}

export async function withEngine(enginePath, output, task) {
  const engine = realpathSync(enginePath)
  const git = (...args) => execFileSync('/usr/bin/arch',
    ['-arm64','/Library/Developer/CommandLineTools/usr/bin/git','-c','gc.auto=0','-c','maintenance.auto=0','--no-optional-locks','-C',engine,...args], {encoding:'utf8'}).trim()
  assert.equal(git('rev-parse', 'HEAD'), engineCommit)
  assert.equal(git('status', '--porcelain'), '')
  assert.equal(process.version + ' ' + process.arch, 'v20.20.2 arm64')
  process.chdir(engine)
  const dep = p => import(pathToFileURL(join(engine, 'node_modules', p)).href)
  const {createServer} = await dep('vite/dist/node/index.js')
  const {ViteNodeServer} = await dep('vite-node/dist/server.mjs')
  const {ViteNodeRunner} = await dep('vite-node/dist/client.mjs')
  const server = await createServer({root:engine, configFile:false, cacheDir:join(output, 'vite-cache'),
    logLevel:'error', server:{middlewareMode:true, hmr:false, watch:null}})
  try {
    await server.pluginContainer.buildStart({})
    const transform = new ViteNodeServer(server)
    const runner = new ViteNodeRunner({root:engine, base:server.config.base,
      fetchModule:id=>transform.fetchModule(id), resolveId:(id,importer)=>transform.resolveId(id,importer)})
    await runner.executeId('/@vite/env')
    await task(p => runner.executeFile(join(engine,p)), engine)
  } finally { await server.close() }
}
