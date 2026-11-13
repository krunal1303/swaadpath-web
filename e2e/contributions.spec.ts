import { execSync } from 'node:child_process'
import path from 'node:path'
import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test'

/**
 * Milestone 6 in a real browser against the real local API and database.
 *
 *  - By default the API runs with CONTRIBUTIONS_ENABLED=false (the real default): the first test proves the feature is
 *    closed in the browser and over the API.
 *  - The workflow test needs the API started with the switch on. That is done ONLY for a local run, from the command
 *    line (`E2E_CONTRIBUTIONS=on npx playwright test contributions`); no committed configuration turns it on.
 */

const ORIGIN = `http://localhost:${process.env.E2E_WEB_PORT ?? 5174}`
const password = 'an e2e passphrase 2026'
const flagOn = process.env.E2E_CONTRIBUTIONS === 'on'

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

/** The only way an ADMIN exists is the backend's create-admin script; this uses a throw-away local account. */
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

test.describe('contributions are switched off (the default)', () => {
  test.skip(flagOn, 'the API for this run has the switch on')

  test('there is no way in: not in the browser, not over the API', async ({ page, request, browserName }) => {
    // Guests: the page says so, and the API answers 503 before anything else is checked.
    await page.goto('/contribute')
    await expect(page.getByRole('heading', { name: 'Recipe sharing isn’t open yet' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Write a recipe' })).toHaveCount(0)
    expect((await request.get('/api/v1/contributions')).status()).toBe(503)
    const terms = await request.get('/api/v1/contributions/terms')
    expect(terms.status()).toBe(200)
    expect((await terms.json()).data).toMatchObject({ enabled: false, status: 'DRAFT_PENDING_LEGAL_REVIEW' })

    // A signed-in user: no card on the profile, no form by direct link, and direct API calls are refused.
    const email = `e2e-m6-off-${browserName}-${Date.now()}@example.com`
    await register(request, 'E2E Off', email)
    await signIn(page, email)
    await page.goto('/profile')
    await expect(page.getByText(email)).toBeVisible()
    await expect(page.getByText('Share a recipe')).toHaveCount(0)
    await page.goto('/contribute/new')
    await expect(page.getByRole('heading', { name: 'Recipe sharing isn’t open yet' })).toBeVisible()
    await expect(page.getByLabel('Recipe name')).toHaveCount(0)

    const create = await page.request.post('/api/v1/contributions', { data: { language: 'en', content: { schemaVersion: 1, title: 'Sneaky recipe' } }, headers: { Origin: ORIGIN } })
    expect(create.status()).toBe(503)
    expect((await create.json()).code).toBe('CONTRIBUTIONS_DISABLED')
    expect((await page.request.get('/api/v1/contributions')).status()).toBe(503)

    // The review endpoints are for staff only, whatever the switch says.
    expect((await page.request.get('/api/v1/admin/contributions')).status()).toBe(403)
    await page.goto('/admin/contributions')
    await expect(page.getByRole('heading', { name: 'This page is for editors' })).toBeVisible()
  })
})

test.describe('contribution workflow (API started with the switch on, local run only)', () => {
  test.skip(!flagOn, 'run with E2E_CONTRIBUTIONS=on to start the local API with contributions enabled')

  test('write, submit, request changes, revise, resubmit, accept; privacy and permissions hold', async ({ page, browser, request, browserName }) => {
    test.setTimeout(180_000)
    const stamp = `${browserName}-${Date.now()}`
    const writer = `e2e-m6-writer-${stamp}@example.com`
    const other = `e2e-m6-other-${stamp}@example.com`
    const editor = `e2e-m6-editor-${stamp}@example.com`
    const adminEmail = `e2e-m6-admin-${stamp}@example.com`
    const adminPassword = `${password} admin`
    const title = `E2E Grandma Dal ${stamp}`

    await register(request, 'E2E Writer', writer)
    await register(request, 'E2E Other', other)
    await register(request, 'E2E Editor', editor)
    createAdmin(adminEmail, adminPassword)

    // The administrator promotes the editor (the API never makes anyone an admin).
    const adminApi = await signedInApi(browser, adminEmail, adminPassword)
    const found = await adminApi.get(`/api/v1/admin/users?q=${encodeURIComponent(editor)}`)
    const editorId = (await found.json()).data[0].id as string
    expect((await adminApi.patch(`/api/v1/admin/users/${editorId}/role`, { data: { role: 'EDITOR' } })).status()).toBe(200)

    // ── the contributor writes and saves a draft ──
    await signIn(page, writer)
    await page.goto('/contribute')
    await expect(page.getByText(/Draft terms: the contribution terms are still a draft/)).toBeVisible()
    await page.getByRole('link', { name: 'Write a recipe' }).click()
    await page.getByLabel('Recipe name').fill(title)
    await page.getByLabel('Short description').fill('A simple dal from my family kitchen.')
    await page.getByLabel('Preparation (minutes)').fill('10')
    await page.getByLabel('Cooking (minutes)').fill('20')
    await page.getByLabel('Difficulty', { exact: true }).selectOption('EASY')
    await page.getByLabel('Ingredient 1', { exact: true }).fill('Toor dal')
    await page.getByLabel('Amount 1', { exact: true }).fill('1')
    await page.getByLabel('Unit 1', { exact: true }).selectOption('CUP')
    await page.getByLabel('Step 1', { exact: true }).fill('Boil the dal until soft.')
    await page.getByLabel('This recipe is', { exact: true }).selectOption('FAMILY')
    await page.getByRole('button', { name: 'Save draft' }).click()
    await expect(page).toHaveURL(/\/contribute\/[0-9a-f-]{36}$/)
    const contributionId = page.url().split('/').pop() as string
    await page.reload()
    await expect(page.getByLabel('Recipe name')).toHaveValue(title)

    // Another account can neither read nor change it.
    const otherApi = await signedInApi(browser, other)
    expect((await otherApi.get(`/api/v1/contributions/${contributionId}`)).status()).toBe(404)
    expect((await otherApi.patch(`/api/v1/contributions/${contributionId}`, { data: { revision: 1, content: { schemaVersion: 1, title: 'Hijacked' } } })).status()).toBe(404)
    // An ordinary user cannot reach the review queue.
    expect((await otherApi.get('/api/v1/admin/contributions')).status()).toBe(403)

    // ── submit with the terms and a credit name ──
    await page.getByRole('button', { name: 'Submit for review' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByLabel('Name shown as the credit')).toHaveValue('')
    await dialog.getByLabel('Name shown as the credit').fill('Grandma Sita')
    for (const box of await dialog.getByRole('checkbox').all()) await box.check()
    await dialog.getByRole('button', { name: 'Submit recipe' }).click()
    await expect(page.getByRole('heading', { name: 'Thank you! Your recipe is with the editors' })).toBeVisible()
    await expect(page.getByLabel('Recipe name')).toHaveCount(0)

    // ── the editor reviews and asks for a change ──
    const editorContext = await browser.newContext()
    const editorPage = await editorContext.newPage()
    await signIn(editorPage, editor)
    await editorPage.goto('/admin/contributions')
    await editorPage.getByRole('link', { name: title }).click()
    await expect(editorPage.getByText('E2E Writer', { exact: true })).toBeVisible()
    await expect(editorPage.getByText(writer)).toHaveCount(0)
    await expect(editorPage.getByRole('button', { name: 'Reject' })).toHaveCount(0)
    await editorPage.getByRole('button', { name: 'Request changes' }).click()
    await editorPage.getByLabel('Note for the contributor').fill('Please say how much cumin to use.')
    await editorPage.getByRole('dialog').getByRole('button', { name: 'Send' }).click()
    await expect(editorPage.locator('[data-status="CHANGES_REQUESTED"]')).toBeVisible()
    // Editors cannot reject: the server refuses even a direct call.
    const editorApi = await signedInApi(browser, editor)
    expect((await editorApi.post(`/api/v1/admin/contributions/${contributionId}/reject`, { data: { notes: 'Trying to reject.' } })).status()).toBe(403)

    // ── the contributor sees the note, revises and sends it again ──
    await page.goto('/contribute/my')
    await expect(page.locator('[data-status="CHANGES_REQUESTED"]')).toBeVisible()
    await expect(page.getByText(/Please say how much cumin to use\./)).toBeVisible()
    await page.getByRole('link', { name: title }).click()
    await expect(page.getByRole('heading', { name: 'Note from the editors' })).toBeVisible()
    await page.getByLabel('Step 1', { exact: true }).fill('Boil the dal until soft, then add half a teaspoon of cumin.')
    await page.getByRole('button', { name: 'Submit for review' }).click()
    const again = page.getByRole('dialog')
    await expect(again.getByLabel('Name shown as the credit')).toHaveValue('Grandma Sita')
    for (const box of await again.getByRole('checkbox').all()) await box.check()
    await again.getByRole('button', { name: 'Submit recipe' }).click()
    await expect(page.getByRole('heading', { name: 'Thank you! Your recipe is with the editors' })).toBeVisible()

    // ── the editor accepts it into a normal draft ──
    await editorPage.goto(`/admin/contributions/${contributionId}`)
    await expect(editorPage.getByText(/half a teaspoon of cumin/)).toBeVisible()
    await editorPage.getByRole('button', { name: 'Accept' }).click()
    const accept = editorPage.getByRole('dialog')
    await accept.getByLabel('Category', { exact: true }).selectOption({ index: 1 })
    await accept.getByLabel('Cuisine (for example north-indian)').fill('north-indian')
    await accept.getByLabel('Diet', { exact: true }).selectOption('VEGETARIAN')
    await accept.getByLabel(/Catalogue ingredient for/).first().selectOption({ index: 1 })
    await accept.getByRole('button', { name: 'Accept and create draft' }).click()
    await expect(editorPage.getByText(/A recipe draft was created/).first()).toBeVisible()
    await expect(editorPage.locator('[data-status="ACCEPTED"]')).toBeVisible()

    // The accepted recipe is only a draft: it is nowhere in the public catalogue.
    const search = await request.get(`/api/v1/recipes?q=${encodeURIComponent(title)}`)
    expect((await search.json()).data).toEqual([])

    // The contributor sees "accepted, being prepared", not an editorial draft.
    await page.goto('/contribute/my')
    await expect(page.locator('[data-status="ACCEPTED"]')).toBeVisible()
    await page.getByRole('link', { name: title }).click()
    await expect(page.getByText('The recipe is being prepared for publication.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'View the published recipe' })).toHaveCount(0)

    // The contributor cannot use the review screens, and nothing private is kept in the browser.
    await page.goto('/admin/contributions')
    await expect(page.getByRole('heading', { name: 'This page is for editors' })).toBeVisible()
    const storage = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }))
    expect(storage).not.toMatch(/Grandma|cumin|token|e2e-m6/i)

    // ── M7: the accepted recipe continues through the same pipeline, and only an administrator publishes it ──
    await editorPage.goto(`/admin/contributions/${contributionId}`)
    await editorPage.getByRole('link', { name: 'Open the recipe draft' }).click()
    await expect(editorPage).toHaveURL(/\/admin\/recipes\/[0-9a-f-]{36}$/)
    const recipeId = editorPage.url().split('/').pop() as string
    await expect(editorPage.getByText('Community recipe').first()).toBeVisible()
    await editorPage.getByRole('button', { name: 'Submit for review' }).click()
    await expect(editorPage.locator('[data-draft-state="IN_REVIEW"]').first()).toBeVisible()
    const staffApi = await signedInApi(browser, editor)
    expect((await staffApi.post(`/api/v1/admin/recipes/${recipeId}/verify`, { data: { revision: 1 } })).status()).toBe(403)
    expect((await staffApi.post(`/api/v1/admin/recipes/${recipeId}/publish`, { data: {} })).status()).toBe(403)
    expect((await adminApi.post(`/api/v1/admin/recipes/${recipeId}/verify`, { data: { revision: 1, checklist: { sourceReviewed: true } } })).status()).toBe(200)
    expect((await adminApi.post(`/api/v1/admin/recipes/${recipeId}/publish`, { data: {} })).status()).toBe(200)
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    const published = await request.get(`/api/v1/recipes/${slug}`)
    expect(published.status()).toBe(200)
    const body = JSON.stringify(await published.json())
    expect(body).toContain('Grandma Sita')
    expect(body).not.toContain('E2E Writer')
    expect(body).not.toContain(writer)
    expect(body).toContain('SOURCE_REVIEWED')
    await page.goto('/contribute/my')
    await expect(page.getByRole('link', { name: 'View the published recipe' })).toBeVisible()
    // leave the shared local catalogue as it was: archive (hide) the test recipe
    expect((await adminApi.post(`/api/v1/admin/recipes/${recipeId}/archive`, { data: {} })).status()).toBe(200)

    await editorContext.close()
  })
})
