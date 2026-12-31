import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'

// Start reopens Vite in preview mode to prerender the shell. Both passes need the same base.
const pages = process.env.PLANNER_TARGET === 'pages'

export default defineConfig({
  base: pages ? '/house-planner/' : '/',
  build: {
    outDir: pages ? '.output/pages' : '.output/local',
    license: { fileName: 'LICENSES.txt' },
  },
  plugins: [
    tanstackStart({ spa: { enabled: true, prerender: { outputPath: '/index.html' } } }),
    react(),
  ],
})
