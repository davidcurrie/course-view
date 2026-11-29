import { describe, it, expect } from 'vitest'
import type { Course } from '../../../shared/types'
import { applySharedCourseDetails, buildSharedCourseDetails } from './eventSharer'

const baseCourse = (name: string): Course => ({
  id: 'course-0',
  name,
  start: { lat: 50.93, lng: -1.74 },
  finish: { lat: 50.931, lng: -1.741 },
  color: '#000',
  visible: true,
  controls: [
    { id: '213', code: '213', number: 1, position: { lat: 50.932, lng: -1.742 } },
    { id: '214', code: '214', number: 2, position: { lat: 50.933, lng: -1.743 } },
  ],
})

describe('shared course details', () => {
  it('is omitted for events without descriptions', () => {
    expect(buildSharedCourseDetails([baseCourse('Yellow')])).toBeUndefined()
  })

  it('round-trips descriptions, climb and map issue point', () => {
    const course: Course = {
      ...baseCourse('Yellow'),
      climb: 30,
      startDescription: { columns: { D: { ref: '5.2' } } },
      finishDescription: { row: { ref: '14.3' } },
      mapIssue: { position: { lat: 50.929, lng: -1.74 }, description: { row: { ref: '13.6' } } },
      controls: [
        { ...baseCourse('Yellow').controls[0], controlDescription: { columns: { D: { ref: '1.8' } } } },
        baseCourse('Yellow').controls[1],
      ],
    }
    // Serialise as the manifest would be
    const details = JSON.parse(JSON.stringify(buildSharedCourseDetails([course])))
    const [restored] = applySharedCourseDetails([baseCourse('Yellow')], details)
    expect(restored).toEqual(course)
  })

  it('round-trips control number positions', () => {
    const course: Course = {
      ...baseCourse('Yellow'),
      controls: [
        baseCourse('Yellow').controls[0],
        { ...baseCourse('Yellow').controls[1], numberPosition: { lat: 50.9335, lng: -1.7435 } },
      ],
    }
    const details = JSON.parse(JSON.stringify(buildSharedCourseDetails([course])))
    expect(details[0].numberPositions).toEqual([null, { lat: 50.9335, lng: -1.7435 }])
    const [restored] = applySharedCourseDetails([baseCourse('Yellow')], details)
    expect(restored).toEqual(course)
  })

  it('round-trips leg bends', () => {
    const course: Course = {
      ...baseCourse('Yellow'),
      legBends: [[], [{ lat: 50.9325, lng: -1.744 }], []],
    }
    const details = JSON.parse(JSON.stringify(buildSharedCourseDetails([course])))
    const [restored] = applySharedCourseDetails([baseCourse('Yellow')], details)
    expect(restored).toEqual(course)
  })

  it('leaves courses unchanged when details do not line up', () => {
    const details = buildSharedCourseDetails([
      { ...baseCourse('Orange'), climb: 10 },
    ])
    expect(applySharedCourseDetails([baseCourse('Yellow')], details)).toEqual([baseCourse('Yellow')])
    expect(applySharedCourseDetails([baseCourse('Yellow')], undefined)).toEqual([baseCourse('Yellow')])
  })
})
