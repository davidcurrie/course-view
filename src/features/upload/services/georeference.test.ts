import { describe, it, expect } from 'vitest'
import {
  ControlPointPair,
  applyAffine,
  computeFitStats,
  countMatchingMapPoints,
  fitAffine,
  georeferenceFromIOFXml,
} from './georeference'
import { bngToLatLng } from '../../../shared/utils/projection'

// Similar to the Ashley Walk event: 10 m/mm, rotated -0.45°, BNG offset
const theta = (-0.45 * Math.PI) / 180
const known = {
  a: 10 * Math.cos(theta),
  b: -10 * Math.sin(theta),
  c: 423000,
  d: 10 * Math.sin(theta),
  e: 10 * Math.cos(theta),
  f: 112000,
}

const mapPoints = [
  { x: -501.2, y: 294.6 },
  { x: -447.5, y: 270.7 },
  { x: -469.0, y: 269.7 },
  { x: -505.3, y: 278.5 },
  { x: -422.9, y: 329.7 },
]

const exactPairs: ControlPointPair[] = mapPoints.map(map => ({ map, world: applyAffine(known, map) }))

describe('fitAffine', () => {
  it('recovers a known scale, rotation and offset exactly', () => {
    const t = fitAffine(exactPairs)
    expect(t.a).toBeCloseTo(known.a, 9)
    expect(t.b).toBeCloseTo(known.b, 9)
    expect(t.d).toBeCloseTo(known.d, 9)
    expect(t.e).toBeCloseTo(known.e, 9)
    expect(t.c).toBeCloseTo(known.c, 5)
    expect(t.f).toBeCloseTo(known.f, 5)

    const stats = computeFitStats(t, exactPairs)
    expect(stats.pointCount).toBe(5)
    expect(stats.maxResidual).toBeLessThan(1e-6)
    expect(stats.scale).toBeCloseTo(10, 9)
    expect(stats.rotationDegrees).toBeCloseTo(-0.45, 9)
  })

  it('reports residuals for rounded world coordinates', () => {
    const rounded = exactPairs.map(p => ({
      map: p.map,
      world: { x: Math.round(p.world.x), y: Math.round(p.world.y) },
    }))
    const stats = computeFitStats(fitAffine(rounded), rounded)
    expect(stats.maxResidual).toBeGreaterThan(0)
    expect(stats.maxResidual).toBeLessThan(1)
    expect(stats.rmsResidual).toBeLessThanOrEqual(stats.maxResidual)
  })

  it('needs at least three points', () => {
    expect(() => fitAffine(exactPairs.slice(0, 2))).toThrow(/at least 3/)
  })

  it('rejects collinear points', () => {
    const collinear = [0, 1, 2].map(i => ({ map: { x: i, y: i }, world: { x: i * 10, y: i * 10 } }))
    expect(() => fitAffine(collinear)).toThrow(/collinear/)
  })
})

describe('georeferenceFromIOFXml', () => {
  it('pairs MapPosition with British National Grid ControlPosition (IOF 2.0)', () => {
    const xml = `<CourseData>
      <IOFVersion version="2.0.3" />
      <Map><Scale>10000</Scale><MapPosition x="-585" y="357" /></Map>
      <StartPoint><StartPointCode>STA1</StartPointCode><ControlPosition x="418000" y="115000" /><MapPosition x="0" y="0" /></StartPoint>
      <Control><ControlCode>31</ControlCode><ControlPosition x="418100" y="115000" /><MapPosition x="10" y="0" /></Control>
      <Control><ControlCode>32</ControlCode><ControlPosition x="418000" y="115100" /><MapPosition x="0" y="10" /></Control>
      <FinishPoint><FinishPointCode>FIN1</FinishPointCode><ControlPosition x="418100" y="115100" /><MapPosition x="10" y="10" /></FinishPoint>
      <Course><CourseName>A</CourseName></Course>
    </CourseData>`
    const geo = georeferenceFromIOFXml(xml)
    expect(geo.frame).toBe('British National Grid')
    expect(geo.pairs.map(p => p.label)).toEqual(['STA1', '31', '32', 'FIN1'])
    expect(geo.stats.scale).toBeCloseTo(10, 9)

    const pos = geo.mapToLatLng({ x: 5, y: 5 })
    const expected = bngToLatLng(418050, 115050)
    expect(pos.lat).toBeCloseTo(expected.lat, 9)
    expect(pos.lng).toBeCloseTo(expected.lng, 9)
  })

  it('pairs MapPosition with lat/lng Position in a UTM frame (IOF 3.0)', () => {
    // Points 100 m apart on a 1:10000 map (10 mm)
    const xml = `<CourseData xmlns="http://www.orienteering.org/datastandard/3.0">
      <RaceCourseData>
        <Control type="Start"><Id>S1</Id><Position lng="-1.7400" lat="50.9300" /><MapPosition x="0" y="0" unit="mm" /></Control>
        <Control><Id>31</Id><Position lng="-1.738578" lat="50.9300" /><MapPosition x="10" y="0" unit="mm" /></Control>
        <Control><Id>32</Id><Position lng="-1.7400" lat="50.930899" /><MapPosition x="0" y="10" unit="mm" /></Control>
        <Course><Name>A</Name></Course>
      </RaceCourseData>
    </CourseData>`
    const geo = georeferenceFromIOFXml(xml)
    expect(geo.frame).toBe('UTM zone 30N')
    expect(geo.stats.scale).toBeCloseTo(10, 0)

    const start = geo.mapToLatLng({ x: 0, y: 0 })
    expect(start.lat).toBeCloseTo(50.93, 6)
    expect(start.lng).toBeCloseTo(-1.74, 6)
  })

  it('fails clearly when there are no map positions', () => {
    const xml = `<CourseData><Control><ControlCode>31</ControlCode><ControlPosition x="418100" y="115000" /></Control><Course /></CourseData>`
    expect(() => georeferenceFromIOFXml(xml)).toThrow(/MapPosition/)
  })

  it('rejects IOF 2.0 positions that are not British National Grid', () => {
    const xml = `<CourseData><Control><ControlCode>31</ControlCode><ControlPosition x="-5" y="3" /><MapPosition x="1" y="1" /></Control><Course /></CourseData>`
    expect(() => georeferenceFromIOFXml(xml)).toThrow(/British National Grid/)
  })
})

describe('countMatchingMapPoints', () => {
  it('counts reference points that have a nearby map point', () => {
    const pairs = exactPairs.slice(0, 3)
    const points = [
      { x: -501.217, y: 294.621 }, // within tolerance of the first
      { x: -447.5, y: 272.0 }, // 1.3 mm away from the second
    ]
    expect(countMatchingMapPoints(pairs, points, 1)).toBe(1)
    expect(countMatchingMapPoints(pairs, points, 2)).toBe(2)
  })
})
