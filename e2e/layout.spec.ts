import { execSync } from 'node:child_process'
import path from 'node:path'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'

/**
 * Responsive and accessibility sweep against the real local API and database: every important screen, for a guest, a
 * cook and an administrator, at phone, tablet and desktop widths. Fails on horizontal page overflow, and on tappable
 * things smaller than the WCAG 2.2 minimum (24 CSS px; inline text links are exempt). Local data only (`e2e-m8-*`).
 */

const ORIGIN = `http://localhost:${process.env.E2E_WEB_PORT ?? 5174}`
const password = 'an e2e passphrase 2026'
const SIZES = [
  { name: 'narrow phone', width: 320, height: 640 },
  { name: 'phone', width: 390, height: 844 },
  { name: 'tablet', width: 820, height: 1180 },
  { name: 'desktop', width: 1280, height: 800 },
] as const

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

/** What is wider than the screen, and what is too small to tap. */
async function inspect(page: Page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth
    const overflow: string[] = []
    if (document.documentElement.scrollWidth > vw + 1) {
      document.querySelectorAll('body *').forEach((el) => {
        const r = el.getBoundingClientRect()
        if (r.width === 0 || r.right <= vw + 1) return
        // Inside a horizontally scrollable region (tables, chip rows) the overflow is intended.
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          const o = getComputedStyle(p).overflowX
          if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') return
        }
        if (getComputedStyle(el).position === 'fixed') return
        overflow.push(`${el.tagName.toLowerCase()}.${String(el.getAttribute('class') ?? '').slice(0, 60)} right=${Math.round(r.right)}`)
      })
    }
    const small: string[] = []
    document.querySelectorAll('a[href], button, [role="button"], [role="tab"], select, input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), textarea').forEach((el) => {
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || cs.display === 'none' || (el as HTMLElement).offsetParent === null && cs.position !== 'fixed') return
      if (el.matches('a[href="#main-content"]')) return // skip link: 1px until focused, by design
      if (el.closest('[hidden], [inert]') || el.closest('dialog:not([open])')) return
      if (el.tagName === 'A' && cs.display === 'inline') return
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) return
      if (r.width < 24 || r.height < 24) small.push(`${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`)
    })
    return { overflow: [...new Set(overflow)].slice(0, 6), small: [...new Set(small)].slice(0, 8), width: vw }
  })
}

async function sweep(page: Page, label: string, url: string) {
  await page.goto(url)
  await page.waitForLoadState('networkidle')
  const result = await inspect(page)
  expect.soft(result.overflow, `${label} ${url} @${result.width}px overflows`).toEqual([])
  expect.soft(result.small, `${label} ${url} @${result.width}px has tiny tap targets`).toEqual([])
}

test('guest and cook screens fit every screen width and have usable tap targets', async ({ page, request, browserName }) => {
  test.setTimeout(240_000)
  const list = await request.get('/api/v1/recipes?pageSize=1')
  const slug = (await list.json()).data[0].slug as string
  const email = `e2e-m8-cook-${browserName}-${Date.now()}@example.com`
  await register(request, 'E2E Layout Cook', email)

  for (const size of SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height })
    for (const url of ['/', '/explore', '/explore?q=dal', `/recipes/${slug}`, '/login', '/register', '/no-such-page', '/ai', '/forgot-password']) await sweep(page, `guest ${size.name}`, url)
  }

  await page.setViewportSize({ width: 1280, height: 800 })
  await signIn(page, email)
  for (const size of SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height })
    for (const url of ['/profile', '/favorites', '/my-cooking', `/recipes/${slug}/cook`, '/contribute']) await sweep(page, `cook ${size.name}`, url)
  }
})

test('admin screens fit every screen width and have usable tap targets', async ({ page, request, browserName }) => {
  test.setTimeout(240_000)
  const adminEmail = `e2e-m8-admin-${browserName}-${Date.now()}@example.com`
  const adminPassword = `${password} admin`
  createAdmin(adminEmail, adminPassword)
  await page.setViewportSize({ width: 1280, height: 800 })
  await signIn(page, adminEmail, adminPassword)
  const recipes = (await (await page.request.get('/api/v1/admin/recipes?pageSize=1')).json()).data as { id: string }[]
  const recipeId = recipes[0]?.id as string
  expect(recipeId).toBeTruthy()
  void request

  const urls = ['/admin', '/admin/recipes', '/admin/recipes/new', `/admin/recipes/${recipeId}`, `/admin/recipes/${recipeId}?tab=edit`, `/admin/recipes/${recipeId}?tab=changes`, `/admin/recipes/${recipeId}?tab=versions`, `/admin/recipes/${recipeId}?tab=tests`, '/admin/categories', '/admin/ingredients', '/admin/translations', '/admin/contributions', '/admin/users', '/admin/audit']
  for (const size of SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height })
    for (const url of urls) await sweep(page, `admin ${size.name}`, url)
  }
})
