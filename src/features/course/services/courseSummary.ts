import { Course } from '../../../shared/types'
import { calculateDistance } from '../../../shared/utils/coordinate'
import { hasDescription } from '../../../shared/utils/controlDescriptions'
import { UniqueControl, extractUniqueControls } from './courseRenderer'

/** Whether a course has any control descriptions to show */
export function courseHasDescriptions(course: Course): boolean {
  return (
    hasDescription(course.startDescription) ||
    hasDescription(course.finishDescription) ||
    course.controls.some(c => hasDescription(c.controlDescription))
  )
}

/** Straight-line course length in metres (start → controls → finish) */
export function courseLength(course: Course): number {
  const points = [course.start, ...course.controls.map(c => c.position), course.finish]
  let total = 0
  for (let i = 1; i < points.length; i++) total += calculateDistance(points[i - 1], points[i])
  return total
}

/** Compare control codes numerically where possible ("44" before "213"), otherwise as text */
export function compareControlCodes(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
}

/** Every control used by any course, once each, in control code order */
export function controlsInCodeOrder(courses: Course[]): UniqueControl[] {
  return extractUniqueControls(courses).sort((a, b) => compareControlCodes(a.code, b.code))
}
