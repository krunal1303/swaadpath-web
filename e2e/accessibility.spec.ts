import { execSync } from 'node:child_process'
import path from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'

/**
 * Automated accessibility review (axe-core, WCAG 2.0/2.1/2.2 A and AA rules) plus scripted keyboard checks, against the real
 * local API and database. This SUPPLEMENTS, and does not replace, a manual keyboard and screen-reader pass (which still
 * has to be done by a person on real devices). Runs in chromium only: axe results do not differ per engine.
 * Local data only (`e2e-m9-*`).
 */

const ORIGIN = `http://localhost:${process.env.E2E_WEB_PORT ?? 5174}`
const password = 'an e2e passphrase 2026'
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

async function register(request: APIRequestContext, name: string, email: string) {
  const res = await request.post('/api/v1/auth/register', { data: { name, email, password, language: 'en' }, headers: { Origin: ORIGIN } })
  expect(res.status()).toBe(201)
}

async function signIn(page: Page, email: string, pass = password) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(pass)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL('/')
}

function createAdmin(email: string, adminPassword: string) {
  execSync('npx tsx --env-file-if-exists=.env scripts/create-admin.ts', {
    cwd: path.resolve(process.cwd(), '../swaadpath.api'),
    env: { ...process.env, ADMIN_EMAIL: email, ADMIN_NAME: 'E2E Admin', ADMIN_PASSWORD: adminPassword },
    stdio: 'pipe',
  })
}

async function audit(page: Page, label: string, url: string) {
  await page.goto(url)
  await page.waitForLoadState('networkidle')
  await expect(page.locator('#root')).not.toBeEmpty()
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze()
  const detail = (n: (typeof results.violations)[number]['nodes'][number]) => {
    const d = n.any[0]?.data as { fgColor?: string; bgColor?: string; contrastRatio?: number; expectedContrastRatio?: string } | undefined
    return `${n.target.join(' ')} ${n.html.slice(0, 160)}${d?.fgColor ? ` [${d.fgColor} on ${d.bgColor}, ${d.contrastRatio}:1, needs ${d.expectedContrastRatio}]` : ''}`
  }
  const summary = results.violations.map((v) => `${v.id} (${v.impact}): ${v.help} — ${v.nodes.length} node(s): ${v.nodes.slice(0, 4).map(detail).join(' | ')}`)
  expect(summary, `${label} ${url}`).toEqual([])
}

test.describe('accessibility (automated axe + keyboard)', () => {
  test.beforeEach(({ browserName }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium' || browserName !== 'chromium', 'axe results do not differ per engine')
  })

  test('guest screens have no axe violations', async ({ page, request }) => {
    const slug = ((await (await request.get('/api/v1/recipes?pageSize=1')).json()).data[0] as { slug: string }).slug
    for (const url of ['/', '/explore', '/explore?q=dal', `/recipes/${slug}`, '/login', '/register', '/contribute', '/no-such-page']) await audit(page, 'guest', url)
  })

  test('signed-in and admin screens have no axe violations', async ({ page, request }) => {
    const stamp = Date.now()
    const slug = ((await (await request.get('/api/v1/recipes?pageSize=1')).json()).data[0] as { slug: string }).slug
    const cook = `e2e-m9-cook-${stamp}@example.com`
    await register(request, 'M9 Cook', cook)
    await signIn(page, cook)
    for (const url of ['/favorites', '/my-cooking', '/profile', `/recipes/${slug}/cook`]) await audit(page, 'cook', url)
    await page.request.post('/api/v1/auth/logout', { headers: { Origin: ORIGIN } })

    const adminEmail = `e2e-m9-admin-${stamp}@example.com`
    const adminPassword = `${password} admin`
    createAdmin(adminEmail, adminPassword)
    await signIn(page, adminEmail, adminPassword)
    for (const url of ['/admin', '/admin/recipes', '/admin/recipes/new', '/admin/categories', '/admin/ingredients', '/admin/translations', '/admin/contributions', '/admin/users', '/admin/audit']) await audit(page, 'admin', url)
  })

  test('keyboard: a visitor can reach the main content without tabbing through the whole header (skip link)', async ({ page }) => {
    await page.goto('/')
    await page.waitForLoadState('networkidle')
    await page.keyboard.press('Tab')
    const first = page.locator(':focus')
    await expect(first).toHaveAttribute('href', '#main-content')
    await expect(first).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(page.locator('#main-content')).toBeVisible()
    expect(await page.evaluate(() => document.activeElement?.id === 'main-content' || document.location.hash === '#main-content')).toBe(true)
  })

  test('keyboard: a confirmation dialog takes focus, traps Tab, closes on Escape and returns focus to its button', async ({ page, request }) => {
    const stamp = Date.now()
    const adminEmail = `e2e-m9-modal-${stamp}@example.com`
    const adminPassword = `${password} admin`
    await register(request, 'M9 Modal Target', `e2e-m9-target-${stamp}@example.com`)
    createAdmin(adminEmail, adminPassword)
    await signIn(page, adminEmail, adminPassword)
    await page.goto(`/admin/users`)
    await page.getByLabel(/search/i).first().fill(`e2e-m9-target-${stamp}`)
    const trigger = page.getByRole('button', { name: 'Deactivate' }).first()
    await trigger.focus()
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('heading')).toBeVisible()
    // Focus is inside the dialog, and Tab cannot leave it.
    // Tab may leave the page for the browser's own UI (activeElement is then <body>); it must never land on the page behind.
    const inside = () => page.evaluate(() => Boolean(document.activeElement?.closest('dialog[open]')) || document.activeElement === document.body)
    expect(await page.evaluate(() => Boolean(document.activeElement?.closest('dialog[open]'))), 'focus did not move into the dialog').toBe(true)
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab')
      expect(await inside(), `focus escaped the dialog after ${i + 1} Tab presses`).toBe(true)
    }
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    // Focus comes back to the control that opened it.
    await expect(page.getByRole('button', { name: 'Deactivate' }).first()).toBeFocused()
  })

  test('forms: every field has an accessible name and errors are announced', async ({ page }) => {
    await page.goto('/login')
    for (const input of await page.locator('input:not([type="hidden"])').all()) {
      const name = await input.evaluate((el) => (el as HTMLInputElement).labels?.[0]?.textContent?.trim() ?? el.getAttribute('aria-label') ?? el.getAttribute('aria-labelledby') ?? '')
      expect(name, 'an input has no accessible name').not.toBe('')
    }
    await page.getByRole('button', { name: 'Sign in' }).click()
    // A failed submit must put something announced (role=alert / aria-live / aria-invalid + described) in front of the reader.
    const announced = await page.evaluate(() => document.querySelectorAll('[role="alert"], [aria-live="assertive"], [aria-live="polite"], [aria-invalid="true"]').length)
    expect(announced).toBeGreaterThan(0)
  })
})
