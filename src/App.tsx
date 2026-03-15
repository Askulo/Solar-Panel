import React from 'react'
import { MapView } from './components/MapView'
import { Sidebar } from './components/Sidebar'
import { Toolbar } from './components/Toolbar'
import { SunSimulator } from './components/SunSimulator'
import { RoofPlaneEditor } from './components/RoofPlaneEditor'
import { PanelInspector } from './components/PanelInspector'
import { YieldReport } from './components/YieldReport'
import { useProjectStore } from './store/projectStore'

export default function App() {
  const { project } = useProjectStore()

  return (
    <div className="app-shell">
      {/* ── Left sidebar ── */}
      {/* <Sidebar /> */}

      {/* ── Centre map ── */}
      <div className="map-area">
        <MapView />

        {/* Toolbar sits above the map */}
        <Toolbar />

        {/* Sun simulator — bottom-left over the map */}
        {project && (
          <div style={{ position: 'absolute', bottom: 48, left: 16, width: 300, zIndex: 10 }}>
            <SunSimulator />
          </div>
        )}

        {/* Roof plane editor — top-right over the map */}
        <RoofPlaneEditor />

        {/* Panel inspector — bottom-right over the map */}
        <PanelInspector />
      </div>

      {/* ── Right yield panel ── */}
      {project && project.roofPlanes.length > 0 && (
        <div className="yield-side">
          <YieldReport />
        </div>
      )}
    </div>
  )
}
