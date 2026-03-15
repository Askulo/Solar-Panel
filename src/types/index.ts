import type * as THREE from 'three'

// ─── Geographic ────────────────────────────────────────────────────────────────

export interface LngLat {
  lng: number
  lat: number
}

export interface LngLatAlt extends LngLat {
  alt: number
}

// ─── Roof ──────────────────────────────────────────────────────────────────────

export type RoofType = 'flat' | 'gabled' | 'hipped' | 'shed' | 'mansard'

export interface RoofPlane {
  id: string
  /** GeoJSON polygon coordinates describing the roof outline */
  coordinates: [number, number][]
  /** Tilt angle in degrees (0 = flat, 90 = vertical) */
  tiltDeg: number
  /** Compass azimuth of the downslope direction (0 = N, 90 = E, 180 = S) */
  azimuthDeg: number
  /** Roof plane area in m² (computed from coordinates) */
  areaSqM: number
  roofType: RoofType
  label?: string
}

// ─── Solar Panel ───────────────────────────────────────────────────────────────

export interface PanelSpec {
  id: string
  manufacturer: string
  model: string
  /** Peak power in watts (Wp) */
  wattPeak: number
  /** Physical width in metres */
  widthM: number
  /** Physical height in metres */
  heightM: number
  /** Module efficiency 0–1 */
  efficiency: number
  /** Temperature coefficient of power (%/°C) */
  tempCoeff: number
}

export interface PlacedPanel {
  id: string
  roofPlaneId: string
  /** Centre coordinate of this panel in geographic space */
  position: LngLatAlt
  tiltDeg: number
  azimuthDeg: number
  spec: PanelSpec
  /** Reference to the Three.js mesh for manipulation */
  meshRef?: THREE.Mesh
  /** Estimated annual yield in kWh */
  annualYieldKwh?: number
  /** Whether panel is in a shaded zone */
  isShaded: boolean
}

export interface PanelLayout {
  roofPlaneId: string
  panels: PlacedPanel[]
  /** Total installed capacity in kWp */
  totalKwp: number
  /** Estimated annual yield in kWh */
  estimatedAnnualKwh: number
  /** Panel count */
  count: number
}

// ─── Irradiance ────────────────────────────────────────────────────────────────

export interface IrradianceData {
  /** Annual global horizontal irradiance in kWh/m² */
  ghiAnnual: number
  /** Annual direct normal irradiance */
  dniAnnual: number
  /** Source dataset name */
  source: string
  /** URL of the COG raster file loaded */
  cogUrl?: string
}

// ─── Yield Calculation ─────────────────────────────────────────────────────────

export interface YieldInputs {
  /** Panel area in m² */
  areaSqM: number
  /** Panel efficiency 0–1 */
  efficiency: number
  /** Annual GHI kWh/m² */
  ghiAnnual: number
  /** Tilt angle degrees */
  tiltDeg: number
  /** Azimuth degrees (180 = south-facing optimal in N hemisphere) */
  azimuthDeg: number
  /** System losses 0–1 (wiring, inverter, soiling; typically 0.14–0.20) */
  systemLoss: number
  /** Performance ratio 0–1 (default 0.80) */
  performanceRatio: number
}

export interface YieldResult {
  annualKwh: number
  /** CO₂ offset in kg/year (using 0.233 kg/kWh grid factor) */
  co2OffsetKg: number
  /** Simple payback period in years */
  paybackYears?: number
  /** Capacity factor 0–1 */
  capacityFactor: number
}

// ─── Project ───────────────────────────────────────────────────────────────────

export interface SolarProject {
  id: string
  name: string
  clientName?: string
  address: string
  location: LngLat
  createdAt: string
  updatedAt: string
  roofPlanes: RoofPlane[]
  panelLayouts: PanelLayout[]
  selectedPanelSpec: PanelSpec
  irradiance?: IrradianceData
  notes?: string
}

// ─── Sun Position ──────────────────────────────────────────────────────────────

export interface SunPosition {
  /** Solar azimuth in degrees (0=N, 90=E, 180=S, 270=W) */
  azimuthDeg: number
  /** Solar elevation above horizon in degrees */
  elevationDeg: number
  /** DateTime this was calculated for */
  datetime: Date
}

// ─── Map State ─────────────────────────────────────────────────────────────────

export type ActiveTool = 'none' | 'draw-roof' | 'place-panel' | 'measure' | 'inspect'

export interface MapViewState {
  center: LngLat
  zoom: number
  pitch: number
  bearing: number
}
