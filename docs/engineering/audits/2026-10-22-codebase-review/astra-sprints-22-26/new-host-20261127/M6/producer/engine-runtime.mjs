import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdirSync, realpathSync, writeFileSync} from 'node:fs'
import {basename, dirname, join, resolve} from 'node:path'

export const engineCommit = process.env.M6_ENGINE_SHA
assert.match(engineCommit ?? '', /^[0-9a-f]{40}$/, 'pin M6_ENGINE_SHA to the selected projection-72 engine commit')
export const sha = bytes => createHash('sha256').update(bytes).digest('hex')
export const json = value => JSON.stringify(value, null, 2) + '\n'

// Same exclusive, private output convention as the M2 fixture producer.
export function freshOutput(path) {
  const requested = resolve(path)
  const parent = realpathSync(dirname(requested))
  const evidence = realpathSync(join(process.env.HOME, 'Studio-M1a/evidence'))
  assert(parent === evidence || parent.startsWith(evidence + '/'), 'output must be in private evidence')
  process.umask(0o077)
  const output = join(parent, basename(requested))
  mkdirSync(output, {mode:0o700})
  return output
}

export function write(output, name, bytes) {
  const dest = join(output, name)
  mkdirSync(dirname(dest), {recursive:true, mode:0o700})
  writeFileSync(dest, bytes, {flag:'wx', mode:0o600})
  return {file:name, sha256:sha(bytes), bytes:Buffer.byteLength(bytes)}
}
