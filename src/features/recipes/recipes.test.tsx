import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import i18n from '@/i18n'
import { installFakeApi } from '@/test/fakeApi'
import { ingredient, recipe, user } from '@/test/fixtures'
import { renderApp } from '@/test/renderApp'

const dal = recipe('dal-tadka', 'Dal Tadka', { isFeatured: true })
const paneer = recipe('paneer-masala', 'Paneer Masala', { difficulty: 'MEDIUM', cuisine: 'punjabi', category: { slug: 'street-food', name: 'Street Food' } })
const category = { slug: 'curries', name: 'Curries', description: null, parentSlug: null, sortOrder: 0, image: null, recipeCount: 1 }
const streetFood = { ...category, slug: 'street-food', name: 'Street Food', sortOrder: 1 }

describe('Explore (M4 API)', () => {
  it('lists published recipes from the API, with diet, time and difficulty, and no ratings', async () => {
    installFakeApi({ recipes: [dal, paneer], categories: [category, streetFood] })
    renderApp('/explore')
    expect(await screen.findByRole('heading', { name: 'Dal Tadka' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Paneer Masala' })).toBeInTheDocument()
    expect(screen.getByText('2 recipes')).toBeInTheDocument()
    expect(screen.getAllByText('30 min').length).toBeGreaterThan(0)
    // Ratings, cook counts and tags are not part of the MVP.
    expect(screen.queryByText(/rating|top rated|★/i)).not.toBeInTheDocument()
    expect(document.querySelector('svg.lucide-star')).toBeNull()
  })

  it('requests the API with the right query: language, page size, sort', async () => {
    const api = installFakeApi({ recipes: [dal], categories: [category] })
    renderApp('/explore')
    await screen.findByRole('heading', { name: 'Dal Tadka' })
    const call = api.callsTo('GET', '/api/v1/recipes')[0]
    expect(call?.query.get('lang')).toBe('en')
    expect(call?.query.get('pageSize')).toBe('12')
    expect(call?.query.get('sort')).toBe('popular')
    expect(call?.credentials).toBe('include')
  })

  it('searches by name (debounced) and shows an empty state with a way back', async () => {
    const api = installFakeApi({ recipes: [dal, paneer], categories: [category] })
    renderApp('/explore')
    await screen.findByRole('heading', { name: 'Dal Tadka' })
    const search = screen.getByRole('searchbox', { name: 'Search' })
    await userEvent.type(search, 'paneer')
    await waitFor(() => expect(api.callsTo('GET', '/api/v1/recipes').some((c) => c.query.get('q') === 'paneer')).toBe(true))
    expect(await screen.findByText('1 recipe')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Dal Tadka' })).not.toBeInTheDocument()

    await userEvent.clear(search)
    await userEvent.type(search, 'zzz')
    expect(await screen.findByText('No recipes match')).toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('button', { name: 'Clear all' })[0] as HTMLElement)
    expect(await screen.findByRole('heading', { name: 'Dal Tadka' })).toBeInTheDocument()
  })

  it('does not send a one-letter search (the API needs two)', async () => {
    const api = installFakeApi({ recipes: [dal], categories: [category] })
    renderApp('/explore?q=d')
    await screen.findByRole('heading', { name: 'Dal Tadka' })
    expect(api.callsTo('GET', '/api/v1/recipes').every((c) => !c.query.has('q'))).toBe(true)
  })

  it('filters by category chips (from /categories) and ignores invalid values in the URL', async () => {
    const api = installFakeApi({ recipes: [dal, paneer], categories: [category, streetFood] })
    renderApp('/explore?diet=carnivore&sort=rating&category=Bad_Slug')
    await screen.findByRole('heading', { name: 'Dal Tadka' })
    const first = api.callsTo('GET', '/api/v1/recipes')[0]
    expect(first?.query.has('diet')).toBe(false)
    expect(first?.query.has('category')).toBe(false)
    expect(first?.query.get('sort')).toBe('popular')

    await userEvent.click(screen.getByRole('button', { name: 'Street Food' }))
    await waitFor(() => expect(api.callsTo('GET', '/api/v1/recipes').some((c) => c.query.get('category') === 'street-food')).toBe(true))
    expect(await screen.findByText('1 recipe')).toBeInTheDocument()
  })

  it('pages through results with "Show more"', async () => {
    const many = Array.from({ length: 14 }, (_, i) => recipe(`recipe-${i + 1}`, `Recipe ${String(i + 1).padStart(2, '0')}`))
    const api = installFakeApi({ recipes: many, categories: [category] })
    renderApp('/explore')
    await screen.findByRole('heading', { name: 'Recipe 01' })
    expect(screen.getAllByRole('heading', { name: /^Recipe \d{2}$/ })).toHaveLength(12)
    await userEvent.click(screen.getByRole('button', { name: 'Show more' }))
    expect(await screen.findByRole('heading', { name: 'Recipe 14' })).toBeInTheDocument()
    expect(api.callsTo('GET', '/api/v1/recipes').map((c) => c.query.get('page'))).toContain('2')
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument()
  })

  it('shows an error state with retry when the API fails', async () => {
    const api = installFakeApi({ recipes: [dal], categories: [category] })
    api.failNext('/api/v1/recipes', 500)
    api.failNext('/api/v1/recipes', 500)
    api.failNext('/api/v1/recipes', 500)
    renderApp('/explore')
    expect(await screen.findByText('Something went wrong', {}, { timeout: 8000 })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Dal Tadka' })).toBeInTheDocument()
  }, 15_000)
})

describe('Recipe detail', () => {
  const salt = ingredient('Salt', { quantity: 1, unit: 'TSP', scalingMode: 'ADJUST_TO_TASTE' })
  const detail = recipe('dal-tadka', 'Dal Tadka', {
    ingredients: [
      ingredient('Toor dal', { quantity: 1, unit: 'CUP', scalingMode: 'LINEAR' }),
      salt,
      ingredient('Bay leaf', { quantity: 1, unit: 'PIECE', scalingMode: 'FIXED' }),
      ingredient('Green chilli', { quantity: 2, quantityMax: 3, unit: 'PIECE', scalingMode: 'LINEAR' }),
      ingredient('Ghee', { quantity: null, unit: 'AS_REQUIRED', scalingMode: 'FIXED' }),
    ],
    scaling: { minServings: 1, maxServings: 20, maxBatchServings: 8, notes: 'Use a bigger pot.' },
  })

  const amountOf = (name: string) => {
    const row = screen.getByText(name).closest('li')
    return within(row as HTMLElement)
  }

  it('shows the recipe from the API: facts, ingredients in order, steps, equipment', async () => {
    installFakeApi({ recipes: [detail] })
    renderApp('/recipes/dal-tadka')
    expect(await screen.findByRole('heading', { level: 1, name: 'Dal Tadka' })).toBeInTheDocument()
    expect(screen.getByText('Dal Tadka description.')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem').map((li) => li.textContent).join(' ')).toContain('Toor dal')
    expect(screen.getByText('Boil the dal')).toBeInTheDocument()
    expect(screen.getByText('Pressure cooker')).toBeInTheDocument()
    expect(screen.getByText('By SwaadPath Kitchen')).toBeInTheDocument()
    expect(screen.queryByText(/rating/i)).not.toBeInTheDocument()
  })

  it('scales ingredients from 1 to 20 servings by scaling mode, without touching the base amounts', async () => {
    installFakeApi({ recipes: [detail] })
    renderApp('/recipes/dal-tadka')
    await screen.findByRole('heading', { level: 1, name: 'Dal Tadka' })
    const more = screen.getByRole('button', { name: 'More servings' })
    const fewer = screen.getByRole('button', { name: 'Fewer servings' })

    // Base: 4 servings.
    expect(screen.getByText('4 servings')).toBeInTheDocument()
    expect(amountOf('Toor dal').getByText('1 cup')).toBeInTheDocument()
    expect(screen.queryByText(/Cooking times and cookware are for 4 servings/)).not.toBeInTheDocument()

    // 8 servings: LINEAR doubles, ADJUST_TO_TASTE keeps the amount and adds a hint, FIXED and textual amounts do not change.
    for (let i = 0; i < 4; i += 1) await userEvent.click(more)
    expect(screen.getByText('8 servings')).toBeInTheDocument()
    expect(amountOf('Toor dal').getByText('2 cups')).toBeInTheDocument()
    expect(amountOf('Salt').getByText('1 tsp')).toBeInTheDocument()
    expect(amountOf('Salt').getByText('Start with this amount and adjust to taste.')).toBeInTheDocument()
    expect(amountOf('Bay leaf').getByText('1')).toBeInTheDocument()
    expect(amountOf('Green chilli').getByText('4–6')).toBeInTheDocument()
    expect(amountOf('Ghee').getByText('as required')).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent('Cooking times and cookware are for 4 servings')

    // Past the batch limit (8): the batch notice with the recipe's own advice.
    await userEvent.click(more)
    expect(screen.getByText(/For 9 servings, cook in 2 batches\. Use a bigger pot\./)).toBeInTheDocument()

    // The selector runs from 1 to 20 and stops at both ends.
    for (let i = 0; i < 11; i += 1) await userEvent.click(more)
    expect(screen.getByText('20 servings')).toBeInTheDocument()
    expect(more).toBeDisabled()
    expect(amountOf('Toor dal').getByText('5 cups')).toBeInTheDocument()
    for (let i = 0; i < 19; i += 1) await userEvent.click(fewer)
    expect(screen.getByText('1 serving')).toBeInTheDocument()
    expect(fewer).toBeDisabled()
    expect(amountOf('Toor dal').getByText('¼ cup')).toBeInTheDocument()

    // Back at the base, nothing was altered.
    for (let i = 0; i < 3; i += 1) await userEvent.click(more)
    expect(amountOf('Toor dal').getByText('1 cup')).toBeInTheDocument()
  })

  it('shows the Kitchen Tested badge only when the API says it is valid, with the test details', async () => {
    installFakeApi({
      recipes: [
        recipe('tested', 'Tested Dal', { qualityStatus: 'KITCHEN_TESTED', quality: { status: 'KITCHEN_TESTED', kitchenTest: { testedOn: '2026-11-01', servingsTested: 4 } } }),
        recipe('plain', 'Plain Dal'),
      ],
    })
    renderApp('/recipes/tested')
    await screen.findByRole('heading', { level: 1, name: 'Tested Dal' })
    expect(screen.getAllByText('Kitchen tested').length).toBeGreaterThan(0)
    expect(screen.getByText(/Cooked by a person at 4 servings on/)).toBeInTheDocument()
  })

  it('does not show the badge for an unreviewed recipe', async () => {
    installFakeApi({ recipes: [recipe('plain', 'Plain Dal')] })
    renderApp('/recipes/plain')
    await screen.findByRole('heading', { level: 1, name: 'Plain Dal' })
    expect(screen.queryByText('Kitchen tested')).not.toBeInTheDocument()
  })

  it('shows source, licence, contributor credit, AI provenance and photo credit', async () => {
    installFakeApi({
      recipes: [
        recipe('shared', 'Meera’s Dosa', {
          sourceType: 'COMMUNITY',
          author: { name: 'Meera K.' },
          source: {
            type: 'COMMUNITY',
            name: 'SwaadPath community',
            url: 'https://example.org/dosa',
            originalAuthor: 'Meera K.',
            license: { code: 'CC_BY_4_0', name: 'Creative Commons Attribution 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
            attribution: 'Dosa by Meera K., CC BY 4.0',
            aiAssisted: true,
          },
          image: { url: 'https://images.unsplash.com/photo-x?w=1200', alt: 'Dosa', credit: { name: 'A. Photographer', url: 'https://unsplash.com/@aphotographer' } },
          images: [{ url: 'https://images.unsplash.com/photo-x?w=1200', alt: 'Dosa', credit: { name: 'A. Photographer', url: 'https://unsplash.com/@aphotographer' } }],
        }),
      ],
    })
    renderApp('/recipes/shared')
    await screen.findByRole('heading', { level: 1, name: 'Meera’s Dosa' })
    expect(screen.getByText('By Meera K.')).toBeInTheDocument()
    expect(screen.getByText('Shared by Meera K..')).toBeInTheDocument()
    expect(screen.getByText('Dosa by Meera K., CC BY 4.0')).toBeInTheDocument()
    expect(screen.getByText(/Licence: Creative Commons Attribution 4.0/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View source' })).toHaveAttribute('href', 'https://example.org/dosa')
    expect(screen.getByText('Drafted with the help of AI.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Photo: A. Photographer' })).toHaveAttribute('href', 'https://unsplash.com/@aphotographer')
  })

  it('shows "not found" for an unknown or unpublished slug', async () => {
    installFakeApi({ recipes: [detail] })
    renderApp('/recipes/no-such-recipe')
    expect(await screen.findByText('Recipe not found')).toBeInTheDocument()
  })

  it('refetches in Hindi when the language changes, and renders what the API sends', async () => {
    const api = installFakeApi({ recipes: [detail] })
    renderApp('/recipes/dal-tadka')
    await screen.findByRole('heading', { level: 1, name: 'Dal Tadka' })
    expect(api.callsTo('GET', '/api/v1/recipes/dal-tadka')[0]?.query.get('lang')).toBe('en')
    await act(async () => {
      await i18n.changeLanguage('hi')
    })
    try {
      await waitFor(() => expect(api.callsTo('GET', '/api/v1/recipes/dal-tadka').some((c) => c.query.get('lang') === 'hi')).toBe(true))
      expect(await screen.findByText('विधि', { selector: 'h2' }, { timeout: 3000 })).toBeInTheDocument() // UI strings switch too
    } finally {
      await act(async () => {
        await i18n.changeLanguage('en')
      })
    }
  })
})

describe('Home', () => {
  it('shows real sections: categories, featured and quick recipes, no mock data', async () => {
    installFakeApi({ recipes: [dal, paneer], categories: [category, streetFood] })
    renderApp('/')
    expect(await screen.findByText('Featured this week')).toBeInTheDocument()
    expect((await screen.findAllByText('Dal Tadka')).length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: /Curries/ })).toHaveAttribute('href', '/explore?category=curries')
    expect(screen.queryByText(/Meera Iyer|Arjun|rating/i)).not.toBeInTheDocument()
  })

  it('shows the user\'s name and a resume card for an in-progress recipe', async () => {
    installFakeApi({ user, recipes: [dal], categories: [category], sessions: { 'dal-tadka': { step: 2 } } })
    renderApp('/')
    expect(await screen.findByText('Continue cooking')).toBeInTheDocument()
    expect(screen.getByText('Step 2 of 3')).toBeInTheDocument()
    expect(screen.getByText(/Asha/)).toBeInTheDocument()
  })
})
