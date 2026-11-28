import { GeoReference, ImageCorners, LatLngBounds, Position } from '../../../shared/types'
import { bngToLatLng, isBritishNationalGrid } from '../../../shared/utils/projection'

export interface ParsedMapData {
  imageBlob: Blob
  georef: GeoReference
  bounds: LatLngBounds
}

/**
 * Parse a JPEG World File (.jgw)
 * Format (6 lines):
 * 1. Pixel size in X direction
 * 2. Rotation about Y axis
 * 3. Rotation about X axis
 * 4. Pixel size in Y direction (negative)
 * 5. X coordinate of upper left pixel center
 * 6. Y coordinate of upper left pixel center
 */
export async function parseWorldFile(worldFileContent: string): Promise<GeoReference> {
  const lines = worldFileContent.trim().split('\n')

  if (lines.length !== 6) {
    throw new Error('Invalid world file format: expected 6 lines')
  }

  const values = lines.map(line => parseFloat(line.trim()))

  if (values.some(v => isNaN(v))) {
    throw new Error('Invalid world file format: all lines must contain valid numbers')
  }

  const [pixelSizeX, rotationY, rotationX, pixelSizeY, topLeftX, topLeftY] = values

  return {
    type: 'worldfile',
    pixelSizeX,
    pixelSizeY,
    rotationX,
    rotationY,
    topLeftX,
    topLeftY,
  }
}

/**
 * Calculate bounds from world file parameters and image dimensions, ignoring rotation.
 * Used for projected coordinates we cannot convert to lat/lng.
 */
function calculateBounds(
  georef: GeoReference,
  imageWidth: number,
  imageHeight: number
): LatLngBounds {
  const { pixelSizeX, pixelSizeY, topLeftX, topLeftY } = georef

  // Calculate corners
  const west = topLeftX
  const north = topLeftY
  const east = topLeftX + pixelSizeX * imageWidth
  const south = topLeftY + pixelSizeY * imageHeight

  return {
    north: Math.max(north, south),
    south: Math.min(north, south),
    east: Math.max(east, west),
    west: Math.min(east, west),
  }
}

/**
 * Work out how to convert world file coordinates to WGS84, if we can.
 */
function getWorldFileToLatLng(georef: GeoReference): ((x: number, y: number) => Position) | null {
  const { topLeftX: x, topLeftY: y } = georef
  if (Math.abs(x) <= 180 && Math.abs(y) <= 90) {
    return (lng, lat) => ({ lat, lng })
  }
  if (isBritishNationalGrid(x, y)) {
    return bngToLatLng
  }
  return null
}

/**
 * Compute the WGS84 positions of the outer image corners using the full
 * world file affine transform (including rotation terms).
 */
export function calculateImageCorners(
  georef: GeoReference,
  imageWidth: number,
  imageHeight: number
): ImageCorners | null {
  const toLatLng = getWorldFileToLatLng(georef)
  if (!toLatLng) return null

  // World file lines: A (pixelSizeX), D (rotationY), B (rotationX), E (pixelSizeY), C, F
  // x = A*col + B*row + C, y = D*col + E*row + F, where (C, F) is the centre of the
  // top-left pixel, so outer edges are half a pixel further out.
  const { pixelSizeX: a, rotationY: d, rotationX: b, pixelSizeY: e, topLeftX: c, topLeftY: f } =
    georef
  const at = (col: number, row: number) =>
    toLatLng(a * col + b * row + c, d * col + e * row + f)

  return {
    topLeft: at(-0.5, -0.5),
    topRight: at(imageWidth - 0.5, -0.5),
    bottomLeft: at(-0.5, imageHeight - 0.5),
  }
}

/**
 * Build the stored georeference and bounds for a world-file map.
 */
export function buildWorldFileGeometry(
  georef: GeoReference,
  imageWidth: number,
  imageHeight: number
): { georef: GeoReference; bounds: LatLngBounds } {
  const corners = calculateImageCorners(georef, imageWidth, imageHeight)
  if (!corners) {
    return { georef, bounds: calculateBounds(georef, imageWidth, imageHeight) }
  }

  const { topLeft, topRight, bottomLeft } = corners
  const bottomRight: Position = {
    lat: topRight.lat + bottomLeft.lat - topLeft.lat,
    lng: topRight.lng + bottomLeft.lng - topLeft.lng,
  }
  const all = [topLeft, topRight, bottomLeft, bottomRight]

  return {
    georef: { ...georef, corners },
    bounds: {
      north: Math.max(...all.map(p => p.lat)),
      south: Math.min(...all.map(p => p.lat)),
      east: Math.max(...all.map(p => p.lng)),
      west: Math.min(...all.map(p => p.lng)),
    },
  }
}

/**
 * Get image dimensions from a File
 */
function getImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve({ width: img.width, height: img.height })
    }

    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Failed to load image'))
    }

    img.src = url
  })
}

/**
 * Process JPEG + World File
 */
export async function processJpegWorldFile(
  imageFile: File,
  worldFile: File
): Promise<ParsedMapData> {
  // Read world file
  const worldFileText = await worldFile.text()
  const georef = await parseWorldFile(worldFileText)

  // Get image dimensions
  const { width, height } = await getImageDimensions(imageFile)

  const geometry = buildWorldFileGeometry(georef, width, height)

  return {
    imageBlob: imageFile,
    ...geometry,
  }
}
