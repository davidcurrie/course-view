import L from 'leaflet'
import { ImageCorners } from '../../../shared/types'

/**
 * An image overlay positioned by three corners (top-left, top-right, bottom-left),
 * so that rotated/skewed georeferenced images (e.g. from world files with rotation
 * terms) line up exactly. The image is placed with a CSS affine transform.
 */
type LayerPointFn = (latlng: L.LatLng) => L.Point

// Leaflet internals used by this class (not part of the public typings)
type RotatedImageOverlay = Omit<L.ImageOverlay, '_map'> & {
  _corners: [L.LatLng, L.LatLng, L.LatLng]
  _image: HTMLImageElement
  _map: L.Map
  _reset(): void
  _applyTransform(toLayerPoint: LayerPointFn): void
}

type ImageOverlayPrototype = {
  initialize(url: string, bounds: L.LatLngBounds, options?: L.ImageOverlayOptions): void
  onAdd(map: L.Map): void
}
const parentProto = L.ImageOverlay.prototype as unknown as ImageOverlayPrototype

const RotatedImageOverlayClass = L.ImageOverlay.extend({
  initialize(
    this: RotatedImageOverlay,
    url: string,
    corners: ImageCorners,
    options?: L.ImageOverlayOptions
  ) {
    const tl = L.latLng(corners.topLeft.lat, corners.topLeft.lng)
    const tr = L.latLng(corners.topRight.lat, corners.topRight.lng)
    const bl = L.latLng(corners.bottomLeft.lat, corners.bottomLeft.lng)
    const br = L.latLng(tr.lat + bl.lat - tl.lat, tr.lng + bl.lng - tl.lng)
    this._corners = [tl, tr, bl]
    parentProto.initialize.call(
      this,
      url,
      L.latLngBounds([tl, tr, bl, br]),
      options
    )
  },

  onAdd(this: RotatedImageOverlay, map: L.Map) {
    parentProto.onAdd.call(this, map)
    // Natural size is needed for the transform; re-apply once the image has loaded
    this._image.addEventListener('load', () => {
      if (this._map) this._reset()
    })
    return this
  },

  _applyTransform(this: RotatedImageOverlay, toLayerPoint: LayerPointFn) {
    const img = this._image
    const w = img.naturalWidth
    const h = img.naturalHeight
    if (!w || !h) return

    const [tl, tr, bl] = this._corners.map(toLayerPoint)
    img.style.width = `${w}px`
    img.style.height = `${h}px`
    img.style.left = '0px'
    img.style.top = '0px'
    img.style.transformOrigin = '0 0'
    img.style.transform =
      `matrix(${(tr.x - tl.x) / w}, ${(tr.y - tl.y) / w}, ` +
      `${(bl.x - tl.x) / h}, ${(bl.y - tl.y) / h}, ${tl.x}, ${tl.y})`
  },

  _reset(this: RotatedImageOverlay) {
    this._applyTransform(latlng => this._map.latLngToLayerPoint(latlng))
  },

  _animateZoom(this: RotatedImageOverlay, e: L.ZoomAnimEvent) {
    const map = this._map as L.Map & {
      _latLngToNewLayerPoint(latlng: L.LatLng, zoom: number, center: L.LatLng): L.Point
    }
    this._applyTransform(latlng => map._latLngToNewLayerPoint(latlng, e.zoom, e.center))
  },
})

export function rotatedImageOverlay(
  url: string,
  corners: ImageCorners,
  options?: L.ImageOverlayOptions
): L.ImageOverlay {
  return new (RotatedImageOverlayClass as unknown as new (
    url: string,
    corners: ImageCorners,
    options?: L.ImageOverlayOptions
  ) => L.ImageOverlay)(url, corners, options)
}
