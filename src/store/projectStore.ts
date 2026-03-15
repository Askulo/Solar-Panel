import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  SolarProject,
  RoofPlane,
  PlacedPanel,
  PanelLayout,
  PanelSpec,
  IrradianceData,
  ActiveTool,
  MapViewState,
} from '../types'
import { PANEL_CATALOGUE, DEFAULT_CENTER } from '../lib/constants'
import { polygonAreaSqM, calcAnnualYield, calcPanelCount, calcTotalKwp } from '../lib/solarMath'
import { DEFAULT_PERFORMANCE_RATIO, DEFAULT_SYSTEM_LOSS } from '../lib/constants'

// ─── Types ────────────────────────────────────────────────────────────────────

interface ProjectStore {
  // ── Project ──
  project: SolarProject | null
  createProject: (name: string, address: string, lat: number, lng: number) => void
  updateProject: (partial: Partial<SolarProject>) => void

  // ── Roof planes ──
  addRoofPlane: (plane: Omit<RoofPlane, 'id' | 'areaSqM'>) => RoofPlane
  updateRoofPlane: (id: string, partial: Partial<RoofPlane>) => void
  removeRoofPlane: (id: string) => void
  selectedRoofPlaneId: string | null
  selectRoofPlane: (id: string | null) => void

  // ── Panels ──
  addPanelLayout: (layout: PanelLayout) => void
  removePanelLayout: (roofPlaneId: string) => void
  updatePlacedPanel: (panelId: string, partial: Partial<PlacedPanel>) => void
  selectedPanelId: string | null
  selectPanel: (id: string | null) => void

  // ── Panel spec ──
  selectedSpec: PanelSpec
  setSelectedSpec: (spec: PanelSpec) => void

  // ── Irradiance ──
  irradiance: IrradianceData | null
  setIrradiance: (data: IrradianceData) => void

  // ── Map ──
  activeTool: ActiveTool
  setActiveTool: (tool: ActiveTool) => void
  viewState: MapViewState
  setViewState: (vs: MapViewState) => void

  // ── Computed / actions ──
  autoLayoutRoofPlane: (roofPlaneId: string) => void
  recalcYields: () => void
  totalStats: () => { panels: number; kwp: number; annualKwh: number; co2Kg: number }
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useProjectStore = create<ProjectStore>()(
  persist(
    (set, get) => ({
      project: null,
      selectedRoofPlaneId: null,
      selectedPanelId: null,
      selectedSpec: PANEL_CATALOGUE[0],
      irradiance: null,
      activeTool: 'none',
      viewState: {
        center: DEFAULT_CENTER,
        zoom: 16,
        pitch: 50,
        bearing: 0,
      },

      // ── Project ──────────────────────────────────────────────────────────────

      createProject(name, address, lat, lng) {
        const project: SolarProject = {
          id: crypto.randomUUID(),
          name,
          address,
          location: { lng, lat },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          roofPlanes: [],
          panelLayouts: [],
          selectedPanelSpec: PANEL_CATALOGUE[0],
        }
        set({ project })
      },

      updateProject(partial) {
        set((s) => ({
          project: s.project
            ? { ...s.project, ...partial, updatedAt: new Date().toISOString() }
            : null,
        }))
      },

      // ── Roof planes ──────────────────────────────────────────────────────────

      addRoofPlane(planeInput) {
        const areaSqM = polygonAreaSqM(planeInput.coordinates)
        const plane: RoofPlane = {
          ...planeInput,
          id: crypto.randomUUID(),
          areaSqM,
        }
        set((s) => ({
          project: s.project
            ? {
                ...s.project,
                roofPlanes: [...s.project.roofPlanes, plane],
                updatedAt: new Date().toISOString(),
              }
            : null,
          selectedRoofPlaneId: plane.id,
        }))
        return plane
      },

      updateRoofPlane(id, partial) {
        set((s) => ({
          project: s.project
            ? {
                ...s.project,
                roofPlanes: s.project.roofPlanes.map((p) =>
                  p.id === id
                    ? {
                        ...p,
                        ...partial,
                        areaSqM: partial.coordinates
                          ? polygonAreaSqM(partial.coordinates)
                          : p.areaSqM,
                      }
                    : p
                ),
                updatedAt: new Date().toISOString(),
              }
            : null,
        }))
      },

      removeRoofPlane(id) {
        set((s) => ({
          project: s.project
            ? {
                ...s.project,
                roofPlanes: s.project.roofPlanes.filter((p) => p.id !== id),
                panelLayouts: s.project.panelLayouts.filter(
                  (l) => l.roofPlaneId !== id
                ),
                updatedAt: new Date().toISOString(),
              }
            : null,
          selectedRoofPlaneId:
            s.selectedRoofPlaneId === id ? null : s.selectedRoofPlaneId,
        }))
      },

      selectRoofPlane: (id) => set({ selectedRoofPlaneId: id }),

      // ── Panel layouts ─────────────────────────────────────────────────────────

      addPanelLayout(layout) {
        set((s) => ({
          project: s.project
            ? {
                ...s.project,
                panelLayouts: [
                  ...s.project.panelLayouts.filter(
                    (l) => l.roofPlaneId !== layout.roofPlaneId
                  ),
                  layout,
                ],
                updatedAt: new Date().toISOString(),
              }
            : null,
        }))
      },

      removePanelLayout(roofPlaneId) {
        set((s) => ({
          project: s.project
            ? {
                ...s.project,
                panelLayouts: s.project.panelLayouts.filter(
                  (l) => l.roofPlaneId !== roofPlaneId
                ),
                updatedAt: new Date().toISOString(),
              }
            : null,
        }))
      },

      updatePlacedPanel(panelId, partial) {
        set((s) => ({
          project: s.project
            ? {
                ...s.project,
                panelLayouts: s.project.panelLayouts.map((layout) => ({
                  ...layout,
                  panels: layout.panels.map((p) =>
                    p.id === panelId ? { ...p, ...partial } : p
                  ),
                })),
                updatedAt: new Date().toISOString(),
              }
            : null,
        }))
      },

      selectPanel: (id) => set({ selectedPanelId: id }),

      // ── Spec ──────────────────────────────────────────────────────────────────

      setSelectedSpec: (spec) => set({ selectedSpec: spec }),

      // ── Irradiance ────────────────────────────────────────────────────────────

      setIrradiance: (data) => set({ irradiance: data }),

      // ── Map ───────────────────────────────────────────────────────────────────

      setActiveTool: (tool) => set({ activeTool: tool }),
      setViewState: (vs) => set({ viewState: vs }),

      // ── Auto-layout ───────────────────────────────────────────────────────────

      autoLayoutRoofPlane(roofPlaneId) {
        const { project, selectedSpec, irradiance } = get()
        if (!project) return

        const plane = project.roofPlanes.find((p) => p.id === roofPlaneId)
        if (!plane) return

        const panelCount = calcPanelCount(
          plane.areaSqM,
          selectedSpec.widthM,
          selectedSpec.heightM,
          plane.tiltDeg
        )

        const ghiAnnual = irradiance?.ghiAnnual ?? 1200

        // Compute roof centroid for grid origin
        const centLng = plane.coordinates.reduce((s, c) => s + c[0], 0) / plane.coordinates.length
        const centLat = plane.coordinates.reduce((s, c) => s + c[1], 0) / plane.coordinates.length

        // Generate grid positions
        const cols = Math.max(1, Math.round(Math.sqrt(panelCount * (selectedSpec.widthM / selectedSpec.heightM))))
        const rows = Math.ceil(panelCount / cols)
        const R = 6371000
        const mPerDegLng = (Math.PI / 180) * R * Math.cos((centLat * Math.PI) / 180)
        const mPerDegLat = (Math.PI / 180) * R
        const colSpacing = selectedSpec.widthM + 0.02
        const rowSpacing = selectedSpec.heightM * (1 + 0.5 * Math.sin((plane.tiltDeg * Math.PI) / 180))
        const az = ((plane.azimuthDeg - 180) * Math.PI) / 180

        const gridPositions = Array.from({ length: panelCount }, (_, i) => {
          const c = i % cols
          const r = Math.floor(i / cols)
          const xM = c * colSpacing - ((cols - 1) * colSpacing) / 2
          const yM = r * rowSpacing - ((rows - 1) * rowSpacing) / 2
          const xR = xM * Math.cos(az) - yM * Math.sin(az)
          const yR = xM * Math.sin(az) + yM * Math.cos(az)
          return { lng: centLng + xR / mPerDegLng, lat: centLat + yR / mPerDegLat, alt: 6 }
        })

        const panels: PlacedPanel[] = Array.from({ length: panelCount }, (_, i) => ({
          id: crypto.randomUUID(),
          roofPlaneId,
          position: gridPositions[i] ?? { lng: centLng, lat: centLat, alt: 6 },
          tiltDeg: plane.tiltDeg,
          azimuthDeg: plane.azimuthDeg,
          spec: selectedSpec,
          isShaded: false,
          annualYieldKwh: calcAnnualYield({
            areaSqM: selectedSpec.widthM * selectedSpec.heightM,
            efficiency: selectedSpec.efficiency,
            ghiAnnual,
            tiltDeg: plane.tiltDeg,
            azimuthDeg: plane.azimuthDeg,
            systemLoss: DEFAULT_SYSTEM_LOSS,
            performanceRatio: DEFAULT_PERFORMANCE_RATIO,
          }).annualKwh,
        }))

        const totalKwp = calcTotalKwp(panelCount, selectedSpec.wattPeak)
        const estimatedAnnualKwh = panels.reduce(
          (s, p) => s + (p.annualYieldKwh ?? 0),
          0
        )

        get().addPanelLayout({ roofPlaneId, panels, totalKwp, estimatedAnnualKwh, count: panelCount })
      },

      // ── Recalculate all yields ─────────────────────────────────────────────────

      recalcYields() {
        const { project, irradiance } = get()
        if (!project) return
        const ghiAnnual = irradiance?.ghiAnnual ?? 1200

        set((s) => ({
          project: s.project
            ? {
                ...s.project,
                panelLayouts: s.project.panelLayouts.map((layout) => {
                  const panels = layout.panels.map((p) => ({
                    ...p,
                    annualYieldKwh: calcAnnualYield({
                      areaSqM: p.spec.widthM * p.spec.heightM,
                      efficiency: p.spec.efficiency,
                      ghiAnnual,
                      tiltDeg: p.tiltDeg,
                      azimuthDeg: p.azimuthDeg,
                      systemLoss: DEFAULT_SYSTEM_LOSS,
                      performanceRatio: DEFAULT_PERFORMANCE_RATIO,
                    }).annualKwh,
                  }))
                  return {
                    ...layout,
                    estimatedAnnualKwh: panels.reduce(
                      (s, p) => s + (p.annualYieldKwh ?? 0),
                      0
                    ),
                    panels,
                  }
                }),
              }
            : null,
        }))
      },

      // ── Totals ────────────────────────────────────────────────────────────────

      totalStats() {
        const { project } = get()
        if (!project) return { panels: 0, kwp: 0, annualKwh: 0, co2Kg: 0 }
        const panels = project.panelLayouts.reduce((s, l) => s + l.count, 0)
        const kwp = project.panelLayouts.reduce((s, l) => s + l.totalKwp, 0)
        const annualKwh = project.panelLayouts.reduce(
          (s, l) => s + l.estimatedAnnualKwh,
          0
        )
        const co2Kg = Math.round(annualKwh * 0.233)
        return {
          panels,
          kwp: parseFloat(kwp.toFixed(2)),
          annualKwh: Math.round(annualKwh),
          co2Kg,
        }
      },
    }),
    {
      name: 'solar-roof-project',
      // Persist only project + spec — not UI state
      partialize: (s) => ({
        project: s.project,
        selectedSpec: s.selectedSpec,
        irradiance: s.irradiance,
      }),
    }
  )
)
