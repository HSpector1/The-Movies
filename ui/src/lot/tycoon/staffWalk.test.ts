import { describe, expect, it } from 'vitest'
import { confirmedStaffPath, staffWalkFrame } from './staffWalk.ts'

describe('named employees on the edited lot', () => {
  const path = [{ gx: 28, gy: 9 }, { gx: 28, gy: 10 }, { gx: 29, gy: 10 }]
  const segment = { from: path[0]!, to: path[2]!, path }

  it('plays only a witnessed segment from the previous current cell', () => {
    expect(confirmedStaffPath(path[0], path[2]!, segment)).toEqual(path)
    expect(confirmedStaffPath(null, path[2]!, segment)).toBeNull()
    expect(confirmedStaffPath(path[2], path[2]!, segment)).toBeNull()
    expect(confirmedStaffPath(path[1], path[2]!, segment)).toBeNull()
    expect(confirmedStaffPath(path[0], path[1]!, segment)).toBeNull()
  })

  it('takes the recorded turn on purchased ground and stops at the cell center', () => {
    expect(staffWalkFrame(path, 80)).toEqual({ gx: 28.5, gy: 10, dx: 0, dy: 1, arrived: false })
    expect(staffWalkFrame(path, 160)).toEqual({ gx: 28.5, gy: 10.5, dx: 1, dy: 0, arrived: false })
    expect(staffWalkFrame(path, 3200)).toEqual({ gx: 29.5, gy: 10.5, dx: 1, dy: 0, arrived: true })
  })
})
