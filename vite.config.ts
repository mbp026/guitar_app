import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  // Required for Capacitor: build to www/
  build: {
    outDir: 'www',
    emptyOutDir: true,
  },
  server: {
    host: true,
    port: 5200,
    strictPort: true,
    proxy: {
      // Proxy requests to the Python FastAPI backend during dev
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
})
