import preact from '@preact/preset-vite'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [preact()],
  // Phones update their WebView through the Play Store, but not all of them do.
  build: { target: 'chrome90', chunkSizeWarningLimit: 3000, assetsInlineLimit: 0 },
})
