import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Drawer from '@mui/material/Drawer'
import IconButton from '@mui/material/IconButton'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import CloseIcon from '@mui/icons-material/Close'
import CheckIcon from '@mui/icons-material/Check'
import { Course } from '../../../shared/types'
import { calculateDistance } from '../../../shared/utils/coordinate'
import { describeColumns, describeRow } from '../../../shared/utils/controlDescriptions'
import {
  describeFinish,
  describeStart,
  extractUniqueFinishes,
  extractUniqueStarts,
} from '../services/courseRenderer'
import { controlsInCodeOrder, courseLength } from '../services/courseSummary'
import { useVisitTrackingStore } from '../../../store/visitTrackingStore'
import { DescriptionMode, useDescriptionMode } from '../hooks/useDescriptionMode'
import { AllControlsSymbolTable, CourseSymbolTable } from './DescriptionSymbols'

interface DescriptionSheetProps {
  course: Course | null
  open: boolean
  onClose: () => void
}

interface AllControlsSheetProps {
  courses: Course[]
  open: boolean
  onClose: () => void
}

const START_SYMBOL = '▷' // ▷
const FINISH_SYMBOL = '◎' // ◎

interface SheetFrameProps {
  open: boolean
  onClose: () => void
  title: string
  subtitle: string
  mode: DescriptionMode
  onModeChange: (mode: DescriptionMode) => void
  children: ReactNode
}

function SheetFrame({
  open,
  onClose,
  title,
  subtitle,
  mode,
  onModeChange,
  children,
}: SheetFrameProps) {
  return (
    <Drawer
      anchor="bottom"
      open={open}
      onClose={onClose}
      PaperProps={{ sx: { maxHeight: '75vh', borderTopLeftRadius: 12, borderTopRightRadius: 12 } }}
    >
      <Box sx={{ maxWidth: 600, width: '100%', mx: 'auto' }} data-testid="description-sheet">
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            px: 2,
            pt: 1.5,
            pb: 1,
            position: 'sticky',
            top: 0,
            bgcolor: 'background.paper',
            zIndex: 1,
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <Box sx={{ flex: 1 }}>
            <Typography variant="h6" component="h2" fontWeight="bold">
              {title}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {subtitle}
            </Typography>
          </Box>
          <ToggleButtonGroup
            size="small"
            exclusive
            value={mode}
            onChange={(_, value: DescriptionMode | null) => value && onModeChange(value)}
            aria-label="Show descriptions as"
            sx={{ mr: 1, '& .MuiToggleButton-root': { py: 0.25, px: 1, textTransform: 'none' } }}
          >
            <ToggleButton value="symbols">Symbols</ToggleButton>
            <ToggleButton value="text">Text</ToggleButton>
          </ToggleButtonGroup>
          <IconButton onClick={onClose} aria-label="Close descriptions">
            <CloseIcon />
          </IconButton>
        </Box>
        {children}
      </Box>
    </Drawer>
  )
}

function VisitedTick() {
  return <CheckIcon fontSize="small" sx={{ color: '#22c55e' }} aria-label="Visited" />
}

export function DescriptionSheet({ course, open, onClose }: DescriptionSheetProps) {
  const isControlVisited = useVisitTrackingStore(state => state.isControlVisited)
  // Subscribe so ticks update as controls are visited
  useVisitTrackingStore(state => state.visitedControls)
  const [mode, setMode] = useDescriptionMode()

  if (!course) return null
  const lengthKm = (courseLength(course) / 1000).toFixed(1)

  return (
    <SheetFrame
      open={open}
      onClose={onClose}
      title={course.name}
      subtitle={
        `${course.controls.length} controls · ${lengthKm} km` +
        (course.climb !== undefined ? ` · ${course.climb} m climb` : '')
      }
      mode={mode}
      onModeChange={setMode}
    >
      {mode === 'symbols' ? (
        <CourseSymbolTable course={course} isVisited={isControlVisited} />
      ) : (
        <Table size="small" aria-label={`${course.name} control descriptions`}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ width: 40, fontWeight: 'bold' }}>#</TableCell>
              <TableCell sx={{ width: 56, fontWeight: 'bold' }}>Code</TableCell>
              <TableCell sx={{ fontWeight: 'bold' }}>Description</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {course.mapIssue && (
              <TableRow>
                <TableCell colSpan={3} sx={{ fontStyle: 'italic' }}>
                  {describeRow(
                    course.mapIssue.description?.row,
                    calculateDistance(course.mapIssue.position, course.start)
                  ) || 'Map issue point'}
                </TableCell>
              </TableRow>
            )}
            <TableRow>
              <TableCell sx={{ color: '#9333ea', fontSize: 18 }} aria-label="Start">
                {START_SYMBOL}
              </TableCell>
              <TableCell />
              <TableCell>{describeStart(course) || 'Start'}</TableCell>
            </TableRow>
            {course.controls.map(control => {
              const visited = isControlVisited(control.id)
              return (
                <TableRow key={`${control.number}-${control.id}`}>
                  <TableCell sx={{ fontWeight: 'bold' }}>{control.number}</TableCell>
                  <TableCell>{control.code}</TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box sx={{ flex: 1 }}>{describeColumns(control.controlDescription)}</Box>
                      {visited && <VisitedTick />}
                    </Box>
                  </TableCell>
                </TableRow>
              )
            })}
            <TableRow>
              <TableCell sx={{ color: '#9333ea', fontSize: 18 }} aria-label="Finish">
                {FINISH_SYMBOL}
              </TableCell>
              <TableCell />
              <TableCell>{describeFinish(course) || 'Finish'}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      )}
    </SheetFrame>
  )
}

/** Descriptions for every control in the event, in control code order */
export function AllControlsSheet({ courses, open, onClose }: AllControlsSheetProps) {
  const isControlVisited = useVisitTrackingStore(state => state.isControlVisited)
  useVisitTrackingStore(state => state.visitedControls)

  const controls = controlsInCodeOrder(courses)
  const starts = extractUniqueStarts(courses)
  const finishes = extractUniqueFinishes(courses)
  const several = (n: number) => n > 1
  const [mode, setMode] = useDescriptionMode()

  return (
    <SheetFrame
      open={open}
      onClose={onClose}
      title="All Controls"
      subtitle={`${controls.length} controls · ${courses.length} courses`}
      mode={mode}
      onModeChange={setMode}
    >
      {mode === 'symbols' ? (
        <AllControlsSymbolTable
          controls={controls}
          starts={starts}
          finishes={finishes}
          isVisited={ids => ids.some(id => isControlVisited(id))}
        />
      ) : (
        <Table size="small" aria-label="All control descriptions">
          <TableHead>
            <TableRow>
              <TableCell sx={{ width: 56, fontWeight: 'bold' }}>Code</TableCell>
              <TableCell sx={{ fontWeight: 'bold' }}>Description</TableCell>
              <TableCell sx={{ fontWeight: 'bold' }}>Courses</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {starts.map((start, i) => (
              <TableRow key={`start-${i}`}>
                <TableCell sx={{ color: '#9333ea', fontSize: 18 }} aria-label="Start">
                  {START_SYMBOL}
                </TableCell>
                <TableCell>{start.descriptionText || 'Start'}</TableCell>
                <TableCell>{several(starts.length) ? start.courseNames.join(', ') : ''}</TableCell>
              </TableRow>
            ))}
            {controls.map(control => {
              const visited = control.controlIds.some(id => isControlVisited(id))
              return (
                <TableRow key={`${control.code}-${control.position.lat}-${control.position.lng}`}>
                  <TableCell sx={{ fontWeight: 'bold' }}>{control.code}</TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box sx={{ flex: 1 }}>{describeColumns(control.description)}</Box>
                      {visited && <VisitedTick />}
                    </Box>
                  </TableCell>
                  <TableCell sx={{ color: 'text.secondary' }}>
                    {control.courses.map(c => `${c.courseName} ${c.controlNumber}`).join(', ')}
                  </TableCell>
                </TableRow>
              )
            })}
            {finishes.map((finish, i) => (
              <TableRow key={`finish-${i}`}>
                <TableCell sx={{ color: '#9333ea', fontSize: 18 }} aria-label="Finish">
                  {FINISH_SYMBOL}
                </TableCell>
                <TableCell>{finish.descriptionText || 'Finish'}</TableCell>
                <TableCell>
                  {several(finishes.length) ? finish.courseNames.join(', ') : ''}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </SheetFrame>
  )
}
