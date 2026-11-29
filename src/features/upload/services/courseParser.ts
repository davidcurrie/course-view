import { XMLParser } from 'fast-xml-parser'
import { Course, Control, Position } from '../../../shared/types'
import { bngToLatLng, isBritishNationalGrid } from '../../../shared/utils/projection'

interface IOFControl {
  '@_type'?: string
  Id: string
  Position: {
    '@_lat': string
    '@_lng': string
  }
  Code?: string
}

interface IOFCourseControl {
  '@_type': 'Start' | 'Control' | 'Finish'
  Control: string // Control ID reference
  MapText?: string
}

interface IOFCourse {
  Name: string
  CourseControl: IOFCourseControl | IOFCourseControl[]
}

interface IOFData {
  CourseData: {
    RaceCourseData?: {
      Control?: IOFControl | IOFControl[]
      Course?: IOFCourse | IOFCourse[]
    }
  } & IOFv2CourseData
}

// IOF XML 2.0.3 structures (as exported by e.g. Purple Pen / OCAD)
interface IOFv2Point {
  StartPointCode?: string | number
  FinishPointCode?: string | number
  ControlCode?: string | number
  ControlPosition?: {
    '@_x': number | string
    '@_y': number | string
  }
}

interface IOFv2CourseControl {
  Sequence?: number | string
  ControlCode: string | number
}

interface IOFv2CourseVariation {
  CourseVariationId?: string | number
  Name?: string
  StartPointCode?: string | number
  CourseControl?: IOFv2CourseControl | IOFv2CourseControl[]
  FinishPointCode?: string | number
}

interface IOFv2Course {
  CourseName?: string | number
  CourseVariation?: IOFv2CourseVariation | IOFv2CourseVariation[]
}

interface IOFv2CourseData {
  StartPoint?: IOFv2Point | IOFv2Point[]
  Control?: IOFv2Point | IOFv2Point[]
  FinishPoint?: IOFv2Point | IOFv2Point[]
  Course?: IOFv2Course | IOFv2Course[]
}

/**
 * Generate a distinct color for a course
 */
export function generateCourseColor(index: number): string {
  const colors = [
    '#FF6B35', // Orange
    '#004E89', // Blue
    '#F7B801', // Yellow
    '#6A0572', // Purple
    '#00C9A7', // Teal
    '#C20114', // Red
    '#6A994E', // Green
    '#BC4B51', // Rose
    '#457B9D', // Steel Blue
    '#F77F00', // Dark Orange
    '#D62828', // Crimson
    '#003049', // Dark Blue
    '#FCBF49', // Gold
    '#8338EC', // Violet
    '#14213D', // Navy
  ]

  // If we have more courses than colors, generate more
  if (index < colors.length) {
    return colors[index]
  }

  // Generate a hue-based color
  const hue = (index * 137.5) % 360 // Golden angle for better distribution
  return `hsl(${hue}, 70%, 50%)`
}

/**
 * Ensure value is an array
 */
function ensureArray<T>(value: T | T[] | undefined): T[] {
  if (!value) return []
  return Array.isArray(value) ? value : [value]
}

/**
 * Parse IOF XML v3 course data
 */
export async function parseCourseData(xmlContent: string): Promise<Course[]> {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    parseAttributeValue: true,
  })

  const data: IOFData = parser.parse(xmlContent)

  if (!data.CourseData) {
    throw new Error('Invalid IOF XML: No CourseData found')
  }

  if (!data.CourseData.RaceCourseData) {
    if (data.CourseData.Course) {
      return parseIOFv2CourseData(data.CourseData)
    }
    throw new Error('Invalid IOF XML: No RaceCourseData found')
  }

  const raceData = data.CourseData.RaceCourseData

  // Parse all controls into a map (indexed by ID)
  const controlsMap = new Map<string, IOFControl>()
  const controls = ensureArray(raceData.Control)

  controls.forEach(control => {
    if (control.Id) {
      controlsMap.set(control.Id, control)
    }
  })

  // Parse courses
  const iofCourses = ensureArray(raceData.Course)
  const courses: Course[] = []

  iofCourses.forEach((iofCourse, index) => {
    const courseControls = ensureArray(iofCourse.CourseControl)

    let start: Position | null = null
    let finish: Position | null = null
    const controls: Control[] = []
    let controlSequence = 0

    courseControls.forEach(cc => {
      const controlId = cc.Control

      if (!controlId) {
        return // Skip if no control ID
      }

      const control = controlsMap.get(controlId)
      if (!control?.Position) {
        console.warn(`Control ${controlId} not found or has no position`)
        return
      }

      const position: Position = {
        lat: parseFloat(control.Position['@_lat']),
        lng: parseFloat(control.Position['@_lng']),
      }

      if (cc['@_type'] === 'Start') {
        start = position
      } else if (cc['@_type'] === 'Finish') {
        finish = position
      } else if (cc['@_type'] === 'Control') {
        controlSequence++
        controls.push({
          id: controlId,
          code: control.Id, // Use ID as code if no Code element
          position,
          number: controlSequence,
        })
      }
    })

    // Only add course if it has start, finish, and at least one control
    if (start && finish && controls.length > 0) {
      courses.push({
        id: `course-${index}`,
        name: iofCourse.Name || `Course ${index + 1}`,
        controls,
        start,
        finish,
        color: generateCourseColor(index),
        visible: true, // All courses visible by default
      })
    }
  })

  if (courses.length === 0) {
    throw new Error('No valid courses found in IOF XML')
  }

  return courses
}

/**
 * Parse IOF XML v2.0.3 course data.
 *
 * Positions are given as projected map coordinates (ControlPosition x/y in metres).
 * Only British National Grid coordinates are currently supported.
 */
function parseIOFv2CourseData(courseData: IOFv2CourseData): Course[] {
  const toPosition = (point: IOFv2Point, code: string): Position => {
    const x = Number(point.ControlPosition?.['@_x'])
    const y = Number(point.ControlPosition?.['@_y'])
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new Error(`IOF XML 2.0: control ${code} has no ControlPosition`)
    }
    if (!isBritishNationalGrid(x, y)) {
      throw new Error(
        `IOF XML 2.0: control ${code} position (${x}, ${y}) is not in British National Grid ` +
          'coordinates. Please export the courses as IOF XML 3.0 instead.'
      )
    }
    return bngToLatLng(x, y)
  }

  const indexPoints = (points: IOFv2Point[], codeOf: (p: IOFv2Point) => unknown) => {
    const map = new Map<string, Position>()
    points.forEach(point => {
      const code = codeOf(point)
      if (code === undefined || code === null || code === '') return
      map.set(String(code), toPosition(point, String(code)))
    })
    return map
  }

  const starts = indexPoints(ensureArray(courseData.StartPoint), p => p.StartPointCode)
  const finishes = indexPoints(ensureArray(courseData.FinishPoint), p => p.FinishPointCode)
  const controlPositions = indexPoints(ensureArray(courseData.Control), p => p.ControlCode)

  const courses: Course[] = []

  ensureArray(courseData.Course).forEach(iofCourse => {
    const variations = ensureArray(iofCourse.CourseVariation)

    variations.forEach(variation => {
      const index = courses.length
      const start = starts.get(String(variation.StartPointCode))
      const finish = finishes.get(String(variation.FinishPointCode))

      const courseControls = ensureArray(variation.CourseControl)
        .slice()
        .sort((a, b) => Number(a.Sequence ?? 0) - Number(b.Sequence ?? 0))

      const controls: Control[] = []
      courseControls.forEach(cc => {
        const code = String(cc.ControlCode)
        const position = controlPositions.get(code)
        if (!position) {
          console.warn(`Control ${code} not found or has no position`)
          return
        }
        controls.push({
          id: code,
          code,
          position,
          number: controls.length + 1,
        })
      })

      if (!start || !finish || controls.length === 0) {
        return
      }

      const baseName = iofCourse.CourseName !== undefined ? String(iofCourse.CourseName) : ''
      const variationName =
        variations.length > 1
          ? ` ${variation.Name ?? variation.CourseVariationId ?? variations.indexOf(variation) + 1}`
          : ''

      courses.push({
        id: `course-${index}`,
        name: `${baseName || `Course ${index + 1}`}${variationName}`,
        controls,
        start,
        finish,
        color: generateCourseColor(index),
        visible: true,
      })
    })
  })

  if (courses.length === 0) {
    throw new Error('No valid courses found in IOF XML')
  }

  return courses
}
