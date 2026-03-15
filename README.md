# Solar Roof Planner

A geo-spatial solar panel placement and yield estimation tool built with
MapLibre GL JS, Three.js, and maplibre-gl-components.

## Tech stack

| Layer | Library |
|---|---|
| Map renderer | maplibre-gl ^5.17 |
| 3D panels | three ^0.178 + @dvt3d/maplibre-three-plugin |
| Map controls | maplibre-gl-components ^0.16 |
| Roof drawing | maplibre-gl-geo-editor |
| Irradiance rasters | CogLayerControl (deck.gl + geotiff) |
| PDF export | jsPDF ^4.1 |
| State | Zustand ^4.5 (persisted to localStorage) |
| Build | Vite + TypeScript |

## Getting started

```bash
npm install
npm run dev
```

## Project structure

```
src/
├── types/          Domain types (RoofPlane, PlacedPanel, SolarProject…)
├── lib/
│   ├── constants.ts     Panel catalogue, COG sources, colour constants
│   ├── solarMath.ts     Yield calc, sun position, polygon area
│   └── panelMesh.ts     Three.js panel mesh factory + geo placement
├── store/
│   └── projectStore.ts  Zustand global state + auto-layout logic
├── hooks/
│   ├── useMapScene.ts   Three.js scene lifecycle, panel render/clear
│   ├── useMapControls.ts  Mounts all maplibre-gl-components controls
│   ├── useRoofDrawing.ts  GeoEditor → roof plane registration
│   └── usePanelPicker.ts  Three.js raycaster for click/hover
├── components/
│   ├── MapView.tsx       Main map container
│   ├── Sidebar.tsx       Project panel, stats, roof plane list
│   ├── Toolbar.tsx       Tool switcher (draw / place / measure…)
│   ├── SunSimulator.tsx  Hour slider → live sun position update
│   ├── RoofPlaneEditor.tsx  Tilt/azimuth/label editor
│   ├── PanelInspector.tsx   Selected panel yield details
│   └── YieldReport.tsx   Per-plane yield table
└── utils/
    ├── exportReport.ts   jsPDF proposal generator
    ├── roofGeometry.ts   Polygon centroid, azimuth from ridge, inset
    └── shadingAnalysis.ts  Simple self-shading detection
```

## Key workflows

### 1 — Draw a roof plane
1. Click **Draw** in the toolbar
2. Use the GeoEditor polygon tool to outline a roof face
3. The plane is registered with automatically derived tilt + azimuth
4. Click the plane card in the sidebar → **Auto-layout panels**

### 2 — Load irradiance data
1. Open **COG Layer** control (top-right)
2. Paste a Cloud-Optimized GeoTIFF URL (e.g. PVGIS, NASA POWER)
3. The Colorbar updates to show the kWh/m² scale
4. Yield estimates recalculate automatically

### 3 — Simulate sun / shadows
- Use the **Sun simulator** slider to scrub through hours of the day
- The Three.js directional light updates in real-time
- Shaded panels turn grey

### 4 — Export PDF proposal
```ts
import { exportProjectPDF } from '@/utils/exportReport'
await exportProjectPDF(project, selectedSpec, ghiAnnual, mapCanvas)
```

## Notes

- `antialias: true` is required on the MapLibre Map for Three.js WebGL sharing
- `preserveDrawingBuffer: true` is required for `PrintControl` to capture panels
- `SpinGlobeControl` is excluded — globe projection breaks `SceneTransform` math
- Yield figures are indicative; use PVGIS API for site-specific hourly simulation
