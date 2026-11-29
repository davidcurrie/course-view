import { Course, Position } from '../types'
import { calculateDistance } from './coordinate'

/** One leg of a course: from a start or control to the next control or finish */
export interface CourseLeg {
  from: Position
  to: Position
  /** Bend points between `from` and `to`, in order (empty for a straight leg) */
  bends: Position[]
}

/** The legs of a course in order, with any bends the course setter added */
export function courseLegs(course: Course): CourseLeg[] {
  const points = [course.start, ...course.controls.map(c => c.position), course.finish]
  const legs: CourseLeg[] = []
  for (let i = 1; i < points.length; i++) {
    legs.push({ from: points[i - 1], to: points[i], bends: course.legBends?.[i - 1] ?? [] })
  }
  return legs
}

/** Every point a leg passes through, from its start to its end */
export function legPath(leg: CourseLeg): Position[] {
  return [leg.from, ...leg.bends, leg.to]
}

/** Length of a leg in metres, following its bends */
export function legLength(leg: CourseLeg): number {
  const path = legPath(leg)
  let total = 0
  for (let i = 1; i < path.length; i++) total += calculateDistance(path[i - 1], path[i])
  return total
}

/** Length in metres of the last leg (last control to finish), following its bends */
export function finishLegLength(course: Course): number {
  const legs = courseLegs(course)
  return legLength(legs[legs.length - 1])
}
