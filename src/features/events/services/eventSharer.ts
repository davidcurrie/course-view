/**
 * Event sharing service using Web Share API
 *
 * Enables true event data sharing by packaging event files
 * and using the native share dialog on supported devices.
 *
 * @see docs/WEB_SHARE_API_PROPOSAL.md for full specification
 */

import { db } from '../../../db/schema'
import type { ControlDescription, Course, Event, Position } from '../../../shared/types'
import JSZip from 'jszip'

interface ShareableEventPackage {
  manifest: File
  mapImage: File
  worldFile?: File
  courseFile: File
}

/**
 * Course details that IOF XML cannot carry (control descriptions, climb, map issue point,
 * number positions, leg bends).
 * Aligned with the manifest's `courses` array; `controls` is aligned with each course's controls.
 */
export interface SharedCourseDetails {
  name: string
  climb?: number
  startDescription?: ControlDescription
  finishDescription?: ControlDescription
  mapIssue?: Course['mapIssue']
  controls: (ControlDescription | null)[]
  /** Aligned with `controls`: where each control number is drawn, when set */
  numberPositions?: (Position | null)[]
  /** Bend points in each leg (one more entry than `controls`), when any leg is bent */
  legBends?: Position[][]
}

export interface EventManifest {
  version: string
  appName: string
  appVersion: string
  eventName: string
  eventDate: string
  exportedAt: string
  courses: {
    id: string
    name: string
    controlCount: number
  }[]
  georeferencing: {
    type: 'worldfile' | 'kmz'
    pixelSizeX: number
    pixelSizeY: number
    rotationX: number
    rotationY: number
    topLeftX: number
    topLeftY: number
  }
  /** Present only when at least one course has descriptions (added in manifest 1.1) */
  courseDetails?: SharedCourseDetails[]
}

function hasCourseDetails(course: Course): boolean {
  return (
    course.climb !== undefined ||
    !!course.startDescription ||
    !!course.finishDescription ||
    !!course.mapIssue ||
    !!course.legBends ||
    course.controls.some(c => !!c.controlDescription || !!c.numberPosition)
  )
}

/**
 * Collect the course details that the generated IOF XML cannot carry.
 * Returns undefined when there are none, so older-style exports are unchanged.
 */
export function buildSharedCourseDetails(courses: Course[]): SharedCourseDetails[] | undefined {
  if (!courses.some(hasCourseDetails)) return undefined
  return courses.map(course => ({
    name: course.name,
    ...(course.climb !== undefined ? { climb: course.climb } : {}),
    ...(course.startDescription ? { startDescription: course.startDescription } : {}),
    ...(course.finishDescription ? { finishDescription: course.finishDescription } : {}),
    ...(course.mapIssue ? { mapIssue: course.mapIssue } : {}),
    controls: course.controls.map(c => c.controlDescription ?? null),
    ...(course.controls.some(c => c.numberPosition)
      ? { numberPositions: course.controls.map(c => c.numberPosition ?? null) }
      : {}),
    ...(course.legBends ? { legBends: course.legBends } : {}),
  }))
}

/**
 * Merge shared course details back into courses parsed from an exported IOF XML file.
 * Courses are matched by position and name; anything that does not line up is left as is.
 */
export function applySharedCourseDetails(
  courses: Course[],
  details: SharedCourseDetails[] | undefined
): Course[] {
  if (!details || !Array.isArray(details)) return courses
  return courses.map((course, index) => {
    const detail = details[index]
    if (!detail || detail.name !== course.name) return course
    const sameControls = Array.isArray(detail.controls) && detail.controls.length === course.controls.length
    const numberPositions =
      Array.isArray(detail.numberPositions) && detail.numberPositions.length === course.controls.length
        ? detail.numberPositions
        : undefined
    const legBends =
      Array.isArray(detail.legBends) &&
      detail.legBends.length === course.controls.length + 1 &&
      detail.legBends.every(Array.isArray)
        ? detail.legBends
        : undefined
    return {
      ...course,
      ...(detail.climb !== undefined ? { climb: detail.climb } : {}),
      ...(detail.startDescription ? { startDescription: detail.startDescription } : {}),
      ...(detail.finishDescription ? { finishDescription: detail.finishDescription } : {}),
      ...(detail.mapIssue ? { mapIssue: detail.mapIssue } : {}),
      ...(legBends ? { legBends } : {}),
      controls: sameControls
        ? course.controls.map((control, i) => ({
            ...control,
            ...(detail.controls[i] ? { controlDescription: detail.controls[i]! } : {}),
            ...(numberPositions?.[i] ? { numberPosition: numberPositions[i]! } : {}),
          }))
        : course.controls,
    }
  })
}

/**
 * Check if Web Share API with file support is available
 */
export function canUseWebShare(): boolean {
  // Check if Web Share API exists
  if (!('share' in navigator)) {
    return false
  }

  // Check if we can share files (Level 2 API)
  if (!('canShare' in navigator)) {
    return false
  }

  // Test with a dummy file to confirm file sharing works
  try {
    const testFile = new File(['test'], 'test.txt', { type: 'text/plain' })
    return navigator.canShare({ files: [testFile] })
  } catch {
    return false
  }
}

/**
 * Package an event into shareable files
 */
export async function packageEventForSharing(eventId: string): Promise<ShareableEventPackage> {
  const event = await db.events.get(eventId)
  if (!event) {
    throw new Error('Event not found')
  }

  const baseFilename = sanitizeFilename(event.name)

  // 1. Create manifest file
  const courseDetails = buildSharedCourseDetails(event.courses)
  const manifest: EventManifest = {
    version: courseDetails ? '1.1' : '1.0',
    appName: 'Course View',
    appVersion: '1.0.0',
    eventName: event.name,
    eventDate: event.date,
    exportedAt: new Date().toISOString(),
    courses: event.courses.map(c => ({
      id: c.id,
      name: c.name,
      controlCount: c.controls.length
    })),
    georeferencing: {
      type: event.map.georef.type,
      pixelSizeX: event.map.georef.pixelSizeX,
      pixelSizeY: event.map.georef.pixelSizeY,
      rotationX: event.map.georef.rotationX,
      rotationY: event.map.georef.rotationY,
      topLeftX: event.map.georef.topLeftX,
      topLeftY: event.map.georef.topLeftY
    },
    ...(courseDetails ? { courseDetails } : {})
  }

  const manifestBlob = new Blob(
    [JSON.stringify(manifest, null, 2)],
    { type: 'application/json' }
  )
  const manifestFile = new File(
    [manifestBlob],
    `${baseFilename}-manifest.json`,
    { type: 'application/json' }
  )

  // 2. Get map image
  const mapFile = new File(
    [event.map.imageBlob],
    `${baseFilename}-map.jpg`,
    { type: 'image/jpeg' }
  )

  // 3. Create world file if applicable
  let worldFile: File | undefined
  if (event.map.georef.type === 'worldfile') {
    const jgwContent = [
      event.map.georef.pixelSizeX,
      event.map.georef.rotationY,
      event.map.georef.rotationX,
      event.map.georef.pixelSizeY,
      event.map.georef.topLeftX,
      event.map.georef.topLeftY
    ].join('\n')

    const jgwBlob = new Blob([jgwContent], { type: 'text/plain' })
    worldFile = new File(
      [jgwBlob],
      `${baseFilename}-map.jgw`,
      { type: 'text/plain' }
    )
  }

  // 4. Reconstruct IOF XML from stored course data
  const courseXML = generateIOFXML(event)
  const courseBlob = new Blob([courseXML], { type: 'application/xml' })
  const courseFile = new File(
    [courseBlob],
    `${baseFilename}-courses.xml`,
    { type: 'application/xml' }
  )

  return {
    manifest: manifestFile,
    mapImage: mapFile,
    worldFile,
    courseFile
  }
}

/**
 * Share an event using Web Share API
 */
export async function shareEvent(eventId: string): Promise<void> {
  if (!canUseWebShare()) {
    throw new Error('Web Share API not supported')
  }

  // Package the event
  const packagedEvent = await packageEventForSharing(eventId)

  // Prepare files array
  const filesToShare = [
    packagedEvent.manifest,
    packagedEvent.mapImage,
    packagedEvent.courseFile,
    ...(packagedEvent.worldFile ? [packagedEvent.worldFile] : [])
  ]

  const event = await db.events.get(eventId)
  if (!event) throw new Error('Event not found')

  // Trigger native share dialog
  await navigator.share({
    title: `Course View Event: ${event.name}`,
    text: `Orienteering event "${event.name}" - Open in Course View app`,
    files: filesToShare
  })
}

/**
 * Sanitize filename for safe file creation
 */
function sanitizeFilename(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .substring(0, 50)
}

/**
 * Generate IOF XML v3 from stored course data
 *
 * This reconstructs the original IOF XML format from our internal representation
 */
function generateIOFXML(event: Event): string {
  const escapeXML = (value: any): string => {
    // Convert to string if not already
    const str = String(value ?? '')
    return str.replace(/&/g, '&amp;')
       .replace(/</g, '&lt;')
       .replace(/>/g, '&gt;')
       .replace(/"/g, '&quot;')
       .replace(/'/g, '&apos;')
  }

  const xml: string[] = []

  xml.push('<?xml version="1.0" encoding="UTF-8"?>')
  xml.push('<CourseData xmlns="http://www.orienteering.org/datastandard/3.0">')
  xml.push('  <RaceCourseData>')

  // Collect all unique controls across all courses
  const controlsMap = new Map<string, { id: string, position: Position, code?: string }>()

  event.courses.forEach(course => {
    // Add start as a control
    const startId = `start-${course.id}`
    if (!controlsMap.has(startId)) {
      controlsMap.set(startId, {
        id: startId,
        position: course.start,
        code: 'S1'
      })
    }

    // Add all controls
    course.controls.forEach(control => {
      if (!controlsMap.has(control.id)) {
        controlsMap.set(control.id, {
          id: control.id,
          position: control.position,
          code: control.code
        })
      }
    })

    // Add finish as a control
    const finishId = `finish-${course.id}`
    if (!controlsMap.has(finishId)) {
      controlsMap.set(finishId, {
        id: finishId,
        position: course.finish,
        code: 'F1'
      })
    }
  })

  // Output all controls
  controlsMap.forEach(control => {
    xml.push('    <Control>')
    xml.push(`      <Id>${escapeXML(control.id)}</Id>`)
    if (control.code) {
      xml.push(`      <Code>${escapeXML(control.code)}</Code>`)
    }
    xml.push('      <Position lat="' + control.position.lat + '" lng="' + control.position.lng + '"/>')
    xml.push('    </Control>')
  })

  // Add courses
  event.courses.forEach(course => {
    xml.push('    <Course>')
    xml.push(`      <Name>${escapeXML(course.name)}</Name>`)

    // Start
    xml.push('      <CourseControl type="Start">')
    xml.push(`        <Control>start-${course.id}</Control>`)
    xml.push('      </CourseControl>')

    // Controls
    course.controls.forEach(control => {
      xml.push('      <CourseControl type="Control">')
      xml.push(`        <Control>${escapeXML(control.id)}</Control>`)
      xml.push('      </CourseControl>')
    })

    // Finish
    xml.push('      <CourseControl type="Finish">')
    xml.push(`        <Control>finish-${course.id}</Control>`)
    xml.push('      </CourseControl>')

    xml.push('    </Course>')
  })

  xml.push('  </RaceCourseData>')
  xml.push('</CourseData>')

  return xml.join('\n')
}

/**
 * Export event as a single ZIP file
 * Works in all browsers as a fallback to Web Share API
 */
export async function exportEventAsZip(eventId: string): Promise<Blob> {
  const files = await packageEventForSharing(eventId)
  const event = await db.events.get(eventId)

  if (!event) {
    throw new Error('Event not found')
  }

  const zip = new JSZip()

  // Add all files to zip
  zip.file(files.manifest.name, files.manifest)
  zip.file(files.mapImage.name, files.mapImage)
  if (files.worldFile) {
    zip.file(files.worldFile.name, files.worldFile)
  }
  zip.file(files.courseFile.name, files.courseFile)

  // Generate ZIP blob
  const zipBlob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 }
  })

  return zipBlob
}
