import { focusManager } from '@tanstack/react-query'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { installFakeApi } from '@/test/fakeApi'
import { recipe, session as sessionOf, user } from '@/test/fixtures'
import { renderApp } from '@/test/renderApp'

const dal = recipe('dal-tadka', 'Dal Tadka')
const paneer = recipe('paneer-masala', 'Paneer Masala')
const upma = recipe('vegetable-upma', 'Vegetable Upma')
const category = { slug: 'curries', name: 'Curries', description: null, parentSlug: null, sortOrder: 0, image: null, recipeCount: 3 }

const privateCalls = (api: ReturnType<typeof installFakeApi>) => api.calls.filter((c) => c.path.startsWith('/api/v1/me/'))

describe('guests', () => {
  it('can browse, but Favorites, My Cooking and cooking mode send them to sign in (and back)', async () => {
    const api = installFakeApi({ recipes: [dal], categories: [category] })
    for (const [path, next] of [
      ['/favorites', '/favorites'],
      ['/my-cooking', '/my-cooking'],
      ['/recipes/dal-tadka/cook', '/recipes/dal-tadka/cook'],
    ] as const) {
      const view = renderApp(path)
      await waitFor(() => expect(view.location()).toBe(`/login?next=${encodeURIComponent(next)}`))
      expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
      view.unmount()
    }
    // No private endpoint was ever called, so nothing private could be shown.
    expect(privateCalls(api)).toEqual([])
  })

  it('are sent to sign in when they tap a heart, without any failing request', async () => {
    const api = installFakeApi({ recipes: [dal], categories: [category] })
    const view = renderApp('/explore')
    await screen.findByRole('heading', { name: 'Dal Tadka' })
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(view.location()).toBe('/login?next=%2Fexplore'))
    expect(privateCalls(api)).toEqual([])
  })

  it('still see the Profile page, with a sign-in prompt', async () => {
    installFakeApi({ recipes: [dal] })
    renderApp('/profile')
    expect(await screen.findByText('Cook with your own profile')).toBeInTheDocument()
  })
})

describe('signed-in users while the session is still loading', () => {
  it('are not treated as guests: tapping a heart before /auth/me answers neither redirects to sign-in nor sends a request, and works once the session is known', async () => {
    // Regression (M10 Part A): a signed-in user who tapped Save in the first moments after a page load was sent to /login,
    // because "session still loading" looked like "guest". Found as an intermittent Firefox e2e failure under load.
    const api = installFakeApi({ user, recipes: [dal], categories: [category] })
    const release = api.holdSession()
    const view = renderApp('/explore')
    await screen.findByRole('heading', { name: 'Dal Tadka' })
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(view.location()).toBe('/explore')
    expect(api.callsTo('PUT', /favorites/)).toHaveLength(0)
    await act(async () => release())
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled())
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(api.callsTo('PUT', '/api/v1/me/favorites/dal-tadka')).toHaveLength(1))
    expect(view.location()).toBe('/explore')
  })
})

describe('favorites', () => {
  it('shows an empty state with a way to browse', async () => {
    installFakeApi({ user, recipes: [dal] })
    renderApp('/favorites')
    expect(await screen.findByText('No favorites yet')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse recipes' })).toHaveAttribute('href', '/explore')
  })

  it('lists saved recipes from the API and removes one with the heart', async () => {
    const api = installFakeApi({ user, recipes: [dal, paneer], favorites: ['dal-tadka', 'paneer-masala'] })
    renderApp('/favorites')
    expect(await screen.findByRole('heading', { name: 'Dal Tadka' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Paneer Masala' })).toBeInTheDocument()
    const card = screen.getByRole('heading', { name: 'Dal Tadka' }).closest('a') as HTMLElement
    await userEvent.click(await within(card).findByRole('button', { name: 'Saved' }))

    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Dal Tadka' })).not.toBeInTheDocument())
    expect(api.callsTo('DELETE', '/api/v1/me/favorites/dal-tadka')).toHaveLength(1)
    expect(screen.getByRole('heading', { name: 'Paneer Masala' })).toBeInTheDocument()
    expect(await screen.findByText('Removed from favorites')).toBeInTheDocument()
  })

  it('shows the last removal as the empty state', async () => {
    installFakeApi({ user, recipes: [dal], favorites: ['dal-tadka'] })
    renderApp('/favorites')
    await userEvent.click(await screen.findByRole('button', { name: 'Saved' }))
    expect(await screen.findByText('No favorites yet')).toBeInTheDocument()
  })

  it('saves a recipe from a card instantly, with one request, and the heart reflects it everywhere', async () => {
    const api = installFakeApi({ user, recipes: [dal], categories: [category] })
    renderApp('/explore')
    await screen.findByRole('heading', { name: 'Dal Tadka' })
    const heart = screen.getByRole('button', { name: 'Save' })
    expect(heart).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(heart)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Saved' })).toHaveAttribute('aria-pressed', 'true'))
    await waitFor(() => expect(api.callsTo('PUT', '/api/v1/me/favorites/dal-tadka')).toHaveLength(1))
    expect(api.favorites).toEqual(['dal-tadka'])
  })

  it('rolls the heart back when saving fails', async () => {
    const api = installFakeApi({ user, recipes: [dal], categories: [category] })
    renderApp('/explore')
    await screen.findByRole('heading', { name: 'Dal Tadka' })
    api.failNext('/api/v1/me/favorites/dal-tadka', 500)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(api.callsTo('PUT', '/api/v1/me/favorites/dal-tadka')).toHaveLength(1))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('aria-pressed', 'false'))
    expect(api.favorites).toEqual([])
  })

  it('shows a saved recipe as saved on its detail page, and unsaving works there too', async () => {
    const api = installFakeApi({ user, recipes: [dal], favorites: ['dal-tadka'] })
    renderApp('/recipes/dal-tadka')
    await screen.findByRole('heading', { level: 1, name: 'Dal Tadka' })
    const hearts = await screen.findAllByRole('button', { name: 'Saved' })
    await userEvent.click(hearts[0] as HTMLElement)
    await waitFor(() => expect(api.callsTo('DELETE', '/api/v1/me/favorites/dal-tadka')).toHaveLength(1))
    expect(api.favorites).toEqual([])
  })
})

describe('My Cooking', () => {
  it('shows an empty state before anything is started', async () => {
    installFakeApi({ user, recipes: [dal] })
    renderApp('/my-cooking')
    expect(await screen.findByText('Your cooking journey starts here')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Find a recipe' })).toHaveAttribute('href', '/explore')
  })

  it('shows in-progress recipes (with their step) and completed ones, and lets the user resume or cook again', async () => {
    installFakeApi({
      user,
      recipes: [dal, paneer, upma],
      sessions: { 'dal-tadka': { step: 2 }, 'paneer-masala': { status: 'COMPLETED', times: 2, step: 3, completedAt: '2026-11-09T10:00:00.000Z' } },
    })
    renderApp('/my-cooking')
    const inProgress = await screen.findByText('Step 2 of 3')
    expect(inProgress.closest('a')).toHaveAttribute('href', '/recipes/dal-tadka/cook')
    expect(screen.getByRole('heading', { name: 'In progress' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Cooked recently' })).toBeInTheDocument()
    expect(screen.getByText('Paneer Masala')).toBeInTheDocument()
    expect(screen.getByText(/Cooked 9 Nov/)).toBeInTheDocument()
    expect(screen.getByText(/Cooked 2 times/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Cook again' })).toHaveAttribute('href', '/recipes/paneer-masala/cook')
    expect(screen.queryByText('Vegetable Upma')).not.toBeInTheDocument() // never started
  })

  it('shows an error state with retry', async () => {
    const api = installFakeApi({ user, recipes: [dal] })
    // Both lists fail on every attempt (one try plus two retries each).
    for (let i = 0; i < 6; i += 1) api.failNext('/api/v1/me/cooking', 500)
    renderApp('/my-cooking')
    expect(await screen.findByText('Something went wrong', {}, { timeout: 8000 })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Your cooking journey starts here')).toBeInTheDocument()
  }, 15_000)

  it('the recipe page offers Resume at the saved step, and Start otherwise', async () => {
    installFakeApi({ user, recipes: [dal, paneer], sessions: { 'dal-tadka': { step: 3, servings: 6 } } })
    const resumed = renderApp('/recipes/dal-tadka')
    await screen.findByRole('heading', { level: 1, name: 'Dal Tadka' })
    expect((await screen.findAllByRole('link', { name: 'Resume at step 3' }))[0]).toHaveAttribute('href', '/recipes/dal-tadka/cook')
    // The servings chosen while cooking are remembered.
    expect(await screen.findByText('6 servings')).toBeInTheDocument()
    resumed.unmount()

    renderApp('/recipes/paneer-masala')
    await screen.findByRole('heading', { level: 1, name: 'Paneer Masala' })
    expect((await screen.findAllByRole('link', { name: 'Start cooking' }))[0]).toBeInTheDocument()
  })
})

describe('cooking mode', () => {
  it('starts at step 1 for a new recipe, saves each step, and finishes', async () => {
    const api = installFakeApi({ user, recipes: [dal] })
    renderApp('/recipes/dal-tadka/cook')
    expect(await screen.findByRole('heading', { level: 1, name: 'Boil the dal' })).toBeInTheDocument()
    expect(screen.getAllByText('Step 1 of 3').length).toBeGreaterThan(0)
    expect(api.callsTo('POST', '/api/v1/me/cooking/dal-tadka/start')).toHaveLength(1)

    await userEvent.click(screen.getByRole('button', { name: 'Next step' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Make the tadka' })).toBeInTheDocument()
    expect(screen.getByText('About 5 min')).toBeInTheDocument()
    await waitFor(() => expect(api.callsTo('PATCH', '/api/v1/me/cooking/dal-tadka').map((c) => c.body)).toEqual([{ currentStep: 2 }]))

    await userEvent.click(screen.getByRole('button', { name: 'Previous' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Boil the dal' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()

    await userEvent.click(screen.getByRole('button', { name: 'Next step' }))
    await userEvent.click(screen.getByRole('button', { name: 'Next step' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Serve hot' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }))
    expect(await screen.findByText('Beautifully done!')).toBeInTheDocument()
    expect(screen.getByText(/You cooked Dal Tadka/)).toBeInTheDocument()
    expect(api.callsTo('POST', '/api/v1/me/cooking/dal-tadka/complete')).toHaveLength(1)
    expect(api.sessions.get('dal-tadka')).toMatchObject({ status: 'COMPLETED', times: 1 })
    expect(screen.getByRole('link', { name: 'Back to recipe' })).toHaveAttribute('href', '/recipes/dal-tadka')
  })

  it('resumes exactly where the user left off, with their servings', async () => {
    const api = installFakeApi({ user, recipes: [dal], sessions: { 'dal-tadka': { step: 2, servings: 6 } } })
    renderApp('/recipes/dal-tadka/cook')
    expect(await screen.findByRole('heading', { level: 1, name: 'Make the tadka' })).toBeInTheDocument()
    expect(screen.getAllByText('Step 2 of 3').length).toBeGreaterThan(0)
    expect(screen.getByText('Step quantities are for 4 servings.')).toBeInTheDocument()
    expect(api.sessions.get('dal-tadka')?.step).toBe(2) // resuming did not reset anything
  })

  it('persists the chosen servings (and stores the recipe\'s own count as "no choice")', async () => {
    const api = installFakeApi({ user, recipes: [dal] })
    renderApp('/recipes/dal-tadka/cook')
    await screen.findByRole('heading', { level: 1, name: 'Boil the dal' })
    await userEvent.click(screen.getByRole('button', { name: 'Ingredients' }))
    await userEvent.click(screen.getByRole('button', { name: 'More servings' }))
    expect(screen.getByText('5 servings')).toBeInTheDocument()
    await waitFor(() => expect(api.sessions.get('dal-tadka')?.servings).toBe(5))
    await userEvent.click(screen.getByRole('button', { name: 'Fewer servings' }))
    await waitFor(() => expect(api.sessions.get('dal-tadka')?.servings).toBeNull())
    expect(api.callsTo('PATCH', '/api/v1/me/cooking/dal-tadka').map((c) => c.body)).toEqual([{ servings: 5 }, { servings: null }])
  })

  it('restarts a finished recipe at step 1 when it is cooked again', async () => {
    const api = installFakeApi({ user, recipes: [dal], sessions: { 'dal-tadka': { status: 'COMPLETED', times: 1, step: 3, completedAt: '2026-11-09T10:00:00.000Z' } } })
    renderApp('/recipes/dal-tadka/cook')
    expect(await screen.findByRole('heading', { level: 1, name: 'Boil the dal' })).toBeInTheDocument()
    expect(api.sessions.get('dal-tadka')).toMatchObject({ status: 'IN_PROGRESS', step: 1, times: 1 })
  })

  it('tells the user when progress cannot be saved, without losing their place', async () => {
    const api = installFakeApi({ user, recipes: [dal] })
    renderApp('/recipes/dal-tadka/cook')
    await screen.findByRole('heading', { level: 1, name: 'Boil the dal' })
    api.failNext('/api/v1/me/cooking/dal-tadka', 500)
    await userEvent.click(screen.getByRole('button', { name: 'Next step' }))
    expect(await screen.findByText('Your progress couldn’t be saved. Check your connection.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Make the tadka' })).toBeInTheDocument()
  })

  it('shows an error when the recipe cannot be started', async () => {
    const api = installFakeApi({ user, recipes: [dal] })
    api.failNext('/api/v1/me/cooking/dal-tadka/start', 500)
    renderApp('/recipes/dal-tadka/cook')
    expect(await screen.findByText('We couldn’t start this recipe. Please try again.')).toBeInTheDocument()
  })

  it('shows "not found" for a recipe that is not public', async () => {
    installFakeApi({ user, recipes: [dal] })
    renderApp('/recipes/archived-one/cook')
    expect(await screen.findByText('Recipe not found')).toBeInTheDocument()
  })
})

describe('signing out and expired sessions', () => {
  it('signing out clears private data and protected pages send the user to sign in again', async () => {
    const api = installFakeApi({ user, recipes: [dal], favorites: ['dal-tadka'], sessions: { 'dal-tadka': { step: 2 } } })
    const view = renderApp('/favorites')
    expect(await screen.findByRole('heading', { name: 'Dal Tadka' })).toBeInTheDocument()
    expect(view.client.getQueryCache().findAll({ queryKey: ['me'] }).length).toBeGreaterThan(0)

    await act(async () => {
      await view.router.navigate('/profile')
    })
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }))
    await waitFor(() => expect(api.callsTo('POST', '/api/v1/auth/logout')).toHaveLength(1))
    await waitFor(() => expect(view.client.getQueryCache().findAll({ queryKey: ['me'] })).toHaveLength(0))
    expect(view.client.getQueryData(['session'])).toBeNull()

    await act(async () => {
      await view.router.navigate('/favorites')
    })
    await waitFor(() => expect(view.location()).toBe('/login?next=%2Ffavorites'))
    expect(screen.queryByRole('heading', { name: 'Dal Tadka' })).not.toBeInTheDocument()
  })

  it('a 401 on private data (expired or revoked session) drops the user instead of showing stale data', async () => {
    const api = installFakeApi({ user, recipes: [dal], favorites: ['dal-tadka'] })
    const view = renderApp('/explore')
    await screen.findByRole('heading', { name: 'Dal Tadka' })
    await screen.findByRole('button', { name: 'Saved' })
    // The session ends on the server; the next private request is refused.
    api.user = null
    await userEvent.click(screen.getByRole('button', { name: 'Saved' }))
    await waitFor(() => expect(view.client.getQueryData(['session'])).toBeNull())
    expect(await screen.findByRole('link', { name: 'Sign in' })).toBeInTheDocument()
    expect(view.client.getQueryCache().findAll({ queryKey: ['me'] })).toHaveLength(0)
  })

  it('notices a sign-out in another tab when the window regains focus', async () => {
    const api = installFakeApi({ user, recipes: [dal], favorites: ['dal-tadka'] })
    const view = renderApp('/favorites')
    expect(await screen.findByRole('heading', { name: 'Dal Tadka' })).toBeInTheDocument()
    api.user = null // signed out elsewhere
    await act(async () => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
    })
    await waitFor(() => expect(view.location()).toBe('/login?next=%2Ffavorites'))
  })

  it('keeps no token or personal data in browser storage', async () => {
    installFakeApi({ user, recipes: [dal], favorites: ['dal-tadka'], sessions: { 'dal-tadka': { step: 2 } } })
    renderApp('/favorites')
    await screen.findByRole('heading', { name: 'Dal Tadka' })
    const stored = JSON.stringify({ ...window.localStorage }) + JSON.stringify({ ...window.sessionStorage })
    expect(stored).not.toMatch(/token|session|asha|@example\.com|password/i)
  })
})

describe('data shown to the user matches the session', () => {
  it('uses the session object for the continue-cooking card', () => {
    // The fixture helper mirrors the API's CookingSession shape (documents the contract used throughout).
    const s = sessionOf(dal, { currentStep: 2 })
    expect(Object.keys(s).sort()).toEqual(['completedAt', 'currentStep', 'lastActivityAt', 'recipe', 'servings', 'startedAt', 'status', 'timesCompleted', 'totalSteps'])
  })
})
