import type { RoofPlane, LngLat } from '../types'

/**
 * Derive roof azimuth from two ridge-line points.
 * Returns compass bearing of the downslope direction (perpendicular to ridge).
 */
export function ridgeToAzimuth(p1: LngLat, p2: LngLat): number {
  const dLng = p2.lng - p1.lng
  const dLat = p2.lat - p1.lat
  // Ridge bearing
  const ridgeBearing = (Math.atan2(dLng, dLat) * 180) / Math.PI
  // Downslope is 90° from ridge; pick the southward side in N hemisphere
  const downslope = (ridgeBearing + 90) % 360
  return parseFloat(downslope.toFixed(1))
}

/**
 * Find the centroid of a polygon (geographic).
 */
export function polygonCentroid(coords: [number, number][]): LngLat {
  const n = coords.length
  const lng = coords.reduce((s, c) => s + c[0], 0) / n
  const lat = coords.reduce((s, c) => s + c[1], 0) / n
  return { lng, lat }
}

/**
 * Expand or contract a roof polygon inward by `setbackM` metres.
 * Used to compute the usable area after edge setbacks.
 */
export function insetPolygon(
  coords: [number, number][],
  setbackM: number
): [number, number][] {
  const R = 6371000
  const latRad = (coords.reduce((s, c) => s + c[1], 0) / coords.length * Math.PI) / 180
  const mPerDegLng = (Math.PI / 180) * R * Math.cos(latRad)
  const mPerDegLat = (Math.PI / 180) * R

  const centre = polygonCentroid(coords)

  return coords.map(([lng, lat]) => {
    const dx = lng - centre.lng
    const dy = lat - centre.lat
    const distM = Math.sqrt((dx * mPerDegLng) ** 2 + (dy * mPerDegLat) ** 2)
    if (distM === 0) return [lng, lat]
    const scale = Math.max(0, (distM - setbackM) / distM)
    return [
      centre.lng + dx * scale,
      centre.lat + dy * scale,
    ] as [number, number]
  })
}

/**
 * Validate that a drawn polygon is a sensible roof plane.
 * Returns an error string or null if valid.
 */
export function validateRoofPolygon(coords: [number, number][]): string | null {
  if (coords.length < 3) return 'A roof plane needs at least 3 vertices'

  // Check for self-intersection (simple bounding-box check on segments)
  for (let i = 0; i < coords.length; i++) {
    const a1 = coords[i]
    const a2 = coords[(i + 1) % coords.length]
    for (let j = i + 2; j < coords.length; j++) {
      if (j === coords.length - 1 && i === 0) continue // skip closing edge
      const b1 = coords[j]
      const b2 = coords[(j + 1) % coords.length]
      if (segmentsIntersect(a1, a2, b1, b2)) {
        return 'Roof polygon has self-intersecting edges — please redraw'
      }
    }
  }

  return null
}

function cross(o: [number, number], a: [number, number], b: [number, number]): number {
  return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
}

function segmentsIntersect(
  p1: [number, number], p2: [number, number],
  p3: [number, number], p4: [number, number]
): boolean {
  const d1 = cross(p3, p4, p1)
  const d2 = cross(p3, p4, p2)
  const d3 = cross(p1, p2, p3)
  const d4 = cross(p1, p2, p4)
  return d1 * d2 < 0 && d3 * d4 < 0
}

/**
 * Convert GeoJSON Feature polygon (from GeoEditor) to our coordinate format.
 */
export function geojsonToRoofCoords(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  feature: any
): [number, number][] | null {
  try {
    const coords: [number, number][][] = feature?.geometry?.coordinates
    if (!coords || !coords[0]) return null
    // Drop the closing duplicate point
    const ring = coords[0]
    return ring.slice(0, -1) as [number, number][]
  } catch {
    return null
  }
}

/**
 * Snap roof azimuth to nearest 45° increment (cleaner for rectangular roofs).
 */
export function snapAzimuth(azimuthDeg: number, snapDeg = 45): number {
  return Math.round(azimuthDeg / snapDeg) * snapDeg % 360
}

/**
 * Estimate optimal tilt angle from latitude (rule-of-thumb: lat × 0.87 + 3.1).
 */
export function optimalTiltFromLatitude(latDeg: number): number {
  return parseFloat(Math.max(5, Math.min(60, latDeg * 0.87 + 3.1)).toFixed(1))
}
