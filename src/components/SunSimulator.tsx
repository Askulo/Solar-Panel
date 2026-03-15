import { useState, useEffect, useRef } from 'react'
import { calcSunPosition } from '../lib/solarMath'
import { useProjectStore } from '../store/projectStore'
import type { SunPosition } from '../types'

interface Props { onSunChange?: (pos: SunPosition) => void }

export function SunSimulator({ onSunChange }: Props) {
  const { project } = useProjectStore()
  const [hour, setHour] = useState(12)
  const [isPlaying, setIsPlaying] = useState(false)
  const rafRef  = useRef<number | null>(null)
  const hourRef = useRef(12)

  const location = project?.location ?? { lng: -0.1276, lat: 51.5074 }

  const emitSun = (h: number) => {
    const dt = new Date()
    dt.setUTCHours(Math.floor(h), Math.round((h % 1) * 60), 0)
    const pos = calcSunPosition(location, dt)
    onSunChange?.(pos)
    // Also drive the Three.js scene light
    ;(window as any).__solarSetSun?.(pos)
  }

  useEffect(() => { emitSun(hour) }, [hour]) // eslint-disable-line

  const toggle = () => {
    if (isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      setIsPlaying(false)
    } else {
      setIsPlaying(true)
      const tick = () => {
        hourRef.current = (hourRef.current + 0.025) % 24
        setHour(parseFloat(hourRef.current.toFixed(2)))
        rafRef.current = requestAnimationFrame(tick)
      }
      rafRef.current = requestAnimationFrame(tick)
    }
  }

  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }, [])

  const dt = new Date()
  dt.setUTCHours(Math.floor(hour), Math.round((hour % 1) * 60), 0)
  const pos = calcSunPosition(location, dt)
  const hh = Math.floor(hour).toString().padStart(2, '0')
  const mm = Math.round((hour % 1) * 60).toString().padStart(2, '0')

  return (
    <div className="sun-sim">
      <div className="sun-sim-header">
        <span className="section-label" style={{ margin: 0 }}>Sun simulator</span>
        <span className="sun-time">{hh}:{mm}</span>
      </div>
      <input
        type="range" min={4} max={20} step={0.05} value={hour}
        onChange={(e) => { hourRef.current = parseFloat(e.target.value); setHour(hourRef.current) }}
        style={{ width: '100%', margin: '8px 0' }}
      />
      <div className="sun-stats">
        <span>Az: {pos.azimuthDeg}°</span>
        <span>El: {pos.elevationDeg}°</span>
        <button className="btn btn-secondary btn-sm" onClick={toggle}>
          {isPlaying ? 'Pause' : 'Play day'}
        </button>
      </div>
    </div>
  )
}
