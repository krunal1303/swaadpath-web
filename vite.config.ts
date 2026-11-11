import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

/**
 * Same-origin API in development, exactly as in production: the browser only talks to this dev server, which proxies
 * `/api/*` to the local Express API (in production Vercel does this, adding the proxy secret). The `Origin` header is
 * forwarded unchanged, which the backend's CSRF check relies on, and the API host never appears in client code.
 * The target can be changed with API_PROXY_TARGET (e.g. for end-to-end tests on other ports).
 */
const apiTarget = process.env.API_PROXY_TARGET ?? 'http://localhost:8080'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    proxy: { '/api': { target: apiTarget, changeOrigin: false } },
  },
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
    clearMocks: true,
    testTimeout: 15000,
  },
})
