import { useEffect, useRef, useCallback } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useProjectStore } from '../store/projectStore'
import { calcSunPosition, sunPositionToLightDir } from '../lib/solarMath'
import { generatePanelGrid } from '../lib/panelMesh'
import type { SunPosition } from '../types'

const DARK_STYLE  = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'
const DEFAULT_CENTER: [number, number] = [-0.1276, 51.5074]

// We lazy-import Three + MapScene only after the map loads
// so missing peer deps don't crash on startup
let THREE: typeof import('three') | null = null
let MapSceneClass: any = null
let SceneTransformClass: any = null

async function loadThree() {
  try {
    THREE = await import('three')
    const mod = await import('maplibre-gl-components')
    MapSceneClass = mod.MapScene
    SceneTransformClass = mod.SceneTransform
    return true
  } catch {
    return false
  }
}

// ── Draw-mode polygon helper ──────────────────────────────────────────────────
// Minimal polygon drawing on the map using click events
class PolygonDrawer {
  private map: maplibregl.Map
  private coords: [number, number][] = []
  private sourceId = 'draw-polygon'
  private markerLayer = 'draw-markers'
  private lineLayer = 'draw-line'
  private onComplete: (coords: [number, number][]) => void
  private clickHandler: (e: maplibregl.MapMouseEvent) => void
  private dblClickHandler: (e: maplibregl.MapMouseEvent) => void
  private markers: maplibregl.Marker[] = []

  constructor(map: maplibregl.Map, onComplete: (coords: [number, number][]) => void) {
    this.map = map
    this.onComplete = onComplete

    this.clickHandler = (e) => {
      this.coords.push([e.lngLat.lng, e.lngLat.lat])
      this.updatePreview()
    }

    this.dblClickHandler = (e) => {
      e.preventDefault()
      if (this.coords.length >= 3) {
        this.finish()
      }
    }

    map.on('click', this.clickHandler)
    map.on('dblclick', this.dblClickHandler)
    map.getCanvas().style.cursor = 'crosshair'

    // Add source + layers for preview
    if (!map.getSource(this.sourceId)) {
      map.addSource(this.sourceId, { type: 'geojson', data: this.geoJSON() })
      map.addLayer({ id: this.lineLayer, type: 'line', source: this.sourceId,
        paint: { 'line-color': '#4a9eff', 'line-width': 2, 'line-dasharray': [3, 2] } })
      map.addLayer({ id: this.markerLayer, type: 'circle', source: this.sourceId,
        filter: ['==', '$type', 'Point'],
        paint: { 'circle-radius': 5, 'circle-color': '#4a9eff', 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } })
    }
  }

  private geoJSON(): GeoJSON.FeatureCollection {
    const pts = this.coords
    const features: GeoJSON.Feature[] = pts.map(c => ({ type: 'Feature', geometry: { type: 'Point', coordinates: c }, properties: {} }))
    if (pts.length >= 2) {
      features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [...pts, pts[0]] }, properties: {} })
    }
    return { type: 'FeatureCollection', features }
  }

  private updatePreview() {
    const src = this.map.getSource(this.sourceId) as maplibregl.GeoJSONSource
    if (src) src.setData(this.geoJSON())
  }

  private finish() {
    this.cleanup()
    this.onComplete([...this.coords])
  }

  cleanup() {
    this.map.off('click', this.clickHandler)
    this.map.off('dblclick', this.dblClickHandler)
    this.map.getCanvas().style.cursor = ''
    try { this.map.removeLayer(this.lineLayer) } catch {}
    try { this.map.removeLayer(this.markerLayer) } catch {}
    try { this.map.removeSource(this.sourceId) } catch {}
  }
}

// ── Component ─────────────────────────────────────────────────────────────────
export function MapView() {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef       = useRef<maplibregl.Map | null>(null)
  const sceneRef     = useRef<any>(null)
  const meshMapRef   = useRef<Map<string, any>>(new Map())
  const drawerRef    = useRef<PolygonDrawer | null>(null)

  const {
    project,
    setViewState,
    activeTool,
    addRoofPlane,
    autoLayoutRoofPlane,
  } = useProjectStore()

  // ── Init map ─────────────────────────────────────────────────────────────────
  useEffect(() => {

    // ⚠️ ADD THIS FIRST
  ;(window as any).maplibregl = maplibregl 
  
    if (!containerRef.current || mapRef.current) return

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: DARK_STYLE,
      center: project?.location ? [project.location.lng, project.location.lat] : DEFAULT_CENTER,
      zoom: 16,
      pitch: 45,
      bearing: 0,
      // antialias: true,
    })

    map.addControl(new maplibregl.NavigationControl(), 'top-left')
    map.addControl(new maplibregl.ScaleControl(), 'bottom-left')

    map.on('moveend', () => {
      const c = map.getCenter()
      setViewState({ center: { lng: c.lng, lat: c.lat }, zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() })
    })

    // After load, try mounting Three.js scene + maplibre-gl-components controls
    map.on('load', async () => {
      const ok = await loadThree()
      if (ok && MapSceneClass) {
        try {
          sceneRef.current = new MapSceneClass(map, { preserveDrawingBuffer: true })
          const ambient = new THREE!.AmbientLight(0xffffff, 0.5)
          sceneRef.current.addLight(ambient)
          // Initial sun position
          const pos = calcSunPosition(
            project?.location ?? { lng: DEFAULT_CENTER[0], lat: DEFAULT_CENTER[1] },
            new Date()
          )
          setSunLight(pos)
          map.triggerRepaint()
        } catch (err) {
          console.warn('[MapView] Three.js scene init failed:', err)
        }
      }

      // Mount maplibre-gl-components controls with graceful fallback
      mountControls(map)
    })

    mapRef.current = map

    return () => {
      drawerRef.current?.cleanup()
      map.remove()
      mapRef.current = null
      sceneRef.current = null
    }
  }, []) // eslint-disable-line

  // ── Sun light helper ─────────────────────────────────────────────────────────
  const setSunLight = useCallback((pos: SunPosition) => {
    const scene = sceneRef.current
    if (!scene || !THREE) return
    const dir = sunPositionToLightDir(pos)
    // Find or create directional light
    let dirLight = scene.lights?.children?.find((c: any) => c.isDirectionalLight)
    if (!dirLight) {
      dirLight = new THREE.DirectionalLight(0xffd580, 1.0)
      scene.addLight(dirLight)
    }
    dirLight.position.set(dir.x * 500, dir.y * 500, dir.z * 500)
    dirLight.intensity = Math.max(0.1, Math.sin((pos.elevationDeg * Math.PI) / 180)) * 1.2
    mapRef.current?.triggerRepaint()
  }, [])

  // ── Mount maplibre-gl-components controls ────────────────────────────────────
  const mountControls = async (map: maplibregl.Map) => {
    try {
      const {
        BasemapControl, SearchControl, TerrainControl,
        MeasureControl, InspectControl, BookmarkControl,
        Colorbar, Legend, PrintControl, ViewStateControl,
      } = await import('maplibre-gl-components')

      map.addControl(new BasemapControl() as any, 'top-left')
      map.addControl(new SearchControl() as any, 'top-left')
      map.addControl(new TerrainControl() as any, 'top-right')
      map.addControl(new MeasureControl({
      position: 'top-right',
    collapsed: true,
    defaultMode: 'distance',
    distanceUnit: 'kilometers',
    areaUnit: 'square-kilometers',
    lineColor: '#3b82f6',
    fillColor: 'rgba(59, 130, 246, 0.2)',
    pointColor: '#ef4444',
    showSegments: true,
    precision: 2,
      }) as any, 'top-right')




      map.addControl(new InspectControl() as any, 'top-right')
      map.addControl(new BookmarkControl() as any, 'top-right')
      map.addControl(new PrintControl() as any, 'top-right')
      // map.addControl(new ViewStateControl() as any, 'bottom-left')
      map.addControl(new Colorbar({
        colormap: 'plasma', min: 800, max: 2400,
        title: 'Solar irradiance (kWh/m²)',
        orientation: 'horizontal',
      } as any) as any, 'bottom-right')
      map.addControl(new Legend({
        title: 'Solar zones',
        items: [
          { color: '#f5a623', label: 'High irradiance (>1800 kWh/m²)' },
          { color: '#4a9eff', label: 'Medium (1200–1800 kWh/m²)'      },
          { color: '#1a237e', label: 'Panel placement'                 },
          { color: '#37474f', label: 'Shaded zone'                     },
        ],
      } as any) as any, 'bottom-right')
    } catch (err) {
      console.warn('[MapView] maplibre-gl-components controls failed to mount:', err)
    }
  }

  // ── Sync roof panels to map when layouts change ───────────────────────────────
  useEffect(() => {
    const map = mapRef.current
    const scene = sceneRef.current
    if (!map || !project) return

    // Render all panel meshes if Three.js is available
    if (scene && THREE && SceneTransformClass) {
      // Clear existing meshes
      meshMapRef.current.forEach((group) => scene.world?.remove(group))
      meshMapRef.current.clear()

      // Rebuild for every layout
      project.panelLayouts.forEach((layout) => {
        layout.panels.forEach((panel) => {
          const geo = new THREE!.BoxGeometry(panel.spec.widthM, 0.04, panel.spec.heightM)
          const mat = new THREE!.MeshStandardMaterial({
            color: panel.isShaded ? '#37474f' : '#1a237e',
            metalness: 0.6, roughness: 0.3,
          })
          const mesh = new THREE!.Mesh(geo, mat)
          const pos = SceneTransformClass.lngLatToVector3(panel.position.lng, panel.position.lat, panel.position.alt)
          mesh.position.set(pos.x, pos.y, pos.z)
          mesh.rotateX(-(panel.tiltDeg * Math.PI) / 180)
          scene.addObject(mesh)
          meshMapRef.current.set(panel.id, mesh)
        })
      })
      map.triggerRepaint()
    }

    // Also draw roof plane polygons as map layers
    project.roofPlanes.forEach((plane) => {
      const srcId = `roof-${plane.id}`
      if (!map.getSource(srcId)) {
        map.addSource(srcId, {
          type: 'geojson',
          data: {
            type: 'Feature',
            geometry: { type: 'Polygon', coordinates: [[...plane.coordinates, plane.coordinates[0]]] },
            properties: { id: plane.id, label: plane.label ?? '' },
          },
        })
        map.addLayer({
          id: `${srcId}-fill`,
          type: 'fill',
          source: srcId,
          paint: { 'fill-color': '#4a9eff', 'fill-opacity': 0.15 },
        })
        map.addLayer({
          id: `${srcId}-line`,
          type: 'line',
          source: srcId,
          paint: { 'line-color': '#4a9eff', 'line-width': 2, 'line-dasharray': [4, 2] },
        })
      }
    })
  }, [project?.panelLayouts, project?.roofPlanes]) // eslint-disable-line

  // ── Sun simulator integration ────────────────────────────────────────────────
  // Expose setSunLight globally so SunSimulator can call it
  useEffect(() => {
    (window as any).__solarSetSun = setSunLight
    return () => { delete (window as any).__solarSetSun }
  }, [setSunLight])

  // ── Tool activation ───────────────────────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    // Clean up any active drawer
    if (drawerRef.current) {
      drawerRef.current.cleanup()
      drawerRef.current = null
    }

    if (activeTool === 'draw-roof') {
      drawerRef.current = new PolygonDrawer(map, (coords) => {
        // Compute centroid for auto layout
        const lng = coords.reduce((s, c) => s + c[0], 0) / coords.length
        const lat = coords.reduce((s, c) => s + c[1], 0) / coords.length
        const tilt = Math.max(5, Math.abs(lat) * 0.8)
        const plane = addRoofPlane({
          coordinates: coords,
          tiltDeg:     parseFloat(tilt.toFixed(1)),
          azimuthDeg:  180,
          roofType:    'gabled',
          label:       `Roof plane ${Date.now().toString().slice(-4)}`,
        })
        // Auto-layout panels immediately
        setTimeout(() => autoLayoutRoofPlane(plane.id), 50)
        // Switch back to pan after drawing
        useProjectStore.getState().setActiveTool('none')
      })
    }
  }, [activeTool, addRoofPlane, autoLayoutRoofPlane])

  return (
    <div
      ref={containerRef}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
    />
  )
}