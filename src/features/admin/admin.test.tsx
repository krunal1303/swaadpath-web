import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { installFakeApi, type FakeApi } from '@/test/fakeApi'
import type { FakeAdmin } from '@/test/fakeAdmin'
import { adminIngredient, adminRecipe, adminUser, adminUserRow, category, contribution, editorUser, draftContent, user } from '@/test/fixtures'
import { renderApp } from '@/test/renderApp'
import { emptyStats } from '@/test/fakeAdmin'
import type { AuditEntry, User } from '@/types/domain'

const salt = adminIngredient({ id: 'ing-salt', slug: 'salt', defaultUnit: 'TSP', defaultScalingMode: 'ADJUST_TO_TASTE', translations: { en: { name: 'Salt', description: null }, hi: null } })

const setup = (who: User | null = adminUser, admin: Partial<FakeAdmin> = {}, extra: Parameters<typeof installFakeApi>[0] = {}) =>
  installFakeApi({ user: who, ...extra, admin: { categories: [category()], ingredients: [adminIngredient(), salt], ...admin } })

const adminCalls = (api: FakeApi) => api.calls.filter((c) => c.path.startsWith('/api/v1/admin/'))
const posts = (api: FakeApi, pattern: RegExp, method = 'POST') => api.callsTo(method, pattern)
const dialogOf = async (name: string | RegExp) => screen.findByRole('dialog', { name })

// ───────────────────────────── access and navigation ─────────────────────────────

describe('admin access', () => {
  it('sends guests to sign in, and never asks the server for admin data', async () => {
    const api = setup(null)
    for (const path of ['/admin', '/admin/recipes', '/admin/recipes/recipe-1', '/admin/users', '/admin/audit', '/admin/contributions']) {
      const view = renderApp(path)
      await waitFor(() => expect(view.location()).toBe(`/login?next=${encodeURIComponent(path)}`))
      view.unmount()
    }
    expect(adminCalls(api)).toEqual([])
  })

  it('keeps ordinary users out of every admin screen without any admin request', async () => {
    const api = setup(user)
    for (const path of ['/admin', '/admin/recipes', '/admin/recipes/new', '/admin/categories', '/admin/ingredients', '/admin/translations', '/admin/users', '/admin/audit', '/admin/contributions']) {
      const view = renderApp(path)
      expect(await screen.findByRole('heading', { name: 'This page is for editors' }), path).toBeInTheDocument()
      view.unmount()
    }
    expect(adminCalls(api)).toEqual([])
  })

  it('shows each role only the navigation it can use', async () => {
    setup(editorUser)
    const editorView = renderApp('/admin')
    const nav = await screen.findByRole('navigation', { name: 'Admin' })
    for (const name of ['Dashboard', 'Recipes', 'Categories', 'Ingredients', 'Translations', 'Contributions', 'Audit history']) expect(within(nav).getByRole('link', { name })).toBeInTheDocument()
    expect(within(nav).queryByRole('link', { name: 'Users' })).toBeNull()
    editorView.unmount()

    setup(adminUser)
    renderApp('/admin')
    const adminNav = await screen.findByRole('navigation', { name: 'Admin' })
    expect(within(adminNav).getByRole('link', { name: 'Users' })).toBeInTheDocument()
  })

  it('does not rely on hidden links: an editor who opens the Users address gets no access and no user data', async () => {
    const api = setup(editorUser, { users: [adminUserRow()] })
    renderApp('/admin/users')
    expect(await screen.findByRole('heading', { name: 'This page is for editors' })).toBeInTheDocument()
    expect(api.callsTo('GET', '/api/v1/admin/users')).toHaveLength(0)
    expect(screen.queryByText('asha@example.com')).toBeNull()
  })

  it('shows what the server says when a forced request is refused', async () => {
    const api = setup(adminUser, { recipes: [adminRecipe({ draft: 'VERIFIED' })] })
    renderApp('/admin/recipes/recipe-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Publish' }))
    const dialog = await dialogOf('Publish this version?')
    api.failNext('/api/v1/admin/recipes/recipe-1/publish', 403, 'FORBIDDEN')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Publish' }))
    expect(await within(dialog).findByText('You don’t have permission to do that.')).toBeInTheDocument()
  })

  it('still opens the old review addresses, now inside the admin area', async () => {
    setup(editorUser, {}, { contributions: { enabled: true, items: [] } })
    const view = renderApp('/review/contributions')
    await waitFor(() => expect(view.location()).toBe('/admin/contributions'))
    expect(await screen.findByRole('heading', { name: 'Nothing here' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Admin' })).toBeInTheDocument()
  })
})

// ───────────────────────────── dashboard ─────────────────────────────

describe('dashboard', () => {
  const stats = () => ({
    ...emptyStats(),
    recipes: { published: 17, archived: 1, neverPublished: 4, featured: 2, drafts: 3, awaitingReview: 2, awaitingPublication: 1, rejected: 1 },
    contributions: { awaitingReview: 5, changesRequested: 2 },
    users: { total: 40, active: 38, deactivated: 2, editors: 3, admins: 1 },
  })

  it('shows real counts with links to the screens that handle them, and invents nothing', async () => {
    setup(adminUser, { stats: stats() })
    renderApp('/admin')
    await screen.findByText('Recipes awaiting review')
    const tile = (label: string) => screen.getByText(label).closest('a') as HTMLElement
    expect(within(tile('Recipes awaiting review')).getByText('2')).toBeInTheDocument()
    expect(tile('Recipes awaiting review')).toHaveAttribute('href', '/admin/recipes?state=in_review')
    expect(within(tile('Recipes awaiting publication')).getByText('1')).toBeInTheDocument()
    expect(tile('Contributions awaiting review')).toHaveAttribute('href', '/admin/contributions')
    expect(within(tile('Published')).getByText('17')).toBeInTheDocument()
    expect(within(tile('Registered users')).getByText('40')).toBeInTheDocument()
    expect(within(tile('Deactivated')).getByText('2')).toBeInTheDocument()
    expect(tile('Registered users')).toHaveAttribute('href', '/admin/users')
    expect(screen.getByText(/2 contributions are waiting for the contributor/)).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/rating|revenue|engagement|cooked|visitors/i)
  })

  it('hides the people numbers from editors', async () => {
    setup(editorUser, { stats: stats() })
    renderApp('/admin')
    await screen.findByText('Recipes awaiting review')
    expect(screen.queryByText('Registered users')).toBeNull()
    expect(screen.queryByText('People')).toBeNull()
  })

  it('has loading and error states', async () => {
    const api = setup(adminUser, { stats: stats() })
    api.failNext('/api/v1/admin/dashboard', 500)
    const view = renderApp('/admin')
    expect(await screen.findByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Recipes awaiting review')).toBeInTheDocument()
    view.unmount()
  })
})

// ───────────────────────────── recipe list ─────────────────────────────

describe('recipe list', () => {
  const recipes = () => [
    adminRecipe({ id: 'r1', slug: 'dal-tadka', name: 'Dal Tadka' }),
    adminRecipe({ id: 'r2', slug: 'paneer-masala', name: 'Paneer Masala', live: false, draft: 'DRAFT' }),
    adminRecipe({ id: 'r3', slug: 'grandma-dal', name: 'Grandma Dal', live: false, draft: 'IN_REVIEW', contributor: { id: 'user-1', name: 'Asha Verma' } }),
    adminRecipe({ id: 'r4', slug: 'old-sabzi', name: 'Old Sabzi', status: 'ARCHIVED' }),
  ]

  it('lists recipes with their status, searches, filters and links to each recipe', async () => {
    const api = setup(editorUser, { recipes: recipes() })
    renderApp('/admin/recipes')
    expect(await screen.findByRole('link', { name: 'Dal Tadka' })).toHaveAttribute('href', '/admin/recipes/r1')
    expect(screen.getByRole('link', { name: 'Paneer Masala' })).toBeInTheDocument()
    const table = within(screen.getByRole('table'))
    expect(table.getAllByText('Community')).toHaveLength(1)
    expect(table.getByText('Archived')).toBeInTheDocument()
    expect(table.getByText('In review')).toBeInTheDocument()

    await userEvent.selectOptions(screen.getByLabelText('Status'), 'in_review')
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Dal Tadka' })).toBeNull())
    expect(screen.getByRole('link', { name: 'Grandma Dal' })).toBeInTheDocument()
    expect(api.callsTo('GET', '/api/v1/admin/recipes').some((c) => c.query.get('state') === 'in_review')).toBe(true)

    await userEvent.selectOptions(screen.getByLabelText('Status'), '')
    await userEvent.type(screen.getByLabelText('Search'), 'paneer')
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Dal Tadka' })).toBeNull())
    expect(screen.getByRole('link', { name: 'Paneer Masala' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'New recipe' })).toHaveAttribute('href', '/admin/recipes/new')
  })

  it('opens already filtered from a dashboard link, and has empty and error states', async () => {
    const api = setup(adminUser, { recipes: recipes() })
    const view = renderApp('/admin/recipes?state=archived')
    expect(await screen.findByRole('link', { name: 'Old Sabzi' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Dal Tadka' })).toBeNull()
    view.unmount()

    renderApp('/admin/recipes?state=rejected')
    expect(await screen.findByRole('heading', { name: 'No recipes match' })).toBeInTheDocument()
    api.failNext('/api/v1/admin/recipes', 500)
    renderApp('/admin/recipes')
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})

// ───────────────────────────── workflow ─────────────────────────────

describe('editorial workflow', () => {
  it('lets an editor submit a draft but gives no verify, publish or archive button', async () => {
    const api = setup(editorUser, { recipes: [adminRecipe({ live: false, draft: 'DRAFT' })] })
    renderApp('/admin/recipes/recipe-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Submit for review' }))
    expect(await screen.findByText('Submitted for review')).toBeInTheDocument()
    expect(posts(api, /\/submit$/)[0]?.body).toEqual({ revision: 1 })
    await waitFor(() => expect(screen.getAllByText('In review').length).toBeGreaterThan(0))
    for (const name of ['Verify', 'Publish', 'Archive', 'Return with notes', 'Delete', 'Feature']) expect(screen.queryByRole('button', { name })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Submit for review' })).toBeNull()
  })

  it('lets an administrator verify with a checklist, then publish', async () => {
    const api = setup(adminUser, { recipes: [adminRecipe({ draft: 'IN_REVIEW', draftName: 'Dal Tadka Deluxe' })] })
    renderApp('/admin/recipes/recipe-1')
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull()
    await userEvent.click(await screen.findByRole('button', { name: 'Verify' }))
    const dialog = await dialogOf('Verify this draft')
    await userEvent.click(within(dialog).getByRole('checkbox', { name: /Source reviewed/ }))
    await userEvent.click(within(dialog).getByRole('checkbox', { name: /Cooking meaning unchanged/ }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Verify draft' }))
    expect(await screen.findByText('Draft verified')).toBeInTheDocument()
    expect(posts(api, /\/verify$/)[0]?.body).toEqual({ revision: 1, checklist: { sourceReviewed: true, cookingMeaningUnchanged: true } })

    await userEvent.click(await screen.findByRole('button', { name: 'Publish' }))
    const confirm = await dialogOf('Publish this version?')
    await userEvent.click(within(confirm).getByRole('button', { name: 'Publish' }))
    expect(await screen.findByText('Recipe published')).toBeInTheDocument()
    expect(posts(api, /\/publish$/)).toHaveLength(1)
    await waitFor(() => expect(screen.getByText(/Version 2, published/)).toBeInTheDocument())
    expect(api.admin.recipes[0]?.published?.content.translations.en.name).toBe('Dal Tadka Deluxe')
    expect(api.admin.recipes[0]?.draft).toBeNull()
    expect(api.admin.audit.map((a) => a.action)).toEqual(expect.arrayContaining(['recipe.verify', 'recipe.publish']))
  })

  it('returns a draft with required notes, and the editor sees them', async () => {
    const api = setup(adminUser, { recipes: [adminRecipe({ draft: 'IN_REVIEW' })] })
    renderApp('/admin/recipes/recipe-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Return with notes' }))
    const dialog = await dialogOf('Return this draft with notes')
    const send = within(dialog).getByRole('button', { name: 'Return draft' })
    expect(send).toBeDisabled()
    await userEvent.type(within(dialog).getByLabelText('Notes for the editor'), 'Please recheck the quantities.')
    await userEvent.click(send)
    expect(await screen.findByRole('heading', { name: 'Returned with notes' })).toBeInTheDocument()
    expect(screen.getAllByText('Please recheck the quantities.').length).toBeGreaterThan(0)
    expect(posts(api, /\/reject$/)[0]?.body).toEqual({ revision: 1, notes: 'Please recheck the quantities.' })
    expect(screen.queryByRole('button', { name: 'Verify' })).toBeNull()
  })

  it('archives and restores a published recipe after confirmation', async () => {
    const api = setup(adminUser, { recipes: [adminRecipe()] })
    renderApp('/admin/recipes/recipe-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Archive' }))
    const dialog = await dialogOf('Archive this recipe?')
    expect(posts(api, /archive$/)).toHaveLength(0)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Archive' }))
    expect(await screen.findByText('Recipe archived')).toBeInTheDocument()
    expect((await screen.findAllByText('Archived')).length).toBeGreaterThan(0)
    await userEvent.click(await screen.findByRole('button', { name: 'Restore' }))
    expect(await screen.findByText('Recipe restored')).toBeInTheDocument()
    expect(api.admin.recipes[0]?.recipe.status).toBe('PUBLISHED')
  })

  it('offers Delete only for a recipe that was never published, behind a confirmation', async () => {
    const api = setup(adminUser, { recipes: [adminRecipe({ live: false, draft: 'DRAFT' }), adminRecipe({ id: 'recipe-2', slug: 'live-one' })] })
    const view = renderApp('/admin/recipes/recipe-2')
    await screen.findByRole('button', { name: 'Archive' })
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
    view.unmount()

    const second = renderApp('/admin/recipes/recipe-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = await dialogOf('Delete this recipe?')
    expect(within(dialog).getByText(/cannot be undone/)).toBeInTheDocument()
    expect(api.admin.recipes).toHaveLength(2)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete for good' }))
    await waitFor(() => expect(second.location()).toBe('/admin/recipes'))
    expect(api.admin.recipes.map((r) => r.recipe.id)).toEqual(['recipe-2'])
  })

  it('discards the draft of a published recipe and keeps the live version', async () => {
    const api = setup(editorUser, { recipes: [adminRecipe({ draft: 'DRAFT', draftName: 'Unwanted Rename' })] })
    renderApp('/admin/recipes/recipe-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Discard draft' }))
    await userEvent.click(within(await dialogOf('Discard this draft?')).getByRole('button', { name: 'Discard draft' }))
    expect(await screen.findByText('Draft discarded')).toBeInTheDocument()
    expect(api.admin.recipes[0]?.draft).toBeNull()
    expect(api.admin.recipes[0]?.published?.content.translations.en.name).toBe('Dal Tadka')
  })

  it('features a published recipe, for administrators only', async () => {
    const api = setup(adminUser, { recipes: [adminRecipe()] })
    const view = renderApp('/admin/recipes/recipe-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Feature' }))
    expect(await screen.findByText('Featured', { selector: '[role="status"] *, div *' })).toBeInTheDocument()
    expect(api.admin.recipes[0]?.recipe.isFeatured).toBe(true)
    view.unmount()
    setup(editorUser, { recipes: [adminRecipe()] })
    renderApp('/admin/recipes/recipe-1')
    await screen.findByRole('heading', { name: 'Workflow' })
    expect(screen.queryByRole('button', { name: /Feature/ })).toBeNull()
    expect(screen.getByText(/nothing to do on this recipe with your role/i)).toBeInTheDocument()
  })

  it('moves an accepted community recipe through the same pipeline and keeps the credit locked', async () => {
    const api = setup(editorUser, { recipes: [adminRecipe({ live: false, draft: 'DRAFT', contributor: { id: 'user-1', name: 'Asha Verma' } })] })
    renderApp('/admin/recipes/recipe-1')
    expect(await screen.findByText('Community recipe')).toBeInTheDocument()
    expect(screen.getByText(/Contributed by account/)).toBeInTheDocument()
    expect(screen.getByText('Grandma Sita')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open the contribution' })).toHaveAttribute('href', '/admin/contributions/contribution-1')
    expect(screen.getAllByText(/locked/).length).toBeGreaterThan(0)
    await userEvent.click(screen.getByRole('button', { name: 'Submit for review' }))
    await screen.findByText('Submitted for review')
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull()
    expect(api.admin.recipes[0]?.draft?.state).toBe('IN_REVIEW')
    expect(document.body.textContent).not.toContain('asha@example.com')
  })
})

// ───────────────────────────── editing ─────────────────────────────

describe('creating and editing recipes', () => {
  it('creates a recipe from the form with the strict content, including a picked ingredient', async () => {
    const api = setup(editorUser)
    const view = renderApp('/admin/recipes/new')
    await userEvent.type(await screen.findByLabelText('English name'), 'Test Poha')
    expect(screen.getByLabelText('Slug (web address)')).toHaveValue('test-poha')
    await userEvent.selectOptions(screen.getByLabelText('Category'), 'cat-1')
    await userEvent.type(screen.getByLabelText('Cuisine'), 'Maharashtrian')
    await userEvent.type(screen.getByLabelText('Preparation (min)'), '5')
    await userEvent.type(screen.getByLabelText('Cooking (min)'), '10')
    await userEvent.type(screen.getByLabelText('English description'), 'Flattened rice with spices.')
    await userEvent.type(screen.getByLabelText('Ingredient 1'), 'toor')
    await userEvent.click(await screen.findByRole('option', { name: /Toor dal/ }))
    await userEvent.type(screen.getByLabelText('Amount 1'), '1/2'.replace('1/2', '0.5'))
    await userEvent.type(screen.getByLabelText('English title 1'), 'Cook')
    await userEvent.type(screen.getByLabelText('English instruction 1'), 'Cook the poha.')
    await userEvent.click(screen.getByRole('button', { name: 'Create draft' }))

    await waitFor(() => expect(view.location()).toBe('/admin/recipes/recipe-1'))
    const [post] = posts(api, /\/admin\/recipes$/)
    const content = ((post?.body ?? {}) as { content: ReturnType<typeof draftContent> }).content
    expect(content).toMatchObject({
      slug: 'test-poha',
      categoryId: 'cat-1',
      cuisine: 'maharashtrian',
      preparationTime: 5,
      cookingTime: 10,
      servings: 4,
      aiAssisted: false,
      images: [],
      source: { type: 'ORIGINAL', license: 'OWN_WORK' },
      ingredients: [{ ingredientId: 'ing-dal', quantity: 0.5, unit: 'CUP', scalingMode: 'LINEAR' }],
      steps: [{ stepNumber: 1, translations: { en: { title: 'Cook', instruction: 'Cook the poha.' } } }],
    })
    expect(content.translations.hi).toBeUndefined()
    expect(Object.keys(post?.body as object)).toEqual(['content'])
    expect(await screen.findByText('Draft created')).toBeInTheDocument()
  })

  it('checks the form first and shows each problem beside its field, without sending anything', async () => {
    const api = setup(editorUser)
    renderApp('/admin/recipes/new')
    await userEvent.click(await screen.findByRole('button', { name: 'Create draft' }))
    expect(await screen.findByText(/things to fix before this can be saved/)).toBeInTheDocument()
    expect(screen.getByText('The English name is required')).toBeInTheDocument()
    expect(screen.getByText('Choose a category')).toBeInTheDocument()
    expect(screen.getByText('Add at least one ingredient')).toBeInTheDocument()
    expect(screen.getByText('Add at least one step')).toBeInTheDocument()
    expect(posts(api, /\/admin\/recipes$/)).toHaveLength(0)
  })

  it('shows the server’s field errors on the right field', async () => {
    const api = setup(editorUser, { recipes: [adminRecipe({ id: 'other', slug: 'taken-slug', live: false, draft: 'DRAFT' })] })
    renderApp('/admin/recipes/new')
    await userEvent.type(await screen.findByLabelText('English name'), 'Another Dal')
    await userEvent.clear(screen.getByLabelText('Slug (web address)'))
    await userEvent.type(screen.getByLabelText('Slug (web address)'), 'taken-slug')
    await userEvent.selectOptions(screen.getByLabelText('Category'), 'cat-1')
    await userEvent.type(screen.getByLabelText('Cuisine'), 'punjabi')
    await userEvent.type(screen.getByLabelText('Preparation (min)'), '5')
    await userEvent.type(screen.getByLabelText('Cooking (min)'), '5')
    await userEvent.type(screen.getByLabelText('English description'), 'x')
    await userEvent.type(screen.getByLabelText('Ingredient 1'), 'salt')
    await userEvent.click(await screen.findByRole('option', { name: /Salt/ }))
    await userEvent.type(screen.getByLabelText('Amount 1'), '1')
    await userEvent.type(screen.getByLabelText('English title 1'), 'Mix')
    await userEvent.type(screen.getByLabelText('English instruction 1'), 'Mix well.')
    await userEvent.click(screen.getByRole('button', { name: 'Create draft' }))
    expect(await screen.findByText('is already used by another recipe')).toBeInTheDocument()
    expect(api.admin.recipes).toHaveLength(1)
  })

  it('edits the live recipe by saving a draft, never the live version', async () => {
    const api = setup(editorUser, { recipes: [adminRecipe()] })
    renderApp('/admin/recipes/recipe-1?tab=edit')
    expect(await screen.findByText(/You are editing the live recipe/)).toBeInTheDocument()
    const name = screen.getByLabelText('English name')
    await userEvent.clear(name)
    await userEvent.type(name, 'Dal Tadka (new)')
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }))
    expect(await screen.findByText('Draft saved')).toBeInTheDocument()
    const [patch] = posts(api, /\/admin\/recipes\/recipe-1$/, 'PATCH')
    expect(((patch?.body ?? {}) as { revision?: number }).revision).toBeUndefined()
    expect(api.admin.recipes[0]?.draft?.content.translations.en.name).toBe('Dal Tadka (new)')
    expect(api.admin.recipes[0]?.published?.content.translations.en.name).toBe('Dal Tadka')
  })

  it('saves later edits with the draft revision and explains a clash', async () => {
    const api = setup(editorUser, { recipes: [adminRecipe({ draft: 'DRAFT' })] })
    renderApp('/admin/recipes/recipe-1?tab=edit')
    const description = await screen.findByLabelText('English description')
    await userEvent.type(description, ' More.')
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }))
    await screen.findByText('Draft saved')
    expect(posts(api, /\/admin\/recipes\/recipe-1$/, 'PATCH')[0]?.body).toMatchObject({ revision: 1 })

    // Someone else saved in the meantime.
    const draft = api.admin.recipes[0]?.draft
    if (draft) draft.revision = 7
    await userEvent.type(await screen.findByLabelText('English description'), ' Again.')
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }))
    expect(await screen.findByText('The draft was changed by someone else; reload and try again')).toBeInTheDocument()
  })

  it('locks a draft that is in review', async () => {
    setup(editorUser, { recipes: [adminRecipe({ draft: 'IN_REVIEW' })] })
    renderApp('/admin/recipes/recipe-1?tab=edit')
    expect(await screen.findByText(/This draft is in review and cannot be edited/)).toBeInTheDocument()
    expect(screen.getByLabelText('English name')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeDisabled()
  })

  it('lets an editor change a recipe’s text but not the locked source of a community recipe', async () => {
    setup(editorUser, { recipes: [adminRecipe({ live: false, draft: 'DRAFT', contributor: { id: 'user-1', name: 'Asha Verma' } })] })
    renderApp('/admin/recipes/recipe-1?tab=edit')
    expect(await screen.findByText(/source and credit are locked/)).toBeInTheDocument()
    expect(screen.getByLabelText('Original author / public credit')).toBeDisabled()
    expect(screen.getByLabelText('Source type')).toBeDisabled()
    expect(screen.getByLabelText('English name')).toBeEnabled()
  })

  it('asks an administrator for a reason before changing a locked credit, and sends it', async () => {
    const api = setup(adminUser, { recipes: [adminRecipe({ live: false, draft: 'DRAFT', contributor: { id: 'user-1', name: 'Asha Verma' } })] })
    renderApp('/admin/recipes/recipe-1?tab=edit')
    const credit = await screen.findByLabelText('Original author / public credit')
    expect(credit).toBeEnabled()
    await userEvent.clear(credit)
    await userEvent.type(credit, 'Sita D.')
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }))
    const dialog = await dialogOf('Change the source or credit?')
    expect(posts(api, /recipe-1$/, 'PATCH')).toHaveLength(0)
    const save = within(dialog).getByRole('button', { name: 'Save with this reason' })
    expect(save).toBeDisabled()
    await userEvent.type(within(dialog).getByLabelText('Reason for the change'), 'Contributor asked to be credited as Sita D.')
    await userEvent.click(save)
    await screen.findByText('Draft saved')
    expect(posts(api, /recipe-1$/, 'PATCH')[0]?.body).toMatchObject({ attributionChangeReason: 'Contributor asked to be credited as Sita D.' })
    expect(api.admin.audit.some((a) => a.action === 'recipe.attribution_change')).toBe(true)
  })

  it('keeps the ingredient picker searchable, with a clear message when nothing matches', async () => {
    setup(editorUser)
    renderApp('/admin/recipes/new')
    const box = await screen.findByLabelText('Ingredient 1')
    await userEvent.type(box, 'sal')
    expect(await screen.findByRole('option', { name: /Salt/ })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: /Toor dal/ })).toBeNull()
    await userEvent.clear(box)
    await userEvent.type(box, 'zzz')
    expect(await screen.findByText(/No ingredient matches “zzz”/)).toBeInTheDocument()
  })

  it('shows the Hindi text as its own optional block and does not copy English into it', async () => {
    setup(editorUser, { recipes: [adminRecipe({ draft: 'DRAFT' })] })
    renderApp('/admin/recipes/recipe-1?tab=edit')
    expect(await screen.findByLabelText('Hindi name')).toHaveValue('दाल तड़का')
    expect(screen.getByText(/Hindi is never filled in from English/)).toBeInTheDocument()
    expect(screen.getByText(/Images are not edited here/)).toBeInTheDocument()
  })
})

// ───────────────────────────── review aids: changes, versions, kitchen tests ─────────────────────────────

describe('changes, versions and kitchen tests', () => {
  it('shows what a draft changes, and whether it touches the cooking', async () => {
    const wording = adminRecipe({ draft: 'IN_REVIEW', draftName: 'Dal Tadka Deluxe' })
    setup(adminUser, { recipes: [wording] })
    const view = renderApp('/admin/recipes/recipe-1?tab=changes')
    expect(await screen.findByText(/compared with live version 1: 1 change/)).toBeInTheDocument()
    const table = within(screen.getByRole('table'))
    expect(table.getByText('translations.en.name')).toBeInTheDocument()
    expect(table.getByText('Dal Tadka Deluxe')).toBeInTheDocument()
    expect(screen.getByText(/Wording only/)).toBeInTheDocument()
    view.unmount()

    const cooking = adminRecipe({ draft: 'DRAFT' })
    if (cooking.draft) cooking.draft.content = draftContent({ ingredients: [{ ingredientId: 'ing-dal', quantity: 2, unit: 'CUP', scalingMode: 'LINEAR' }] })
    setup(adminUser, { recipes: [cooking] })
    renderApp('/admin/recipes/recipe-1?tab=changes')
    expect(await screen.findByText('ingredients.0.quantity')).toBeInTheDocument()
    expect(screen.getByText(/changes how the dish is cooked/)).toBeInTheDocument()
    expect(screen.getByText('cooking')).toBeInTheDocument()
  })

  it('has empty states for a recipe with no open draft', async () => {
    setup(adminUser, { recipes: [adminRecipe()] })
    renderApp('/admin/recipes/recipe-1?tab=changes')
    expect(await screen.findByRole('heading', { name: 'No open draft' })).toBeInTheDocument()
  })

  it('lists versions with the live one marked', async () => {
    setup(adminUser, { recipes: [adminRecipe({ draft: 'DRAFT', draftName: 'Next' })] })
    renderApp('/admin/recipes/recipe-1?tab=versions')
    const live = await screen.findByRole('row', { name: /1.*live/s })
    expect(within(live).getByText('live')).toBeInTheDocument()
    const rows = screen.getAllByRole('row')
    expect(rows.length).toBe(3)
    await userEvent.click(screen.getByRole('button', { name: 'View version 2' }))
    const dialog = await dialogOf('Version 2')
    expect(await within(dialog).findByText('Next')).toBeInTheDocument()
  })

  it('lets an administrator record a kitchen test and shows the badge change, but not an editor', async () => {
    const api = setup(adminUser, { recipes: [adminRecipe({ quality: 'SOURCE_REVIEWED' })] })
    const view = renderApp('/admin/recipes/recipe-1?tab=tests')
    expect(await screen.findByRole('heading', { name: 'Record a kitchen test' })).toBeInTheDocument()
    const record = screen.getByRole('button', { name: 'Record test' })
    expect(record).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Who cooked it'), 'Asha (my kitchen)')
    await userEvent.type(screen.getByLabelText('Notes (what was cooked, how it turned out)'), 'Cooked at 4 servings; it worked well.')
    expect(record).toBeEnabled()
    await userEvent.click(record)
    expect(await screen.findByText('Kitchen test recorded')).toBeInTheDocument()
    expect(posts(api, /kitchen-tests$/)[0]?.body).toMatchObject({ outcome: 'PASSED', servingsTested: 4, testerName: 'Asha (my kitchen)' })
    expect(await screen.findByText('behind the badge')).toBeInTheDocument()
    expect(document.querySelector('[data-quality="KITCHEN_TESTED"]')).not.toBeNull()
    view.unmount()

    setup(editorUser, { recipes: [adminRecipe({ quality: 'SOURCE_REVIEWED' })], tests: {} })
    renderApp('/admin/recipes/recipe-1?tab=tests')
    expect(await screen.findByRole('heading', { name: 'No kitchen tests yet' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Record a kitchen test' })).toBeNull()
  })

  it('explains when a recipe cannot earn the badge yet', async () => {
    const api = setup(adminUser, { recipes: [adminRecipe({ quality: 'UNREVIEWED' })] })
    renderApp('/admin/recipes/recipe-1?tab=tests')
    await userEvent.type(await screen.findByLabelText('Who cooked it'), 'Asha')
    await userEvent.type(screen.getByLabelText('Notes (what was cooked, how it turned out)'), 'It worked.')
    await userEvent.click(screen.getByRole('button', { name: 'Record test' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('The quality status cannot be raised')
    expect(api.admin.tests['recipe-1']).toBeUndefined()
  })
})

// ───────────────────────────── categories and ingredients ─────────────────────────────

describe('categories', () => {
  it('lists, creates with both languages, and shows the server’s duplicate message', async () => {
    const api = setup(editorUser, { categories: [category({ recipeCount: 3 })] })
    renderApp('/admin/categories')
    expect(await screen.findByText('Curries')).toBeInTheDocument()
    expect(screen.getByText('No Hindi name yet')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'New category' }))
    const dialog = await dialogOf('New category')
    await userEvent.type(within(dialog).getByLabelText('English name'), 'Soups')
    expect(within(dialog).getByLabelText('Slug')).toHaveValue('soups')
    await userEvent.type(within(dialog).getByLabelText('Hindi name'), 'सूप')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save category' }))
    expect(await screen.findByText('Category created')).toBeInTheDocument()
    expect(posts(api, /categories$/)[0]?.body).toMatchObject({ slug: 'soups', translations: { en: { name: 'Soups' }, hi: { name: 'सूप' } } })
    expect(await screen.findByText('सूप')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'New category' }))
    const again = await dialogOf('New category')
    await userEvent.type(within(again).getByLabelText('English name'), 'Soups again')
    await userEvent.clear(within(again).getByLabelText('Slug'))
    await userEvent.type(within(again).getByLabelText('Slug'), 'soups')
    await userEvent.click(within(again).getByRole('button', { name: 'Save category' }))
    expect(await within(again).findByText('A category with this slug already exists')).toBeInTheDocument()
  })

  it('removes a Hindi name, and refuses to deactivate a category that recipes use', async () => {
    const api = setup(editorUser, { categories: [category({ recipeCount: 3, translations: { en: { name: 'Curries', description: null }, hi: { name: 'करी', description: null } } })] })
    renderApp('/admin/categories')
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Curries' }))
    const dialog = await dialogOf('Edit category')
    await userEvent.clear(within(dialog).getByLabelText('Hindi name'))
    await userEvent.click(within(dialog).getByRole('checkbox', { name: /Active/ }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save category' }))
    expect(await within(dialog).findByText(/used by recipes\. Move or archive them before deactivating/)).toBeInTheDocument()
    expect(api.admin.categories[0]?.isActive).toBe(true)
    await userEvent.click(within(dialog).getByRole('checkbox', { name: /Active/ }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save category' }))
    await screen.findByText('Category saved')
    expect(posts(api, /categories\/cat-1$/, 'PATCH').at(-1)?.body).toMatchObject({ translations: { hi: null } })
    expect(api.admin.categories[0]?.translations.hi).toBeNull()
  })

  it('asks before deleting, and tells the admin when a category is still in use', async () => {
    const api = setup(adminUser, { categories: [category({ recipeCount: 3 }), category({ id: 'cat-2', slug: 'breads', translations: { en: { name: 'Breads', description: null }, hi: null } })] })
    renderApp('/admin/categories')
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Curries' }))
    const dialog = await dialogOf(/Delete “Curries”/)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete category' }))
    expect(await within(dialog).findByText('This category is used by recipes and cannot be deleted')).toBeInTheDocument()
    expect(api.admin.categories).toHaveLength(2)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    await userEvent.click(screen.getByRole('button', { name: 'Delete Breads' }))
    await userEvent.click(within(await dialogOf(/Delete “Breads”/)).getByRole('button', { name: 'Delete category' }))
    expect(await screen.findByText('Category deleted')).toBeInTheDocument()
    expect(api.admin.categories.map((c) => c.slug)).toEqual(['curries'])
  })

  it('gives editors no delete button', async () => {
    setup(editorUser, { categories: [category()] })
    renderApp('/admin/categories')
    await screen.findByRole('button', { name: 'Edit Curries' })
    expect(screen.queryByRole('button', { name: /Delete/ })).toBeNull()
  })

  it('has empty and error states', async () => {
    const api = setup(adminUser, { categories: [] })
    const view = renderApp('/admin/categories')
    expect(await screen.findByRole('heading', { name: 'No categories yet' })).toBeInTheDocument()
    view.unmount()
    api.failNext('/api/v1/admin/categories', 500)
    renderApp('/admin/categories')
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})

describe('ingredients', () => {
  it('searches and creates, and does not accept a duplicate that differs only by case or spacing', async () => {
    const api = setup(editorUser)
    renderApp('/admin/ingredients')
    expect(await screen.findByText('Toor dal')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Search'), 'salt')
    await waitFor(() => expect(screen.queryByText('Toor dal')).toBeNull())
    expect(screen.getByText('Salt')).toBeInTheDocument()
    await userEvent.clear(screen.getByLabelText('Search'))

    await userEvent.click(screen.getByRole('button', { name: 'New ingredient' }))
    const dialog = await dialogOf('New ingredient')
    await userEvent.type(within(dialog).getByLabelText('English name'), '  toor   DAL ')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save ingredient' }))
    expect(await within(dialog).findByText(/already exists/)).toBeInTheDocument()
    expect(api.admin.ingredients).toHaveLength(2)

    await userEvent.clear(within(dialog).getByLabelText('English name'))
    await userEvent.type(within(dialog).getByLabelText('English name'), 'Cumin')
    await userEvent.selectOptions(within(dialog).getByLabelText('Category'), 'SPICE')
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Mustard' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save ingredient' }))
    expect(await screen.findByText('Ingredient created')).toBeInTheDocument()
    expect(posts(api, /ingredients$/).at(-1)?.body).toMatchObject({ slug: 'cumin', category: 'SPICE', allergens: ['MUSTARD'], translations: { en: { name: 'Cumin' } } })
  })

  describe('nutrition per 100 g', () => {
    const fill = async (dialog: HTMLElement, values: Record<string, string>) => {
      for (const [label, value] of Object.entries(values)) {
        const field = within(dialog).getByLabelText(label)
        await userEvent.clear(field)
        if (value !== '') await userEvent.type(field, value)
      }
    }
    const chicken = { caloriesPer100g: 120, proteinPer100g: 22.5, carbsPer100g: 0, fatPer100g: 2.6, gramsPerMl: null, gramsPerUnit: { PIECE: 150 } }

    it('creates an ingredient with its nutrition values and weights', async () => {
      const api = setup(editorUser)
      renderApp('/admin/ingredients')
      await screen.findByText('Toor dal')
      await userEvent.click(screen.getByRole('button', { name: 'New ingredient' }))
      const dialog = await dialogOf('New ingredient')
      await userEvent.type(within(dialog).getByLabelText('English name'), 'Chicken breast')
      await fill(dialog, { 'Calories (kcal)': '120', 'Protein (g)': '22.5', 'Carbs (g)': '0', 'Fat (g)': '2.6', 'One piece (g)': '150' })
      await userEvent.click(within(dialog).getByRole('button', { name: 'Save ingredient' }))
      expect(await screen.findByText('Ingredient created')).toBeInTheDocument()
      expect(posts(api, /ingredients$/).at(-1)?.body).toMatchObject({ slug: 'chicken-breast', nutrition: chicken })
      expect(await within(screen.getByRole('table')).findByText('Has data')).toBeInTheDocument()
    })

    it('sends no nutrition at all when the fields are left empty', async () => {
      const api = setup(editorUser)
      renderApp('/admin/ingredients')
      await screen.findByText('Toor dal')
      await userEvent.click(screen.getByRole('button', { name: 'New ingredient' }))
      const dialog = await dialogOf('New ingredient')
      await userEvent.type(within(dialog).getByLabelText('English name'), 'Plain thing')
      await userEvent.click(within(dialog).getByRole('button', { name: 'Save ingredient' }))
      await screen.findByText('Ingredient created')
      expect(posts(api, /ingredients$/).at(-1)?.body).not.toHaveProperty('nutrition')
    })

    it('stops an incomplete or impossible entry before it is sent, and says why', async () => {
      const api = setup(editorUser)
      renderApp('/admin/ingredients')
      await screen.findByText('Toor dal')
      await userEvent.click(screen.getByRole('button', { name: 'New ingredient' }))
      const dialog = await dialogOf('New ingredient')
      await userEvent.type(within(dialog).getByLabelText('English name'), 'Half entered')
      const save = within(dialog).getByRole('button', { name: 'Save ingredient' })
      expect(save).toBeEnabled()

      await fill(dialog, { 'Calories (kcal)': '120' })
      expect(within(dialog).getByRole('alert')).toHaveTextContent('Enter all four values')
      expect(save).toBeDisabled()

      await fill(dialog, { 'Protein (g)': '70', 'Carbs (g)': '40', 'Fat (g)': '2' })
      expect(within(dialog).getByRole('alert')).toHaveTextContent('cannot exceed 100 g')
      expect(save).toBeDisabled()

      await fill(dialog, { 'Calories (kcal)': '', 'Protein (g)': '', 'Carbs (g)': '', 'Fat (g)': '', 'One clove (g)': '3' })
      expect(within(dialog).getByRole('alert')).toHaveTextContent('before adding weights')
      expect(save).toBeDisabled()

      await fill(dialog, { 'One clove (g)': '' })
      expect(within(dialog).queryByRole('alert')).toBeNull()
      expect(save).toBeEnabled()
      expect(posts(api, /ingredients$/)).toHaveLength(0)
    })

    it('shows the stored values when editing; changing one replaces them all (weights kept), emptying them all clears them', async () => {
      const api = setup(editorUser, { ingredients: [adminIngredient({ nutrition: { ...chicken } })] })
      renderApp('/admin/ingredients')
      expect(await within(await screen.findByRole('table')).findByText('Has data')).toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: 'Edit Toor dal' }))
      const dialog = await dialogOf('Edit ingredient')
      expect(within(dialog).getByLabelText('Calories (kcal)')).toHaveValue(120)
      expect(within(dialog).getByLabelText('Protein (g)')).toHaveValue(22.5)
      expect(within(dialog).getByLabelText('One piece (g)')).toHaveValue(150)

      await fill(dialog, { 'Protein (g)': '25' })
      await userEvent.click(within(dialog).getByRole('button', { name: 'Save ingredient' }))
      await screen.findByText('Ingredient saved')
      expect(posts(api, /ingredients\/ing-dal$/, 'PATCH').at(-1)?.body).toMatchObject({ nutrition: { ...chicken, proteinPer100g: 25 } })

      await userEvent.click(screen.getByRole('button', { name: 'Edit Toor dal' }))
      const again = await dialogOf('Edit ingredient')
      await fill(again, { 'Calories (kcal)': '', 'Protein (g)': '', 'Carbs (g)': '', 'Fat (g)': '', 'One piece (g)': '' })
      await userEvent.click(within(again).getByRole('button', { name: 'Save ingredient' }))
      await waitFor(() => expect(posts(api, /ingredients\/ing-dal$/, 'PATCH')).toHaveLength(2))
      expect(posts(api, /ingredients\/ing-dal$/, 'PATCH').at(-1)?.body).toMatchObject({ nutrition: null })
      expect(await within(screen.getByRole('table')).findByText('No data')).toBeInTheDocument()
    })

    it('leaves nutrition out of a save when the ingredient never had any', async () => {
      const api = setup(editorUser)
      renderApp('/admin/ingredients')
      await screen.findByText('Toor dal')
      await userEvent.click(screen.getByRole('button', { name: 'Edit Toor dal' }))
      const dialog = await dialogOf('Edit ingredient')
      await userEvent.click(within(dialog).getByRole('checkbox', { name: /Active/ }))
      await userEvent.click(within(dialog).getByRole('button', { name: 'Save ingredient' }))
      await screen.findByText('Ingredient saved')
      expect(posts(api, /ingredients\/ing-dal$/, 'PATCH').at(-1)?.body).not.toHaveProperty('nutrition')
    })

    it('filters ingredients that still have no nutrition data, and keeps the Hindi filter separate', async () => {
      const api = setup(editorUser, { ingredients: [adminIngredient({ nutrition: { ...chicken } }), salt] })
      renderApp('/admin/ingredients')
      await screen.findByText('Toor dal')
      await userEvent.click(screen.getByRole('checkbox', { name: 'Missing nutrition data' }))
      await waitFor(() => expect(screen.queryByText('Toor dal')).toBeNull())
      expect(screen.getByText('Salt')).toBeInTheDocument()
      expect(api.callsTo('GET', '/api/v1/admin/ingredients').some((c) => c.query.get('missing') === 'nutrition')).toBe(true)

      await userEvent.click(screen.getByRole('checkbox', { name: 'Missing a Hindi name' }))
      expect(screen.getByRole('checkbox', { name: 'Missing nutrition data' })).not.toBeChecked() // one filter at a time
      expect(api.callsTo('GET', '/api/v1/admin/ingredients').some((c) => c.query.get('missing') === 'hi')).toBe(true)
    })
  })

  it('deactivates instead of deleting an ingredient that recipes use', async () => {
    const api = setup(adminUser, { ingredients: [adminIngredient({ usedByRecipes: 4 })] })
    renderApp('/admin/ingredients')
    expect(await screen.findByText('4 recipes')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Delete Toor dal' }))
    const dialog = await dialogOf(/Delete “Toor dal”/)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete ingredient' }))
    expect(await within(dialog).findByText(/used by published recipes\. Deactivate it instead/)).toBeInTheDocument()
    expect(api.admin.ingredients).toHaveLength(1)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    await userEvent.click(screen.getByRole('button', { name: 'Edit Toor dal' }))
    const edit = await dialogOf('Edit ingredient')
    await userEvent.click(within(edit).getByRole('checkbox', { name: /Active/ }))
    await userEvent.click(within(edit).getByRole('button', { name: 'Save ingredient' }))
    await screen.findByText('Ingredient saved')
    expect(api.admin.ingredients[0]?.isActive).toBe(false)
    expect(await within(screen.getByRole('table')).findByText('Inactive')).toBeInTheDocument()
  })

  it('gives editors no delete button and has empty and error states', async () => {
    const api = setup(editorUser)
    renderApp('/admin/ingredients?q=zzz')
    expect(await screen.findByRole('heading', { name: 'No ingredients match' })).toBeInTheDocument()
    api.failNext('/api/v1/admin/ingredients', 500)
    const view = renderApp('/admin/ingredients')
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
    view.unmount()
    renderApp('/admin/ingredients')
    await screen.findByText('Toor dal')
    expect(screen.queryByRole('button', { name: /Delete/ })).toBeNull()
  })
})

// ───────────────────────────── translations ─────────────────────────────

describe('translations', () => {
  const rows = () => ({
    translationRecipes: [
      { id: 'r1', slug: 'dal-tadka', title: 'Dal Tadka', source: 'live' as const, status: 'PUBLISHED', steps: 3, hindi: { name: true, description: true, stepsTranslated: 3 }, complete: true },
      { id: 'r2', slug: 'poha', title: 'Poha', source: 'draft' as const, status: 'DRAFT', steps: 4, hindi: { name: false, description: false, stepsTranslated: 1 }, complete: false },
    ],
    translationCategories: [{ id: 'c1', slug: 'curries', en: { name: 'Curries', description: null }, hi: null, complete: false }],
    translationIngredients: [{ id: 'i1', slug: 'toor-dal', en: { name: 'Toor dal', description: null }, hi: null, complete: false }],
  })

  it('lists recipes missing Hindi first, links to the editor and never claims Hindi exists when it does not', async () => {
    setup(editorUser, rows())
    renderApp('/admin/translations')
    expect(await screen.findByText('Poha')).toBeInTheDocument()
    expect(screen.queryByText('Dal Tadka')).toBeNull()
    expect(screen.getByRole('img', { name: 'Hindi name: missing' })).toBeInTheDocument()
    expect(screen.getByText('1 of 4')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Edit poha' })).toHaveAttribute('href', '/admin/recipes/r2?tab=edit')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Only items missing Hindi' }))
    expect(await screen.findByText('Dal Tadka')).toBeInTheDocument()
    expect(screen.getAllByRole('img', { name: 'Hindi name: present' })).toHaveLength(1)
  })

  it('also covers categories and ingredients, and has an empty state', async () => {
    setup(editorUser, rows())
    renderApp('/admin/translations')
    await userEvent.click(await screen.findByRole('button', { name: 'Categories' }))
    expect(await screen.findByText('curries')).toBeInTheDocument()
    expect(screen.getByText('Missing')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Edit curries' })).toHaveAttribute('href', '/admin/categories')
    await userEvent.click(screen.getByRole('button', { name: 'Ingredients' }))
    expect(await screen.findByRole('link', { name: 'Edit toor-dal' })).toHaveAttribute('href', '/admin/ingredients?q=toor-dal')
  })

  it('says when nothing is missing', async () => {
    setup(editorUser, { translationRecipes: [] })
    renderApp('/admin/translations')
    expect(await screen.findByRole('heading', { name: 'Nothing is missing' })).toBeInTheDocument()
  })
})

// ───────────────────────────── users ─────────────────────────────

describe('user management', () => {
  const users = () => [
    adminUserRow({ id: 'user-1', name: 'Asha Verma', email: 'asha@example.com' }),
    adminUserRow({ id: 'editor-2', name: 'Ravi Editor', email: 'ravi@example.com', role: 'EDITOR' }),
    adminUserRow({ id: 'admin-1', name: 'Meera Admin', email: 'meera@example.com', role: 'ADMIN' }),
    adminUserRow({ id: 'admin-2', name: 'Other Admin', email: 'other@example.com', role: 'ADMIN' }),
    adminUserRow({ id: 'user-3', name: 'Chitra Sen', email: 'chitra@example.com', isActive: false }),
  ]

  it('lists accounts with roles and status, and protects yourself and other administrators', async () => {
    setup(adminUser, { users: users() })
    renderApp('/admin/users')
    expect(await screen.findByText('Asha Verma')).toBeInTheDocument()
    expect(screen.getByText('chitra@example.com')).toBeInTheDocument()
    expect(within(screen.getByRole('table')).getByText('Deactivated')).toBeInTheDocument()
    const own = within(screen.getByRole('table')).getByText('Meera Admin').closest('tr') as HTMLElement
    expect(within(own).getByText('This is you')).toBeInTheDocument()
    expect(within(own).queryByRole('button')).toBeNull()
    const other = screen.getByText('Other Admin').closest('tr') as HTMLElement
    expect(within(other).getByText('Protected account')).toBeInTheDocument()
    expect(within(other).queryByRole('button')).toBeNull()
    expect(document.body.textContent).not.toMatch(/passwordHash|token/i)
  })

  it('searches and filters', async () => {
    const api = setup(adminUser, { users: users() })
    renderApp('/admin/users')
    await screen.findByText('Asha Verma')
    await userEvent.selectOptions(screen.getByLabelText('Role'), 'EDITOR')
    await waitFor(() => expect(screen.queryByText('Asha Verma')).toBeNull())
    expect(screen.getByText('Ravi Editor')).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText('Role'), '')
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'inactive')
    await waitFor(() => expect(screen.queryByText('Asha Verma')).toBeNull())
    expect(screen.getByText('Chitra Sen')).toBeInTheDocument()
    expect(api.callsTo('GET', '/api/v1/admin/users').some((c) => c.query.get('status') === 'inactive')).toBe(true)
  })

  it('changes a role and deactivates an account, each after a confirmation', async () => {
    const api = setup(adminUser, { users: users() })
    renderApp('/admin/users')
    const row = (await screen.findByText('Asha Verma')).closest('tr') as HTMLElement
    await userEvent.click(within(row).getByRole('button', { name: 'Make editor' }))
    const dialog = await dialogOf('Make Asha Verma an editor?')
    expect(within(dialog).getByText(/cannot verify, publish or manage users/)).toBeInTheDocument()
    expect(api.admin.users.find((u) => u.id === 'user-1')?.role).toBe('USER')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Make editor' }))
    expect(await screen.findByText('Role changed to editor')).toBeInTheDocument()
    expect(posts(api, /users\/user-1\/role$/, 'PATCH')[0]?.body).toEqual({ role: 'EDITOR' })

    const ravi = screen.getByText('Ravi Editor').closest('tr') as HTMLElement
    await userEvent.click(within(ravi).getByRole('button', { name: 'Deactivate' }))
    await userEvent.click(within(await dialogOf('Deactivate Ravi Editor?')).getByRole('button', { name: 'Deactivate account' }))
    expect(await screen.findByText('Account deactivated')).toBeInTheDocument()
    expect(api.admin.users.find((u) => u.id === 'editor-2')?.isActive).toBe(false)
    expect(api.admin.audit.map((a) => a.action)).toEqual(expect.arrayContaining(['user.role_change', 'user.deactivate']))
  })

  it('never offers ADMIN as a role and shows a refusal from the server', async () => {
    const api = setup(adminUser, { users: users() })
    renderApp('/admin/users')
    const row = (await screen.findByText('Asha Verma')).closest('tr') as HTMLElement
    expect(within(row).queryByRole('button', { name: /admin/i })).toBeNull()
    await userEvent.click(within(row).getByRole('button', { name: 'Deactivate' }))
    const dialog = await dialogOf('Deactivate Asha Verma?')
    api.failNext('/api/v1/admin/users/user-1/status', 403, 'FORBIDDEN')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Deactivate account' }))
    expect(await within(dialog).findByText('You don’t have permission to do that.')).toBeInTheDocument()
    expect(api.admin.users.find((u) => u.id === 'user-1')?.isActive).toBe(true)
  })

  it('shows one account with activity and history', async () => {
    const api = setup(adminUser, { users: users() })
    api.admin.audit.push({ id: 'a1', at: '2026-11-11T12:00:00.000Z', action: 'user.role_change', entityType: 'user', entityId: 'user-1', entityLabel: 'Asha Verma', actor: { id: 'admin-1', name: 'Meera Admin', role: 'ADMIN' }, metadata: { from: 'USER', to: 'EDITOR' } })
    renderApp('/admin/users/user-1')
    expect(await screen.findByRole('heading', { name: 'Asha Verma', level: 1 })).toBeInTheDocument()
    expect(screen.getByText('Saved recipes').nextSibling).toHaveTextContent('2')
    expect(screen.getByText(/\(USER → EDITOR\)/)).toBeInTheDocument()
    expect(screen.getByText('role change')).toBeInTheDocument()
    expect(screen.getByText(/Meera Admin \(Administrator\)/)).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/passwordHash|tokenHash/)
  })

  it('has empty and error states', async () => {
    const api = setup(adminUser, { users: [] })
    const view = renderApp('/admin/users')
    expect(await screen.findByRole('heading', { name: 'No users match' })).toBeInTheDocument()
    view.unmount()
    api.failNext('/api/v1/admin/users', 500)
    renderApp('/admin/users')
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})

// ───────────────────────────── audit history ─────────────────────────────

describe('audit history', () => {
  const entries = (): AuditEntry[] => [
    { id: 'a3', at: '2026-11-11T12:30:00.000Z', action: 'user.deactivate', entityType: 'user' as const, entityId: 'user-3', entityLabel: 'Chitra Sen', actor: { id: 'admin-1', name: 'Meera Admin', role: 'ADMIN' as const }, metadata: {} },
    { id: 'a2', at: '2026-11-11T12:00:00.000Z', action: 'recipe.publish', entityType: 'recipe' as const, entityId: 'r1', entityLabel: 'dal-tadka', actor: { id: 'admin-1', name: 'Meera Admin', role: 'ADMIN' as const }, metadata: { toVersion: 2, qualityTo: 'SOURCE_REVIEWED' } },
    { id: 'a1', at: '2026-11-11T11:00:00.000Z', action: 'recipe.attribution_change', entityType: 'recipe' as const, entityId: 'r2', entityLabel: 'grandma-dal', actor: { id: 'admin-1', name: 'Meera Admin', role: 'ADMIN' as const }, metadata: { reason: 'Contributor asked to be credited as Sita D.' } },
  ]

  it('lists the history read-only, with links to what each entry is about', async () => {
    setup(adminUser, { audit: entries() })
    renderApp('/admin/audit')
    expect(await screen.findByRole('link', { name: 'dal-tadka' })).toHaveAttribute('href', '/admin/recipes/r1')
    const table = within(screen.getByRole('table'))
    expect(table.getByText('Published')).toBeInTheDocument()
    expect(table.getByText('Credit or source changed')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Chitra Sen' })).toHaveAttribute('href', '/admin/users/user-3')
    expect(screen.getByText(/toVersion: 2 · qualityTo: SOURCE_REVIEWED/)).toBeInTheDocument()
    expect(screen.getByText(/reason: Contributor asked to be credited as Sita D\./)).toBeInTheDocument()
    // Nothing on this screen can change anything.
    expect(screen.queryByRole('button', { name: /delete|edit|undo|remove/i })).toBeNull()
    expect(document.body.textContent).not.toMatch(/password|token|secret/i)
  })

  it('filters by what it is about and by action, and editors do not see user events', async () => {
    const api = setup(adminUser, { audit: entries() })
    const view = renderApp('/admin/audit')
    await screen.findByRole('link', { name: 'dal-tadka' })
    await userEvent.selectOptions(screen.getByLabelText('Action'), 'recipe.publish')
    await waitFor(() => expect(within(screen.getByRole('table')).queryByText('Credit or source changed')).toBeNull())
    expect(api.callsTo('GET', '/api/v1/admin/audit').some((c) => c.query.get('action') === 'recipe.publish')).toBe(true)
    await userEvent.selectOptions(screen.getByLabelText('Action'), '')
    await userEvent.selectOptions(screen.getByLabelText('About'), 'user')
    await waitFor(() => expect(within(screen.getByRole('table')).queryByText('Published')).toBeNull())
    expect(within(screen.getByRole('table')).getByText('Account deactivated')).toBeInTheDocument()
    view.unmount()

    setup(editorUser, { audit: entries() })
    renderApp('/admin/audit')
    await screen.findByRole('link', { name: 'dal-tadka' })
    expect(within(screen.getByRole('table')).queryByText('Account deactivated')).toBeNull()
    expect(within(screen.getByLabelText('About')).queryByRole('option', { name: 'Users' })).toBeNull()
  })

  it('has empty and error states', async () => {
    const api = setup(adminUser, { audit: [] })
    const view = renderApp('/admin/audit')
    expect(await screen.findByRole('heading', { name: 'No history matches' })).toBeInTheDocument()
    view.unmount()
    api.failNext('/api/v1/admin/audit', 500)
    renderApp('/admin/audit')
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})

// ───────────────────────────── contributions inside the admin area ─────────────────────────────

describe('contributions in the admin area', () => {
  it('links an accepted contribution to its recipe draft, which then continues through the pipeline', async () => {
    const submitted = contribution({ id: 'c1', status: 'SUBMITTED', title: 'Grandma Dal', creditName: 'Grandma Sita', revision: 2, termsVersion: 1, termsAcceptedAt: '2026-11-10T11:00:00.000Z', submittedAt: '2026-11-10T11:00:00.000Z', ownerId: 'user-1', contributorName: 'Asha Verma', history: [{ event: 'submitted', at: '2026-11-10T11:00:00.000Z', by: 'you', notes: null }] })
    const api = setup(editorUser, { recipes: [] }, { contributions: { enabled: true, items: [submitted], lookups: { categories: [{ id: 'cat-1', slug: 'curries', name: 'Curries' }], ingredients: [{ id: 'ing-dal', name: 'Toor dal', defaultUnit: 'CUP', defaultScalingMode: 'LINEAR' }, { id: 'ing-salt', name: 'Salt', defaultUnit: 'TSP', defaultScalingMode: 'ADJUST_TO_TASTE' }] } } })
    renderApp('/admin/contributions/c1')
    await userEvent.click(await screen.findByRole('button', { name: 'Accept' }))
    const dialog = await dialogOf('Accept this contribution')
    await waitFor(() => expect(within(dialog).getByLabelText('Catalogue ingredient for “Toor dal”')).toHaveValue('ing-dal'))
    await userEvent.selectOptions(within(dialog).getByLabelText('Category'), 'cat-1')
    await userEvent.type(within(dialog).getByLabelText('Cuisine (for example north-indian)'), 'north-indian')
    await userEvent.selectOptions(within(dialog).getByLabelText('Diet'), 'VEGETARIAN')
    await userEvent.selectOptions(within(dialog).getByLabelText('Catalogue ingredient for “Salt”'), 'ing-salt')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Accept and create draft' }))
    expect(await screen.findByText(/A recipe draft was created/)).toBeInTheDocument()
    const link = await screen.findByRole('link', { name: 'Open the recipe draft' })
    expect(link).toHaveAttribute('href', '/admin/recipes/recipe-new')
    expect(api.admin.recipes).toHaveLength(0)
  })

  it('shows the Contributions entry in the admin navigation and keeps the queue available', async () => {
    setup(editorUser, {}, { contributions: { enabled: true, items: [contribution({ status: 'SUBMITTED', creditName: 'Sita', revision: 2, termsVersion: 1, termsAcceptedAt: '2026-11-10T11:00:00.000Z', submittedAt: '2026-11-10T11:00:00.000Z', title: 'Queued dal' })] } })
    renderApp('/admin')
    const link = await screen.findByRole('link', { name: 'Contributions' })
    await userEvent.click(link)
    expect(await screen.findByText('Queued dal')).toBeInTheDocument()
  })
})
