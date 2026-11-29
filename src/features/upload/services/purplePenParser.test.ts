import { describe, it, expect } from 'vitest'
import { buildCoursesFromPurplePen, importPurplePen, legKey, parsePurplePen } from './purplePenParser'
import { Point } from './georeference'
import { bngToLatLng } from '../../../shared/utils/projection'

// A small Purple Pen file. Course-control IDs are deliberately out of order so the
// linked list (not document order) must determine the course order, and a map issue
// point comes before the start.
const PPEN = `\uFEFF<course-scribe-event>
  <event id="1">
    <title>Test Event</title>
  </event>
  <control id="1" kind="start">
    <location x="0" y="0" />
    <description box="D" iof-2004-ref="5.2" />
    <description box="E" iof-2004-ref="5.2" />
    <description box="F" iof-2004-ref="10.1" />
  </control>
  <control id="2" kind="finish">
    <location x="10" y="0" />
    <description box="all" iof-2004-ref="14.3" />
  </control>
  <control id="3" kind="normal">
    <code>213</code>
    <location x="0" y="10" />
    <description box="C" iof-2004-ref="0.2NE" />
    <description box="D" iof-2004-ref="1.8" />
    <description box="G" iof-2004-ref="11.8SE" />
  </control>
  <control id="4" kind="normal">
    <code>044</code>
    <location x="10" y="10" />
    <description box="D" iof-2004-ref="1.10" />
  </control>
  <control id="5" kind="map-issue" map-issue-location="beginning">
    <location x="-5" y="0" />
    <description box="all" iof-2004-ref="13.6" />
  </control>
  <course id="7" kind="normal" order="2">
    <name>Long</name>
    <first course-control="50" />
    <options print-scale="10000" climb="80" description-kind="symbols" />
  </course>
  <course id="8" kind="normal" order="1">
    <name>Short</name>
    <first course-control="60" />
    <options print-scale="10000" climb="0" description-kind="text" />
  </course>
  <course-control id="50" control="5">
    <next course-control="9" />
  </course-control>
  <course-control id="9" control="1">
    <next course-control="31" />
  </course-control>
  <course-control id="31" control="4">
    <next course-control="12" />
    <number-location x="1" y="1" />
  </course-control>
  <course-control id="12" control="3">
    <next course-control="2" />
  </course-control>
  <course-control id="2" control="2" />
  <course-control id="60" control="1">
    <next course-control="61" />
  </course-control>
  <course-control id="61" control="3">
    <next course-control="62" />
  </course-control>
  <course-control id="62" control="2" />
  <leg id="1" start-control="4" end-control="3">
    <bends>
      <location x="5" y="12" />
    </bends>
  </leg>
  <special-object id="1" kind="text">
    <text>Hello</text>
    <location x="0" y="0" />
    <courses>
      <course course="7" />
    </courses>
  </special-object>
</course-scribe-event>
`

describe('parsePurplePen', () => {
  it('parses controls with kind, code, location and description boxes', () => {
    const event = parsePurplePen(PPEN)
    expect(event.title).toBe('Test Event')
    expect(event.controls.size).toBe(5)

    const control = event.controls.get('3')!
    expect(control.kind).toBe('normal')
    expect(control.code).toBe('213')
    expect(control.location).toEqual({ x: 0, y: 10 })
    expect(control.description.columns).toEqual({
      C: { ref: '0.2NE' },
      D: { ref: '1.8' },
      G: { ref: '11.8SE' },
    })

    expect(event.controls.get('2')!.description.row).toEqual({ ref: '14.3' })
    expect(event.controls.get('5')!.kind).toBe('map-issue')
  })

  it('keeps refs and codes as strings', () => {
    const event = parsePurplePen(PPEN)
    // "1.10" must not be read as the number 1.1, and leading zeros are kept
    expect(event.controls.get('4')!.description.columns!.D).toEqual({ ref: '1.10' })
    expect(event.controls.get('4')!.code).toBe('044')
  })

  it('follows the course-control linked list and sorts courses by order', () => {
    const event = parsePurplePen(PPEN)
    expect(event.courses.map(c => c.name)).toEqual(['Short', 'Long'])
    expect(event.courses[1].controlIds).toEqual(['5', '1', '4', '3', '2'])
    expect(event.courses[0].controlIds).toEqual(['1', '3', '2'])
    expect(event.courses[1].climb).toBe(80)
    expect(event.courses[0].climb).toBeUndefined()
    expect(event.courses[1].descriptionKind).toBe('symbols')
  })

  it('stops on a cycle in the linked list', () => {
    const cyclic = PPEN.replace('<course-control id="62" control="2" />',
      '<course-control id="62" control="2"><next course-control="60" /></course-control>')
    const event = parsePurplePen(cyclic)
    expect(event.courses[0].controlIds).toEqual(['1', '3', '2'])
  })

  it('rejects files that are not Purple Pen files', () => {
    expect(() => parsePurplePen('<CourseData></CourseData>')).toThrow(/Purple Pen/)
  })
})

describe('buildCoursesFromPurplePen', () => {
  const toLatLng = (p: Point) => ({ lat: 50 + p.y / 1000, lng: -1 + p.x / 1000 })

  it('numbers controls, skipping start, finish and map issue point', () => {
    const { courses, warnings } = buildCoursesFromPurplePen(parsePurplePen(PPEN), toLatLng)
    expect(warnings).toEqual([])
    const long = courses.find(c => c.name === 'Long')!

    expect(long.controls.map(c => [c.number, c.code])).toEqual([
      [1, '044'],
      [2, '213'],
    ])
    expect(long.start).toEqual({ lat: 50, lng: -1 })
    expect(long.finish).toEqual({ lat: 50, lng: -0.99 })
    expect(long.climb).toBe(80)
    expect(long.mapIssue).toEqual({
      position: { lat: 50, lng: -1.005 },
      description: { row: { ref: '13.6' } },
    })
    expect(long.startDescription?.columns?.F).toEqual({ ref: '10.1' })
    expect(long.finishDescription?.row).toEqual({ ref: '14.3' })
    expect(long.controls[1].controlDescription?.columns?.G).toEqual({ ref: '11.8SE' })
  })

  it('places control numbers at the Purple Pen number location, relative to the control', () => {
    const event = parsePurplePen(PPEN)
    expect(event.courses[1].numberOffsets).toEqual([undefined, undefined, { x: 1, y: 1 }, undefined, undefined])

    const { courses } = buildCoursesFromPurplePen(event, toLatLng)
    const long = courses.find(c => c.name === 'Long')!
    // Control 044 is at (10, 10); its number is offset by (1, 1)
    expect(long.controls[0].numberPosition).toEqual(toLatLng({ x: 11, y: 11 }))
    // No number location: left for automatic placement
    expect(long.controls[1].numberPosition).toBeUndefined()
  })

  it('takes leg bends from Purple Pen legs, for every course that runs the leg', () => {
    const event = parsePurplePen(PPEN)
    expect(event.legBends.get(legKey('4', '3'))).toEqual([{ x: 5, y: 12 }])

    const { courses } = buildCoursesFromPurplePen(event, toLatLng)
    const long = courses.find(c => c.name === 'Long')!
    // Legs: start → 044, 044 → 213 (bent), 213 → finish
    expect(long.legBends).toEqual([[], [toLatLng({ x: 5, y: 12 })], []])
    // Short doesn't run 044 → 213, so its legs are straight
    expect(courses.find(c => c.name === 'Short')!.legBends).toBeUndefined()
  })

  it('uses control codes as IDs so shared controls are tracked together', () => {
    const { courses } = buildCoursesFromPurplePen(parsePurplePen(PPEN), toLatLng)
    expect(courses[0].controls[0].id).toBe('213')
    expect(courses[1].controls[1].id).toBe('213')
    expect(courses.map(c => c.id)).toEqual(['course-0', 'course-1'])
  })

  it('skips courses without a finish and warns', () => {
    const noFinish = PPEN.replace('<course-control id="62" control="2" />', '<course-control id="62" control="4" />')
    const { courses, warnings } = buildCoursesFromPurplePen(parsePurplePen(noFinish), toLatLng)
    expect(courses.map(c => c.name)).toEqual(['Long'])
    expect(warnings).toEqual(['Short: skipped because it has no finish'])
  })
})

describe('importPurplePen', () => {
  // IOF XML 2.0 for the same map: BNG = 10 m/mm, offset (418000, 115000)
  const iofXml = (points: [string, number, number][], worldOf = (x: number, y: number) => [418000 + 10 * x, 115000 + 10 * y]) => `<?xml version="1.0"?>
<CourseData>
  <IOFVersion version="2.0.3" />
  ${points
    .map(([code, x, y]) => {
      const [wx, wy] = worldOf(x, y)
      return `<Control><ControlCode>${code}</ControlCode><ControlPosition x="${wx}" y="${wy}" /><MapPosition x="${x}" y="${y}" /></Control>`
    })
    .join('\n  ')}
</CourseData>`

  // Old control codes: matching must be by map position, not code
  const matching: [string, number, number][] = [
    ['31', 0, 0],
    ['32', 10, 0],
    ['33', 0, 10],
    ['34', 10, 10],
  ]

  it('georeferences Purple Pen locations with no warnings when the files match', () => {
    const result = importPurplePen(PPEN, iofXml(matching))
    expect(result.warnings).toEqual([])
    expect(result.georeference.stats.maxResidual).toBeLessThan(1e-6)
    expect(result.georeference.stats.scale).toBeCloseTo(10, 6)

    const short = result.courses[0]
    // Control 213 at map (0, 10) → BNG (418000, 115100)
    const expected = bngToLatLng(418000, 115100)
    expect(short.controls[0].position.lat).toBeCloseTo(expected.lat, 9)
    expect(short.controls[0].position.lng).toBeCloseTo(expected.lng, 9)
  })

  it('warns when the IOF XML positions disagree by more than a few metres', () => {
    const skewed = iofXml(matching, (x, y) => [418000 + 10 * x + (x === 10 && y === 10 ? 40 : 0), 115000 + 10 * y])
    const result = importPurplePen(PPEN, skewed)
    expect(result.georeference.stats.maxResidual).toBeGreaterThan(4)
    expect(result.warnings).toHaveLength(1)
    expect(result.warnings[0]).toMatch(/disagree by up to 10\.0 m/)
  })

  it('warns when the IOF XML does not match the Purple Pen control locations', () => {
    const elsewhere: [string, number, number][] = [
      ['31', 100, 100],
      ['32', 120, 100],
      ['33', 100, 120],
    ]
    const result = importPurplePen(PPEN, iofXml(elsewhere))
    expect(result.warnings).toHaveLength(1)
    expect(result.warnings[0]).toMatch(/Only 0 of 3 controls/)
  })
})
