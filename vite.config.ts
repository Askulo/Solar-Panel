import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    include: ['maplibre-gl', 'three', 'react', 'react-dom'],
  },
  build: {
    target: 'es2020',
    sourcemap: true,
  },
})
