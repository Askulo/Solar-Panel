import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type maplibregl from 'maplibre-gl'
import { useProjectStore } from '../store/projectStore'
import type { MapScene } from 'maplibre-gl-components'

/**
 * Adds mouse-based panel picking to the Three.js scene.
 * On click: selects the panel in the store.
 * On hover: applies hover material state.
 */
export function usePanelPicker(
  mapRef: React.MutableRefObject<maplibregl.Map | null>,
  sceneRef: React.MutableRefObject<MapScene | null>,
  meshMapRef: React.MutableRefObject<Map<string, THREE.Group>>
) {
  const { selectPanel, updatePlacedPanel } = useProjectStore()
  const hoveredIdRef = useRef<string | null>(null)
  const raycaster    = useRef(new THREE.Raycaster())
  const mouse        = useRef(new THREE.Vector2())

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const canvas = map.getCanvas()

    const getIntersectedPanel = (clientX: number, clientY: number): string | null => {
      const scene = sceneRef.current
      if (!scene) return null

      const rect = canvas.getBoundingClientRect()
      mouse.current.x = ((clientX - rect.left) / rect.width) * 2 - 1
      mouse.current.y = -((clientY - rect.top) / rect.height) * 2 + 1

      // Access the Three.js camera from MapScene internals
      const camera = (scene as unknown as { camera?: THREE.Camera }).camera
      if (!camera) return null

      raycaster.current.setFromCamera(mouse.current, camera)

      const meshes: THREE.Mesh[] = []
      meshMapRef.current.forEach((group) => {
        group.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh && obj.name === 'panel-body') {
            meshes.push(obj as THREE.Mesh)
          }
        })
      })

      const hits = raycaster.current.intersectObjects(meshes, false)
      if (hits.length === 0) return null

      // Walk up to find the group with panelId
      let obj: THREE.Object3D | null = hits[0].object
      while (obj) {
        if (obj.userData?.panelId) return obj.userData.panelId as string
        obj = obj.parent
      }
      return null
    }

    const onMouseMove = (e: MouseEvent) => {
      const panelId = getIntersectedPanel(e.clientX, e.clientY)
      if (panelId === hoveredIdRef.current) return

      // Restore previous hover
      if (hoveredIdRef.current) {
        const prev = meshMapRef.current.get(hoveredIdRef.current)
        if (prev) {
          const { setPanelState } = require('../lib/panelMesh')
          const isShaded = prev.userData?.isShaded as boolean
          setPanelState(prev, isShaded ? 'shaded' : 'normal')
        }
      }

      // Apply new hover
      if (panelId) {
        const group = meshMapRef.current.get(panelId)
        if (group) {
          const { setPanelState } = require('../lib/panelMesh')
          setPanelState(group, 'hover')
          canvas.style.cursor = 'pointer'
        }
      } else {
        canvas.style.cursor = ''
      }

      hoveredIdRef.current = panelId
      map.triggerRepaint()
    }

    const onClick = (e: MouseEvent) => {
      const panelId = getIntersectedPanel(e.clientX, e.clientY)
      selectPanel(panelId)
    }

    canvas.addEventListener('mousemove', onMouseMove)
    canvas.addEventListener('click', onClick)

    return () => {
      canvas.removeEventListener('mousemove', onMouseMove)
      canvas.removeEventListener('click', onClick)
    }
  }, [mapRef, sceneRef, meshMapRef, selectPanel, updatePlacedPanel])
}
