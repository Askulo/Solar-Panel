import { useEffect, useRef } from 'react'
import maplibregl from 'maplibre-gl' // ✅ Changed from 'import type'
import type { Map } from 'maplibre-gl' // ✅ Separate type imports
import {
  BasemapControl,
  SearchControl,
  TerrainControl,
  MeasureControl,
  InspectControl,
  BookmarkControl,
  AddVectorControl,
  GeoEditor,
  CogLayerControl,
  Colorbar,
  ColorbarGuiControl,
  TileLayerControl,
  Legend,
  PrintControl,
  ViewStateControl,
  ControlGrid,
} from 'maplibre-gl-components'
import 'maplibre-gl-components/style.css'
import type { IrradianceData } from '../types'
import { COG_SOURCES } from '../lib/constants'

interface UseMapControlsOptions {
  onIrradianceLoaded?: (data: IrradianceData) => void
  onRoofPolygonDrawn?: (coords: [number, number][]) => void
}

/**
 * Mounts all maplibre-gl-components controls onto the map.
 * Should be called once after the map 'load' event.
 */
export function useMapControls(
  mapRef: React.MutableRefObject<maplibregl.Map | null>,
  options: UseMapControlsOptions = {}
) {
  const controlsRef = useRef<maplibregl.IControl[]>([])
  const colorbarRef = useRef<InstanceType<typeof Colorbar> | null>(null)

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const mount = () => {

      ;(window as any).maplibregl = maplibregl
      
      const controls: maplibregl.IControl[] = []

      // ── Basemap + Navigation ────────────────────────────────────────────────

      const basemap = new BasemapControl()
      map.addControl(basemap, 'top-left')
      controls.push(basemap)

      const search = new SearchControl()
      map.addControl(search, 'top-left')
      controls.push(search)

      // ── Control panel (houses most tool controls) ───────────────────────────

      const grid = new ControlGrid({ collapsed: false })
      map.addControl(grid, 'top-right')
      controls.push(grid)

      // ── Terrain (elevation → roof tilt) ────────────────────────────────────

      const terrain = new TerrainControl()
      map.addControl(terrain, 'top-right')
      controls.push(terrain)

      // ── Roof tools ──────────────────────────────────────────────────────────


      // (window as any).maplibregl = maplibregl
      const measure = new MeasureControl({
        position: 'top-right',
        collapsed: false,
        defaultMode: 'area',
        distanceUnit: 'meters',
        areaUnit: 'square-meters',
        lineColor: '#3b82f6',
        fillColor: 'rgba(59, 130, 246, 0.2)',
        pointColor: '#ef4444',
        showSegments: true,
        precision: 2,
      })
      map.addControl(measure, 'top-right')
      controls.push(measure)

//       setTimeout(() => {
//   measure.update({ defaultMode: 'area' })
//   console.log('MeasureControl ready in area mode!')
// }, 100)

      // Event listeners for MeasureControl
      measure.on('drawend', (event) => {
        console.log('[MeasureControl] Measurement:', event.measurement)
      })

      const addVector = new AddVectorControl()
      map.addControl(addVector, 'top-right')
      controls.push(addVector)

      const geoEditor = new GeoEditor()
      map.addControl(geoEditor, 'top-left')
      controls.push(geoEditor)

      // ── Inspect ─────────────────────────────────────────────────────────────

      const inspect = new InspectControl()
      map.addControl(inspect, 'top-right')
      controls.push(inspect)

      // ── Session management ──────────────────────────────────────────────────

      const bookmarks = new BookmarkControl()
      map.addControl(bookmarks, 'top-right')
      controls.push(bookmarks)

      // ── Solar irradiance layers ─────────────────────────────────────────────

      const cogLayer = new CogLayerControl()
      map.addControl(cogLayer, 'top-right')
      controls.push(cogLayer)

      const tileLayer = new TileLayerControl()
      map.addControl(tileLayer, 'top-right')
      controls.push(tileLayer)

      // ── Colorbar + legend (solar data scale) ────────────────────────────────

      const colorbar = new Colorbar({
        colormap: 'plasma',
        vmin: COG_SOURCES[0].colormapMin,
        vmax: COG_SOURCES[0].colormapMax,
        label: `Solar irradiance (${COG_SOURCES[0].unit})`,
        orientation: 'horizontal',
      })
      map.addControl(colorbar, 'bottom-left')
      colorbarRef.current = colorbar
      controls.push(colorbar)

      const colorbarGui = new ColorbarGuiControl()
      map.addControl(colorbarGui, 'top-right')
      controls.push(colorbarGui)

      const legend = new Legend({
        title: 'Solar zones',
        items: [
          { color: '#f7c775', label: 'High irradiance (>6 kWh/m²)' },
          { color: '#ef9f27', label: 'Medium (4–6 kWh/m²)' },
          { color: '#378add', label: 'Low (<4 kWh/m²)' },
          { color: '#1a237e', label: 'Panel placement' },
          { color: '#37474f', label: 'Shaded / obstructed' },
        ],
      })
      map.addControl(legend, 'bottom-right')
      controls.push(legend)

      // ── Output ──────────────────────────────────────────────────────────────

      const print = new PrintControl()
      map.addControl(print, 'top-right')
      controls.push(print)

      const viewState = new ViewStateControl()
      map.addControl(viewState, 'bottom-left')
      controls.push(viewState)

      controlsRef.current = controls
    }

    if (map.loaded()) {
      mount()
    } else {
      map.once('load', mount)
    }

    return () => {
      const map = mapRef.current
      if (!map) return
      controlsRef.current.forEach((ctrl) => {
        try { map.removeControl(ctrl) } catch { /* already removed */ }
      })
      controlsRef.current = []
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /**
   * Update the colorbar range when a new COG source is loaded.
   */
  const updateColorbarRange = (vmin: number, vmax: number, unit: string) => {
    // ColorbarGuiControl picks up state from the Colorbar instance
    colorbarRef.current?.update?.({ vmin, vmax, label: `Solar irradiance (${unit})` })
  }

  return { colorbarRef, updateColorbarRange }
}
