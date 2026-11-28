import { Course } from './course'
import { Position } from './map'

export interface Event {
  id: string
  name: string
  date: string
  map: MapData
  courses: Course[]
  createdAt: Date
  isDemo: boolean
  shareUrl?: string
}

export interface MapData {
  imageBlob: Blob
  bounds: LatLngBounds
  georef: GeoReference
  projection?: string
}

export interface GeoReference {
  type: 'worldfile' | 'kmz'
  pixelSizeX: number
  pixelSizeY: number
  rotationX: number
  rotationY: number
  topLeftX: number
  topLeftY: number
  /**
   * WGS84 positions of the outer image corners, when they could be derived
   * (world files in geographic or British National Grid coordinates).
   * Allows the map image to be drawn rotated to match its georeferencing.
   */
  corners?: ImageCorners
}

export interface ImageCorners {
  topLeft: Position
  topRight: Position
  bottomLeft: Position
}

export interface LatLngBounds {
  north: number
  south: number
  east: number
  west: number
}
