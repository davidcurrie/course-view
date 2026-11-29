import { Position } from './map'

export interface Course {
  id: string
  name: string
  controls: Control[]
  start: Position
  finish: Position
  color: string
  visible: boolean
  /** Climb in metres, when known (e.g. from Purple Pen) */
  climb?: number
  /** Description of the start (columns C–H), when known */
  startDescription?: ControlDescription
  /** Whole-row finish instruction (e.g. IOF 14.3 "navigate to finish"), when known */
  finishDescription?: ControlDescription
  /** Map issue point before the start, when the course has one */
  mapIssue?: MapIssuePoint
  /**
   * Bend points in each leg, in course order (leg 0 is start → first control, the last
   * is last control → finish), when known (e.g. from Purple Pen). Empty for a straight leg.
   */
  legBends?: Position[][]
}

export interface Control {
  id: string
  code: string
  position: Position
  number: number
  /** Where the control number is drawn (its centre), when set by the course setter (e.g. Purple Pen) */
  numberPosition?: Position
  description?: string
  /** Structured IOF control description, when known (e.g. from Purple Pen) */
  controlDescription?: ControlDescription
}

/** A control description column (IOF): C = which feature, D = feature, … H = other info */
export type DescriptionColumn = 'C' | 'D' | 'E' | 'F' | 'G' | 'H'

export interface DescriptionCell {
  /**
   * IOF symbol ID using 2004 numbering (shared with the 2018 standard for nearly all
   * common symbols), optionally with a direction suffix, e.g. "5.2", "11.8SE", "0.2NE".
   */
  ref?: string
  /** Free text in the cell (e.g. a dimension such as "2m" or "0.5/2"). */
  text?: string
}

export interface ControlDescription {
  /** Per-column cells for a normal description row */
  columns?: Partial<Record<DescriptionColumn, DescriptionCell>>
  /** A whole-row symbol (special instructions, finish, map issue) */
  row?: DescriptionCell
}

export interface MapIssuePoint {
  position: Position
  description?: ControlDescription
}
