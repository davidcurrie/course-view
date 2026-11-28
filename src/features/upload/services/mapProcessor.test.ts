import { describe, it, expect } from 'vitest'
import { buildWorldFileGeometry, parseWorldFile } from './mapProcessor'

describe('buildWorldFileGeometry', () => {
  it('derives rotated lat/lng corners for a British National Grid world file', async () => {
    const georef = await parseWorldFile(
      '0.4233202767\n-0.003324818043\n-0.003324818043\n-0.4233202767\n417282.9914\n115584.7614\n'
    )
    const { georef: result, bounds } = buildWorldFileGeometry(georef, 7016, 4961)

    expect(result.corners).toBeDefined()
    const { topLeft, topRight, bottomLeft } = result.corners!
    expect(topLeft.lat).toBeCloseTo(50.93945, 4)
    expect(topLeft.lng).toBeCloseTo(-1.75540, 4)
    expect(topRight.lng).toBeCloseTo(-1.71313, 4)
    expect(bottomLeft.lat).toBeCloseTo(50.92057, 4)
    // Rotation: the top edge drops towards the east
    expect(topRight.lat).toBeLessThan(topLeft.lat)

    expect(bounds.north).toBeCloseTo(50.93945, 4)
    expect(bounds.west).toBeLessThan(-1.755)
  })

  it('keeps unknown projected coordinates as-is without corners', async () => {
    const georef = await parseWorldFile('1\n0\n0\n-1\n2500000\n7000000')
    const { georef: result, bounds } = buildWorldFileGeometry(georef, 100, 50)

    expect(result.corners).toBeUndefined()
    expect(bounds).toEqual({ north: 7000000, south: 6999950, east: 2500100, west: 2500000 })
  })
})
