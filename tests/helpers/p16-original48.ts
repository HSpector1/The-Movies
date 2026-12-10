import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'

/** Original Save48 immediately before the R04 closure. Keep explicit archive paths usable. */
export function originalPreClosure48(): Buffer {
  const name = 'r04-pre162.save48.json'
  const external = process.env.P16_JOIN_PREC48_PATH ??
    (process.env.P16_ORIGINAL48_CAPTURE_ROOT && join(process.env.P16_ORIGINAL48_CAPTURE_ROOT, name))
  const bytes = external
    ? readFileSync(external)
    : gunzipSync(readFileSync(new URL('../fixtures/p16/genuine-v48-pre-closure/' + name + '.gz', import.meta.url)))
  const digest = createHash('sha256').update(bytes).digest('hex')
  if (digest !== 'cd11f369558e09f1d65d8e848374ea028f4c5f666c168b5527e48c098cfdfb19')
    throw new Error('Original pre-closure Save48 digest mismatch: ' + digest)
  return bytes
}
