import { useProjectStore } from '../store/projectStore'
import type { ActiveTool } from '../types'

const TOOLS: Array<{ id: ActiveTool; label: string }> = [
  { id: 'none',        label: 'Pan'     },
  { id: 'draw-roof',   label: 'Draw roof' },
  { id: 'place-panel', label: 'Place panel' },
  { id: 'measure',     label: 'Measure'  },
  { id: 'inspect',     label: 'Inspect'  },
]

export function Toolbar() {
  const { project, activeTool, setActiveTool } = useProjectStore()
  if (!project) return null

  return (
    <div className="toolbar">
      {TOOLS.map((t) => (
        <button
          key={t.id}
          className={`toolbar-btn ${activeTool === t.id ? 'toolbar-btn--active' : ''}`}
          onClick={() => setActiveTool(activeTool === t.id ? 'none' : t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
