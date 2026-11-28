import { describe, it, expect } from 'vitest'
import { parseCourseData } from './courseParser'

// Trimmed IOF XML 2.0.3 export (Purple Pen) with British National Grid positions
const IOF_V2_XML = `<?xml version="1.0" encoding="utf-8"?>
<CourseData>
  <IOFVersion version="2.0.3" />
  <Map><Scale>10000</Scale><MapPosition x="-585.43" y="357.34" /></Map>
  <StartPoint>
    <StartPointCode>STA1</StartPointCode>
    <ControlPosition x="418011" y="114985" />
    <MapPosition x="-501.22" y="294.62" />
  </StartPoint>
  <Control>
    <ControlCode>36</ControlCode>
    <ControlPosition x="418250" y="115039" />
  </Control>
  <Control>
    <ControlCode>38</ControlCode>
    <ControlPosition x="418401" y="115181" />
  </Control>
  <FinishPoint>
    <FinishPointCode>FIN1</FinishPointCode>
    <ControlPosition x="417775" y="114904" />
  </FinishPoint>
  <Course>
    <CourseName>Yellow</CourseName>
    <CourseId>0</CourseId>
    <CourseVariation>
      <CourseVariationId>0</CourseVariationId>
      <StartPointCode>STA1</StartPointCode>
      <CourseControl><Sequence>2</Sequence><ControlCode>38</ControlCode></CourseControl>
      <CourseControl><Sequence>1</Sequence><ControlCode>36</ControlCode></CourseControl>
      <FinishPointCode>FIN1</FinishPointCode>
    </CourseVariation>
  </Course>
</CourseData>`

describe('parseCourseData - IOF XML 2.0', () => {
  it('parses courses and converts British National Grid to lat/lng', async () => {
    const courses = await parseCourseData(IOF_V2_XML)

    expect(courses).toHaveLength(1)
    const [course] = courses
    expect(course.name).toBe('Yellow')
    expect(course.controls.map(c => [c.code, c.number])).toEqual([
      ['36', 1],
      ['38', 2],
    ])

    // Control 36 at TQ/SU 418250, 115039 (Ashley Walk, New Forest)
    expect(course.controls[0].position.lat).toBeCloseTo(50.93451, 4)
    expect(course.controls[0].position.lng).toBeCloseTo(-1.74166, 4)
    expect(course.start.lat).toBeCloseTo(50.934, 2)
    expect(course.finish.lng).toBeCloseTo(-1.752, 2)
  })

  it('rejects positions that are not British National Grid', async () => {
    const xml = IOF_V2_XML.replace('x="418250" y="115039"', 'x="-50" y="20"')
    await expect(parseCourseData(xml)).rejects.toThrow(/British National Grid/)
  })
})
