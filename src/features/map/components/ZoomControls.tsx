import { useEffect, useState } from 'react'
import Stack from '@mui/material/Stack'
import IconButton from '@mui/material/IconButton'
import AddIcon from '@mui/icons-material/Add'
import RemoveIcon from '@mui/icons-material/Remove'
import L from 'leaflet'
import { mapButtonSx } from './mapButtonStyles'

interface ZoomControlsProps {
  map: L.Map | null
}

export function ZoomControls({ map }: ZoomControlsProps) {
  const [canZoomIn, setCanZoomIn] = useState(true)
  const [canZoomOut, setCanZoomOut] = useState(true)

  useEffect(() => {
    if (!map) return

    const updateZoomState = () => {
      const currentZoom = map.getZoom()
      const maxZoom = map.getMaxZoom()
      const minZoom = map.getMinZoom()

      setCanZoomIn(currentZoom < maxZoom)
      setCanZoomOut(currentZoom > minZoom)
    }

    // Initial state
    updateZoomState()

    // Listen to zoom changes
    map.on('zoomend', updateZoomState)

    return () => {
      map.off('zoomend', updateZoomState)
    }
  }, [map])

  const handleZoomIn = () => {
    if (map && canZoomIn) {
      map.zoomIn()
    }
  }

  const handleZoomOut = () => {
    if (map && canZoomOut) {
      map.zoomOut()
    }
  }

  return (
    <Stack spacing={1}>
      <IconButton
        onClick={handleZoomIn}
        disabled={!canZoomIn}
        aria-label="Zoom in"
        sx={mapButtonSx}
      >
        <AddIcon />
      </IconButton>
      <IconButton
        onClick={handleZoomOut}
        disabled={!canZoomOut}
        aria-label="Zoom out"
        sx={mapButtonSx}
      >
        <RemoveIcon />
      </IconButton>
    </Stack>
  )
}
