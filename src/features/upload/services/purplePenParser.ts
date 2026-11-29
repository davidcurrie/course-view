import { XMLParser } from 'fast-xml-parser'
import {
  Control,
  ControlDescription,
  Course,
  DescriptionCell,
  DescriptionColumn,
  Position,
} from '../../../shared/types'
import { generateCourseColor } from './courseParser'
import {
  MAX_ACCEPTABLE_RESIDUAL_M,
  MapGeoreference,
  Point,
  countMatchingMapPoints,
  georeferenceFromIOFXml,
} from './georeference'

export type PurplePenControlKind = 'start' | 'finish' | 'normal' | 'map-issue' | string

export interface PurplePenControl {
  id: string
  kind: PurplePenControlKind
  code?: string
  /** Position in map millimetres */
  location: Point
  description: ControlDescription
}

export interface PurplePenCourse {
  id: string
  name: string
  order: number
  climb?: number
  descriptionKind?: string
  /** Control IDs in course order, following the course-control linked list */
  controlIds: string[]
  /**
   * Aligned with `controlIds`: the control number's position relative to the control
   * (map millimetres), when the course setter placed it by hand.
   */
  numberOffsets: (Point | undefined)[]
}

export interface PurplePenEvent {
  title?: string
  controls: Map<string, PurplePenControl>
  courses: PurplePenCourse[]
  /**
   * Bend points (map millimetres) for legs the course setter bent, keyed by
   * `legKey(startControlId, endControlId)`. Shared by every course that runs the leg.
   */
  legBends: Map<string, Point[]>
}

/** Key for a leg between two Purple Pen control IDs */
export function legKey(startControlId: string, endControlId: string): string {
  return `${startControlId}>${endControlId}`
}

const COLUMNS: DescriptionColumn[] = ['C', 'D', 'E', 'F', 'G', 'H']

// Elements that can repeat; always parse them as arrays.
const ARRAY_ELEMENTS = new Set([
  'course-scribe-event.control',
  'course-scribe-event.control.description',
  'course-scribe-event.course',
  'course-scribe-event.course-control',
  'course-scribe-event.course-control.next',
  'course-scribe-event.leg',
  'course-scribe-event.leg.bends.location',
])

/* eslint-disable @typescript-eslint/no-explicit-any */

function attr(node: any, name: string): string | undefined {
  const value = node?.[`@_${name}`]
  return value === undefined || value === null ? undefined : String(value)
}

function text(node: any): string | undefined {
  if (node === undefined || node === null) return undefined
  if (typeof node === 'object') {
    const t = node['#text']
    return t === undefined ? undefined : String(t).trim()
  }
  return String(node).trim()
}

function parseDescriptions(nodes: any[]): ControlDescription {
  const description: ControlDescription = {}
  nodes.forEach(node => {
    const box = attr(node, 'box')
    const cell: DescriptionCell = {}
    const ref = attr(node, 'iof-2004-ref')
    const cellText = attr(node, 'text') ?? text(node)
    if (ref) cell.ref = ref
    if (cellText) cell.text = cellText
    if (!cell.ref && !cell.text) return

    if (box === 'all') {
      description.row = cell
    } else if (box && (COLUMNS as string[]).includes(box)) {
      description.columns = { ...description.columns, [box as DescriptionColumn]: cell }
    }
  })
  return description
}

/**
 * Parse a Purple Pen (.ppen) event file.
 *
 * Reads controls (kind, code, location, description boxes) and courses (with the
 * course-control linked list resolved into an ordered list of control IDs).
 * Leg bends, special objects and print areas are ignored.
 */
export function parsePurplePen(content: string): PurplePenEvent {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    // Keep values as strings: "1.10" must not become 1.1, and codes may have leading zeros
    parseAttributeValue: false,
    parseTagValue: false,
    isArray: (_name, jpath) => ARRAY_ELEMENTS.has(String(jpath)),
  })

  const data = parser.parse(content.replace(/^\uFEFF/, ''))
  const root = data?.['course-scribe-event']
  if (!root) {
    throw new Error('Invalid Purple Pen file: no course-scribe-event element found')
  }

  const controls = new Map<string, PurplePenControl>()
  const controlNodes: any[] = root.control ?? []
  controlNodes.forEach((node: any) => {
    const id = attr(node, 'id')
    const x = Number(attr(node.location, 'x'))
    const y = Number(attr(node.location, 'y'))
    if (!id || !Number.isFinite(x) || !Number.isFinite(y)) return
    controls.set(id, {
      id,
      kind: attr(node, 'kind') ?? 'normal',
      code: text(node.code) || undefined,
      location: { x, y },
      description: parseDescriptions(node.description ?? []),
    })
  })

  const courseControls = new Map<string, { control: string; next?: string; numberOffset?: Point }>()
  const courseControlNodes: any[] = root['course-control'] ?? []
  courseControlNodes.forEach((node: any) => {
    const id = attr(node, 'id')
    const control = attr(node, 'control')
    if (!id || !control) return
    const next = (node.next ?? [])
      .map((n: any) => attr(n, 'course-control'))
      .find((n: string | undefined) => n !== undefined)
    const nx = Number(attr(node['number-location'], 'x'))
    const ny = Number(attr(node['number-location'], 'y'))
    const numberOffset =
      node['number-location'] && Number.isFinite(nx) && Number.isFinite(ny) ? { x: nx, y: ny } : undefined
    courseControls.set(id, { control, next, numberOffset })
  })

  const courses: PurplePenCourse[] = []
  const courseNodes: any[] = root.course ?? []
  courseNodes.forEach((node: any, index: number) => {
    const id = attr(node, 'id') ?? String(index)
    const controlIds: string[] = []
    const numberOffsets: (Point | undefined)[] = []
    const seen = new Set<string>()
    let current = attr(node.first, 'course-control')
    while (current !== undefined && !seen.has(current)) {
      seen.add(current)
      const cc = courseControls.get(current)
      if (!cc) break
      controlIds.push(cc.control)
      numberOffsets.push(cc.numberOffset)
      current = cc.next
    }

    const climb = Number(attr(node.options, 'climb'))
    courses.push({
      id,
      name: text(node.name) || `Course ${index + 1}`,
      order: Number(attr(node, 'order') ?? index),
      climb: Number.isFinite(climb) && climb > 0 ? climb : undefined,
      descriptionKind: attr(node.options, 'description-kind'),
      controlIds,
      numberOffsets,
    })
  })

  courses.sort((a, b) => a.order - b.order)

  const legBends = new Map<string, Point[]>()
  const legNodes: any[] = root.leg ?? []
  legNodes.forEach((node: any) => {
    const start = attr(node, 'start-control')
    const end = attr(node, 'end-control')
    if (!start || !end) return
    const bends: Point[] = (node.bends?.location ?? [])
      .map((loc: any) => ({ x: Number(attr(loc, 'x')), y: Number(attr(loc, 'y')) }))
      .filter((p: Point) => Number.isFinite(p.x) && Number.isFinite(p.y))
    if (bends.length > 0) legBends.set(legKey(start, end), bends)
  })

  return {
    title: text(root.event?.title) || undefined,
    controls,
    courses,
    legBends,
  }
}

/* eslint-enable @typescript-eslint/no-explicit-any */

function hasContent(description: ControlDescription): boolean {
  return !!description.row || !!(description.columns && Object.keys(description.columns).length)
}

/**
 * Build app courses from a parsed Purple Pen event, using `toLatLng` to convert map
 * millimetres to WGS84.
 *
 * Control numbering skips the start, finish and map issue point.
 */
export function buildCoursesFromPurplePen(
  event: PurplePenEvent,
  toLatLng: (point: Point) => Position
): { courses: Course[]; warnings: string[] } {
  const warnings: string[] = []
  const courses: Course[] = []

  event.courses.forEach(ppenCourse => {
    let start: Position | undefined
    let finish: Position | undefined
    let startDescription: ControlDescription | undefined
    let finishDescription: ControlDescription | undefined
    let mapIssue: Course['mapIssue']
    const controls: Control[] = []
    // Bends for each leg, collected as we reach the end of the leg
    const legBends: Position[][] = []
    let legStartId: string | undefined
    const endLeg = (endId: string) => {
      if (legStartId === undefined) return
      const bends = event.legBends?.get(legKey(legStartId, endId)) ?? []
      legBends.push(bends.map(toLatLng))
    }

    ppenCourse.controlIds.forEach((controlId, legIndex) => {
      const control = event.controls.get(controlId)
      if (!control) {
        warnings.push(`${ppenCourse.name}: control ${controlId} is missing from the Purple Pen file`)
        return
      }
      const position = toLatLng(control.location)
      const description = hasContent(control.description) ? control.description : undefined

      switch (control.kind) {
        case 'start':
          start = position
          startDescription = description
          legStartId = controlId
          legBends.length = 0
          break
        case 'finish':
          endLeg(controlId)
          finish = position
          finishDescription = description
          legStartId = undefined
          break
        case 'map-issue':
          mapIssue = { position, description }
          break
        default: {
          endLeg(controlId)
          legStartId = controlId
          const code = control.code ?? controlId
          const offset = ppenCourse.numberOffsets?.[legIndex]
          controls.push({
            id: code,
            code,
            position,
            number: controls.length + 1,
            ...(offset
              ? {
                  numberPosition: toLatLng({
                    x: control.location.x + offset.x,
                    y: control.location.y + offset.y,
                  }),
                }
              : {}),
            ...(description ? { controlDescription: description } : {}),
          })
        }
      }
    })

    if (!start || !finish || controls.length === 0) {
      warnings.push(
        `${ppenCourse.name}: skipped because it has no ${!start ? 'start' : !finish ? 'finish' : 'controls'}`
      )
      return
    }

    const index = courses.length
    courses.push({
      id: `course-${index}`,
      name: ppenCourse.name,
      controls,
      start,
      finish,
      color: generateCourseColor(index),
      visible: true,
      ...(ppenCourse.climb !== undefined ? { climb: ppenCourse.climb } : {}),
      ...(startDescription ? { startDescription } : {}),
      ...(finishDescription ? { finishDescription } : {}),
      ...(mapIssue ? { mapIssue } : {}),
      // Only when the legs line up with the controls and at least one is bent
      ...(legBends.length === controls.length + 1 && legBends.some(b => b.length > 0)
        ? { legBends }
        : {}),
    })
  })

  return { courses, warnings }
}

/** Map distance (mm) within which a Purple Pen control counts as matching an IOF XML point. */
const MATCH_TOLERANCE_MM = 1

export interface PurplePenImportResult {
  courses: Course[]
  georeference: MapGeoreference
  /** Problems the user should see before saving (fit quality, mismatched files, skipped courses) */
  warnings: string[]
}

/**
 * Read courses and descriptions from a Purple Pen file, georeferenced using an IOF XML
 * export of the same event (which pairs map positions with real-world positions).
 */
export function importPurplePen(ppenContent: string, iofXmlContent: string): PurplePenImportResult {
  const event = parsePurplePen(ppenContent)
  const georeference = georeferenceFromIOFXml(iofXmlContent)
  const { courses, warnings } = buildCoursesFromPurplePen(event, georeference.mapToLatLng)

  if (courses.length === 0) {
    throw new Error('No valid courses found in the Purple Pen file')
  }

  const { maxResidual, pointCount } = georeference.stats
  if (maxResidual > MAX_ACCEPTABLE_RESIDUAL_M) {
    warnings.unshift(
      `The IOF XML map and real-world positions disagree by up to ${maxResidual.toFixed(1)} m ` +
        `across ${pointCount} points, so controls may be drawn in the wrong place. ` +
        'Check that the IOF XML was exported from the same map.'
    )
  }

  const locations = Array.from(event.controls.values()).map(c => c.location)
  const matched = countMatchingMapPoints(georeference.pairs, locations, MATCH_TOLERANCE_MM)
  if (matched < georeference.pairs.length / 2) {
    warnings.unshift(
      `Only ${matched} of ${georeference.pairs.length} controls in the IOF XML file are at a ` +
        'control location in the Purple Pen file. The files may not belong to the same event.'
    )
  }

  return { courses, georeference, warnings }
}
