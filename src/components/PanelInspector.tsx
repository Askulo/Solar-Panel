import { useProjectStore } from '../store/projectStore'
import { calcAnnualYield } from '../lib/solarMath'
import { DEFAULT_PERFORMANCE_RATIO, DEFAULT_SYSTEM_LOSS } from '../lib/constants'

export function PanelInspector() {
  const { project, selectedPanelId, irradiance, selectPanel } = useProjectStore()
  if (!selectedPanelId || !project) return null

  const panel = project.panelLayouts.flatMap((l) => l.panels).find((p) => p.id === selectedPanelId)
  if (!panel) return null

  const ghiAnnual = irradiance?.ghiAnnual ?? 1200
  const result = calcAnnualYield({
    areaSqM: panel.spec.widthM * panel.spec.heightM,
    efficiency: panel.spec.efficiency,
    ghiAnnual,
    tiltDeg: panel.tiltDeg,
    azimuthDeg: panel.azimuthDeg,
    systemLoss: DEFAULT_SYSTEM_LOSS,
    performanceRatio: DEFAULT_PERFORMANCE_RATIO,
  })

  return (
    <div className="panel-inspector">
      <div className="panel-inspector-header">
        <span className="panel-inspector-title">{panel.spec.manufacturer} {panel.spec.model}</span>
        <button className="icon-btn" onClick={() => selectPanel(null)}>×</button>
      </div>
      <table className="inspector-table">
        <tbody>
          <tr><td>Peak power</td><td>{panel.spec.wattPeak} Wp</td></tr>
          <tr><td>Efficiency</td><td>{(panel.spec.efficiency * 100).toFixed(1)}%</td></tr>
          <tr><td>Size</td><td>{panel.spec.widthM} × {panel.spec.heightM} m</td></tr>
          <tr><td>Tilt</td><td>{panel.tiltDeg}°</td></tr>
          <tr><td>Azimuth</td><td>{panel.azimuthDeg}°</td></tr>
          <tr><td>Annual yield</td><td>{result.annualKwh.toLocaleString()} kWh</td></tr>
          <tr><td>CO₂ offset</td><td>{(result.co2OffsetKg / 1000).toFixed(2)} t/yr</td></tr>
          <tr><td>Status</td><td style={{ color: panel.isShaded ? '#e24b4a' : '#639922' }}>{panel.isShaded ? 'Shaded' : 'Clear'}</td></tr>
        </tbody>
      </table>
    </div>
  )
}
