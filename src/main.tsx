import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
// import './index.css'

// ✅ Add these CSS imports
import 'maplibre-gl/dist/maplibre-gl.css'
import 'maplibre-gl-components/style.css'

const root = document.getElementById('app')
if (!root) throw new Error('No #app element')
createRoot(root).render(<React.StrictMode><App /></React.StrictMode>)
