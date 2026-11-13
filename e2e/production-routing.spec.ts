import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'

/**
 * The built app behind scripts/vercel-emulator.mjs, which executes vercel.json, in front of a local API that REQUIRES
 * the proxy secret. Proves the routing (SPA fallback, deep links, `/api/*` proxy), that the secret is added by the
 * proxy and never reaches the browser bundle, and that cookies work through it. It does not prove Vercel itself:
 * that needs a real deployment (M9). Runs once (chromium); the rest of the suite covers the engines.
 */

const SITE = 'http://localhost:5175'
const API = 'http://localhost:18091'
const secret = process.env.E2E_ROUTING_SECRET as string

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    return statSync(full).isDirectory() ? files(full) : [full]
  })
}

test.describe('vercel.json, executed locally', () => {
  test.beforeEach(({ browserName }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium' || browserName !== 'chromium', 'one engine is enough for routing')
  })

  test('the secret is added by the proxy only: never in the bundle, never trusted from the client', async ({ request }) => {
    expect(secret.length).toBeGreaterThanOrEqual(32)
    for (const file of files(join(process.cwd(), 'dist'))) {
      const text = readFileSync(file, 'latin1')
      expect(text.includes(secret), `${file} contains the proxy secret`).toBe(false)
      expect(/onrender\.com|x-origin-secret|ORIGIN_SHARED_SECRET|localhost:18091/i.test(text), `${file} mentions the API host or the secret header`).toBe(false)
    }
    // Calling the API directly without the secret is refused (health is the one exempt route); through the proxy it works.
    expect((await request.get(`${API}/api/v1/recipes?pageSize=1`)).status()).toBe(403)
    expect((await request.get(`${API}/api/v1/recipes?pageSize=1`, { headers: { 'x-origin-secret': 'guess' } })).status()).toBe(403)
    const proxied = await request.get(`${SITE}/api/v1/recipes?pageSize=1`)
    expect(proxied.status()).toBe(200)
    expect((await proxied.json()).success).toBe(true)
    // A secret (or a wrong one) sent by the client is overwritten by the proxy, not forwarded.
    expect((await request.get(`${SITE}/api/v1/recipes?pageSize=1`, { headers: { 'x-origin-secret': 'attacker-value' } })).status()).toBe(200)
    // API responses are never cacheable.
    expect(proxied.headers()['cache-control']).toContain('no-store')
    // Everything under /api goes to the API (an unknown API path is the API's 404, not the app's HTML).
    const missing = await request.get(`${SITE}/api/v1/does-not-exist`)
    expect(missing.status()).toBe(404)
    expect(missing.headers()['content-type']).toContain('application/json')
  })

  test('the Content-Security-Policy does not break any main screen (no violations reported by the browser)', async ({ page, request }) => {
    const slug = ((await (await request.get(`${SITE}/api/v1/recipes?pageSize=1`)).json()).data[0] as { slug: string }).slug
    const violations: string[] = []
    page.on('console', (msg) => {
      if (/content security policy/i.test(msg.text())) violations.push(msg.text())
    })
    await page.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (e) => console.error(`Content Security Policy violation: ${e.violatedDirective} ${e.blockedURI}`))
    })
    for (const path of ['/', '/explore', '/explore?q=dal', `/recipes/${slug}`, `/recipes/${slug}/cook`, '/login', '/register', '/admin', '/contribute', '/no-such-page']) {
      await page.goto(`${SITE}${path}`)
      await page.waitForLoadState('networkidle')
      await expect(page.locator('#root')).not.toBeEmpty()
    }
    // None of the real screens may trigger a violation (Google Fonts and Unsplash photos are allowed explicitly).
    expect(violations, violations.join(String.fromCharCode(10))).toEqual([])
    // And an inline script injected into the page (what a stored-XSS payload would try) must NOT run.
    await page.evaluate(() => {
      const el = document.createElement('script')
      el.textContent = 'window.__cspProbe = true'
      document.body.appendChild(el)
    })
    expect(await page.evaluate(() => (window as unknown as { __cspProbe?: boolean }).__cspProbe)).toBeUndefined()
  })

  test('deep links and refreshes work, unknown and removed pages show the app’s not-found page, headers are set', async ({ page, request }) => {
    const slug = ((await (await request.get(`${SITE}/api/v1/recipes?pageSize=1`)).json()).data[0] as { slug: string }).slug
    const index = await request.get(`${SITE}/`)
    expect(index.headers()['x-content-type-options']).toBe('nosniff')
    expect(index.headers()['x-frame-options']).toBe('DENY')
    expect(index.headers()['referrer-policy']).toBe('strict-origin-when-cross-origin')
    const csp = index.headers()['content-security-policy'] ?? ''
    for (const directive of ["default-src 'self'", "script-src 'self'", "object-src 'none'", "frame-ancestors 'none'", "base-uri 'self'", "connect-src 'self'"]) expect(csp, `CSP lacks ${directive}`).toContain(directive)
    expect(csp).not.toMatch(/script-src[^;]*('unsafe-inline'|'unsafe-eval'|\*)/)
    // The API keeps its own headers and is not given the page policy.
    expect((await request.get(`${SITE}/api/v1/recipes?pageSize=1`)).headers()['content-security-policy']).toContain("default-src 'none'")

    await page.goto(`${SITE}/recipes/${slug}`)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.goto(`${SITE}/explore?q=dal`)
    await expect(page.getByRole('heading', { name: 'Explore' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Explore' })).toBeVisible()
    for (const url of ['/ai', '/forgot-password', '/no/such/page']) {
      await page.goto(`${SITE}${url}`)
      await expect(page.getByRole('heading', { name: 'Page not found' }), url).toBeVisible()
    }
    // Staff screens: the deep link loads the app, which sends a guest to sign in.
    await page.goto(`${SITE}/admin/recipes`)
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin%2Frecipes$/)
  })

  test('signing in through the proxy sets an HttpOnly cookie that survives a refresh and is cleared on sign-out', async ({ page, context }) => {
    const email = `e2e-m8-route-${Date.now()}@example.com`
    await page.goto(`${SITE}/register`)
    await page.getByLabel('Full name').fill('E2E Routing')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password', { exact: true }).fill('an e2e passphrase 2026')
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page).toHaveURL(`${SITE}/`)
    const cookie = (await context.cookies()).find((c) => c.name === 'sp_session')
    expect(cookie?.httpOnly).toBe(true)
    expect(await page.evaluate(() => document.cookie)).not.toContain('sp_session')
    expect(await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }))).not.toMatch(/token|e2e-m8|password/i)

    await page.goto(`${SITE}/profile`)
    await expect(page.getByText(email)).toBeVisible()
    await page.reload()
    await expect(page.getByText(email)).toBeVisible()
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page.getByText(email)).toHaveCount(0)
    await page.goto(`${SITE}/favorites`)
    await expect(page).toHaveURL(/\/login\?next=%2Ffavorites$/)
  })
})
