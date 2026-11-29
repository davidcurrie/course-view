import { Course } from '../../../shared/types'
import { hasDescription } from '../../../shared/utils/controlDescriptions'
import { courseLegs, legLength } from '../../../shared/utils/courseLegs'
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
  return courseLegs(course).reduce((total, leg) => total + legLength(leg), 0)
}

/** Compare control codes numerically where possible ("44" before "213"), otherwise as text */
export function compareControlCodes(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
}

/** Every control used by any course, once each, in control code order */
export function controlsInCodeOrder(courses: Course[]): UniqueControl[] {
  return extractUniqueControls(courses).sort((a, b) => compareControlCodes(a.code, b.code))
}
