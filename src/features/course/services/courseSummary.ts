import { Course } from '../../../shared/types'
import { calculateDistance } from '../../../shared/utils/coordinate'
import { hasDescription } from '../../../shared/utils/controlDescriptions'
import { courseLegs, legPath } from '../../../shared/utils/courseLegs'
import { UniqueControl, extractUniqueControls } from './courseRenderer'

/** Whether a course has any control descriptions to show */
export function courseHasDescriptions(course: Course): boolean {
  return (
    hasDescription(course.startDescription) ||
    hasDescription(course.finishDescription) ||
    course.controls.some(c => hasDescription(c.controlDescription))
  )
}

/** Course length in metres along the legs (start → controls → finish), including any bends */
export function courseLength(course: Course): number {
  let total = 0
  courseLegs(course).forEach(leg => {
    const path = legPath(leg)
    for (let i = 1; i < path.length; i++) total += calculateDistance(path[i - 1], path[i])
  })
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
