import { expect, test, type Page } from '@playwright/test'

/**
 * Milestone 5, in a real browser against the real local API and database: sign up, browse real recipes, scale
 * ingredients, save a favourite, cook step by step (progress survives a reload), finish, and sign out.
 */

const password = 'an e2e passphrase 2026'

/** On phones the recipe page shows Ingredients and Method as tabs; on desktop both are visible. */
async function showMethod(page: Page, label = 'Method') {
  const tab = page.getByRole('radio', { name: label })
  if (await tab.isVisible()) await tab.click()
}

async function signUp(page: Page, name: string, email: string) {
  await page.goto('/register')
  await page.getByLabel('Full name').fill(name)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL('/')
}

test('guests can browse but are sent to sign in for private pages', async ({ page }) => {
  await page.goto('/explore')
  // The seeded catalogue has 17 recipes; the count is not pinned so that other tests' content cannot break this one.
  await expect(page.getByText(/^\d+ recipes$/)).toBeVisible()
  await expect(page.getByRole('heading', { level: 3 }).first()).toBeVisible()

  await page.goto('/favorites')
  await expect(page).toHaveURL(/\/login\?next=%2Ffavorites$/)
  await page.goto('/recipes/dal-tadka/cook')
  await expect(page).toHaveURL(/\/login\?next=%2Frecipes%2Fdal-tadka%2Fcook$/)

  // Tapping a heart as a guest goes to sign in instead of failing.
  await page.goto('/explore')
  await page.getByRole('button', { name: 'Save' }).first().click()
  await expect(page).toHaveURL(/\/login\?next=%2Fexplore$/)
})

test('sign up, scale a recipe, favourite it, cook it, resume after a reload, finish, sign out', async ({ page, context, browserName }) => {
  const email = `e2e-m5-${browserName}-${Date.now()}@example.com`
  await signUp(page, 'E2E Cook', email)

  // The session cookie is HttpOnly: scripts cannot read it, and no token or personal data is in browser storage.
  const cookies = await context.cookies()
  const session = cookies.find((c) => c.name === 'sp_session')
  expect(session, 'session cookie set').toBeTruthy()
  expect(session?.httpOnly).toBe(true)
  expect(await page.evaluate(() => document.cookie)).not.toContain('sp_session')
  const storage = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }))
  expect(storage).not.toMatch(/token|e2e-m5|password/i)

  // Real recipe, real quantities: scale from 4 to 8 servings.
  await page.goto('/explore?q=dal tadka')
  await page.getByRole('heading', { name: 'Dal Tadka' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Dal Tadka' })).toBeVisible()
  await expect(page.getByText('4 servings')).toBeVisible()
  await expect(page.getByText('1 cup').first()).toBeVisible()
  const more = page.getByRole('button', { name: 'More servings' })
  for (let i = 0; i < 4; i += 1) await more.click()
  await expect(page.getByText('8 servings')).toBeVisible()
  await expect(page.getByText('2 cups').first()).toBeVisible()
  await expect(page.getByRole('note').first()).toContainText('Cooking times and cookware are for 4 servings')
  await showMethod(page)
  await expect(page.getByRole('heading', { name: 'About this recipe' })).toBeVisible()

  // Save it; it survives a reload and shows on the Favorites page.
  await page.getByRole('button', { name: 'Save' }).first().click()
  await expect(page.getByRole('button', { name: 'Saved' }).first()).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Saved' }).first()).toBeVisible()
  await page.goto('/favorites')
  await expect(page.getByRole('heading', { name: 'Dal Tadka' })).toBeVisible()

  // Cook: step 1 → 2, reload, and resume at step 2.
  await page.goto('/recipes/dal-tadka/cook')
  await expect(page.getByText('Step 1 of', { exact: false }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Next step' }).click()
  await expect(page.getByText(/Step 2 of/).first()).toBeVisible()
  await page.waitForResponse((r) => r.url().includes('/api/v1/me/cooking/dal-tadka') && r.request().method() === 'PATCH')
  await page.reload()
  await expect(page.getByText(/Step 2 of/).first()).toBeVisible()

  await page.goto('/my-cooking')
  await expect(page.getByRole('heading', { name: 'In progress' })).toBeVisible()
  await expect(page.getByText(/Step 2 of/)).toBeVisible()

  // Walk to the end and finish.
  await page.goto('/recipes/dal-tadka/cook')
  for (let guard = 0; guard < 30; guard += 1) {
    const finish = page.getByRole('button', { name: 'Finish' })
    if (await finish.isVisible()) break
    await page.getByRole('button', { name: 'Next step' }).click()
  }
  await page.getByRole('button', { name: 'Finish' }).click()
  await expect(page.getByText('Beautifully done!')).toBeVisible()
  await page.goto('/my-cooking')
  await expect(page.getByRole('heading', { name: 'Cooked recently' })).toBeVisible()

  // A second tab shares the session; signing out in one signs out the other on its next visit.
  const other = await context.newPage()
  await other.goto('/favorites')
  await expect(other.getByRole('heading', { name: 'Dal Tadka' })).toBeVisible()
  await page.goto('/profile')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByText('Cook with your own profile')).toBeVisible()
  await other.reload()
  await expect(other).toHaveURL(/\/login\?next=%2Ffavorites$/)
  await page.goto('/favorites')
  await expect(page).toHaveURL(/\/login/)

  // And signing back in restores the same data.
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Dal Tadka' })).toBeVisible()
})

test('Hindi shows server-translated recipe content', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('swaadpath.locale', JSON.stringify('hi')))
  await page.goto('/recipes/dal-tadka')
  await expect(page.getByRole('heading', { level: 1, name: 'दाल तड़का' })).toBeVisible()
  await showMethod(page, 'विधि')
  await expect(page.getByRole('heading', { level: 2, name: /विधि/ })).toBeVisible()
})
