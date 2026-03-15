import type { PanelSpec } from '../types'

// ─── Map ───────────────────────────────────────────────────────────────────────

export const DEFAULT_STYLE =
  'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'

export const SATELLITE_STYLE =
  'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json'

export const DEFAULT_CENTER = { lng: -0.1276, lat: 51.5074 } // London
export const DEFAULT_ZOOM = 16
export const DEFAULT_PITCH = 50
export const DEFAULT_BEARING = 0

// ─── Three.js ─────────────────────────────────────────────────────────────────

/** Panel mesh material colour */
export const PANEL_COLOR_NORMAL = '#1a237e'   // dark indigo
export const PANEL_COLOR_SELECTED = '#1565c0' // bright blue
export const PANEL_COLOR_SHADED = '#37474f'   // grey — shadow zone
export const PANEL_COLOR_HOVER = '#283593'    // mid indigo

/** Physical panel dimensions (metres) — standard 60-cell module */
export const PANEL_WIDTH_M = 1.65
export const PANEL_HEIGHT_M = 0.992

// ─── Solar Calculation ────────────────────────────────────────────────────────

/** Default system performance ratio (inverter + wiring losses) */
export const DEFAULT_PERFORMANCE_RATIO = 0.80

/** Default system losses fraction */
export const DEFAULT_SYSTEM_LOSS = 0.14

/** Grid CO₂ emission factor kg/kWh (EU average) */
export const GRID_CO2_KG_PER_KWH = 0.233

/** Minimum panel spacing from roof edge (metres) */
export const ROOF_EDGE_SETBACK_M = 0.5

/** Inter-row spacing multiplier (avoids self-shading; function of tilt) */
export const ROW_SPACING_FACTOR = 2.5

// ─── Irradiance Rasters (Cloud-Optimized GeoTIFF) ────────────────────────────

/** Public PVGIS-derived global horizontal irradiance COG */
export const COG_SOURCES = [
  {
    id: 'pvgis-ghi',
    label: 'PVGIS — Global Horizontal Irradiance (annual kWh/m²)',
    url: 'https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/PVGIS/PVGIS-ERA5_hourly_radiation/PVGIS-ERA5_hourly_radiation_CF.tif',
    colormapMin: 800,
    colormapMax: 2400,
    colormap: 'plasma' as const,
    unit: 'kWh/m²',
  },
  {
    id: 'nasa-sse',
    label: 'NASA SSE — Direct Normal Irradiance',
    url: '',   // fill with your NASA Earthdata COG URL
    colormapMin: 3,
    colormapMax: 9,
    colormap: 'inferno' as const,
    unit: 'kWh/m²/day',
  },
]

// ─── Default Panel Catalogue ──────────────────────────────────────────────────

export const PANEL_CATALOGUE: PanelSpec[] = [
  {
    id: 'longi-hi-mo6-400',
    manufacturer: 'LONGi',
    model: 'Hi-MO 6 400W',
    wattPeak: 400,
    widthM: 1.722,
    heightM: 1.134,
    efficiency: 0.213,
    tempCoeff: -0.0029,
  },
  {
    id: 'jinko-tiger-neo-420',
    manufacturer: 'JinkoSolar',
    model: 'Tiger Neo 420W',
    wattPeak: 420,
    widthM: 1.762,
    heightM: 1.134,
    efficiency: 0.222,
    tempCoeff: -0.0030,
  },
  {
    id: 'sunpower-maxeon3-400',
    manufacturer: 'SunPower',
    model: 'Maxeon 3 400W',
    wattPeak: 400,
    widthM: 1.690,
    heightM: 1.046,
    efficiency: 0.226,
    tempCoeff: -0.0027,
  },
  {
    id: 'canadian-hiku6-445',
    manufacturer: 'Canadian Solar',
    model: 'HiKu6 445W',
    wattPeak: 445,
    widthM: 2.108,
    heightM: 1.048,
    efficiency: 0.202,
    tempCoeff: -0.0034,
  },
]

// ─── Tile Layer Sources ────────────────────────────────────────────────────────

export const SOLAR_TILE_SOURCES = [
  {
    id: 'global-solar-atlas',
    label: 'Global Solar Atlas — GHI',
    url: 'https://globalsolaratlas.info/tiles/world/ltai/ghi/{z}/{x}/{y}.png',
    attribution: '© World Bank Group / SolarGIS',
    type: 'raster' as const,
  },
]
