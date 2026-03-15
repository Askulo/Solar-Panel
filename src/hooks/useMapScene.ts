import { useEffect, useRef, useCallback } from 'react'
import * as THREE from 'three'
import { MapScene, SceneTransform, Sun } from 'maplibre-gl-components'
import type maplibregl from 'maplibre-gl'
import { buildRoofPanelLayout, setPanelState, type PanelState } from '../lib/panelMesh'
import { sunPositionToLightDir, calcSunPosition } from '../lib/solarMath'
import type { PlacedPanel, SunPosition } from '../types'

interface UseMapSceneReturn {
  sceneRef: React.MutableRefObject<MapScene | null>
  sunRef: React.MutableRefObject<THREE.DirectionalLight | null>
  meshMapRef: React.MutableRefObject<Map<string, THREE.Group>>
  renderPanels: (panels: PlacedPanel[]) => void
  clearPanels: (roofPlaneId?: string) => void
  highlightPanel: (panelId: string | null) => void
  updateSunPosition: (pos: SunPosition) => void
  animateSunArc: (location: { lng: number; lat: number }, date: Date) => () => void
}

export function useMapScene(mapRef: React.MutableRefObject<maplibregl.Map | null>): UseMapSceneReturn {
  const sceneRef = useRef<MapScene | null>(null)
  const sunRef = useRef<THREE.DirectionalLight | null>(null)
  const meshMapRef = useRef<Map<string, THREE.Group>>(new Map())
  const highlightedRef = useRef<string | null>(null)

  // Initialise MapScene once map is loaded
  useEffect(() => {
    const map = mapRef.current
    if (!map || sceneRef.current) return

    const onLoad = () => {
      // preserveDrawingBuffer: true so PrintControl can capture the canvas
      sceneRef.current = new MapScene(map as Parameters<typeof MapScene>[0], {
        preserveDrawingBuffer: true,
      })

      // Ambient light for base illumination
      const ambient = new THREE.AmbientLight(0xffffff, 0.4)
      sceneRef.current.addLight(ambient as Parameters<MapScene['addLight']>[0])

      // Sun directional light
      const sun = new Sun()
      sceneRef.current.addLight(sun as Parameters<MapScene['addLight']>[0])
      sunRef.current = sun as unknown as THREE.DirectionalLight

      map.triggerRepaint()
    }

    if (map.loaded()) {
      onLoad()
    } else {
      map.once('load', onLoad)
    }

    return () => {
      sceneRef.current = null
      sunRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Panel rendering ──────────────────────────────────────────────────────────

  const renderPanels = useCallback((panels: PlacedPanel[]) => {
    if (!sceneRef.current) return

    const newMeshes = buildRoofPanelLayout(panels, sceneRef.current)
    newMeshes.forEach((mesh, id) => {
      meshMapRef.current.set(id, mesh)
    })

    mapRef.current?.triggerRepaint()
  }, [mapRef])

  const clearPanels = useCallback((roofPlaneId?: string) => {
    const scene = sceneRef.current
    if (!scene) return

    meshMapRef.current.forEach((group, panelId) => {
      if (!roofPlaneId || group.userData.roofPlaneId === roofPlaneId) {
        scene.world?.remove(group)
        meshMapRef.current.delete(panelId)
      }
    })

    mapRef.current?.triggerRepaint()
  }, [mapRef])

  // ── Panel highlight ──────────────────────────────────────────────────────────

  const highlightPanel = useCallback((panelId: string | null) => {
    // Restore previous highlight
    if (highlightedRef.current) {
      const prev = meshMapRef.current.get(highlightedRef.current)
      if (prev) {
        const userData = prev.userData as { isShaded?: boolean }
        setPanelState(prev, userData.isShaded ? 'shaded' : 'normal')
      }
    }

    // Apply new highlight
    if (panelId) {
      const group = meshMapRef.current.get(panelId)
      if (group) {
        setPanelState(group, 'selected')
        highlightedRef.current = panelId
      }
    } else {
      highlightedRef.current = null
    }

    mapRef.current?.triggerRepaint()
  }, [mapRef])

  // ── Sun position ─────────────────────────────────────────────────────────────

  const updateSunPosition = useCallback((pos: SunPosition) => {
    if (!sunRef.current) return
    const dir = sunPositionToLightDir(pos)
    sunRef.current.position.set(dir.x * 1000, dir.y * 1000, dir.z * 1000)
    // Intensity scales with elevation — 0 at horizon, 1 at zenith
    const intensity = Math.max(0, Math.sin((pos.elevationDeg * Math.PI) / 180))
    sunRef.current.intensity = 0.3 + intensity * 1.2
    mapRef.current?.triggerRepaint()
  }, [mapRef])

  // ── Animate sun arc over a day ────────────────────────────────────────────────

  const animateSunArc = useCallback(
    (location: { lng: number; lat: number }, date: Date) => {
      let hour = 6  // start at 6am
      let rafId: number

      const tick = () => {
        const dt = new Date(date)
        dt.setUTCHours(Math.floor(hour), (hour % 1) * 60, 0)
        const pos = calcSunPosition(location, dt)
        updateSunPosition(pos)
        hour = (hour + 0.05) % 24
        rafId = requestAnimationFrame(tick)
      }

      rafId = requestAnimationFrame(tick)
      return () => cancelAnimationFrame(rafId)
    },
    [updateSunPosition]
  )

  return {
    sceneRef,
    sunRef,
    meshMapRef,
    renderPanels,
    clearPanels,
    highlightPanel,
    updateSunPosition,
    animateSunArc,
  }
}
