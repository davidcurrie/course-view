import Box from '@mui/material/Box'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableRow from '@mui/material/TableRow'
import type { SxProps, Theme } from '@mui/material/styles'
import { ControlDescription, Course, DescriptionColumn } from '../../../shared/types'
import { calculateDistance } from '../../../shared/utils/coordinate'
import { cellLabel, describeRow } from '../../../shared/utils/controlDescriptions'
import {
  cellSymbolSvg,
  rowSymbolSvg,
  startSymbolSvg,
} from '../../../shared/utils/controlDescriptionSymbols'
import { finishLegLength } from '../../../shared/utils/courseLegs'
import { UniqueControl, UniqueStart } from '../services/courseRenderer'

const COLUMNS: DescriptionColumn[] = ['C', 'D', 'E', 'F', 'G', 'H']
const CELL = 40 // px: each symbol box
const VISITED_BG = 'rgba(34, 197, 94, 0.15)'

const tableSx: SxProps<Theme> = {
  tableLayout: 'fixed',
  borderCollapse: 'collapse',
  width: 'auto',
  mx: 'auto',
  my: 1,
  '& td': {
    border: '1px solid',
    borderColor: 'grey.600',
    p: 0,
    height: CELL,
    textAlign: 'center',
    verticalAlign: 'middle',
    fontSize: 14,
  },
}

/** Heavier rule under every third control, as on printed description sheets */
const groupRule = (index: number) =>
  index % 3 === 2 && { '& td': { borderBottomWidth: 3, borderBottomColor: 'grey.900' } }

/** Inline SVG markup that we generate ourselves (never user input) */
function Svg({
  markup,
  width,
  height,
}: {
  markup: string
  width: number | string
  height: number
}) {
  return (
    <Box
      component="span"
      sx={{
        display: 'block',
        width,
        height,
        mx: 'auto',
        color: 'text.primary',
        '& svg': { display: 'block' },
      }}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  )
}

/** One of columns C–H: a symbol, or text such as a dimension when there is no symbol */
function SymbolCell({
  column,
  description,
}: {
  column: DescriptionColumn
  description?: ControlDescription
}) {
  const cell = description?.columns?.[column]
  const svg = cellSymbolSvg(column, cell)
  return (
    <TableCell sx={{ width: CELL }}>
      {svg ? (
        <Svg markup={svg} width={CELL - 6} height={CELL - 6} />
      ) : cell ? (
        <Box component="span" sx={{ fontSize: 11, lineHeight: 1.1, display: 'block', px: 0.25 }}>
          {cell.text ?? cellLabel(column, cell)}
        </Box>
      ) : null}
    </TableCell>
  )
}

/** Columns C–H for a description, or the whole-row instruction across them */
function DescriptionCells({
  description,
  rowLength,
}: {
  description?: ControlDescription
  rowLength?: number
}) {
  if (description?.row && !description.columns) {
    return <InstructionCell description={description} length={rowLength} colSpan={6} />
  }
  return (
    <>
      {COLUMNS.map(column => (
        <SymbolCell key={column} column={column} description={description} />
      ))}
    </>
  )
}

/** A whole-row instruction (finish, taped route, map issue…) as a symbol, or text */
function InstructionCell({
  description,
  length,
  colSpan,
  fallback,
}: {
  description?: ControlDescription
  length?: number
  colSpan: number
  fallback?: string
}) {
  const svg = rowSymbolSvg(description?.row, length)
  return (
    <TableCell colSpan={colSpan}>
      {svg ? (
        <Svg markup={svg} width="100%" height={CELL - 4} />
      ) : (
        <Box component="span" sx={{ fontSize: 13, px: 1 }}>
          {describeRow(description?.row, length) || fallback}
        </Box>
      )}
    </TableCell>
  )
}

function StartCell() {
  return (
    <TableCell sx={{ width: CELL, color: '#9333ea' }}>
      <Svg markup={startSymbolSvg()} width={CELL - 10} height={CELL - 10} />
    </TableCell>
  )
}

interface CourseSymbolTableProps {
  course: Course
  isVisited: (controlId: string) => boolean
}

/** A course's descriptions laid out as an IOF description sheet (columns A–H) */
export function CourseSymbolTable({ course, isVisited }: CourseSymbolTableProps) {
  return (
    <Table sx={tableSx} aria-label={`${course.name} control description symbols`}>
      <TableBody>
        {course.mapIssue && (
          <TableRow>
            <InstructionCell
              description={course.mapIssue.description}
              length={calculateDistance(course.mapIssue.position, course.start)}
              colSpan={8}
              fallback="Map issue point"
            />
          </TableRow>
        )}
        <TableRow>
          <StartCell />
          <TableCell sx={{ width: CELL + 8 }} />
          <DescriptionCells description={course.startDescription} />
        </TableRow>
        {course.controls.map((control, index) => {
          const visited = isVisited(control.id)
          return (
            <TableRow
              key={`${control.number}-${control.id}`}
              sx={[groupRule(index), visited && { bgcolor: VISITED_BG }]}
              aria-label={visited ? `Control ${control.number}, visited` : undefined}
            >
              <TableCell sx={{ width: CELL, fontWeight: 'bold', fontSize: 16 }}>
                {control.number}
              </TableCell>
              <TableCell sx={{ width: CELL + 8 }}>{control.code}</TableCell>
              <DescriptionCells description={control.controlDescription} />
            </TableRow>
          )
        })}
        <TableRow>
          <InstructionCell
            description={course.finishDescription}
            length={finishLegLength(course)}
            colSpan={8}
            fallback="Finish"
          />
        </TableRow>
      </TableBody>
    </Table>
  )
}

interface AllControlsSymbolTableProps {
  controls: UniqueControl[]
  starts: UniqueStart[]
  finishes: UniqueStart[]
  isVisited: (controlIds: string[]) => boolean
}

/** Every control's description symbols, in the order given, with the courses using it */
export function AllControlsSymbolTable({
  controls,
  starts,
  finishes,
  isVisited,
}: AllControlsSymbolTableProps) {
  const coursesSx = {
    width: 'auto',
    textAlign: 'left !important',
    px: '8px !important',
    fontSize: '12px !important',
    color: 'text.secondary',
  }
  return (
    <Table
      sx={{ ...tableSx, width: '100%' } as SxProps<Theme>}
      aria-label="All control description symbols"
    >
      <TableBody>
        {starts.map((start, i) => (
          <TableRow key={`start-${i}`}>
            <StartCell />
            <DescriptionCells description={start.description} />
            <TableCell sx={coursesSx}>
              {starts.length > 1 ? start.courseNames.join(', ') : ''}
            </TableCell>
          </TableRow>
        ))}
        {controls.map((control, index) => {
          const visited = isVisited(control.controlIds)
          return (
            <TableRow
              key={`${control.code}-${control.position.lat}-${control.position.lng}`}
              sx={[groupRule(index), visited && { bgcolor: VISITED_BG }]}
            >
              <TableCell sx={{ width: CELL + 8, fontWeight: 'bold' }}>{control.code}</TableCell>
              <DescriptionCells description={control.description} />
              <TableCell sx={coursesSx}>
                {control.courses.map(c => `${c.courseName} ${c.controlNumber}`).join(', ')}
              </TableCell>
            </TableRow>
          )
        })}
        {finishes.map((finish, i) => (
          <TableRow key={`finish-${i}`}>
            <InstructionCell description={finish.description} colSpan={7} fallback="Finish" />
            <TableCell sx={coursesSx}>
              {finishes.length > 1 ? finish.courseNames.join(', ') : ''}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
