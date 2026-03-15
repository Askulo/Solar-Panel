import { useEffect, useCallback } from 'react'
import type maplibregl from 'maplibre-gl'
import { useProjectStore } from '../store/projectStore'
import {
  geojsonToRoofCoords,
  validateRoofPolygon,
  polygonCentroid,
  optimalTiltFromLatitude,
  snapAzimuth,
  ridgeToAzimuth,
} from '../utils/roofGeometry'

/**
 * Wires GeoEditor's feature-create event to the project store.
 * When the user finishes drawing a polygon, it is registered as a roof plane
 * with automatically derived tilt and azimuth.
 */
export function useRoofDrawing(mapRef: React.MutableRefObject<maplibregl.Map | null>) {
  const { project, addRoofPlane } = useProjectStore()

  const handleFeatureCreated = useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (e: any) => {
      const feature = e.feature ?? e.detail?.feature
      if (!feature) return
      if (feature.geometry?.type !== 'Polygon') return

      const coords = geojsonToRoofCoords(feature)
      if (!coords) return

      const error = validateRoofPolygon(coords)
      if (error) {
        console.warn('[RoofDrawing]', error)
        return
      }

      const centroid = polygonCentroid(coords)
      const tiltDeg  = optimalTiltFromLatitude(centroid.lat)

      // Derive azimuth from the longest edge of the polygon
      let maxLen = 0
      let azimuthDeg = 180 // default south-facing
      for (let i = 0; i < coords.length; i++) {
        const a = coords[i]
        const b = coords[(i + 1) % coords.length]
        const len = Math.hypot(b[0] - a[0], b[1] - a[1])
        if (len > maxLen) {
          maxLen = len
          azimuthDeg = snapAzimuth(ridgeToAzimuth({ lng: a[0], lat: a[1] }, { lng: b[0], lat: b[1] }))
        }
      }

      addRoofPlane({
        coordinates: coords,
        tiltDeg,
        azimuthDeg,
        roofType: 'gabled',
        label: `Roof ${(project?.roofPlanes.length ?? 0) + 1}`,
      })
    },
    [addRoofPlane, project?.roofPlanes.length]
  )

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    // GeoEditor fires a custom 'geoman:create' event on the map container
    const container = map.getContainer()
    container.addEventListener('geoman:create', handleFeatureCreated)

    // Also listen for the standard MapLibre layer data event as fallback
    map.on('draw.create', handleFeatureCreated)

    return () => {
      container.removeEventListener('geoman:create', handleFeatureCreated)
      map.off('draw.create', handleFeatureCreated)
    }
  }, [mapRef, handleFeatureCreated])
}
