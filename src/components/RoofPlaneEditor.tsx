import { useState, useEffect } from 'react'
import { useProjectStore } from '../store/projectStore'
import { optimalTiltFromLatitude } from '../utils/roofGeometry'
import type { RoofPlane } from '../types'

export function RoofPlaneEditor() {
  const { project, selectedRoofPlaneId, updateRoofPlane, autoLayoutRoofPlane, recalcYields, selectRoofPlane } = useProjectStore()
  const plane = project?.roofPlanes.find((p) => p.id === selectedRoofPlaneId)

  const [label,    setLabel]    = useState('')
  const [tilt,     setTilt]     = useState(20)
  const [azimuth,  setAzimuth]  = useState(180)
  const [roofType, setRoofType] = useState<RoofPlane['roofType']>('gabled')

  useEffect(() => {
    if (!plane) return
    setLabel(plane.label ?? '')
    setTilt(plane.tiltDeg)
    setAzimuth(plane.azimuthDeg)
    setRoofType(plane.roofType)
  }, [plane?.id]) // eslint-disable-line

  if (!plane) return null

  const optTilt = project ? optimalTiltFromLatitude(project.location.lat) : 30

  const apply = () => {
    updateRoofPlane(plane.id, { label, tiltDeg: tilt, azimuthDeg: azimuth, roofType })
    recalcYields()
  }

  return (
    <div className="roof-editor">
      <div className="roof-editor-header">
        <span className="section-label" style={{ margin: 0 }}>Edit roof plane</span>
        <button className="icon-btn" onClick={() => selectRoofPlane(null)}>×</button>
      </div>
      <div className="field-group">
        <label className="field-label">Label</label>
        <input className="field-input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. South face" />
      </div>
      <div className="field-group">
        <label className="field-label">Tilt — {tilt}° (optimal: {optTilt}°)</label>
        <input type="range" min={0} max={60} step={1} value={tilt} onChange={(e) => setTilt(parseInt(e.target.value))} style={{ width: '100%' }} />
      </div>
      <div className="field-group">
        <label className="field-label">Azimuth — {azimuth}°</label>
        <input type="range" min={0} max={359} step={1} value={azimuth} onChange={(e) => setAzimuth(parseInt(e.target.value))} style={{ width: '100%' }} />
        <div className="azimuth-presets">
          {[0, 90, 135, 180, 225, 270].map((a) => (
            <button key={a} className="preset-btn" onClick={() => setAzimuth(a)}>{azLabel(a)}</button>
          ))}
        </div>
      </div>
      <div className="field-group">
        <label className="field-label">Roof type</label>
        <select className="field-input" value={roofType} onChange={(e) => setRoofType(e.target.value as RoofPlane['roofType'])}>
          <option value="flat">Flat</option>
          <option value="gabled">Gabled</option>
          <option value="hipped">Hipped</option>
          <option value="shed">Shed / mono-pitch</option>
          <option value="mansard">Mansard</option>
        </select>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        <button className="btn btn-primary" onClick={apply}>Apply</button>
        <button className="btn btn-secondary" onClick={() => autoLayoutRoofPlane(plane.id)}>Re-layout</button>
      </div>
      <div className="plane-stats">
        <div className="plane-stat"><span>Area</span><strong>{plane.areaSqM.toFixed(1)} m²</strong></div>
      </div>
    </div>
  )
}

function azLabel(deg: number): string {
  const labels: Record<number, string> = { 0: 'N', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W' }
  return labels[deg] ?? `${deg}°`
}
