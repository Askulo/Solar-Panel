import type { PlacedPanel, PanelSpec } from '../types'

// Panel state colours
export type PanelState = 'normal' | 'selected' | 'shaded' | 'hover'

const COLORS: Record<PanelState, string> = {
  normal:   '#1a237e',
  selected: '#1565c0',
  shaded:   '#37474f',
  hover:    '#283593',
}

/**
 * Create a panel mesh using Three.js (passed as argument to avoid static import).
 * This lets us lazy-load Three.js without crashing if it's unavailable.
 */
export function createPanelMesh(THREE: any, spec: PanelSpec, state: PanelState = 'normal'): any {
  const group = new THREE.Group()
  const w = spec.widthM
  const h = spec.heightM
  const d = 0.04 // 40mm depth

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, d, h),
    new THREE.MeshStandardMaterial({ color: COLORS[state], metalness: 0.6, roughness: 0.3 })
  )
  body.name = 'panel-body'
  group.add(body)

  // Frame
  const frameMat = new THREE.MeshStandardMaterial({ color: '#b0bec5', metalness: 0.8, roughness: 0.3 })
  const ft = 0.02
  ;[
    [0, 0, -h/2 - ft/2, w + ft*2, d + 0.005, ft],
    [0, 0,  h/2 + ft/2, w + ft*2, d + 0.005, ft],
    [-w/2 - ft/2, 0, 0, ft, d + 0.005, h],
    [ w/2 + ft/2, 0, 0, ft, d + 0.005, h],
  ].forEach(([x, y, z, fw, fh, fd]) => {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, fd), frameMat)
    edge.position.set(x, y, z)
    group.add(edge)
  })

  return group
}

export function setPanelState(group: any, state: PanelState): void {
  const body = group.getObjectByName?.('panel-body')
  if (body?.material) {
    body.material.color.set(COLORS[state])
    body.material.needsUpdate = true
  }
}

/**
 * Generate a grid of lng/lat positions for panels across a roof centroid.
 */
export function generatePanelGrid(
  centre: { lng: number; lat: number },
  cols: number,
  rows: number,
  spec: PanelSpec,
  tiltDeg: number,
  azimuthDeg: number,
  altM = 6
): Array<{ lng: number; lat: number; alt: number }> {
  const R = 6371000
  const latRad = (centre.lat * Math.PI) / 180
  const mPerDegLng = (Math.PI / 180) * R * Math.cos(latRad)
  const mPerDegLat = (Math.PI / 180) * R

  const colSpacing = spec.widthM + 0.02
  const rowSpacing = spec.heightM * (1 + 0.5 * Math.sin((tiltDeg * Math.PI) / 180))
  const totalW = (cols - 1) * colSpacing
  const totalH = (rows - 1) * rowSpacing
  const az = ((azimuthDeg - 180) * Math.PI) / 180

  const out: Array<{ lng: number; lat: number; alt: number }> = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const xM = c * colSpacing - totalW / 2
      const yM = r * rowSpacing - totalH / 2
      const xR = xM * Math.cos(az) - yM * Math.sin(az)
      const yR = xM * Math.sin(az) + yM * Math.cos(az)
      out.push({
        lng: centre.lng + xR / mPerDegLng,
        lat: centre.lat + yR / mPerDegLat,
        alt: altM,
      })
    }
  }
  return out
}

/**
 * Build a layout of placed panels across a roof centroid.
 * Returns panels with their positions set.
 */
export function buildRoofPanelLayout(panels: PlacedPanel[], scene: any): Map<string, any> {
  return new Map() // Three.js rendering now handled directly in MapView
}
