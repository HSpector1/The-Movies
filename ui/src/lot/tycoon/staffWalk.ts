import type { LotCellPoint } from '../snapshot/StudioLotSnapshot.ts'

type Segment = { path: LotCellPoint[]; from: LotCellPoint; to: LotCellPoint }

function sameCell(a: LotCellPoint | null | undefined, b: LotCellPoint | null | undefined): boolean {
  return !!a && !!b && a.gx === b.gx && a.gy === b.gy
}

/** A fresh load or a different starting point has no witnessed movement to replay. */
export function confirmedStaffPath(before: LotCellPoint | null | undefined, current: LotCellPoint | null, segment: Segment | null) {
  if (!segment || segment.path.length < 2 || sameCell(before, current)) return null
  return sameCell(before, segment.from) && sameCell(segment.to, current) ? segment.path : null
}

/** The sprite stands in the middle of each surveyed cell and turns at its actual corner. */
export function staffWalkFrame(path: LotCellPoint[], elapsed: number) {
  const steps = path.length - 1
  const duration = Math.min(4000, steps * 160)
  const progress = Math.min(1, Math.max(0, elapsed) / duration) * steps
  const index = Math.min(steps - 1, Math.floor(progress))
  const from = path[index]!, to = path[index + 1]!
  const dx = to.gx - from.gx, dy = to.gy - from.gy
  return { gx: from.gx + 0.5 + dx * (progress - index), gy: from.gy + 0.5 + dy * (progress - index),
    dx, dy, arrived: progress >= steps }
}
