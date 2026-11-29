import Box from '@mui/material/Box'
import Drawer from '@mui/material/Drawer'
import IconButton from '@mui/material/IconButton'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import CloseIcon from '@mui/icons-material/Close'
import CheckIcon from '@mui/icons-material/Check'
import { Course } from '../../../shared/types'
import { calculateDistance } from '../../../shared/utils/coordinate'
import { describeColumns, describeRow, hasDescription } from '../../../shared/utils/controlDescriptions'
import { describeFinish, describeStart } from '../services/courseRenderer'
import { useVisitTrackingStore } from '../../../store/visitTrackingStore'

interface DescriptionSheetProps {
  course: Course | null
  open: boolean
  onClose: () => void
}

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

const START_SYMBOL = '▷' // ▷
const FINISH_SYMBOL = '◎' // ◎

export function DescriptionSheet({ course, open, onClose }: DescriptionSheetProps) {
  const isControlVisited = useVisitTrackingStore(state => state.isControlVisited)
  // Subscribe so ticks update as controls are visited
  useVisitTrackingStore(state => state.visitedControls)

  const lengthKm = course ? (courseLength(course) / 1000).toFixed(1) : ''

  return (
    <Drawer
      anchor="bottom"
      open={open && !!course}
      onClose={onClose}
      PaperProps={{ sx: { maxHeight: '75vh', borderTopLeftRadius: 12, borderTopRightRadius: 12 } }}
    >
      {course && (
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
                {course.name}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {course.controls.length} controls · {lengthKm} km
                {course.climb !== undefined ? ` · ${course.climb} m climb` : ''}
              </Typography>
            </Box>
            <IconButton onClick={onClose} aria-label="Close descriptions">
              <CloseIcon />
            </IconButton>
          </Box>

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
                        {visited && (
                          <CheckIcon fontSize="small" sx={{ color: '#22c55e' }} aria-label="Visited" />
                        )}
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
        </Box>
      )}
    </Drawer>
  )
}
