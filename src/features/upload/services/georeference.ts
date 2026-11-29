import { XMLParser } from 'fast-xml-parser'
import { Position } from '../../../shared/types'
import {
  bngToLatLng,
  getUTMZone,
  isBritishNationalGrid,
  latLngToUTMZone,
  utmToLatLng,
} from '../../../shared/utils/projection'

export interface Point {
  x: number
  y: number
}

/** A point known both on the map (millimetres) and in a metric real-world frame (metres). */
export interface ControlPointPair {
  /** Identifier from the source file (e.g. control code), for diagnostics */
  label?: string
  map: Point
  world: Point
}

/**
 * 2D affine transform: X = a·x + b·y + c, Y = d·x + e·y + f
 */
export interface AffineTransform {
  a: number
  b: number
  c: number
  d: number
  e: number
  f: number
}

export interface AffineFitStats {
  pointCount: number
  /** Largest distance between a fitted and a known real-world position (metres) */
  maxResidual: number
  /** Root-mean-square residual (metres) */
  rmsResidual: number
  /** Mean scale (metres per map millimetre) */
  scale: number
  /** Rotation of the map frame relative to the real-world frame (degrees, anticlockwise) */
  rotationDegrees: number
}

/**
 * A georeference for a map's millimetre coordinate frame, derived from a course file
 * that pairs map positions with real-world positions.
 */
export interface MapGeoreference {
  /** Real-world frame the fit was made in */
  frame: string
  pairs: ControlPointPair[]
  transform: AffineTransform
  stats: AffineFitStats
  /** Convert a map position (mm) to WGS84 */
  mapToLatLng: (point: Point) => Position
}

/** Residuals above this suggest the map and real-world positions do not agree (metres). */
export const MAX_ACCEPTABLE_RESIDUAL_M = 5

export function applyAffine(t: AffineTransform, p: Point): Point {
  return {
    x: t.a * p.x + t.b * p.y + t.c,
    y: t.d * p.x + t.e * p.y + t.f,
  }
}

/**
 * Solve a 3x3 linear system with Gaussian elimination and partial pivoting.
 */
function solve3(m: number[][], rhs: number[]): number[] {
  const a = m.map((row, i) => [...row, rhs[i]])
  for (let col = 0; col < 3; col++) {
    let pivot = col
    for (let row = col + 1; row < 3; row++) {
      if (Math.abs(a[row][col]) > Math.abs(a[pivot][col])) pivot = row
    }
    if (Math.abs(a[pivot][col]) < 1e-12) {
      throw new Error('Cannot georeference: the reference points are collinear or coincident')
    }
    const swap = a[col]
    a[col] = a[pivot]
    a[pivot] = swap
    for (let row = 0; row < 3; row++) {
      if (row === col) continue
      const factor = a[row][col] / a[col][col]
      for (let k = col; k < 4; k++) a[row][k] -= factor * a[col][k]
    }
  }
  return [a[0][3] / a[0][0], a[1][3] / a[1][1], a[2][3] / a[2][2]]
}

/**
 * Least-squares affine fit from map coordinates to world coordinates.
 * Requires at least three non-collinear points.
 */
export function fitAffine(pairs: ControlPointPair[]): AffineTransform {
  if (pairs.length < 3) {
    throw new Error(
      `Cannot georeference: need at least 3 reference points, found ${pairs.length}`
    )
  }

  // Centre coordinates for numerical stability (world coordinates can be ~10^6)
  const n = pairs.length
  const mx = pairs.reduce((s, p) => s + p.map.x, 0) / n
  const my = pairs.reduce((s, p) => s + p.map.y, 0) / n
  const wx = pairs.reduce((s, p) => s + p.world.x, 0) / n
  const wy = pairs.reduce((s, p) => s + p.world.y, 0) / n

  const m = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ]
  const rx = [0, 0, 0]
  const ry = [0, 0, 0]
  pairs.forEach(p => {
    const v = [p.map.x - mx, p.map.y - my, 1]
    const X = p.world.x - wx
    const Y = p.world.y - wy
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) m[i][j] += v[i] * v[j]
      rx[i] += v[i] * X
      ry[i] += v[i] * Y
    }
  })

  const [a, b, c0] = solve3(m, rx)
  const [d, e, f0] = solve3(m, ry)

  // Undo centring: X = a(x - mx) + b(y - my) + c0 + wx
  return {
    a,
    b,
    c: c0 + wx - a * mx - b * my,
    d,
    e,
    f: f0 + wy - d * mx - e * my,
  }
}

export function computeFitStats(t: AffineTransform, pairs: ControlPointPair[]): AffineFitStats {
  let max = 0
  let sumSq = 0
  pairs.forEach(p => {
    const fitted = applyAffine(t, p.map)
    const r = Math.hypot(fitted.x - p.world.x, fitted.y - p.world.y)
    max = Math.max(max, r)
    sumSq += r * r
  })
  const scaleX = Math.hypot(t.a, t.d)
  const scaleY = Math.hypot(t.b, t.e)
  return {
    pointCount: pairs.length,
    maxResidual: max,
    rmsResidual: pairs.length ? Math.sqrt(sumSq / pairs.length) : 0,
    scale: (scaleX + scaleY) / 2,
    rotationDegrees: (Math.atan2(t.d, t.a) * 180) / Math.PI,
  }
}

// ---------------------------------------------------------------------------
// Extracting reference points from IOF XML
// ---------------------------------------------------------------------------

function ensureArray<T>(value: T | T[] | undefined | null): T[] {
  if (value === undefined || value === null) return []
  return Array.isArray(value) ? value : [value]
}

interface XYAttrs {
  '@_x'?: string | number
  '@_y'?: string | number
  '@_unit'?: string
}

function readXY(node: XYAttrs | undefined): Point | null {
  if (!node) return null
  const x = Number(node['@_x'])
  const y = Number(node['@_y'])
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null
  return { x, y }
}

/**
 * Build a map georeference from an IOF XML course file whose controls carry
 * both map positions (mm) and real-world positions.
 *
 * - IOF XML 2.0: MapPosition (mm) paired with ControlPosition in British National Grid.
 * - IOF XML 3.0: MapPosition (mm) paired with Position lat/lng, fitted in UTM.
 */
export function georeferenceFromIOFXml(xmlContent: string): MapGeoreference {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    parseAttributeValue: false,
  })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: any = parser.parse(xmlContent)
  const courseData = data?.CourseData
  if (!courseData) {
    throw new Error('Invalid IOF XML: No CourseData found')
  }

  if (courseData.RaceCourseData) {
    return georeferenceFromIOFv3(ensureArray(courseData.RaceCourseData))
  }
  return georeferenceFromIOFv2(courseData)
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function georeferenceFromIOFv2(courseData: any): MapGeoreference {
  const pairs: ControlPointPair[] = []
  const points = [
    ...ensureArray(courseData.StartPoint).map(p => ({ p, code: p?.StartPointCode })),
    ...ensureArray(courseData.Control).map(p => ({ p, code: p?.ControlCode })),
    ...ensureArray(courseData.FinishPoint).map(p => ({ p, code: p?.FinishPointCode })),
  ]
  points.forEach(({ p, code }) => {
    const map = readXY(p?.MapPosition)
    const world = readXY(p?.ControlPosition)
    if (!map || !world) return
    if (!isBritishNationalGrid(world.x, world.y)) {
      throw new Error(
        `IOF XML 2.0: control ${code} position (${world.x}, ${world.y}) is not in British ` +
          'National Grid coordinates. Please export the courses as IOF XML 3.0 instead.'
      )
    }
    pairs.push({ label: code !== undefined ? String(code) : undefined, map, world })
  })

  if (pairs.length === 0) {
    throw new Error(
      'The IOF XML file has no controls with both MapPosition and ControlPosition, ' +
        'so it cannot be used to georeference the Purple Pen file'
    )
  }

  const transform = fitAffine(pairs)
  return {
    frame: 'British National Grid',
    pairs,
    transform,
    stats: computeFitStats(transform, pairs),
    mapToLatLng: point => {
      const w = applyAffine(transform, point)
      return bngToLatLng(w.x, w.y)
    },
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function georeferenceFromIOFv3(raceCourseData: any[]): MapGeoreference {
  const raw: { label?: string; map: Point; position: Position }[] = []
  raceCourseData.forEach(race => {
    ensureArray(race?.Control).forEach(control => {
      const map = readXY(control?.MapPosition)
      const lat = Number(control?.Position?.['@_lat'])
      const lng = Number(control?.Position?.['@_lng'])
      if (!map || !Number.isFinite(lat) || !Number.isFinite(lng)) return
      raw.push({
        label: control?.Id !== undefined ? String(control.Id) : undefined,
        map,
        position: { lat, lng },
      })
    })
  })

  if (raw.length === 0) {
    throw new Error(
      'The IOF XML file has no controls with both MapPosition and Position, ' +
        'so it cannot be used to georeference the Purple Pen file'
    )
  }

  const meanLng = raw.reduce((s, r) => s + r.position.lng, 0) / raw.length
  const zone = getUTMZone(meanLng)
  const pairs: ControlPointPair[] = raw.map(r => ({
    label: r.label,
    map: r.map,
    world: latLngToUTMZone(r.position, zone),
  }))

  const transform = fitAffine(pairs)
  return {
    frame: `UTM zone ${zone}N`,
    pairs,
    transform,
    stats: computeFitStats(transform, pairs),
    mapToLatLng: point => {
      const w = applyAffine(transform, point)
      return utmToLatLng(w.x, w.y, zone)
    },
  }
}

/**
 * Count how many reference points have a map point within `toleranceMm` of them.
 * Used to check that two files describe the same map.
 */
export function countMatchingMapPoints(
  pairs: ControlPointPair[],
  mapPoints: Point[],
  toleranceMm: number
): number {
  return pairs.filter(pair =>
    mapPoints.some(p => Math.hypot(p.x - pair.map.x, p.y - pair.map.y) <= toleranceMm)
  ).length
}
