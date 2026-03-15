import type { PlacedPanel, SunPosition } from '../types'

/**
 * Approximate self-shading check for a panel grid.
 *
 * For each panel, projects a shadow ray at the current sun position and
 * checks whether it falls on another panel's bounding box.
 *
 * This is a simplified 2D analysis in geographic space; a full raycast
 * against the Three.js scene meshes is handled separately in useMapScene.
 */
export function flagShadedPanels(
  panels: PlacedPanel[],
  sun: SunPosition,
  obstacleLngLats?: Array<{ lng: number; lat: number; heightM: number }>
): Set<string> {
  const shadedIds = new Set<string>()

  // Below-horizon sun = all panels shaded (night)
  if (sun.elevationDeg <= 0) {
    panels.forEach((p) => shadedIds.add(p.id))
    return shadedIds
  }

  const sunAzRad  = (sun.azimuthDeg * Math.PI) / 180
  const sunElRad  = (sun.elevationDeg * Math.PI) / 180
  const R         = 6371000
  const mPerDeg   = (Math.PI / 180) * R

  // Shadow length cast by a 40mm thick panel lying at `tiltDeg`
  const panelH    = 1.0   // metres (physical height)
  const shadowLen = (panelH * Math.cos(sunElRad)) / Math.sin(sunElRad)

  panels.forEach((panel) => {
    // Shadow tip offset in metres
    const shadowDx = shadowLen * Math.sin(sunAzRad)
    const shadowDy = shadowLen * Math.cos(sunAzRad)

    const tipLng = panel.position.lng + shadowDx / mPerDeg
    const tipLat = panel.position.lat + shadowDy / mPerDeg

    // Check if tip lands on another panel
    const isBlocked = panels.some((other) => {
      if (other.id === panel.id) return false
      const dlng = Math.abs(tipLng - other.position.lng) * mPerDeg
      const dlat = Math.abs(tipLat - other.position.lat) * mPerDeg
      return dlng < other.spec.widthM / 2 && dlat < other.spec.heightM / 2
    })

    // Check external obstacles (chimneys, vents etc.)
    const blockedByObstacle = obstacleLngLats?.some((obs) => {
      const distM = Math.sqrt(
        ((obs.lng - panel.position.lng) * mPerDeg) ** 2 +
        ((obs.lat - panel.position.lat) * mPerDeg) ** 2
      )
      const obsShadowLen = obs.heightM / Math.tan(sunElRad)
      return distM < obsShadowLen
    }) ?? false

    if (isBlocked || blockedByObstacle) {
      shadedIds.add(panel.id)
    }
  })

  return shadedIds
}

/**
 * Compute the fraction of the day a panel is unshaded (0–1).
 * Samples sun position every 15 minutes between sunrise and sunset.
 */
export function calcDaylightFraction(
  panel: PlacedPanel,
  location: { lng: number; lat: number },
  allPanels: PlacedPanel[],
  date = new Date()
): number {
  // Lazy import to avoid circular dep
  const { calcSunPosition } = require('../lib/solarMath')

  let unshadedCount = 0
  let totalDaylight  = 0

  for (let h = 0; h < 24; h += 0.25) {
    const dt = new Date(date)
    dt.setUTCHours(Math.floor(h), (h % 1) * 60, 0)
    const sun: SunPosition = calcSunPosition(location, dt)

    if (sun.elevationDeg <= 0) continue
    totalDaylight++

    const shaded = flagShadedPanels(allPanels, sun)
    if (!shaded.has(panel.id)) unshadedCount++
  }

  return totalDaylight > 0 ? unshadedCount / totalDaylight : 0
}
