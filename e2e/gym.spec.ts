import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/**
 * Gym & Fitness against the real local API and the seeded local database (13 gym recipes: 7 vegan, 2 vegetarian, 1 with egg,
 * 3 non-veg, in Pre-Workout, Post-Workout and High-Protein Meals). Read-only: it creates no data. Needs the backend seed
 * (`npm run db:seed -- --actor <admin> --publish-local` in swaadpath.api). Local only.
 */

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const cards = (page: Page) => page.locator('main a[href^="/recipes/"]')

async function overflowing(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)
}

test.describe('Gym & Fitness (real API)', () => {
  test('lists the gym recipes with protein per serving, filters by meal type and diet, and sorts by protein', async ({ page }) => {
    await page.goto('/gym')
    await expect(page.getByRole('heading', { level: 1, name: 'Gym & Fitness' })).toBeVisible()
    await expect(page.getByText('13 recipes')).toBeVisible()
    await expect(cards(page)).toHaveCount(13)
    // Every card carries real estimated numbers, not placeholders.
    await expect(page.getByText(/^\d+(\.\d)? g protein$/)).toHaveCount(13)

    const meal = page.getByRole('group', { name: 'Meal type' })
    await meal.getByRole('button', { name: 'Pre-Workout' }).click()
    await expect(page.getByText('4 recipes')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Poha with Peanuts' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Tofu Bhurji' })).toHaveCount(0)

    await meal.getByRole('button', { name: 'All' }).click()
    await expect(page.getByText('13 recipes')).toBeVisible()
    const diet = page.getByRole('group', { name: 'Diet' })
    await diet.getByRole('button', { name: 'Vegan' }).click()
    await expect(page.getByText('7 recipes')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Grilled Chicken & Rice Plate' })).toHaveCount(0)
    await diet.getByRole('button', { name: 'Non-veg' }).click()
    await expect(page.getByText('3 recipes')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Grilled Chicken & Rice Plate' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Tofu Bhurji' })).toHaveCount(0)

    await diet.getByRole('button', { name: 'All' }).click()
    await expect(cards(page)).toHaveCount(13)
    await page.getByRole('group', { name: 'Sort' }).getByRole('button', { name: 'Most protein' }).click()
    const readGrams = async () => (await page.getByText(/^\d+(\.\d)? g protein$/).allTextContents()).map((text) => Number.parseFloat(text))
    // The list re-sorts after the click, so wait for the order rather than reading it once.
    await expect.poll(async () => {
      const grams = await readGrams()
      return grams.length === 13 && grams.every((g, i) => i === 0 || grams[i - 1] >= g)
    }).toBe(true)
    expect((await readGrams())[0]).toBeGreaterThan(35) // chicken tikka salad bowl or grilled chicken plate
  })

  test('opens a recipe and shows its nutrition panel with consistent numbers', async ({ page }) => {
    await page.goto('/gym')
    await page.getByRole('heading', { name: 'Grilled Chicken & Rice Plate' }).click()
    await expect(page).toHaveURL(/\/recipes\/grilled-chicken-rice-plate$/)
    const panel = page.locator('section[aria-labelledby="nutrition-heading"]')
    await expect(panel.getByRole('heading', { name: /Nutrition/ })).toBeVisible()
    await expect(panel.getByText('High protein')).toBeVisible()
    await expect(panel.getByText('508 kcal').first()).toBeVisible()
    await expect(panel.getByText('40.7 g', { exact: true })).toBeVisible()
    await expect(panel.getByRole('img', { name: /Where the energy comes from: 33% protein, 49% carbs, 18% fat/ })).toBeVisible()
    await expect(panel.getByText(/Approximate values, not medical advice/)).toBeVisible()
    await expect(page.getByRole('link', { name: 'Start cooking' }).first()).toBeVisible()
  })

  test('shows the Gym section on Home, and an ordinary recipe still has no nutrition panel', async ({ page }) => {
    await page.goto('/')
    const section = page.getByRole('heading', { name: 'Fuel your training' }).locator('xpath=ancestor::section[1]')
    await expect(section.getByRole('link', { name: /See all/ })).toHaveAttribute('href', '/gym')
    await expect(section.locator('a[href^="/recipes/"]')).toHaveCount(4)
    await section.getByRole('link', { name: /See all/ }).click()
    await expect(page).toHaveURL('/gym')

    await page.goto('/recipes/dal-tadka')
    await expect(page.getByRole('heading', { level: 1, name: 'Dal Tadka' })).toBeVisible()
    await expect(page.locator('section[aria-labelledby="nutrition-heading"]')).toHaveCount(0)
    await expect(page.getByText('210 kcal')).toBeVisible()
  })

  test('Gym & Fitness is also an ordinary category on Explore', async ({ page }) => {
    await page.goto('/explore')
    await page.getByRole('button', { name: 'Gym & Fitness' }).click()
    await expect(page.getByText('13 recipes')).toBeVisible()
  })

  test('works in Hindi', async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem('swaadpath.locale', JSON.stringify('hi')))
    await page.goto('/gym')
    await expect(page.getByRole('heading', { level: 1, name: 'जिम और फिटनेस' })).toBeVisible()
    await expect(page.getByText(/ग्राम प्रोटीन/).first()).toBeVisible()
    // Category names come from the API in Hindi too.
    await expect(page.getByRole('group', { name: 'भोजन का प्रकार' }).getByRole('button', { name: 'वर्कआउट से पहले' })).toBeVisible()
  })

  for (const size of [
    { name: 'narrow phone', width: 320, height: 640 },
    { name: 'phone', width: 390, height: 844 },
    { name: 'tablet', width: 820, height: 1180 },
    { name: 'desktop', width: 1280, height: 800 },
  ]) {
    test(`has no horizontal overflow on a ${size.name}`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height })
      for (const url of ['/gym', '/gym?diet=vegan&sort=protein', '/recipes/chicken-tikka-salad-bowl', '/']) {
        await page.goto(url)
        await page.waitForLoadState('networkidle')
        expect(await overflowing(page), `${url} at ${size.width}px`).toBe(false)
      }
    })
  }

  test('has no automated accessibility violations (chromium)', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'axe results do not differ per engine')
    for (const url of ['/gym', '/gym?meal=post-workout&diet=non-vegetarian', '/recipes/chicken-tikka-salad-bowl', '/']) {
      await page.goto(url)
      await page.waitForLoadState('networkidle')
      const results = await new AxeBuilder({ page }).withTags(TAGS).analyze()
      expect(
        results.violations.map((v) => `${v.id}: ${v.help} — ${v.nodes.slice(0, 3).map((n) => n.html.slice(0, 140)).join(' | ')}`),
        url,
      ).toEqual([])
    }
  })
})
