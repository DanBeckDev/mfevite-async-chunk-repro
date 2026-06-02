import { federation } from '@module-federation/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Minimal reproduction: @module-federation/vite's manifest emits
// exposes[*].assets.js.async = [] when the lazy() call lives in a
// sibling chunk reached via static import from the matched expose
// entry, instead of directly in the expose entry's chunk.
export default defineConfig({
  base: './',
  plugins: [
    react(),
    federation({
      name: 'demo',
      filename: 'remoteEntry.js',
      exposes: {
        './router': './src/router.tsx',
      },
      shared: {
        react: { singleton: true },
        'react-dom': { singleton: true },
      },
      manifest: true,
    }),
  ],
  build: {
    target: 'chrome89',
    minify: false,
    rollupOptions: {
      output: {
        // Disable Rollup's small-chunk merging so the chunk shape
        // matches what real-world remotes (with realistic dep
        // weights) produce: routes.tsx in its own chunk, separate
        // from the small ./router expose entry chunk. Without this,
        // Rollup merges the few-byte routes.tsx into the expose
        // chunk and the bug doesn't manifest.
        experimentalMinChunkSize: 0,
      },
    },
  },
})
