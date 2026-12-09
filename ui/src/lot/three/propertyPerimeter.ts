import type { Rect } from '../tycoon/world.ts'

export const containsGround = (rects: readonly Rect[], x: number, y: number): boolean =>
  rects.some(r => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1)

type Segment = [number, number, number, number]
type Gate = { gx: number; gy: number; fw: number; fd: number }

/** Exterior runs of a union of inclusive tile rectangles, in grid-edge coordinates. */
export function perimeterSegments(width: number, depth: number, rects: readonly Rect[], gate?: Gate): Segment[] {
  const segments: Segment[] = []
  function runs(limit: number, exposed: (i: number) => boolean, emit: (from: number, to: number) => void) {
    let start = 0
    for (let i = 0; i <= limit; i++) {
      if (i < limit && exposed(i)) continue
      if (start < i) emit(start, i)
      start = i + 1
    }
  }
  const foundingDepth = (rects[0]?.y1 ?? depth - 1) + 1
  for (let y = 0; y <= depth; y++) {
    runs(width, x => containsGround(rects, x, y - 1) !== containsGround(rects, x, y), (from, to) => {
      if (gate && y >= foundingDepth && gate.gy + gate.fd >= foundingDepth - 2 &&
          from < gate.gx + gate.fw + 0.4 && to > gate.gx - 0.4) {
        if (from < gate.gx - 0.4) segments.push([from, y, gate.gx - 0.4, y])
        if (to > gate.gx + gate.fw + 0.4) segments.push([gate.gx + gate.fw + 0.4, y, to, y])
      } else segments.push([from, y, to, y])
    })
  }
  for (let x = 0; x <= width; x++) {
    runs(depth, y => containsGround(rects, x - 1, y) !== containsGround(rects, x, y),
      (from, to) => segments.push([x, from, x, to]))
  }
  return segments
}
