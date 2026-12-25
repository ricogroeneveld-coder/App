import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import legacy from '@vitejs/plugin-legacy'

// Smart TVs run old browsers (a 2020 Samsung has Chrome 76, a 2020 LG has
// Chrome 68), so syntax is compiled down and missing built-ins are filled in.
const OLD_TV = ['chrome >= 64', 'safari >= 13']

export default defineConfig({
  plugins: [react(), legacy({ modernTargets: OLD_TV, modernPolyfills: true, renderLegacyChunks: false })],
  // The legacy plugin only sets `target` when it also makes legacy chunks.
  build: { rollupOptions: { input: { weerwolven: 'index.html', pakjes: 'pakjes/index.html' } }, target: ['chrome64', 'safari13'], cssTarget: ['chrome64', 'safari13'], assetsInlineLimit: 0 },
  server: { host: true },
})
