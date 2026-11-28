import { useEffect, useRef } from 'react'
import Box from '@mui/material/Box'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { LatLngBounds, GeoReference } from '../../../shared/types'
import { rotatedImageOverlay } from '../services/rotatedImageOverlay'

interface MapViewProps {
  imageUrl: string
  bounds: LatLngBounds
  georef: GeoReference
  onMapReady?: (map: L.Map) => void
}

export function MapView({ imageUrl, bounds, georef, onMapReady }: MapViewProps) {
  const mapContainer = useRef<HTMLDivElement>(null)
  const mapInstance = useRef<L.Map | null>(null)
  const imageOverlay = useRef<L.ImageOverlay | null>(null)

  useEffect(() => {
    if (!mapContainer.current) return

    // Determine CRS based on georef type and coordinate values
    // KMZ files use geographic coordinates (WGS84 lat/lng)
    // World files might use geographic or projected coordinates
    let crs: L.CRS

    if (georef.type === 'kmz' || georef.corners) {
      // KMZ always uses geographic coordinates; world files with known
      // corners have been converted to geographic coordinates
      crs = L.CRS.EPSG3857
    } else {
      // For world files, check if coordinates look like lat/lng
      // Geographic coordinates: latitude (-90 to 90), longitude (-180 to 180)
      const isGeographic =
        Math.abs(georef.topLeftY) <= 90 &&
        Math.abs(georef.topLeftX) <= 180 &&
        Math.abs(bounds.north) <= 90 &&
        Math.abs(bounds.south) <= 90 &&
        Math.abs(bounds.east) <= 180 &&
        Math.abs(bounds.west) <= 180

      crs = isGeographic ? L.CRS.EPSG3857 : L.CRS.Simple
      console.log('World file CRS detection:', {
        topLeft: [georef.topLeftY, georef.topLeftX],
        bounds,
        isGeographic,
        selectedCRS: isGeographic ? 'EPSG3857' : 'Simple'
      })
    }

    // Zoom levels depend on CRS
    // For geographic CRS (EPSG3857), use web map zoom levels (10-22)
    // For Simple CRS, use arbitrary zoom levels (-2 to 4)
    const isGeographicCRS = crs === L.CRS.EPSG3857
    const minZoom = isGeographicCRS ? 10 : -2
    const maxZoom = isGeographicCRS ? 22 : 4

    // Initialize map
    const map = L.map(mapContainer.current, {
      crs,
      zoomControl: false, // We'll add custom zoom controls later
      attributionControl: false,
      minZoom,
      maxZoom,
      // Touch-optimized settings
      touchZoom: true,
      doubleClickZoom: true,
      scrollWheelZoom: true,
      boxZoom: false,
      keyboard: true,
      dragging: true,
      zoomSnap: 0.25, // Smoother zoom transitions
      zoomDelta: 0.5,
      wheelDebounceTime: 40,
      wheelPxPerZoomLevel: 120,
    })

    mapInstance.current = map

    // Create Leaflet bounds from our LatLngBounds
    const leafletBounds = L.latLngBounds(
      [bounds.south, bounds.west],
      [bounds.north, bounds.east]
    )

    // Add image overlay
    const overlayOptions = { opacity: 1, interactive: false }
    const overlay = georef.corners
      ? rotatedImageOverlay(imageUrl, georef.corners, overlayOptions)
      : L.imageOverlay(imageUrl, leafletBounds, overlayOptions)
    overlay.addTo(map)
    imageOverlay.current = overlay

    // Fit map to image bounds
    map.fitBounds(leafletBounds)

    // Handle resize on orientation change
    const handleResize = () => {
      map.invalidateSize()
    }
    window.addEventListener('resize', handleResize)
    window.addEventListener('orientationchange', handleResize)

    // Notify parent component
    if (onMapReady) {
      onMapReady(map)
    }

    // Cleanup
    return () => {
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('orientationchange', handleResize)
      if (imageOverlay.current) {
        imageOverlay.current.remove()
      }
      if (mapInstance.current) {
        mapInstance.current.remove()
      }
    }
  }, [imageUrl, bounds, georef, onMapReady])

  return (
    <Box
      ref={mapContainer}
      sx={{
        width: '100%',
        height: '100%',
        touchAction: 'none', // Prevent default touch behaviors
      }}
    />
  )
}
