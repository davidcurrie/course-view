import type { SxProps, Theme } from '@mui/material/styles'

/** Round floating button over the map (zoom, GPS) */
export const mapButtonSx: SxProps<Theme> = {
  width: 44,
  height: 44,
  bgcolor: 'background.paper',
  boxShadow: 3,
  '&:hover': {
    bgcolor: 'grey.100',
  },
  '&:active': {
    bgcolor: 'grey.200',
  },
  '&.Mui-disabled': {
    bgcolor: 'background.paper',
    opacity: 0.5,
  },
}
