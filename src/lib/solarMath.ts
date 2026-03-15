import type { YieldInputs, YieldResult, SunPosition, LngLat } from '../types'
import { GRID_CO2_KG_PER_KWH } from './constants'

// ─── Yield Calculation ─────────────────────────────────────────────────────────

/**
 * Estimate annual energy yield from a PV system.
 *
 * Uses the simplified PVGIS method:
 *   E = A × η × H_tilt × PR
 *
 * Where:
 *   A      = panel area m²
 *   η      = module efficiency
 *   H_tilt = irradiance on tilted plane (derived from GHI + tilt correction)
 *   PR     = performance ratio
 */
export function calcAnnualYield(inputs: YieldInputs): YieldResult {
  const {
    areaSqM,
    efficiency,
    ghiAnnual,
    tiltDeg,
    azimuthDeg,
    systemLoss,
    performanceRatio,
  } = inputs

  // Tilt correction factor — penalty for non-optimal tilt
  // Uses a simplified cosine relationship relative to optimal tilt (~30°)
  const optimalTilt = 30
  const tiltFactor = Math.cos(
    (Math.abs(tiltDeg - optimalTilt) * Math.PI) / 180
  )

  // Azimuth correction — south-facing (180°) is optimal in Northern Hemisphere
  const azimuthOffset = Math.abs(azimuthDeg - 180)
  const azimuthFactor = Math.cos((azimuthOffset * Math.PI) / 180)

  const hTilt = ghiAnnual * tiltFactor * Math.max(azimuthFactor, 0)
  const effectivePR = performanceRatio * (1 - systemLoss)

  const annualKwh = areaSqM * efficiency * hTilt * effectivePR
  const co2OffsetKg = annualKwh * GRID_CO2_KG_PER_KWH

  // Capacity factor = actual / theoretical maximum (8760h × peak power)
  const peakKw = (areaSqM * efficiency * 1000) / 1000  // kWp
  const capacityFactor = peakKw > 0 ? annualKwh / (peakKw * 8760) : 0

  return {
    annualKwh: Math.round(annualKwh),
    co2OffsetKg: Math.round(co2OffsetKg),
    capacityFactor: parseFloat(capacityFactor.toFixed(3)),
  }
}

/**
 * How many panels fit on a roof plane given setbacks and row spacing.
 */
export function calcPanelCount(
  roofAreaSqM: number,
  panelWidthM: number,
  panelHeightM: number,
  tiltDeg: number,
  setbackM = 0.5,
  rowSpacingFactor = 2.5
): number {
  const usableArea = roofAreaSqM * 0.75 // 75% packing efficiency heuristic
  const rowSpacingM = panelHeightM * Math.sin((tiltDeg * Math.PI) / 180) * rowSpacingFactor
  const effectivePanelArea = panelWidthM * (panelHeightM + rowSpacingM)
  if (effectivePanelArea <= 0) return 0
  return Math.floor((usableArea - setbackM * 4) / effectivePanelArea)
}

/**
 * Total kWp for a given panel count and panel watt-peak.
 */
export function calcTotalKwp(panelCount: number, wattPeak: number): number {
  return parseFloat(((panelCount * wattPeak) / 1000).toFixed(2))
}

// ─── Sun Position ──────────────────────────────────────────────────────────────

/**
 * Calculate solar azimuth and elevation for a given location and datetime.
 * Uses the NOAA Solar Position Algorithm (simplified).
 */
export function calcSunPosition(location: LngLat, datetime: Date): SunPosition {
  const lat = (location.lat * Math.PI) / 180
  const lng = location.lng

  // Julian Day Number
  const jdn =
    Math.floor(
      (datetime.getTime() - new Date(2000, 0, 1, 12).getTime()) /
        86400000
    ) + 2451545.0

  // Mean longitude and mean anomaly (degrees)
  const L = (280.46646 + 36000.76983 * ((jdn - 2451545) / 36525)) % 360
  const M =
    ((357.52911 + 35999.05029 * ((jdn - 2451545) / 36525)) % 360) *
    (Math.PI / 180)

  // Equation of centre
  const C =
    (1.914602 - 0.004817 * ((jdn - 2451545) / 36525)) * Math.sin(M) +
    0.019993 * Math.sin(2 * M)

  // Sun's true longitude
  const sunLon = ((L + C) * Math.PI) / 180

  // Declination
  const declination = Math.asin(Math.sin(sunLon) * Math.sin((23.439 * Math.PI) / 180))

  // Hour angle
  const hour = datetime.getUTCHours() + datetime.getUTCMinutes() / 60
  const hourAngle = ((hour - 12) * 15 + lng) * (Math.PI / 180)

  // Elevation
  const sinElev =
    Math.sin(lat) * Math.sin(declination) +
    Math.cos(lat) * Math.cos(declination) * Math.cos(hourAngle)
  const elevationDeg = (Math.asin(sinElev) * 180) / Math.PI

  // Azimuth
  const cosAz =
    (Math.sin(declination) - Math.sin(lat) * sinElev) /
    (Math.cos(lat) * Math.cos(Math.asin(sinElev)))
  let azimuthDeg = (Math.acos(Math.max(-1, Math.min(1, cosAz))) * 180) / Math.PI
  if (Math.sin(hourAngle) > 0) azimuthDeg = 360 - azimuthDeg

  return {
    azimuthDeg: parseFloat(azimuthDeg.toFixed(1)),
    elevationDeg: parseFloat(elevationDeg.toFixed(1)),
    datetime,
  }
}

/**
 * Convert solar azimuth + elevation to a Three.js directional light direction.
 * Returns a normalised {x, y, z} vector pointing FROM the sun TO the scene.
 */
export function sunPositionToLightDir(sun: SunPosition): { x: number; y: number; z: number } {
  const az = (sun.azimuthDeg * Math.PI) / 180
  const el = (sun.elevationDeg * Math.PI) / 180
  return {
    x: -Math.sin(az) * Math.cos(el),
    y: Math.sin(el),
    z: -Math.cos(az) * Math.cos(el),
  }
}

// ─── Geometry Helpers ─────────────────────────────────────────────────────────

/**
 * Approximate area of a polygon in m² from geographic coordinates.
 * Uses the shoelace formula with a local Mercator approximation.
 */
export function polygonAreaSqM(coords: [number, number][]): number {
  if (coords.length < 3) return 0
  const R = 6371000 // Earth radius metres
  const refLat = coords.reduce((s, c) => s + c[1], 0) / coords.length
  const latRad = (refLat * Math.PI) / 180
  const mPerDegLng = (Math.PI / 180) * R * Math.cos(latRad)
  const mPerDegLat = (Math.PI / 180) * R

  const pts = coords.map(([lng, lat]) => [lng * mPerDegLng, lat * mPerDegLat])
  let area = 0
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length
    area += pts[i][0] * pts[j][1]
    area -= pts[j][0] * pts[i][1]
  }
  return Math.abs(area / 2)
}

/**
 * Derive roof tilt from two elevation points along the slope (degrees).
 */
export function calcRoofTilt(riseM: number, runM: number): number {
  if (runM <= 0) return 0
  return parseFloat(((Math.atan(riseM / runM) * 180) / Math.PI).toFixed(1))
}
