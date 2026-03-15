import { useState } from 'react'
import { useProjectStore } from '../store/projectStore'
import { PANEL_CATALOGUE } from '../lib/constants'
import type { RoofPlane } from '../types'

export function Sidebar() {
  const {
    project, createProject,
    selectedRoofPlaneId, selectRoofPlane, removeRoofPlane,
    autoLayoutRoofPlane, recalcYields,
    selectedSpec, setSelectedSpec,
    totalStats, irradiance,
  } = useProjectStore()

  const [newName, setNewName] = useState('')
  const [newAddress, setNewAddress] = useState('')
  const stats = totalStats()

  if (!project) {
    return (
      <aside className="sidebar">
        <div className="sidebar-header">
          <h1 className="sidebar-title">Solar Roof Planner</h1>
          <p className="sidebar-sub">Create a project to begin</p>
        </div>
        <div className="field-group">
          <label className="field-label">Project name</label>
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g. Smith Residence"
            className="field-input"
          />
        </div>
        <div className="field-group">
          <label className="field-label">Address</label>
          <input
            value={newAddress}
            onChange={(e) => setNewAddress(e.target.value)}
            placeholder="123 Main St, London"
            className="field-input"
          />
        </div>
        <button
          className="btn btn-primary"
          onClick={() => {
            if (newName.trim()) createProject(newName.trim(), newAddress, 51.5074, -0.1276)
          }}
        >
          Create project
        </button>
      </aside>
    )
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <h1 className="sidebar-title">{project.name}</h1>
        <p className="sidebar-sub">{project.address || 'No address set'}</p>
      </div>

      {/* Stats strip */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Panels</div>
          <div className="stat-value">{stats.panels}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Capacity</div>
          <div className="stat-value">{stats.kwp} kWp</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Annual yield</div>
          <div className="stat-value">{stats.annualKwh.toLocaleString()} kWh</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">CO₂ offset</div>
          <div className="stat-value">{(stats.co2Kg / 1000).toFixed(1)} t/yr</div>
        </div>
      </div>

      {/* Panel spec */}
      <section className="section">
        <div className="section-label">Panel model</div>
        <select
          className="field-input"
          value={selectedSpec.id}
          onChange={(e) => {
            const spec = PANEL_CATALOGUE.find((s) => s.id === e.target.value)
            if (spec) { setSelectedSpec(spec); recalcYields() }
          }}
        >
          {PANEL_CATALOGUE.map((s) => (
            <option key={s.id} value={s.id}>
              {s.manufacturer} {s.model} — {s.wattPeak}Wp
            </option>
          ))}
        </select>
        <div className="spec-detail">
          η = {(selectedSpec.efficiency * 100).toFixed(1)}% · {selectedSpec.widthM} × {selectedSpec.heightM} m
        </div>
      </section>

      {/* Irradiance */}
      {irradiance && (
        <section className="section">
          <div className="section-label">Irradiance data</div>
          <div className="irradiance-row"><span>GHI annual</span><strong>{irradiance.ghiAnnual} kWh/m²</strong></div>
          <div className="irradiance-row"><span>Source</span><strong>{irradiance.source}</strong></div>
        </section>
      )}

      {/* Roof planes */}
      <section className="section">
        <div className="section-label">Roof planes ({project.roofPlanes.length})</div>
        {project.roofPlanes.length === 0 && (
          <p className="empty-hint">Use the Draw tool to outline a roof plane on the map</p>
        )}
        {project.roofPlanes.map((plane) => (
          <RoofPlaneCard
            key={plane.id}
            plane={plane}
            isSelected={plane.id === selectedRoofPlaneId}
            onSelect={() => selectRoofPlane(plane.id)}
            onAutoLayout={() => autoLayoutRoofPlane(plane.id)}
            onRemove={() => removeRoofPlane(plane.id)}
            layout={project.panelLayouts.find((l) => l.roofPlaneId === plane.id)}
          />
        ))}
      </section>
    </aside>
  )
}

function RoofPlaneCard({ plane, isSelected, onSelect, onAutoLayout, onRemove, layout }: {
  plane: RoofPlane
  isSelected: boolean
  onSelect: () => void
  onAutoLayout: () => void
  onRemove: () => void
  layout?: { count: number; totalKwp: number; estimatedAnnualKwh: number }
}) {
  return (
    <div className={`plane-card ${isSelected ? 'plane-card--selected' : ''}`} onClick={onSelect}>
      <div className="plane-card-top">
        <span className="plane-name">{plane.label ?? `Plane ${plane.id.slice(0, 6)}`}</span>
        <button className="icon-btn icon-btn--danger" onClick={(e) => { e.stopPropagation(); onRemove() }}>×</button>
      </div>
      <div className="plane-meta">{plane.areaSqM.toFixed(1)} m² · {plane.tiltDeg}° tilt · {plane.azimuthDeg}° az</div>
      {layout ? (
        <div className="plane-layout">{layout.count} panels · {layout.totalKwp} kWp · {layout.estimatedAnnualKwh.toLocaleString()} kWh/yr</div>
      ) : (
        <button className="btn btn-secondary btn-sm" onClick={(e) => { e.stopPropagation(); onAutoLayout() }}>
          Auto-layout panels
        </button>
      )}
    </div>
  )
}
