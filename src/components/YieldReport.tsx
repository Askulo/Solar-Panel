import { useProjectStore } from '../store/projectStore'
import { calcAnnualYield } from '../lib/solarMath'
import { DEFAULT_PERFORMANCE_RATIO, DEFAULT_SYSTEM_LOSS } from '../lib/constants'

export function YieldReport() {
  const { project, irradiance, selectedSpec } = useProjectStore()
  if (!project) return null

  const ghiAnnual = irradiance?.ghiAnnual ?? 1200
  const rows = project.roofPlanes.map((plane) => {
    const layout = project.panelLayouts.find((l) => l.roofPlaneId === plane.id)
    const result = calcAnnualYield({
      areaSqM: plane.areaSqM, efficiency: selectedSpec.efficiency, ghiAnnual,
      tiltDeg: plane.tiltDeg, azimuthDeg: plane.azimuthDeg,
      systemLoss: DEFAULT_SYSTEM_LOSS, performanceRatio: DEFAULT_PERFORMANCE_RATIO,
    })
    return { plane, layout, result }
  })

  const totalKwh = rows.reduce((s, r) => s + r.result.annualKwh, 0)
  const totalCo2 = rows.reduce((s, r) => s + r.result.co2OffsetKg, 0)
  const totalKwp  = project.panelLayouts.reduce((s, l) => s + l.totalKwp, 0)

  return (
    <div className="yield-report">
      <div className="section-label">Yield report</div>
      <table className="yield-table">
        <thead>
          <tr><th>Plane</th><th>m²</th><th>Tilt</th><th>Panels</th><th>kWp</th><th>kWh/yr</th></tr>
        </thead>
        <tbody>
          {rows.map(({ plane, layout, result }) => (
            <tr key={plane.id}>
              <td>{plane.label ?? plane.id.slice(0, 6)}</td>
              <td>{plane.areaSqM.toFixed(1)}</td>
              <td>{plane.tiltDeg}°</td>
              <td>{layout?.count ?? '—'}</td>
              <td>{layout?.totalKwp.toFixed(2) ?? '—'}</td>
              <td>{result.annualKwh.toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="totals-row">
            <td colSpan={3}>Total</td>
            <td>{project.panelLayouts.reduce((s, l) => s + l.count, 0)}</td>
            <td>{totalKwp.toFixed(2)}</td>
            <td>{totalKwh.toLocaleString()}</td>
          </tr>
        </tfoot>
      </table>
      <div className="yield-footnote">
        GHI: {ghiAnnual} kWh/m² · PR: {DEFAULT_PERFORMANCE_RATIO} · Loss: {(DEFAULT_SYSTEM_LOSS * 100).toFixed(0)}%
      </div>
    </div>
  )
}
