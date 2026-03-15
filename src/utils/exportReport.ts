import type { SolarProject, PanelSpec } from '../types'
import { DEFAULT_PERFORMANCE_RATIO, DEFAULT_SYSTEM_LOSS } from '../lib/constants'
import { calcAnnualYield } from '../lib/solarMath'

/**
 * Generates a client-facing PDF proposal using jsPDF.
 * Captures the map canvas screenshot + renders a yield table.
 *
 * Call after map.loaded() with preserveDrawingBuffer: true.
 */
export async function exportProjectPDF(
  project: SolarProject,
  selectedSpec: PanelSpec,
  ghiAnnual: number,
  mapCanvasEl?: HTMLCanvasElement
): Promise<void> {
  // Dynamic import — jsPDF is a large optional dep
  const { jsPDF } = await import('jspdf')

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const margin = 16
  let y = margin

  // ── Header ─────────────────────────────────────────────────────────────────

  doc.setFontSize(20)
  doc.setFont('helvetica', 'bold')
  doc.text('Solar Roof Proposal', margin, y)
  y += 8

  doc.setFontSize(11)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(80, 80, 80)
  doc.text(project.name, margin, y)
  y += 5
  doc.text(project.address, margin, y)
  y += 5
  doc.text(`Generated: ${new Date().toLocaleDateString()}`, margin, y)
  y += 10

  doc.setDrawColor(200, 200, 200)
  doc.line(margin, y, pageW - margin, y)
  y += 8

  // ── Map screenshot ─────────────────────────────────────────────────────────

  if (mapCanvasEl) {
    try {
      const imgData = mapCanvasEl.toDataURL('image/jpeg', 0.85)
      const mapH = 80
      doc.addImage(imgData, 'JPEG', margin, y, pageW - margin * 2, mapH)
      y += mapH + 8
    } catch {
      // Canvas may be tainted; skip silently
    }
  }

  // ── System summary ─────────────────────────────────────────────────────────

  doc.setFontSize(13)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(0, 0, 0)
  doc.text('System summary', margin, y)
  y += 6

  const totalPanels = project.panelLayouts.reduce((s, l) => s + l.count, 0)
  const totalKwp    = project.panelLayouts.reduce((s, l) => s + l.totalKwp, 0)
  const totalKwh    = project.panelLayouts.reduce((s, l) => s + l.estimatedAnnualKwh, 0)
  const co2Kg       = Math.round(totalKwh * 0.233)

  const summaryRows = [
    ['Panel model',       `${selectedSpec.manufacturer} ${selectedSpec.model}`],
    ['Total panels',      `${totalPanels}`],
    ['System capacity',   `${totalKwp.toFixed(2)} kWp`],
    ['Module efficiency', `${(selectedSpec.efficiency * 100).toFixed(1)}%`],
    ['Annual yield',      `${totalKwh.toLocaleString()} kWh`],
    ['CO₂ offset',        `${(co2Kg / 1000).toFixed(2)} tonnes/year`],
    ['Irradiance (GHI)',  `${ghiAnnual} kWh/m²`],
    ['Performance ratio', `${DEFAULT_PERFORMANCE_RATIO}`],
    ['System losses',     `${(DEFAULT_SYSTEM_LOSS * 100).toFixed(0)}%`],
  ]

  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  summaryRows.forEach(([label, value]) => {
    doc.setTextColor(100, 100, 100)
    doc.text(label, margin, y)
    doc.setTextColor(0, 0, 0)
    doc.text(value, pageW / 2, y)
    y += 6
  })

  y += 4
  doc.setDrawColor(200, 200, 200)
  doc.line(margin, y, pageW - margin, y)
  y += 8

  // ── Per-plane table ────────────────────────────────────────────────────────

  doc.setFontSize(13)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(0, 0, 0)
  doc.text('Roof plane breakdown', margin, y)
  y += 6

  // Table header
  const cols = [margin, 55, 80, 100, 125, 155, 185]
  const headers = ['Plane', 'Area m²', 'Tilt', 'Az', 'Panels', 'kWp', 'kWh/yr']

  doc.setFontSize(9)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(80, 80, 80)
  headers.forEach((h, i) => doc.text(h, cols[i], y))
  y += 1
  doc.setDrawColor(180, 180, 180)
  doc.line(margin, y, pageW - margin, y)
  y += 5

  doc.setFont('helvetica', 'normal')
  doc.setTextColor(0, 0, 0)

  project.roofPlanes.forEach((plane) => {
    const layout  = project.panelLayouts.find((l) => l.roofPlaneId === plane.id)
    const result  = calcAnnualYield({
      areaSqM:          plane.areaSqM,
      efficiency:       selectedSpec.efficiency,
      ghiAnnual,
      tiltDeg:          plane.tiltDeg,
      azimuthDeg:       plane.azimuthDeg,
      systemLoss:       DEFAULT_SYSTEM_LOSS,
      performanceRatio: DEFAULT_PERFORMANCE_RATIO,
    })

    const row = [
      plane.label ?? plane.id.slice(0, 6),
      plane.areaSqM.toFixed(1),
      `${plane.tiltDeg}°`,
      `${plane.azimuthDeg}°`,
      `${layout?.count ?? '—'}`,
      `${layout?.totalKwp.toFixed(2) ?? '—'}`,
      result.annualKwh.toLocaleString(),
    ]

    if (y > pageH - 30) { doc.addPage(); y = margin }

    row.forEach((cell, i) => doc.text(cell, cols[i], y))
    y += 6
  })

  // Totals row
  doc.setFont('helvetica', 'bold')
  doc.setDrawColor(180, 180, 180)
  doc.line(margin, y, pageW - margin, y)
  y += 5
  const totalRow = ['Total', '', '', '', `${totalPanels}`, `${totalKwp.toFixed(2)}`, totalKwh.toLocaleString()]
  totalRow.forEach((cell, i) => doc.text(cell, cols[i], y))

  y += 12

  // ── Footer ─────────────────────────────────────────────────────────────────

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(150, 150, 150)
  doc.text(
    'Yield estimates are indicative. Actual performance depends on shading, soiling, and equipment degradation.',
    margin, pageH - 10, { maxWidth: pageW - margin * 2 }
  )

  doc.save(`${project.name.replace(/\s+/g, '_')}_solar_proposal.pdf`)
}
