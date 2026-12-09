import { describe, expect, it } from 'vitest'
import { containsGround, perimeterSegments } from './propertyPerimeter.ts'

describe('the surveyed studio perimeter', () => {
  const founding = { x0: 0, y0: 0, x1: 27, y1: 25 }
  const east = { x0: 28, y0: 9, x1: 39, y1: 16 }
  const avenue = { x0: 28, y0: 7, x1: 39, y1: 8 }
  const south = { x0: 15, y0: 26, x1: 26, y1: 35 }
  const road = { x0: 13, y0: 26, x1: 14, y1: 35 }
  const rects = [founding, east, avenue, south, road]
  const gate = { gx: 8, gy: 23, fw: 3, fd: 1 }
  it('encloses the road and land, excluding the unpurchased corner', () => {
    expect(containsGround(rects, 30, 7)).toBe(true)
    expect(containsGround(rects, 30, 28)).toBe(false)
    const boundary = perimeterSegments(40, 36, rects, gate)
    expect(boundary).toContainEqual([40, 7, 40, 17])
    expect(boundary).toContainEqual([28, 17, 28, 26])
    expect(boundary).toContainEqual([13, 36, 27, 36])
    expect(boundary).toContainEqual([11.4, 26, 13, 26])
  })
  it('keeps the original arch open on the unexpanded studio', () => {
    const boundary = perimeterSegments(28, 26, [founding], gate)
    expect(boundary).toHaveLength(5)
    expect(boundary).toContainEqual([0, 26, 7.6, 26])
    expect(boundary).toContainEqual([11.4, 26, 28, 26])
  })
})
