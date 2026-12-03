import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import i18n from '@/i18n'
import { installFakeApi } from '@/test/fakeApi'
import { recipe } from '@/test/fixtures'
import { renderApp } from '@/test/renderApp'
import type { Category, RecipeNutrition } from '@/types/domain'

const nutrition = (proteinG: number, calories: number, highProtein = true): RecipeNutrition => ({
  perServing: { calories, proteinG, carbsG: 55.2, fatG: 9.1, weightG: 290 },
  per100g: { calories: 175, proteinG: 14.2, carbsG: 19, fatG: 3.1 },
  macroSplit: { proteinPercent: 33, carbsPercent: 49, fatPercent: 18 },
  highProtein,
})

const cat = (slug: string, name: string, parentSlug: string | null, recipeCount: number, sortOrder = 0): Category => ({ slug, name, description: null, parentSlug, sortOrder, image: null, recipeCount })
const categories = [
  cat('curries', 'Dal & Curries', null, 1),
  cat('gym-fitness', 'Gym & Fitness', null, 4, 7),
  cat('pre-workout', 'Pre-Workout', 'gym-fitness', 1),
  cat('post-workout', 'Post-Workout', 'gym-fitness', 2),
  cat('high-protein-meals', 'High-Protein Meals', 'gym-fitness', 1),
]

const dal = recipe('dal-tadka', 'Dal Tadka') // an ordinary recipe: no nutrition estimate
const oats = recipe('peanut-butter-oats', 'Peanut Butter Oats', { category: { slug: 'pre-workout', name: 'Pre-Workout' }, dietaryType: 'VEGAN', nutrition: nutrition(13.8, 394, false) })
const chicken = recipe('grilled-chicken-plate', 'Grilled Chicken Plate', { category: { slug: 'post-workout', name: 'Post-Workout' }, dietaryType: 'NON_VEGETARIAN', nutrition: nutrition(40.7, 508) })
const tofu = recipe('tofu-bhurji', 'Tofu Bhurji', { category: { slug: 'post-workout', name: 'Post-Workout' }, dietaryType: 'VEGAN', nutrition: nutrition(27.1, 290) })
const chickpea = recipe('chickpea-bowl', 'Chickpea Bowl', { category: { slug: 'high-protein-meals', name: 'High-Protein Meals' }, dietaryType: 'VEGAN', nutrition: null }) // no estimate yet
const gymRecipes = [oats, chicken, tofu, chickpea]

const headings = () => screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)

describe('Gym & Fitness page', () => {
  it('lists only gym recipes, with protein and calories for one serving on each card', async () => {
    installFakeApi({ recipes: [dal, ...gymRecipes], categories })
    renderApp('/gym')
    expect(await screen.findByRole('heading', { level: 1, name: 'Gym & Fitness' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Grilled Chicken Plate' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Dal Tadka' })).not.toBeInTheDocument() // not a gym recipe
    expect(screen.getByText('4 recipes')).toBeInTheDocument()
    expect(screen.getByText('40.7 g protein')).toBeInTheDocument()
    expect(screen.getByText('13.8 g protein')).toBeInTheDocument()
    expect(screen.getByText('508 kcal')).toBeInTheDocument()
    expect(screen.getByText(/Approximate values, not medical advice/)).toBeInTheDocument()
  })

  it('never shows a made-up number for a recipe without an estimate', async () => {
    installFakeApi({ recipes: gymRecipes, categories })
    renderApp('/gym')
    const card = (await screen.findByRole('heading', { name: 'Chickpea Bowl' })).closest('a') as HTMLElement
    expect(within(card).queryByText(/protein/)).toBeNull()
    expect(within(card).queryByText(/kcal/)).toBeNull()
  })

  it('offers the meal types from the catalogue and asks the API for the chosen one', async () => {
    const api = installFakeApi({ recipes: gymRecipes, categories })
    renderApp('/gym')
    await screen.findByRole('heading', { name: 'Tofu Bhurji' })
    const meals = screen.getByRole('group', { name: 'Meal type' })
    expect(within(meals).getAllByRole('button').map((b) => b.textContent)).toEqual(['All', 'Pre-Workout', 'Post-Workout', 'High-Protein Meals'])
    expect(api.callsTo('GET', '/api/v1/recipes')[0]?.query.get('category')).toBe('gym-fitness')

    await userEvent.click(within(meals).getByRole('button', { name: 'Post-Workout' }))
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Peanut Butter Oats' })).toBeNull())
    expect(headings()).toEqual(['Grilled Chicken Plate', 'Tofu Bhurji'])
    expect(api.callsTo('GET', '/api/v1/recipes').some((c) => c.query.get('category') === 'post-workout')).toBe(true)
    expect(within(meals).getByRole('button', { name: 'Post-Workout' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('filters by diet (vegan and non-veg) through the API', async () => {
    const api = installFakeApi({ recipes: gymRecipes, categories })
    renderApp('/gym')
    await screen.findByRole('heading', { name: 'Grilled Chicken Plate' })
    const diets = screen.getByRole('group', { name: 'Diet' })

    await userEvent.click(within(diets).getByRole('button', { name: 'Vegan' }))
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Grilled Chicken Plate' })).toBeNull())
    expect(headings().sort()).toEqual(['Chickpea Bowl', 'Peanut Butter Oats', 'Tofu Bhurji'])
    expect(api.callsTo('GET', '/api/v1/recipes').some((c) => c.query.get('diet') === 'vegan')).toBe(true)

    await userEvent.click(within(diets).getByRole('button', { name: 'Non-veg' }))
    expect(await screen.findByRole('heading', { name: 'Grilled Chicken Plate' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Tofu Bhurji' })).toBeNull())
    expect(api.callsTo('GET', '/api/v1/recipes').some((c) => c.query.get('diet') === 'non-vegetarian')).toBe(true)
  })

  it('sorts by protein, keeps recipes without an estimate last, and can return to the recommended order', async () => {
    installFakeApi({ recipes: gymRecipes, categories })
    renderApp('/gym')
    await screen.findByRole('heading', { name: 'Tofu Bhurji' })
    const before = headings()
    const sort = screen.getByRole('group', { name: 'Sort' })

    await userEvent.click(within(sort).getByRole('button', { name: 'Most protein' }))
    expect(headings()).toEqual(['Grilled Chicken Plate', 'Tofu Bhurji', 'Peanut Butter Oats', 'Chickpea Bowl'])
    await userEvent.click(within(sort).getByRole('button', { name: 'Fewest calories' }))
    expect(headings()).toEqual(['Tofu Bhurji', 'Peanut Butter Oats', 'Grilled Chicken Plate', 'Chickpea Bowl'])
    await userEvent.click(within(sort).getByRole('button', { name: 'Recommended' }))
    expect(headings()).toEqual(before)
  })

  it('keeps its filters in the URL, so a shared link opens the same view, and ignores a hand-edited bad value', async () => {
    installFakeApi({ recipes: gymRecipes, categories })
    const view = renderApp('/gym?meal=post-workout&diet=vegan&sort=protein')
    expect(await screen.findByRole('heading', { name: 'Tofu Bhurji' })).toBeInTheDocument()
    expect(headings()).toEqual(['Tofu Bhurji'])
    expect(view.location()).toBe('/gym?meal=post-workout&diet=vegan&sort=protein')
    view.unmount()

    installFakeApi({ recipes: gymRecipes, categories })
    renderApp('/gym?diet=junk&sort=banana&meal=BAD%20SLUG')
    expect(await screen.findByRole('heading', { name: 'Grilled Chicken Plate' })).toBeInTheDocument()
    expect(headings()).toHaveLength(4)
  })

  it('explains an empty result and offers a way back', async () => {
    installFakeApi({ recipes: gymRecipes, categories })
    renderApp('/gym?meal=pre-workout&diet=non-vegetarian')
    expect(await screen.findByRole('heading', { name: 'No gym recipes here yet' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Clear all' }))
    expect(await screen.findByRole('heading', { name: 'Grilled Chicken Plate' })).toBeInTheDocument()
  })

  it('shows the empty state, not a broken page, when the catalogue has no gym recipes at all', async () => {
    installFakeApi({ recipes: [dal], categories: [categories[0] as Category] })
    renderApp('/gym')
    expect(await screen.findByRole('heading', { name: 'No gym recipes here yet' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Clear all' })).toBeNull() // nothing to clear
  })

  it('shows an error with a retry when the API fails', async () => {
    const api = installFakeApi({ recipes: gymRecipes, categories })
    for (let i = 0; i < 3; i += 1) api.failNext('/api/v1/recipes', 500) // the client retries server errors twice
    renderApp('/gym')
    expect(await screen.findByRole('button', { name: 'Try again' }, { timeout: 8000 })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Grilled Chicken Plate' })).toBeInTheDocument()
  }, 15_000)

  it('opens a recipe from its card', async () => {
    installFakeApi({ recipes: gymRecipes, categories })
    const view = renderApp('/gym')
    await userEvent.click(await screen.findByRole('heading', { name: 'Grilled Chicken Plate' }))
    await waitFor(() => expect(view.location()).toBe('/recipes/grilled-chicken-plate'))
  })

  it('speaks Hindi when the language is Hindi', async () => {
    installFakeApi({ recipes: gymRecipes, categories })
    renderApp('/gym')
    await screen.findByRole('heading', { name: 'Grilled Chicken Plate' })
    await act(async () => {
      await i18n.changeLanguage('hi')
    })
    try {
      expect(await screen.findByRole('heading', { level: 1, name: 'जिम और फिटनेस' }, { timeout: 3000 })).toBeInTheDocument()
      expect(await screen.findByText('40.7 ग्राम प्रोटीन')).toBeInTheDocument()
      expect(screen.getByRole('group', { name: 'भोजन का प्रकार' })).toBeInTheDocument()
    } finally {
      await act(async () => {
        await i18n.changeLanguage('en')
      })
    }
  })
})

describe('Nutrition on the recipe page', () => {
  it('shows calories, protein, carbs and fat per serving, the energy split, per-100 g values and the estimate disclaimer', async () => {
    installFakeApi({ recipes: [chicken] })
    renderApp('/recipes/grilled-chicken-plate')
    const panel = (await screen.findByRole('heading', { name: /Nutrition/ })).closest('section') as HTMLElement
    expect(within(panel).getByText('508 kcal')).toBeInTheDocument()
    expect(within(panel).getByText('40.7 g')).toBeInTheDocument() // protein per serving
    expect(within(panel).getByText('55.2 g')).toBeInTheDocument()
    expect(within(panel).getByText('9.1 g')).toBeInTheDocument()
    expect(within(panel).getByText('High protein')).toBeInTheDocument()
    expect(within(panel).getByRole('img', { name: 'Where the energy comes from: 33% protein, 49% carbs, 18% fat' })).toBeInTheDocument()
    expect(within(panel).getByText(/Per 100 g:/).parentElement?.textContent).toContain('Protein 14.2 g')
    expect(within(panel).getByText(/About 290 g of food/)).toBeInTheDocument()
    expect(within(panel).getByText(/Approximate values, not medical advice/)).toBeInTheDocument()
  })

  it('does not call a recipe "high protein" when it is not', async () => {
    installFakeApi({ recipes: [oats] })
    renderApp('/recipes/peanut-butter-oats')
    await screen.findByRole('heading', { name: /Nutrition/ })
    expect(screen.queryByText('High protein')).toBeNull()
  })

  it('leaves recipes without an estimate looking exactly as before: no nutrition section at all', async () => {
    installFakeApi({ recipes: [dal] })
    renderApp('/recipes/dal-tadka')
    await screen.findByRole('heading', { level: 1, name: 'Dal Tadka' })
    expect(screen.queryByRole('heading', { name: /Nutrition/ })).toBeNull()
    expect(screen.getByText('210 kcal')).toBeInTheDocument() // the editor-entered calories still show in the facts row
  })

  it('does not change when the number of servings changes: the estimate is per serving', async () => {
    installFakeApi({ recipes: [chicken] })
    renderApp('/recipes/grilled-chicken-plate')
    const panel = (await screen.findByRole('heading', { name: /Nutrition/ })).closest('section') as HTMLElement
    const before = panel.textContent
    await userEvent.click(screen.getByRole('button', { name: 'More servings' }))
    expect(panel.textContent).toBe(before)
  })
})

describe('Home and Explore', () => {
  it('adds a "Fuel your training" section with gym recipes and a link to the Gym page when gym recipes exist', async () => {
    installFakeApi({ recipes: [dal, ...gymRecipes], categories })
    renderApp('/')
    const heading = await screen.findByRole('heading', { name: 'Fuel your training' })
    const section = heading.closest('section') as HTMLElement
    expect(within(section).getByRole('link', { name: /See all/ })).toHaveAttribute('href', '/gym')
    expect(await within(section).findByRole('heading', { name: 'Grilled Chicken Plate' })).toBeInTheDocument()
    expect(within(section).queryByRole('heading', { name: 'Dal Tadka' })).toBeNull()
    expect(within(section).getByText('40.7 g protein')).toBeInTheDocument()
  })

  it('shows nothing extra on Home when there are no gym recipes (a catalogue without them looks as before)', async () => {
    installFakeApi({ recipes: [dal], categories: [categories[0] as Category] })
    renderApp('/')
    await screen.findAllByText('Popular with beginners')
    await screen.findAllByRole('heading', { name: 'Dal Tadka' })
    expect(screen.queryByRole('heading', { name: 'Fuel your training' })).toBeNull()
    expect(screen.queryByRole('link', { name: /Gym/ })).toBeNull()
  })

  it('does not add protein lines to the ordinary Explore cards', async () => {
    installFakeApi({ recipes: [dal, ...gymRecipes], categories })
    renderApp('/explore')
    await screen.findByRole('heading', { name: 'Grilled Chicken Plate' })
    expect(screen.queryByText(/g protein/)).toBeNull()
    // The gym category is still a normal category chip on Explore.
    expect(screen.getByRole('button', { name: 'Gym & Fitness' })).toBeInTheDocument()
  })
})
