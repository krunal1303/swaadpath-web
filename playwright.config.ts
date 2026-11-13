import { randomBytes } from 'node:crypto'
import { defineConfig, devices } from '@playwright/test'

/**
 * End-to-end tests of the real app: Vite dev server (proxying /api, as Vercel does in production) → the local Express
 * API → the local Docker PostgreSQL (`swaadpath_dev`, seeded with `npm run db:seed -- --publish-local` in the backend).
 * Needs `npm run db:up` in swaadpath.api. Uses its own ports so it never collides with the usual dev servers.
 * Local only: nothing here touches Neon, Render or Vercel.
 */
const API_PORT = 18090
const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 5174)

// Production-routing check: the built app is served by scripts/vercel-emulator.mjs (which executes vercel.json) in front of a
// second local API that REQUIRES the proxy secret. The secret is random per run and only ever lives in process memory.
const ROUTING_API_PORT = 18091
const ROUTING_WEB_PORT = 5175
const ROUTING_SECRET = (process.env.E2E_ROUTING_SECRET ??= randomBytes(24).toString('hex'))

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  // An action that cannot be performed fails fast with its locator instead of waiting for the whole test timeout.
  use: { baseURL: `http://localhost:${WEB_PORT}`, actionTimeout: 20_000 },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'] } },
    { name: 'mobile-safari', use: { ...devices['iPhone 15'] } },
  ],
  webServer: [
    {
      // The backend loads its own .env (local Docker database URL); only the port and allowed origin are overridden.
      command: 'npx tsx --env-file-if-exists=.env src/server.ts',
      cwd: '../swaadpath.api',
      url: `http://localhost:${API_PORT}/api/v1/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        PORT: String(API_PORT),
        APP_ORIGINS: `http://localhost:${WEB_PORT}`,
        LOG_LEVEL: 'warn',
        NODE_ENV: 'development',
        // Contributions stay OFF (the real default). Only a local run that asks for it on the command line, with
        // E2E_CONTRIBUTIONS=on, starts this throw-away API with them enabled to exercise the workflow.
        CONTRIBUTIONS_ENABLED: process.env.E2E_CONTRIBUTIONS === 'on' ? 'true' : 'false',
      },
    },
    {
      command: 'npx tsx --env-file-if-exists=.env src/server.ts',
      cwd: '../swaadpath.api',
      url: `http://localhost:${ROUTING_API_PORT}/api/v1/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        PORT: String(ROUTING_API_PORT),
        APP_ORIGINS: `http://localhost:${ROUTING_WEB_PORT}`,
        ORIGIN_SHARED_SECRET: ROUTING_SECRET,
        REQUIRE_ORIGIN_SECRET: 'true',
        LOG_LEVEL: 'warn',
        NODE_ENV: 'development',
        CONTRIBUTIONS_ENABLED: 'false',
      },
    },
    {
      command: 'npm run build && node scripts/vercel-emulator.mjs',
      url: `http://localhost:${ROUTING_WEB_PORT}/`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { PORT: String(ROUTING_WEB_PORT), API_ORIGIN: `http://localhost:${ROUTING_API_PORT}`, ORIGIN_SHARED_SECRET: ROUTING_SECRET },
    },
    {
      command: `npx vite --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { API_PROXY_TARGET: `http://localhost:${API_PORT}` },
    },
  ],
})
