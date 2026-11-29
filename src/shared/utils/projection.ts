import proj4 from 'proj4'
import { Position } from '../types'

/**
 * Determine UTM zone from longitude
 */
export function getUTMZone(longitude: number): number {
  return Math.floor((longitude + 180) / 6) + 1
}

/**
 * Get UTM EPSG code for a given zone (assumes northern hemisphere)
 */
export function getUTMEPSG(zone: number): string {
  return `EPSG:326${zone.toString().padStart(2, '0')}`
}

/**
 * Convert WGS84 lat/lng to UTM coordinates
 */
export function latLngToUTM(position: Position): { x: number; y: number } {
  const zone = getUTMZone(position.lng)
  const utmEPSG = getUTMEPSG(zone)

  // Define WGS84 and UTM projections
  const wgs84 = 'EPSG:4326'

  // Convert
  const [x, y] = proj4(wgs84, utmEPSG, [position.lng, position.lat])

  return { x, y }
}

/**
 * Determine if coordinates are geographic (lat/lng) or projected
 */
export function isGeographicCoordinates(
  topLeftX: number,
  topLeftY: number,
  north: number,
  south: number,
  east: number,
  west: number
): boolean {
  return (
    Math.abs(topLeftY) <= 90 &&
    Math.abs(topLeftX) <= 180 &&
    Math.abs(north) <= 90 &&
    Math.abs(south) <= 90 &&
    Math.abs(east) <= 180 &&
    Math.abs(west) <= 180
  )
}

/**
 * British National Grid (OSGB36 / EPSG:27700), used by most UK orienteering maps.
 */
export const BRITISH_NATIONAL_GRID = 'EPSG:27700'

proj4.defs(
  BRITISH_NATIONAL_GRID,
  '+proj=tmerc +lat_0=49 +lon_0=-2 +k=0.9996012717 +x_0=400000 +y_0=-100000 ' +
    '+ellps=airy +towgs84=446.448,-125.157,542.06,0.15,0.247,0.842,-20.489 +units=m +no_defs'
)

/**
 * Heuristic check for British National Grid easting/northing (metres).
 * The grid covers roughly 0-700km east and 0-1300km north.
 */
export function isBritishNationalGrid(x: number, y: number): boolean {
  return x >= 0 && x <= 700000 && y >= 0 && y <= 1300000
}

/**
 * Convert a British National Grid easting/northing to WGS84 lat/lng.
 */
export function bngToLatLng(x: number, y: number): Position {
  const [lng, lat] = proj4(BRITISH_NATIONAL_GRID, 'EPSG:4326', [x, y])
  return { lat, lng }
}

/**
 * Convert WGS84 lat/lng to UTM coordinates in a specific (northern hemisphere) zone.
 */
export function latLngToUTMZone(position: Position, zone: number): { x: number; y: number } {
  const [x, y] = proj4('EPSG:4326', getUTMEPSG(zone), [position.lng, position.lat])
  return { x, y }
}

/**
 * Convert UTM coordinates in a specific (northern hemisphere) zone to WGS84 lat/lng.
 */
export function utmToLatLng(x: number, y: number, zone: number): Position {
  const [lng, lat] = proj4(getUTMEPSG(zone), 'EPSG:4326', [x, y])
  return { lat, lng }
}
