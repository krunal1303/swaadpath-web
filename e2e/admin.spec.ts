import { execSync } from 'node:child_process'
import path from 'node:path'
import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test'

/**
 * Milestone 7 in a real browser against the real local API and database: the editorial pipeline (editor prepares,
 * administrator verifies and publishes), versions, kitchen tests, archive, categories, ingredients, users and audit.
 * Uses throw-away `e2e-m7-*` accounts and content in the LOCAL `swaadpath_dev` database only. Contributions stay off.
 */

const ORIGIN = `http://localhost:${process.env.E2E_WEB_PORT ?? 5174}`
const password = 'an e2e passphrase 2026'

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

async function signedInApi(browser: Browser, email: string, pass = password): Promise<APIRequestContext> {
  const context = await browser.newContext({ baseURL: ORIGIN, extraHTTPHeaders: { Origin: ORIGIN } })
  const res = await context.request.post('/api/v1/auth/login', { data: { email, password: pass } })
  expect(res.status()).toBe(200)
  return context.request
}

const slugify = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

test('only staff can reach the admin area, in the browser and over the API', async ({ page, request, browserName }) => {
  await page.goto('/admin')
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin$/)
  for (const url of ['/api/v1/admin/recipes', '/api/v1/admin/dashboard/stats', '/api/v1/admin/audit', '/api/v1/admin/users']) expect((await request.get(url)).status(), url).toBe(401)

  const email = `e2e-m7-user-${browserName}-${Date.now()}@example.com`
  await register(request, 'E2E Cook', email)
  await signIn(page, email)
  for (const url of ['/admin', '/admin/recipes', '/admin/users', '/admin/audit']) {
    await page.goto(url)
    await expect(page.getByRole('heading', { name: 'This page is for editors' })).toBeVisible()
  }
  await expect(page.getByRole('navigation', { name: 'Admin' })).toHaveCount(0)
  for (const url of ['/api/v1/admin/recipes', '/api/v1/admin/dashboard/stats', '/api/v1/admin/audit', '/api/v1/admin/users', '/api/v1/admin/categories', '/api/v1/admin/ingredients']) expect((await page.request.get(url)).status(), url).toBe(403)
  expect((await page.request.post('/api/v1/admin/recipes', { data: { content: {} }, headers: { Origin: ORIGIN } })).status()).toBe(403)
  // Contributions are still switched off.
  expect((await page.request.post('/api/v1/contributions', { data: { language: 'en', content: { schemaVersion: 1, title: 'Sneaky' } }, headers: { Origin: ORIGIN } })).status()).toBe(503)
})

test('editor prepares, administrator verifies and publishes; versions, kitchen test, archive, catalogue, users and audit', async ({ page, browser, request, browserName }) => {
  test.setTimeout(240_000)
  const stamp = `${browserName}-${Date.now()}`
  const editorEmail = `e2e-m7-editor-${stamp}@example.com`
  const adminEmail = `e2e-m7-admin-${stamp}@example.com`
  const adminPassword = `${password} admin`
  const title = `E2E Poha ${stamp}`
  const slug = slugify(title)

  await register(request, 'E2E Editor', editorEmail)
  createAdmin(adminEmail, adminPassword)
  const adminApi = await signedInApi(browser, adminEmail, adminPassword)
  const found = await adminApi.get(`/api/v1/admin/users?q=${encodeURIComponent(editorEmail)}`)
  const editorId = (await found.json()).data[0].id as string
  expect((await adminApi.patch(`/api/v1/admin/users/${editorId}/role`, { data: { role: 'EDITOR' } })).status()).toBe(200)

  // ── the editor creates a draft with the form ──
  await signIn(page, editorEmail)
  await page.goto('/admin')
  const nav = page.getByRole('navigation', { name: 'Admin' })
  await expect(nav.getByRole('link', { name: 'Recipes' })).toBeVisible()
  await expect(nav.getByRole('link', { name: 'Users' })).toHaveCount(0)
  await page.goto('/admin/recipes/new')
  await page.getByLabel('English name').fill(title)
  await expect(page.getByLabel('Slug (web address)')).toHaveValue(slug)
  await page.getByLabel('Category', { exact: true }).selectOption({ index: 1 })
  await page.getByLabel('Cuisine', { exact: true }).fill('maharashtrian')
  await page.getByLabel('Preparation (min)').fill('5')
  await page.getByLabel('Cooking (min)').fill('10')
  await page.getByLabel('English description').fill('Flattened rice with spices, for the end-to-end test.')
  await page.getByLabel('Hindi name').fill('पोहा')
  await page.getByLabel('Hindi description').fill('मसालों वाला पोहा।')
  await page.getByLabel('Ingredient 1', { exact: true }).fill('salt')
  await page.getByRole('listbox', { name: 'Ingredient 1 matches' }).getByRole('option').first().click()
  await page.getByLabel('Unit 1', { exact: true }).selectOption('G')
  await page.getByLabel('Amount 1', { exact: true }).fill('5')
  await page.getByLabel('English title 1').fill('Cook')
  await page.getByLabel('English instruction 1').fill('Cook the poha until soft.')
  await page.getByLabel('Hindi title 1').fill('पकाएँ')
  await page.getByLabel('Hindi instruction 1').fill('पोहा नरम होने तक पकाएँ।')
  await page.getByRole('button', { name: 'Create draft' }).click()
  await expect(page).toHaveURL(/\/admin\/recipes\/[0-9a-f-]{36}$/)
  const recipeUrl = page.url().replace(ORIGIN, '')
  const recipeId = recipeUrl.split('/').pop() as string
  expect((await request.get(`/api/v1/recipes/${slug}`)).status()).toBe(404)

  // The editor submits, but cannot verify or publish: no buttons, and the API refuses a forced call.
  await page.getByRole('button', { name: 'Submit for review' }).click()
  await expect(page.locator('[data-draft-state="IN_REVIEW"]').first()).toBeVisible()
  for (const name of ['Verify', 'Publish', 'Archive', 'Delete']) await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0)
  const editorApi = await signedInApi(browser, editorEmail)
  expect((await editorApi.post(`/api/v1/admin/recipes/${recipeId}/publish`, { data: {} })).status()).toBe(403)
  expect((await editorApi.post(`/api/v1/admin/recipes/${recipeId}/verify`, { data: { revision: 1 } })).status()).toBe(403)

  // ── the administrator verifies and publishes ──
  const adminContext = await browser.newContext()
  const adminPage = await adminContext.newPage()
  await signIn(adminPage, adminEmail, adminPassword)
  await adminPage.goto('/admin')
  await expect(adminPage.getByText('Recipes awaiting review')).toBeVisible()
  await adminPage.goto(recipeUrl)
  await adminPage.getByRole('button', { name: 'Verify', exact: true }).click()
  await adminPage.getByRole('dialog').getByRole('checkbox', { name: /Source reviewed/ }).check()
  await adminPage.getByRole('dialog').getByRole('button', { name: 'Verify draft' }).click()
  await expect(adminPage.locator('[data-draft-state="VERIFIED"]').first()).toBeVisible()
  expect((await request.get(`/api/v1/recipes/${slug}`)).status()).toBe(404)
  await adminPage.getByRole('button', { name: 'Publish', exact: true }).click()
  await adminPage.getByRole('dialog').getByRole('button', { name: 'Publish', exact: true }).click()
  await expect(adminPage.locator('[data-recipe-status="PUBLISHED"]').first()).toBeVisible()
  const live = await request.get(`/api/v1/recipes/${slug}`)
  expect(live.status()).toBe(200)
  expect((await live.json()).data.name).toBe(title)
  expect((await live.json()).data.quality.status).toBe('SOURCE_REVIEWED')

  // ── editing the published recipe makes a draft; the live version stays until the next publish ──
  await page.goto(`${recipeUrl}?tab=edit`)
  await expect(page.getByText(/You are editing the live recipe/)).toBeVisible()
  await page.getByLabel('English name').fill(`${title} (v2)`)
  await page.getByRole('button', { name: 'Save draft' }).click()
  await expect(page.getByText('Draft saved')).toBeVisible()
  expect((await (await request.get(`/api/v1/recipes/${slug}`)).json()).data.name).toBe(title)
  await page.getByRole('tab', { name: /Changes/ }).click()
  await expect(page.getByText(/compared with live version 1/)).toBeVisible()
  await expect(page.getByText(/Wording only/)).toBeVisible()
  await page.getByRole('tab', { name: 'Overview' }).click()
  await page.getByRole('button', { name: 'Submit for review' }).click()
  await expect(page.locator('[data-draft-state="IN_REVIEW"]').first()).toBeVisible()

  await adminPage.reload()
  await adminPage.getByRole('button', { name: 'Verify', exact: true }).click()
  await adminPage.getByRole('dialog').getByRole('checkbox', { name: /Source reviewed/ }).check()
  await adminPage.getByRole('dialog').getByRole('button', { name: 'Verify draft' }).click()
  await adminPage.getByRole('button', { name: 'Publish', exact: true }).click()
  await adminPage.getByRole('dialog').getByRole('button', { name: 'Publish', exact: true }).click()
  await expect(adminPage.getByText(/Version 2, published/)).toBeVisible()
  expect((await (await request.get(`/api/v1/recipes/${slug}`)).json()).data.name).toBe(`${title} (v2)`)
  await adminPage.getByRole('tab', { name: 'Versions' }).click()
  await expect(adminPage.getByRole('row')).toHaveCount(3)

  // ── a kitchen test earns the badge; only an administrator can record it ──
  await adminPage.getByRole('tab', { name: 'Kitchen tests' }).click()
  await adminPage.getByLabel('Who cooked it').fill('E2E Admin')
  await adminPage.getByLabel('Notes (what was cooked, how it turned out)').fill('Cooked at 4 servings in the end-to-end test.')
  await adminPage.getByRole('button', { name: 'Record test' }).click()
  await expect(adminPage.getByText('behind the badge')).toBeVisible()
  expect((await (await request.get(`/api/v1/recipes/${slug}`)).json()).data.quality.status).toBe('KITCHEN_TESTED')
  expect((await editorApi.post(`/api/v1/admin/recipes/${recipeId}/kitchen-tests`, { data: { outcome: 'PASSED', testedOn: '2026-01-01', servingsTested: 4, testerName: 'x', notes: 'y' } })).status()).toBe(403)

  // ── archive hides it everywhere, restore brings it back ──
  await adminPage.getByRole('tab', { name: 'Overview' }).click()
  await adminPage.getByRole('button', { name: 'Archive', exact: true }).click()
  await adminPage.getByRole('dialog').getByRole('button', { name: 'Archive', exact: true }).click()
  await expect(adminPage.locator('[data-recipe-status="ARCHIVED"]').first()).toBeVisible()
  expect((await request.get(`/api/v1/recipes/${slug}`)).status()).toBe(404)
  await adminPage.getByRole('button', { name: 'Restore' }).click()
  await expect(adminPage.locator('[data-recipe-status="PUBLISHED"]').first()).toBeVisible()
  expect((await request.get(`/api/v1/recipes/${slug}`)).status()).toBe(200)

  // ── the list finds it ──
  await adminPage.goto('/admin/recipes')
  await adminPage.getByLabel('Search').fill(slug)
  await expect(adminPage.getByRole('link', { name: `${title} (v2)` })).toBeVisible()

  // ── categories: create, then delete after confirmation ──
  const categoryName = `E2E Cat ${stamp}`
  await adminPage.goto('/admin/categories')
  await adminPage.getByRole('button', { name: 'New category' }).click()
  await adminPage.getByRole('dialog').getByLabel('English name').fill(categoryName)
  await adminPage.getByRole('dialog').getByRole('button', { name: 'Save category' }).click()
  await expect(adminPage.getByText(categoryName)).toBeVisible()
  await adminPage.getByRole('button', { name: `Delete ${categoryName}` }).click()
  await adminPage.getByRole('dialog').getByRole('button', { name: 'Delete category' }).click()
  await expect(adminPage.getByText(categoryName)).toHaveCount(0)
  // A category that recipes use cannot be deleted.
  const categories = (await (await adminApi.get('/api/v1/admin/categories')).json()).data as { id: string; recipeCount: number }[]
  const used = categories.find((c) => c.recipeCount > 0)
  expect(used).toBeTruthy()
  expect((await adminApi.delete(`/api/v1/admin/categories/${used?.id}`)).status()).toBe(409)

  // ── ingredients: duplicates by case or spacing are refused ──
  const ingredientName = `E2E Spice ${stamp}`
  await adminPage.goto('/admin/ingredients')
  await adminPage.getByRole('button', { name: 'New ingredient' }).click()
  await adminPage.getByRole('dialog').getByLabel('English name').fill(ingredientName)
  await adminPage.getByRole('dialog').getByRole('button', { name: 'Save ingredient' }).click()
  await expect(adminPage.getByText('Ingredient created')).toBeVisible()
  // The list is paginated, so find the new ingredient by searching for it.
  await adminPage.getByLabel('Search').fill(ingredientName)
  await expect(adminPage.getByRole('row').filter({ hasText: ingredientName })).toBeVisible()
  await adminPage.getByRole('button', { name: 'New ingredient' }).click()
  const dialog = adminPage.getByRole('dialog')
  await dialog.getByLabel('English name').fill(`  ${ingredientName.toLowerCase().replace(/ /g, '   ')} `)
  await dialog.getByLabel('Slug').fill(`e2e-other-${stamp}`)
  await dialog.getByRole('button', { name: 'Save ingredient' }).click()
  await expect(dialog.getByText(/already exists/)).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  // Unused, so it can be deleted again (an administrator, after confirmation): the local catalogue stays as it was.
  const created = (await (await adminApi.get(`/api/v1/admin/ingredients?q=${encodeURIComponent(ingredientName)}`)).json()).data as { id: string; usedByRecipes: number }[]
  expect(created).toHaveLength(1)
  expect((await adminApi.delete(`/api/v1/admin/ingredients/${created[0]?.id}`)).status()).toBe(204)

  // ── users: a role change and a deactivation take effect at once ──
  await adminPage.goto('/admin/users')
  await adminPage.getByLabel('Search').fill(editorEmail)
  const row = adminPage.getByRole('row').filter({ hasText: editorEmail })
  await row.getByRole('button', { name: 'Deactivate' }).click()
  await adminPage.getByRole('dialog').getByRole('button', { name: 'Deactivate account' }).click()
  await expect(row.getByText('Deactivated')).toBeVisible()
  expect((await editorApi.get('/api/v1/admin/recipes')).status()).toBe(401)
  await row.getByRole('button', { name: 'Activate' }).click()
  await adminPage.getByRole('dialog').getByRole('button', { name: 'Activate account' }).click()
  await expect(row.getByText('Active', { exact: true })).toBeVisible()
  // Another administrator cannot be touched.
  const me = (await (await adminApi.get('/api/v1/auth/me')).json()).data.user.id as string
  expect((await adminApi.patch(`/api/v1/admin/users/${me}/status`, { data: { isActive: false } })).status()).toBe(403)

  // ── audit history shows it all, and secrets never appear ──
  await adminPage.goto('/admin/audit')
  const audit = adminPage.getByRole('table')
  await expect(audit.getByText('Published').first()).toBeVisible()
  await expect(audit.getByText('Kitchen test recorded').first()).toBeVisible()
  await expect(audit.getByText('Archived').first()).toBeVisible()
  await expect(audit.getByText('Account deactivated').first()).toBeVisible()
  expect(await adminPage.locator('main').innerText()).not.toMatch(/password|token|secret|@example\.com/i)
  expect((await adminApi.post('/api/v1/admin/audit', { data: {} })).status()).toBe(404)

  // leave the shared local catalogue as it was: the test recipe is archived (hidden), not left published
  expect((await adminApi.post(`/api/v1/admin/recipes/${recipeId}/archive`, { data: {} })).status()).toBe(200)
  expect((await request.get(`/api/v1/recipes/${slug}`)).status()).toBe(404)

  // nothing private is kept in the browser
  const storage = await adminPage.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }))
  expect(storage).not.toMatch(/e2e-m7|Poha|token|password/i)
  await adminContext.close()
})
