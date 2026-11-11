import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import i18n from '@/i18n'
import { installFakeApi, type FakeApi } from '@/test/fakeApi'
import { adminUser, contribution, editorUser, user } from '@/test/fixtures'
import { renderApp } from '@/test/renderApp'
import type { ReviewLookups } from '@/types/domain'

const lookups: ReviewLookups = {
  categories: [{ id: 'cat-1', slug: 'curries', name: 'Curries' }],
  ingredients: [
    { id: 'ing-dal', name: 'Toor dal', defaultUnit: 'CUP', defaultScalingMode: 'LINEAR' },
    { id: 'ing-salt', name: 'Salt', defaultUnit: 'TSP', defaultScalingMode: 'ADJUST_TO_TASTE' },
  ],
}

const setup = (options: { user?: typeof user | null; enabled?: boolean; items?: ReturnType<typeof contribution>[] } = {}) =>
  installFakeApi({ user: options.user === undefined ? user : options.user, contributions: { enabled: options.enabled ?? true, items: options.items ?? [], lookups } })

/** Requests to the contribution endpoints other than the always-available terms. */
const contributionCalls = (api: FakeApi) => api.calls.filter((c) => c.path.startsWith('/api/v1/contributions') && c.path !== '/api/v1/contributions/terms')
const adminCalls = (api: FakeApi) => api.calls.filter((c) => c.path.startsWith('/api/v1/admin/'))
const writes = (api: FakeApi, pattern: RegExp, method: string) => api.callsTo(method, pattern)

const submitted = (overrides: Partial<ReturnType<typeof contribution>> = {}) =>
  contribution({ status: 'SUBMITTED', revision: 2, creditName: 'Grandma Sita', termsVersion: 1, termsAcceptedAt: '2026-11-10T11:00:00.000Z', submittedAt: '2026-11-10T11:00:00.000Z', history: [{ event: 'submitted', at: '2026-11-10T11:00:00.000Z', by: 'you', notes: null }], ...overrides })

describe('while contributions are switched off', () => {
  it('says so, and offers no form, no sign-in prompt and no submission entry point', async () => {
    const api = setup({ enabled: false })
    renderApp('/contribute')
    expect(await screen.findByRole('heading', { name: 'Recipe sharing isn’t open yet' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Write a recipe' })).toBeNull()
    expect(screen.queryByRole('link', { name: /sign in to share/i })).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(contributionCalls(api)).toEqual([])
  })

  it('does not open the form or an existing contribution by direct link, and sends no request for them', async () => {
    const api = setup({ enabled: false, items: [contribution()] })
    for (const path of ['/contribute/new', '/contribute/contribution-1']) {
      const view = renderApp(path)
      expect(await screen.findByRole('heading', { name: 'Recipe sharing isn’t open yet' })).toBeInTheDocument()
      expect(screen.queryByLabelText('Recipe name')).toBeNull()
      view.unmount()
    }
    expect(contributionCalls(api)).toEqual([])
  })

  it('shows the same message on My contributions when the server answers 503', async () => {
    setup({ enabled: false })
    renderApp('/contribute/my')
    expect(await screen.findByRole('heading', { name: 'Recipe sharing isn’t open yet' })).toBeInTheDocument()
  })

  it('does not mention contributions on the profile page', async () => {
    setup({ enabled: false })
    renderApp('/profile')
    await screen.findByText(user.email)
    await waitFor(() => expect(screen.queryByText('Share a recipe')).toBeNull())
    expect(screen.queryByText('Share a recipe')).toBeNull()
  })

  it('keeps the editors’ queue available (it is empty, and role-protected on the server)', async () => {
    setup({ user: editorUser, enabled: false })
    renderApp('/review/contributions')
    expect(await screen.findByRole('heading', { name: 'Nothing here' })).toBeInTheDocument()
  })
})

describe('guests', () => {
  it('are asked to sign in, and no private contribution or review request is made', async () => {
    const api = setup({ user: null })
    const intro = renderApp('/contribute')
    expect(await screen.findByRole('link', { name: 'Sign in to share a recipe' })).toBeInTheDocument()
    intro.unmount()
    for (const path of ['/contribute/new', '/contribute/my', '/contribute/contribution-1', '/review/contributions', '/review/contributions/contribution-1']) {
      const view = renderApp(path)
      await waitFor(() => expect(view.location()).toBe(`/login?next=${encodeURIComponent(path)}`))
      view.unmount()
    }
    expect(contributionCalls(api)).toEqual([])
    expect(adminCalls(api)).toEqual([])
  })
})

describe('writing and saving a draft', () => {
  it('checks the form before saving, then creates a draft with only the allowed fields', async () => {
    const api = setup()
    const view = renderApp('/contribute/new')
    await screen.findByRole('heading', { name: 'Write a recipe', level: 1 })

    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }))
    expect(await screen.findByText('Give the recipe a name (at least 3 letters)')).toBeInTheDocument()
    expect(writes(api, /\/contributions$/, 'POST')).toHaveLength(0)

    await userEvent.type(screen.getByLabelText('Recipe name'), 'Grandma Dal')
    await userEvent.type(screen.getByLabelText('Ingredient 1'), 'Toor dal')
    await userEvent.type(screen.getByLabelText('Step 1'), 'Boil the dal.')
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }))

    await waitFor(() => expect(view.location()).toBe('/contribute/contribution-1'))
    expect(await screen.findByText('Draft saved')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Edit your recipe' })).toBeInTheDocument()
    const [post] = writes(api, /\/contributions$/, 'POST')
    expect(post?.credentials).toBe('include')
    expect(Object.keys(post?.body as object).sort()).toEqual(['content', 'language'])
    expect(post?.body).toMatchObject({ language: 'en', content: { schemaVersion: 1, title: 'Grandma Dal', ingredients: [{ name: 'Toor dal' }], steps: [{ instruction: 'Boil the dal.' }] } })
    expect(JSON.stringify(post?.body)).not.toMatch(/contributorId|userId|status|role|recipeId|reviewNotes/)
  })

  it('saves later edits with the revision it loaded, and reports a clash with someone else’s change', async () => {
    const api = setup({ items: [contribution()] })
    renderApp('/contribute/contribution-1')
    const title = await screen.findByLabelText('Recipe name')
    await userEvent.clear(title)
    await userEvent.type(title, 'Grandma Dal Tadka')
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }))
    await screen.findByText('Draft saved')
    const [patch] = writes(api, /\/contributions\/contribution-1$/, 'PATCH')
    expect(patch?.body).toMatchObject({ revision: 1, language: 'en', content: { title: 'Grandma Dal Tadka' } })

    // Someone changed it elsewhere in the meantime.
    const row = api.contributions[0]
    if (row) row.revision = 9
    await userEvent.type(screen.getByLabelText('Recipe name'), '!')
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }))
    expect(await screen.findByText('This recipe was changed somewhere else. Reload the page to see the latest version.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
  })

  it('shows a clear message when saving fails', async () => {
    const api = setup({ items: [contribution()] })
    renderApp('/contribute/contribution-1')
    await userEvent.type(await screen.findByLabelText('Recipe name'), '!')
    api.failNext('/api/v1/contributions/contribution-1', 500)
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }))
    expect(await screen.findByText(/We couldn’t save your recipe/)).toBeInTheDocument()
    expect(screen.getByText('You have unsaved changes.')).toBeInTheDocument()
  })

  it('lets the writer add, reorder and remove steps and ingredients', async () => {
    setup({ items: [contribution()] })
    renderApp('/contribute/contribution-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Add a step' }))
    await userEvent.type(screen.getByLabelText('Step 3'), 'Garnish.')
    await userEvent.click(screen.getByRole('button', { name: 'Move step 3 up' }))
    expect(screen.getByLabelText('Step 2')).toHaveValue('Garnish.')
    await userEvent.click(screen.getByRole('button', { name: 'Remove step 2' }))
    expect(screen.queryByLabelText('Step 3')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Add an ingredient' }))
    expect(screen.getByLabelText('Ingredient 3')).toBeInTheDocument()
  })

  it('deletes a draft after confirmation', async () => {
    const api = setup({ items: [contribution()] })
    const view = renderApp('/contribute/contribution-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Delete draft' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete this draft?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete draft' }))
    await waitFor(() => expect(view.location()).toBe('/contribute/my'))
    expect(api.contributions).toHaveLength(0)
  })
})

describe('submitting for review', () => {
  it('points at what is missing instead of submitting an incomplete recipe', async () => {
    const api = setup({ items: [contribution({ content: { ...contribution().content, description: undefined, provenance: undefined } })] })
    renderApp('/contribute/contribution-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Submit for review' }))
    expect(await screen.findByText('Please fix the highlighted fields.')).toBeInTheDocument()
    expect(screen.getAllByText('This is needed before you can submit').length).toBeGreaterThan(0)
    expect(screen.getByText('Tell us where the recipe comes from')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(writes(api, /submit$/, 'POST')).toHaveLength(0)
  })

  it('asks for the credit name and every declaration, shows the draft terms, then submits', async () => {
    const api = setup({ items: [contribution()] })
    renderApp('/contribute/contribution-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Submit for review' }))
    const dialog = await screen.findByRole('dialog', { name: 'Submit for review' })
    expect(within(dialog).getByText(/Draft terms: the contribution terms are still a draft/)).toBeInTheDocument()
    expect(within(dialog).getByText(/NOT LEGALLY REVIEWED/)).toBeInTheDocument()
    const confirm = within(dialog).getByRole('button', { name: 'Submit recipe' })
    const credit = within(dialog).getByLabelText('Name shown as the credit')
    // Never pre-filled from the account name.
    expect(credit).toHaveValue('')
    expect(confirm).toBeDisabled()

    await userEvent.type(credit, 'Grandma Sita')
    for (const box of within(dialog).getAllByRole('checkbox')) await userEvent.click(box)
    expect(confirm).toBeEnabled()
    await userEvent.click(confirm)

    expect(await screen.findByRole('heading', { name: 'Thank you! Your recipe is with the editors' })).toBeInTheDocument()
    expect(screen.getAllByText('Waiting for review').length).toBeGreaterThan(0)
    const [post] = writes(api, /\/submit$/, 'POST')
    expect(post?.body).toEqual({
      revision: 1,
      creditName: 'Grandma Sita',
      termsVersion: 1,
      confirmations: { ownOrFamilyRecipe: true, notCopiedFromPublishedWork: true, grantLicence: true, adultOrGuardianConsent: true },
    })
    // Unchanged form: nothing extra was saved first.
    expect(writes(api, /\/contributions\/contribution-1$/, 'PATCH')).toHaveLength(0)
  })

  it('saves unsaved edits first and submits the revision that save returned', async () => {
    const api = setup({ items: [contribution()] })
    renderApp('/contribute/contribution-1')
    await userEvent.type(await screen.findByLabelText('Recipe name'), ' Tadka')
    await userEvent.click(screen.getByRole('button', { name: 'Submit for review' }))
    const dialog = await screen.findByRole('dialog', { name: 'Submit for review' })
    await userEvent.type(within(dialog).getByLabelText('Name shown as the credit'), 'Sita')
    for (const box of within(dialog).getAllByRole('checkbox')) await userEvent.click(box)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Submit recipe' }))
    await screen.findByRole('heading', { name: 'Thank you! Your recipe is with the editors' })
    expect(writes(api, /\/contributions\/contribution-1$/, 'PATCH')).toHaveLength(1)
    expect(writes(api, /\/submit$/, 'POST')[0]?.body).toMatchObject({ revision: 2 })
  })

  it('refuses a credit name that looks like an email address', async () => {
    const api = setup({ items: [contribution()] })
    renderApp('/contribute/contribution-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Submit for review' }))
    const dialog = await screen.findByRole('dialog', { name: 'Submit for review' })
    await userEvent.type(within(dialog).getByLabelText('Name shown as the credit'), 'asha@example.com')
    for (const box of within(dialog).getAllByRole('checkbox')) await userEvent.click(box)
    expect(within(dialog).getByText(/can’t contain “@”/)).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Submit recipe' })).toBeDisabled()
    expect(writes(api, /submit$/, 'POST')).toHaveLength(0)
  })

  it('shows a limit message from the server inside the dialog', async () => {
    const api = setup({ items: [contribution()] })
    renderApp('/contribute/contribution-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Submit for review' }))
    const dialog = await screen.findByRole('dialog', { name: 'Submit for review' })
    await userEvent.type(within(dialog).getByLabelText('Name shown as the credit'), 'Sita')
    for (const box of within(dialog).getAllByRole('checkbox')) await userEvent.click(box)
    api.failNext('/api/v1/contributions/contribution-1/submit', 409, 'CONTRIBUTION_LIMIT_REACHED')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Submit recipe' }))
    expect(await within(dialog).findByText('You have reached a limit for contributions. Please try again later.')).toBeInTheDocument()
  })
})

describe('My contributions', () => {
  it('lists only the signed-in user’s contributions with their status, feedback and published link', async () => {
    setup({
      items: [
        contribution({ id: 'c-draft', title: 'A draft' }),
        submitted({ id: 'c-sent', title: 'A sent recipe' }),
        contribution({ id: 'c-changes', title: 'Needs work', status: 'CHANGES_REQUESTED', reviewNotes: 'Please add the amount of cumin.', creditName: 'Sita' }),
        contribution({ id: 'c-live', title: 'Live dal', status: 'ACCEPTED', recipe: { state: 'PUBLISHED', slug: 'live-dal' } }),
        contribution({ id: 'c-no', title: 'Declined', status: 'REJECTED', reviewNotes: 'This looks copied from a website.' }),
        contribution({ id: 'c-bye', title: 'Withdrawn one', status: 'WITHDRAWN' }),
        contribution({ id: 'c-other', title: 'Someone else’s secret', ownerId: 'user-9', contributorName: 'Other Person' }),
      ],
    })
    renderApp('/contribute/my')
    await screen.findByText('A draft')
    for (const text of ['Draft', 'Waiting for review', 'Changes requested', 'Accepted', 'Not accepted', 'Withdrawn']) expect(screen.getByText(text)).toBeInTheDocument()
    expect(screen.getByText(/Please add the amount of cumin\./)).toBeInTheDocument()
    expect(screen.getByText(/This looks copied from a website\./)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View the published recipe' })).toHaveAttribute('href', '/recipes/live-dal')
    expect(screen.queryByText('Someone else’s secret')).toBeNull()
  })

  it('has empty, loading and error states', async () => {
    const api = setup()
    const view = renderApp('/contribute/my')
    expect(await screen.findByRole('heading', { name: 'You haven’t written anything yet' })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Write a recipe' }).length).toBeGreaterThan(0)
    view.unmount()

    api.failNext('/api/v1/contributions', 500)
    renderApp('/contribute/my')
    expect(await screen.findByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'You haven’t written anything yet' })).toBeInTheDocument()
  })
})

describe('after the editors have looked', () => {
  it('shows the requested changes, lets the contributor revise, and sends it again', async () => {
    const api = setup({
      items: [
        submitted({
          status: 'CHANGES_REQUESTED',
          reviewNotes: 'Please add the amount of cumin.',
          history: [
            { event: 'submitted', at: '2026-11-10T11:00:00.000Z', by: 'you', notes: null },
            { event: 'changes_requested', at: '2026-11-10T12:00:00.000Z', by: 'editorial team', notes: 'Please add the amount of cumin.' },
          ],
        }),
      ],
    })
    renderApp('/contribute/contribution-1')
    expect(await screen.findByRole('heading', { name: 'Note from the editors' })).toBeInTheDocument()
    expect(screen.getAllByText('Please add the amount of cumin.').length).toBeGreaterThan(0)
    expect(screen.getByText('The editors asked for changes')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Withdraw' })).toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('Step 2'), ' Add half a teaspoon of cumin.')
    await userEvent.click(screen.getByRole('button', { name: 'Submit for review' }))
    const dialog = await screen.findByRole('dialog', { name: 'Submit for review' })
    // The earlier credit name is offered again, and the writer still has to confirm every declaration.
    expect(within(dialog).getByLabelText('Name shown as the credit')).toHaveValue('Grandma Sita')
    expect(within(dialog).getByRole('button', { name: 'Submit recipe' })).toBeDisabled()
    for (const box of within(dialog).getAllByRole('checkbox')) await userEvent.click(box)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Submit recipe' }))
    await screen.findByRole('heading', { name: 'Thank you! Your recipe is with the editors' })
    expect(api.contributions[0]?.status).toBe('SUBMITTED')
    expect(api.contributions[0]?.content.steps[1]?.instruction).toContain('half a teaspoon of cumin')
  })

  it('shows a submitted recipe read-only and lets the contributor withdraw it', async () => {
    const api = setup({ items: [submitted()] })
    renderApp('/contribute/contribution-1')
    expect(await screen.findByRole('heading', { name: 'Grandma Dal', level: 1 })).toBeInTheDocument()
    expect(screen.queryByLabelText('Recipe name')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Save draft' })).toBeNull()
    expect(screen.getByText('Boil the dal until soft.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Withdraw' }))
    const dialog = await screen.findByRole('dialog', { name: 'Withdraw this recipe?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Withdraw' }))
    await waitFor(() => expect(api.contributions[0]?.status).toBe('WITHDRAWN'))
    expect(await screen.findByText('You withdrew this recipe.')).toBeInTheDocument()
  })

  it('shows a rejection with its reason and offers nothing to resubmit', async () => {
    setup({ items: [submitted({ status: 'REJECTED', reviewNotes: 'This looks copied from a website.' })] })
    renderApp('/contribute/contribution-1')
    expect(await screen.findByText('This recipe was not accepted. It can’t be sent again.')).toBeInTheDocument()
    expect(screen.getByText('This looks copied from a website.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /submit|withdraw|save/i })).toBeNull()
  })

  it('explains that an accepted recipe still has to be checked, without showing editorial details', async () => {
    setup({ items: [submitted({ status: 'ACCEPTED', recipe: { state: 'IN_PREPARATION', slug: null } })] })
    renderApp('/contribute/contribution-1')
    expect(await screen.findByText('The recipe is being prepared for publication.')).toBeInTheDocument()
    expect(screen.getByText(/It still has to be checked before it can be published/)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'View the published recipe' })).toBeNull()
  })

  it('does not show another contributor’s recipe, even by its address', async () => {
    setup({ items: [contribution({ id: 'theirs', ownerId: 'user-9', contributorName: 'Other Person', title: 'Their secret dal' })] })
    renderApp('/contribute/theirs')
    expect(await screen.findByRole('heading', { name: 'We couldn’t find that recipe' })).toBeInTheDocument()
    expect(screen.queryByText('Their secret dal')).toBeNull()
  })
})

describe('the editors’ review screens', () => {
  const queue = () => [
    submitted({ id: 'c1', title: 'Grandma Dal', ownerId: 'user-1', contributorName: 'Asha Verma' }),
    submitted({ id: 'c2', title: 'Aloo Paratha', ownerId: 'user-2', contributorName: 'Ben Singh', creditName: 'Ben' }),
    contribution({ id: 'c3', title: 'Private draft', ownerId: 'user-3', contributorName: 'Chitra' }),
    submitted({ id: 'c4', title: 'Needs edits', status: 'CHANGES_REQUESTED', reviewNotes: 'More detail', ownerId: 'user-2', contributorName: 'Ben Singh' }),
  ]

  it('keeps ordinary users out, without asking the server for anything', async () => {
    const api = setup({ items: queue() })
    for (const path of ['/review/contributions', '/review/contributions/c1']) {
      const view = renderApp(path)
      expect(await screen.findByRole('heading', { name: 'This page is for editors' })).toBeInTheDocument()
      view.unmount()
    }
    expect(adminCalls(api)).toEqual([])
  })

  it('shows the server’s refusal if the role is no longer allowed', async () => {
    const api = setup({ user: editorUser, items: queue() })
    api.failNext('/api/v1/admin/contributions', 403, 'FORBIDDEN')
    renderApp('/review/contributions')
    expect(await screen.findByRole('heading', { name: 'This page is for editors' })).toBeInTheDocument()
  })

  it('lists what is waiting, never drafts, with the contributor’s name but no email', async () => {
    const api = setup({ user: editorUser, items: queue() })
    renderApp('/review/contributions')
    expect(await screen.findByText('Grandma Dal')).toBeInTheDocument()
    expect(screen.getByText('Aloo Paratha')).toBeInTheDocument()
    expect(screen.queryByText('Private draft')).toBeNull()
    expect(screen.queryByText('Needs edits')).toBeNull()
    expect(screen.getByText(/by Ben Singh/)).toBeInTheDocument()
    expect(document.body.textContent).not.toContain('@example.com')

    await userEvent.click(screen.getByRole('button', { name: 'Changes requested' }))
    expect(await screen.findByText('Needs edits')).toBeInTheDocument()
    expect(api.callsTo('GET', '/api/v1/admin/contributions').some((call) => call.query.get('status') === 'changes_requested')).toBe(true)
  })

  it('has an empty state', async () => {
    setup({ user: editorUser, items: [] })
    renderApp('/review/contributions')
    expect(await screen.findByRole('heading', { name: 'Nothing here' })).toBeInTheDocument()
  })

  it('shows the whole contribution to review, with the terms that were accepted', async () => {
    setup({ user: editorUser, items: queue() })
    renderApp('/review/contributions/c1')
    expect(await screen.findByRole('heading', { name: 'Grandma Dal', level: 1 })).toBeInTheDocument()
    expect(screen.getByText('Asha Verma')).toBeInTheDocument()
    expect(screen.getByText('Grandma Sita')).toBeInTheDocument()
    expect(screen.getByText(/Terms version 1 accepted/)).toBeInTheDocument()
    expect(screen.getByText('Boil the dal until soft.')).toBeInTheDocument()
    expect(screen.getByText('Toor dal')).toBeInTheDocument()
    expect(screen.getByText('From my grandmother')).toBeInTheDocument()
    expect(document.body.textContent).not.toContain('@example.com')
  })

  it('does not open a draft', async () => {
    setup({ user: editorUser, items: queue() })
    renderApp('/review/contributions/c3')
    expect(await screen.findByRole('heading', { name: 'Contribution not found' })).toBeInTheDocument()
  })

  it('requests changes with a note the contributor will see', async () => {
    const api = setup({ user: editorUser, items: queue() })
    renderApp('/review/contributions/c1')
    await userEvent.click(await screen.findByRole('button', { name: 'Request changes' }))
    const dialog = await screen.findByRole('dialog', { name: 'Request changes' })
    const send = within(dialog).getByRole('button', { name: 'Send' })
    expect(send).toBeDisabled()
    await userEvent.type(within(dialog).getByLabelText('Note for the contributor'), 'Add the amount of cumin.')
    expect(send).toBeEnabled()
    await userEvent.click(send)
    expect(await screen.findByText('Changes requested', { selector: '[data-status]' })).toBeInTheDocument()
    expect(writes(api, /request-changes$/, 'POST')[0]?.body).toEqual({ notes: 'Add the amount of cumin.' })
    expect(await screen.findByText('Add the amount of cumin.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Request changes' })).toBeNull()
  })

  it('accepts only when every ingredient is matched, then creates a draft (not a published recipe)', async () => {
    const api = setup({ user: editorUser, items: queue() })
    renderApp('/review/contributions/c1')
    await userEvent.click(await screen.findByRole('button', { name: 'Accept' }))
    const dialog = await screen.findByRole('dialog', { name: 'Accept this contribution' })
    expect(within(dialog).getByText(/not published and not verified/)).toBeInTheDocument()
    // "Toor dal" was matched by name; "Salt" and the rest still need choosing.
    await waitFor(() => expect(within(dialog).getByLabelText('Catalogue ingredient for “Toor dal”')).toHaveValue('ing-dal'))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Accept and create draft' }))
    expect(await within(dialog).findByText('Choose a catalogue ingredient for every line.')).toBeInTheDocument()
    expect(writes(api, /accept$/, 'POST')).toHaveLength(0)

    await userEvent.selectOptions(within(dialog).getByLabelText('Category'), 'cat-1')
    await userEvent.type(within(dialog).getByLabelText('Cuisine (for example north-indian)'), 'north-indian')
    await userEvent.selectOptions(within(dialog).getByLabelText('Diet'), 'VEGETARIAN')
    await userEvent.selectOptions(within(dialog).getByLabelText('Catalogue ingredient for “Salt”'), 'ing-salt')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Accept and create draft' }))

    expect(await screen.findByText(/A recipe draft was created/)).toBeInTheDocument()
    expect(screen.getByText(/still needs checking and publishing by an administrator/)).toBeInTheDocument()
    expect(writes(api, /accept$/, 'POST')[0]?.body).toEqual({
      categoryId: 'cat-1',
      cuisine: 'north-indian',
      difficulty: 'EASY',
      dietaryType: 'VEGETARIAN',
      ingredients: [{ ingredientId: 'ing-dal' }, { ingredientId: 'ing-salt' }],
    })
    expect(api.contributions.find((c) => c.id === 'c1')?.recipe).toEqual({ state: 'IN_PREPARATION', slug: null })
  })

  it('asks for English text when the contribution is in Hindi', async () => {
    const hindi = submitted({ id: 'hi1', title: 'दादी की दाल', language: 'hi', content: { ...contribution().content, title: 'दादी की दाल', ingredients: [{ name: 'Toor dal', quantity: 1, unit: 'CUP' }], steps: [{ instruction: 'दाल उबालें।' }] } })
    const api = setup({ user: editorUser, items: [hindi] })
    renderApp('/review/contributions/hi1')
    await userEvent.click(await screen.findByRole('button', { name: 'Accept' }))
    const dialog = await screen.findByRole('dialog', { name: 'Accept this contribution' })
    expect(within(dialog).getByRole('heading', { name: 'English version' })).toBeInTheDocument()
    await userEvent.selectOptions(within(dialog).getByLabelText('Category'), 'cat-1')
    await userEvent.type(within(dialog).getByLabelText('Cuisine (for example north-indian)'), 'north-indian')
    await userEvent.selectOptions(within(dialog).getByLabelText('Diet'), 'VEGETARIAN')
    await waitFor(() => expect(within(dialog).getByLabelText('Catalogue ingredient for “Toor dal”')).toHaveValue('ing-dal'))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Accept and create draft' }))
    expect(writes(api, /accept$/, 'POST')).toHaveLength(0)
    await userEvent.type(within(dialog).getByLabelText('Recipe name (English)'), 'Grandma’s Dal')
    await userEvent.type(within(dialog).getByLabelText('Description (English)'), 'A simple dal.')
    await userEvent.type(within(dialog).getByLabelText('Step 1 title (English)'), 'Boil')
    await userEvent.type(within(dialog).getByLabelText('Step 1 (English)'), 'Boil the dal.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Accept and create draft' }))
    await screen.findByText(/A recipe draft was created/)
    expect(writes(api, /accept$/, 'POST')[0]?.body).toMatchObject({ english: { name: 'Grandma’s Dal', description: 'A simple dal.', steps: [{ title: 'Boil', instruction: 'Boil the dal.' }] } })
  })

  it('offers “Reject” to administrators only, and requires a reason', async () => {
    const editorView = setup({ user: editorUser, items: queue() })
    const first = renderApp('/review/contributions/c1')
    await screen.findByRole('button', { name: 'Accept' })
    expect(screen.queryByRole('button', { name: 'Reject' })).toBeNull()
    first.unmount()
    expect(editorView.callsTo('POST', /reject$/)).toHaveLength(0)

    const api = setup({ user: adminUser, items: queue() })
    renderApp('/review/contributions/c1')
    await userEvent.click(await screen.findByRole('button', { name: 'Reject' }))
    const dialog = await screen.findByRole('dialog', { name: 'Reject this contribution' })
    expect(within(dialog).getByRole('button', { name: 'Reject' })).toBeDisabled()
    await userEvent.type(within(dialog).getByLabelText('Reason'), 'This looks copied from a website.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reject' }))
    expect(await screen.findByText('Not accepted', { selector: '[data-status]' })).toBeInTheDocument()
    expect(writes(api, /reject$/, 'POST')[0]?.body).toEqual({ notes: 'This looks copied from a website.' })
    expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Reject' })).toBeNull()
  })

  it('tells the editor when someone else already handled the contribution', async () => {
    const api = setup({ user: editorUser, items: queue() })
    renderApp('/review/contributions/c1')
    await userEvent.click(await screen.findByRole('button', { name: 'Request changes' }))
    const dialog = await screen.findByRole('dialog', { name: 'Request changes' })
    // Another editor accepted it a moment ago.
    const row = api.contributions.find((c) => c.id === 'c1')
    if (row) row.status = 'ACCEPTED'
    await userEvent.type(within(dialog).getByLabelText('Note for the contributor'), 'Please add detail.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send' }))
    expect(await within(dialog).findByText('Someone else has already handled this contribution. The page was refreshed.')).toBeInTheDocument()
  })
})

describe('language', () => {
  it('shows the contribution screens in Hindi', async () => {
    setup()
    await i18n.changeLanguage('hi')
    try {
      renderApp('/contribute')
      expect(await screen.findByRole('heading', { name: 'अपनी रेसिपी साझा करें', level: 1 })).toBeInTheDocument()
      expect(screen.getByText(/मसौदा शर्तें/)).toBeInTheDocument()
    } finally {
      await i18n.changeLanguage('en')
    }
  })
})
