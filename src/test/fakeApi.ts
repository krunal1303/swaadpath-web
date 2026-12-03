import { vi } from 'vitest'
import type { Category, ContributionContent, ContributionDetail, CookingSession, RecipeDetail, ReviewDetail, ReviewLookups, ReviewQueueItem, User } from '@/types/domain'
import { adminRoute, emptyAdmin, type FakeAdmin } from './fakeAdmin'
import { summaryOf } from './fixtures'

/**
 * An in-memory stand-in for the backend's `/api/v1`, installed as `fetch`. It returns the real envelope shapes and
 * status codes (copied from the backend's tests and docs), so the client, hooks and screens are exercised end to end
 * without a server. It also records every request so tests can assert what was sent.
 */
export interface Call {
  method: string
  path: string
  query: URLSearchParams
  body: unknown
  headers: Record<string, string>
  credentials: RequestCredentials | undefined
}

interface SessionRow {
  step: number
  servings: number | null
  status: 'IN_PROGRESS' | 'COMPLETED'
  times: number
  completedAt: string | null
}

/** A contribution as the fake backend stores it: the contributor's view plus who owns it. */
export interface FakeContribution extends ContributionDetail {
  ownerId: string
  contributorName: string
}

export interface FakeApi {
  admin: FakeAdmin
  contributionsEnabled: boolean
  contributions: FakeContribution[]
  lookups: ReviewLookups
  calls: Call[]
  user: User | null
  recipes: RecipeDetail[]
  categories: Category[]
  favorites: string[]
  sessions: Map<string, SessionRow>
  /** Make the next request whose path starts with `path` fail with this status/code. */
  failNext: (path: string, status: number, code?: string) => void
  callsTo: (method: string, path: RegExp | string) => Call[]
  /** Keep `GET /auth/me` pending (the session is still loading) until the returned function is called. */
  holdSession: () => () => void
}

const envelope = (data: unknown, meta?: object, status = 200) =>
  new Response(JSON.stringify({ success: true, message: 'OK', data, ...(meta ? { meta } : {}) }), { status, headers: { 'Content-Type': 'application/json' } })

const failure = (status: number, code: string, message: string, errors: { path: string; message: string }[] = [], headers: Record<string, string> = {}) =>
  new Response(JSON.stringify({ success: false, message, code, errors, requestId: 'test-request' }), { status, headers: { 'Content-Type': 'application/json', ...headers } })

export function installFakeApi(
  initial: {
    user?: User | null
    recipes?: RecipeDetail[]
    categories?: Category[]
    favorites?: string[]
    sessions?: Record<string, Partial<SessionRow>>
    /** Contributions are off unless a test turns them on, like the real default. */
    contributions?: { enabled?: boolean; items?: FakeContribution[]; lookups?: ReviewLookups }
    /** The admin side of the fake backend (recipes, categories, ingredients, users, audit…). */
    admin?: Partial<FakeAdmin>
  } = {},
): FakeApi {
  const failures: { path: string; status: number; code: string }[] = []
  let sessionGate: Promise<void> | null = null
  const state: FakeApi = {
    admin: { ...emptyAdmin(), ...(initial.admin ?? {}) },
    contributionsEnabled: initial.contributions?.enabled ?? false,
    contributions: [...(initial.contributions?.items ?? [])],
    lookups: initial.contributions?.lookups ?? { categories: [], ingredients: [] },
    calls: [],
    user: initial.user ?? null,
    recipes: initial.recipes ?? [],
    categories: initial.categories ?? [],
    favorites: [...(initial.favorites ?? [])],
    sessions: new Map(Object.entries(initial.sessions ?? {}).map(([slug, row]) => [slug, { step: 1, servings: null, status: 'IN_PROGRESS', times: 0, completedAt: null, ...row }])),
    failNext: (path, status, code = 'INTERNAL_ERROR') => void failures.push({ path, status, code }),
    holdSession: () => {
      let release = () => {}
      sessionGate = new Promise<void>((resolve) => {
        release = () => {
          sessionGate = null
          resolve()
        }
      })
      return release
    },
    callsTo: (method, path) => state.calls.filter((call) => call.method === method && (typeof path === 'string' ? call.path === path : path.test(call.path))),
  }

  const sessionOf = (slug: string): CookingSession | null => {
    const row = state.sessions.get(slug)
    const detail = state.recipes.find((r) => r.slug === slug)
    if (!row || !detail) return null
    return {
      recipe: summaryOf(detail),
      status: row.status,
      currentStep: Math.min(row.step, detail.steps.length),
      totalSteps: detail.steps.length,
      servings: row.servings,
      timesCompleted: row.times,
      startedAt: '2026-11-10T10:00:00.000Z',
      lastActivityAt: '2026-11-10T10:05:00.000Z',
      completedAt: row.completedAt,
    }
  }
  const page = <T>(items: T[], query: URLSearchParams) => {
    const pageSize = Number(query.get('pageSize') ?? 12)
    const current = Number(query.get('page') ?? 1)
    return { slice: items.slice((current - 1) * pageSize, current * pageSize), meta: { page: current, pageSize, total: items.length, totalPages: Math.ceil(items.length / pageSize), language: query.get('lang') ?? 'en' } }
  }

  const toSummary = (c: FakeContribution) => ({
    id: c.id,
    title: c.title,
    status: c.status,
    language: c.language,
    submittedAt: c.submittedAt,
    updatedAt: c.updatedAt,
    reviewNotes: c.status === 'CHANGES_REQUESTED' || c.status === 'REJECTED' ? c.reviewNotes : null,
    recipe: c.recipe,
  })
  const toDetail = (c: FakeContribution): ContributionDetail => {
    const { ownerId: _owner, contributorName: _name, ...detail } = c
    return { ...detail, reviewNotes: toSummary(c).reviewNotes }
  }
  const toQueueItem = (c: FakeContribution): ReviewQueueItem => ({
    id: c.id,
    title: c.title,
    language: c.language,
    status: c.status,
    creditName: c.creditName,
    contributor: { id: c.ownerId, name: c.contributorName },
    submittedAt: c.submittedAt,
    updatedAt: c.updatedAt,
    reviewNotes: c.reviewNotes,
  })
  const toReviewDetail = (c: FakeContribution): ReviewDetail => ({
    ...toQueueItem(c),
    revision: c.revision,
    content: c.content,
    termsVersion: c.termsVersion,
    termsAcceptedAt: c.termsAcceptedAt,
    history: c.history.map((h) => ({ event: h.event, at: h.at, notes: h.notes, actor: h.by === 'you' ? { name: c.contributorName, role: 'USER' as const } : { name: 'Ravi Editor', role: 'EDITOR' as const } })),
    contributorStats: { submitted: 0, accepted: 0, rejected: 0, withdrawn: 0 },
    recipe: c.recipe ? { id: 'recipe-new', state: c.recipe.state, slug: c.recipe.slug } : null,
    suggestions: {
      ingredients: c.content.ingredients.map((line) => {
        const match = state.lookups.ingredients.find((i) => i.name.toLowerCase() === line.name.toLowerCase())
        return match ? { ingredientId: match.id, name: match.name } : null
      }),
      category: null,
    },
  })

  const handler = (input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> => {
    const url = new URL(String(input), 'http://localhost')
    const method = (init.method ?? 'GET').toUpperCase()
    const headers = Object.fromEntries(Object.entries((init.headers ?? {}) as Record<string, string>))
    let body: unknown
    if (typeof init.body === 'string') body = JSON.parse(init.body)
    const call: Call = { method, path: url.pathname, query: url.searchParams, body, headers, credentials: init.credentials }
    state.calls.push(call)

    const index = failures.findIndex((f) => url.pathname.startsWith(f.path))
    if (index >= 0) {
      const [f] = failures.splice(index, 1)
      return Promise.resolve(failure(f?.status ?? 500, f?.code ?? 'INTERNAL_ERROR', 'Injected failure'))
    }
    if (method === 'GET' && url.pathname === '/api/v1/auth/me' && sessionGate !== null) return sessionGate.then(() => route(method, url, body))
    return Promise.resolve(route(method, url, body))
  }

  const needUser = () => (state.user ? null : failure(401, 'UNAUTHENTICATED', 'Please sign in to continue'))

  function route(method: string, url: URL, body: unknown): Response {
    const path = url.pathname.replace(/^\/api\/v1/, '')
    const q = url.searchParams
    let m: RegExpMatchArray | null

    if (method === 'GET' && path === '/auth/me') return state.user ? envelope({ user: state.user }) : failure(401, 'UNAUTHENTICATED', 'Please sign in to continue')
    if (method === 'POST' && path === '/auth/login') {
      const { email, password } = body as { email: string; password: string }
      if (email === 'asha@example.com' && password === 'correct horse') {
        state.user = { ...(state.user ?? { id: 'user-1', name: 'Asha Verma', email, role: 'USER', preferences: { language: 'en', skillLevel: 'BEGINNER', dietaryType: null, timezone: 'Asia/Kolkata' } }) }
        return envelope({ user: state.user }, undefined, 200)
      }
      if (email === 'locked@example.com') return failure(429, 'RATE_LIMITED', 'Too many attempts', [], { 'Retry-After': '15' })
      return failure(401, 'INVALID_CREDENTIALS', 'Incorrect email or password')
    }
    if (method === 'POST' && path === '/auth/register') {
      const input = body as { name: string; email: string; password: string; language: 'en' | 'hi' }
      if (input.email === 'asha@example.com') return failure(409, 'EMAIL_TAKEN', 'An account with this email already exists')
      if (input.password === 'password123') return failure(400, 'VALIDATION_ERROR', 'Validation failed', [{ path: 'password', message: 'This password is too common. Choose a different one' }])
      state.user = { id: 'user-2', name: input.name, email: input.email, role: 'USER', preferences: { language: input.language, skillLevel: 'BEGINNER', dietaryType: null, timezone: 'Asia/Kolkata' } }
      return envelope({ user: state.user }, undefined, 201)
    }
    if (method === 'POST' && path === '/auth/logout') {
      state.user = null
      return new Response(null, { status: 204 })
    }

    if (method === 'GET' && path === '/categories') return envelope(state.categories, { language: q.get('lang') ?? 'en' })
    if (method === 'GET' && path === '/cuisines') return envelope([{ slug: 'punjabi', recipeCount: state.recipes.length }])
    if (method === 'GET' && path === '/recipes') {
      let items = state.recipes
      const search = q.get('q')?.toLowerCase()
      if (search) items = items.filter((r) => r.name.toLowerCase().includes(search))
      if (q.get('category')) {
        // Like the API: a category includes its sub-categories.
        const scope = new Set([q.get('category') as string])
        for (let grew = true; grew; ) {
          grew = false
          for (const c of state.categories) if (c.parentSlug !== null && scope.has(c.parentSlug) && !scope.has(c.slug)) {
            scope.add(c.slug)
            grew = true
          }
        }
        items = items.filter((r) => scope.has(r.category.slug))
      }
      if (q.get('diet')) items = items.filter((r) => r.dietaryType === q.get('diet')?.toUpperCase().replaceAll('-', '_'))
      if (q.get('featured') === 'true') items = items.filter((r) => r.isFeatured)
      if (q.get('difficulty')) items = items.filter((r) => r.difficulty === q.get('difficulty')?.toUpperCase())
      const { slice, meta } = page(items.map(summaryOf), q)
      return envelope(slice, meta)
    }
    if ((m = path.match(/^\/recipes\/([^/]+)$/)) && method === 'GET') {
      const found = state.recipes.find((r) => r.slug === m?.[1])
      return found ? envelope(found, { language: q.get('lang') ?? 'en' }) : failure(404, 'NOT_FOUND', 'Recipe not found')
    }

    const adminResponse = adminRoute(state.admin, state.user, method, path, q, body, envelope, failure)
    if (adminResponse) return adminResponse

    // ── contributions (M6): mirrors the backend's envelopes, statuses and rules ──
    if (method === 'GET' && path === '/contributions/terms') {
      return envelope({ enabled: state.contributionsEnabled, version: 1, status: 'DRAFT_PENDING_LEGAL_REVIEW', text: 'DRAFT — NOT LEGALLY REVIEWED — NOT IN FORCE\n\nPlaceholder terms for tests.' })
    }
    if (path === '/contributions' || path.startsWith('/contributions/')) {
      if (!state.contributionsEnabled) return failure(503, 'CONTRIBUTIONS_DISABLED', 'Recipe contributions are not open yet')
      const denied = needUser()
      if (denied) return denied
      const me = state.user as User
      const own = (id: string) => state.contributions.find((c) => c.id === id && c.ownerId === me.id)
      if (method === 'GET' && path === '/contributions') {
        const mine = state.contributions.filter((c) => c.ownerId === me.id).map(toSummary)
        const { slice, meta } = page(mine, q)
        return envelope(slice, meta)
      }
      if (method === 'POST' && path === '/contributions') {
        const input = body as { language: 'en' | 'hi'; content: ContributionContent }
        if (state.contributions.filter((c) => c.ownerId === me.id && ['DRAFT', 'SUBMITTED', 'CHANGES_REQUESTED'].includes(c.status)).length >= 10) return failure(409, 'CONTRIBUTION_LIMIT_REACHED', 'You can have up to 10 open contributions')
        const created: FakeContribution = {
          id: `contribution-${state.contributions.length + 1}`,
          ownerId: me.id,
          contributorName: me.name,
          title: input.content.title,
          status: 'DRAFT',
          language: input.language,
          submittedAt: null,
          updatedAt: '2026-11-11T10:00:00.000Z',
          reviewNotes: null,
          recipe: null,
          revision: 1,
          content: input.content,
          creditName: null,
          termsVersion: null,
          termsAcceptedAt: null,
          createdAt: '2026-11-11T10:00:00.000Z',
          history: [],
        }
        state.contributions.push(created)
        return envelope(toDetail(created), undefined, 201)
      }
      if ((m = path.match(/^\/contributions\/([^/]+)$/))) {
        const row = own(m[1] ?? '')
        if (!row) return failure(404, 'NOT_FOUND', 'Contribution not found')
        if (method === 'GET') return envelope(toDetail(row))
        if (method === 'DELETE') {
          if (row.status !== 'DRAFT') return failure(409, 'WORKFLOW_INVALID_STATE', 'You cannot delete a contribution that is submitted')
          state.contributions = state.contributions.filter((c) => c !== row)
          return new Response(null, { status: 204 })
        }
        if (method === 'PATCH') {
          const input = body as { revision: number; content: ContributionContent; language?: 'en' | 'hi' }
          if (row.status !== 'DRAFT' && row.status !== 'CHANGES_REQUESTED') return failure(409, 'WORKFLOW_INVALID_STATE', 'You cannot edit a contribution that is not a draft')
          if (input.revision !== row.revision) return failure(409, 'DRAFT_CONFLICT', 'The draft was changed by someone else; reload and try again')
          row.content = input.content
          row.title = input.content.title
          row.revision += 1
          if (input.language) row.language = input.language
          return envelope(toDetail(row))
        }
      }
      if ((m = path.match(/^\/contributions\/([^/]+)\/(submit|withdraw)$/)) && method === 'POST') {
        const row = own(m[1] ?? '')
        if (!row) return failure(404, 'NOT_FOUND', 'Contribution not found')
        if (m[2] === 'withdraw') {
          if (row.status !== 'SUBMITTED' && row.status !== 'CHANGES_REQUESTED') return failure(409, 'WORKFLOW_INVALID_STATE', 'You cannot withdraw this contribution')
          row.status = 'WITHDRAWN'
          row.reviewNotes = null
          row.history.push({ event: 'withdrawn', at: '2026-11-11T12:00:00.000Z', by: 'you', notes: null })
          return envelope(toDetail(row))
        }
        const input = body as { revision: number; creditName: string; termsVersion: number; confirmations: Record<string, boolean> }
        if (row.status !== 'DRAFT' && row.status !== 'CHANGES_REQUESTED') return failure(409, 'WORKFLOW_INVALID_STATE', 'You cannot submit this contribution')
        if (input.revision !== row.revision) return failure(409, 'DRAFT_CONFLICT', 'The draft was changed by someone else; reload and try again')
        if (input.termsVersion !== 1) return failure(400, 'VALIDATION_ERROR', 'Validation failed', [{ path: 'termsVersion', message: 'must be the current terms version (1)' }])
        if (!row.content.description) return failure(400, 'VALIDATION_ERROR', 'The contribution is not complete yet', [{ path: 'content.description', message: 'is required' }])
        row.status = 'SUBMITTED'
        row.creditName = input.creditName
        row.termsVersion = 1
        row.termsAcceptedAt = '2026-11-11T11:00:00.000Z'
        row.submittedAt = '2026-11-11T11:00:00.000Z'
        row.reviewNotes = null
        row.revision += 1
        row.history.push({ event: 'submitted', at: '2026-11-11T11:00:00.000Z', by: 'you', notes: null })
        return envelope(toDetail(row))
      }
    }
    if (path === '/admin/contributions' || path.startsWith('/admin/contributions/')) {
      const denied = needUser()
      if (denied) return denied
      const me = state.user as User
      if (me.role === 'USER') return failure(403, 'FORBIDDEN', 'You do not have permission to perform this action')
      const visible = state.contributions.filter((c) => c.status !== 'DRAFT')
      if (method === 'GET' && path === '/admin/contributions') {
        const wanted = (q.get('status') ?? 'submitted').toUpperCase()
        const items = visible.filter((c) => wanted === 'ALL' || c.status === wanted).map(toQueueItem)
        const { slice, meta } = page(items, q)
        return envelope(slice, { ...meta, status: q.get('status') ?? 'submitted' })
      }
      if (method === 'GET' && path === '/admin/contributions/lookups') return envelope(state.lookups)
      if ((m = path.match(/^\/admin\/contributions\/([^/]+)$/)) && method === 'GET') {
        const row = visible.find((c) => c.id === m?.[1])
        return row ? envelope(toReviewDetail(row)) : failure(404, 'NOT_FOUND', 'Contribution not found')
      }
      if ((m = path.match(/^\/admin\/contributions\/([^/]+)\/(request-changes|accept|reject)$/)) && method === 'POST') {
        const row = visible.find((c) => c.id === m?.[1])
        if (!row) return failure(404, 'NOT_FOUND', 'Contribution not found')
        const action = m[2]
        if (action === 'reject' && me.role !== 'ADMIN') return failure(403, 'FORBIDDEN', 'You do not have permission to perform this action')
        const allowed = action === 'reject' ? ['SUBMITTED', 'CHANGES_REQUESTED'] : ['SUBMITTED']
        if (!allowed.includes(row.status)) return failure(409, 'WORKFLOW_INVALID_STATE', `You cannot ${action} a contribution that is ${row.status.toLowerCase()}`)
        const input = body as { notes?: string }
        if (action !== 'accept' && (input.notes ?? '').trim().length < 5) return failure(400, 'VALIDATION_ERROR', 'Validation failed', [{ path: 'notes', message: 'Too small' }])
        if (action === 'request-changes') {
          row.status = 'CHANGES_REQUESTED'
          row.reviewNotes = input.notes ?? null
          row.history.push({ event: 'changes_requested', at: '2026-11-11T13:00:00.000Z', by: 'editorial team', notes: input.notes ?? null })
        } else if (action === 'reject') {
          row.status = 'REJECTED'
          row.reviewNotes = input.notes ?? null
          row.history.push({ event: 'rejected', at: '2026-11-11T13:00:00.000Z', by: 'editorial team', notes: input.notes ?? null })
        } else {
          row.status = 'ACCEPTED'
          row.reviewNotes = null
          row.recipe = { state: 'IN_PREPARATION', slug: null }
          row.history.push({ event: 'accepted', at: '2026-11-11T13:00:00.000Z', by: 'editorial team', notes: null })
          return envelope({ recipeId: 'recipe-new', contribution: toReviewDetail(row) })
        }
        return envelope(toReviewDetail(row))
      }
    }

    if (path.startsWith('/me/')) {
      const denied = needUser()
      if (denied) return denied
    }
    if (method === 'GET' && path === '/me/favorites/slugs') return envelope(state.favorites)
    if (method === 'GET' && path === '/me/favorites') {
      const items = state.favorites.flatMap((slug) => state.recipes.filter((r) => r.slug === slug).map((r) => ({ ...summaryOf(r), favoritedAt: '2026-11-10T10:00:00.000Z' })))
      const { slice, meta } = page(items, q)
      return envelope(slice, meta)
    }
    if ((m = path.match(/^\/me\/favorites\/([^/]+)$/))) {
      const slug = m[1] ?? ''
      if (method === 'PUT') {
        if (!state.recipes.some((r) => r.slug === slug)) return failure(404, 'NOT_FOUND', 'Recipe not found')
        if (!state.favorites.includes(slug)) state.favorites.unshift(slug)
        return envelope({ slug, isFavorite: true })
      }
      if (method === 'DELETE') {
        state.favorites = state.favorites.filter((s) => s !== slug)
        return new Response(null, { status: 204 })
      }
    }

    if (method === 'GET' && path === '/me/cooking') {
      const status = q.get('status')
      const items = [...state.sessions.keys()].flatMap((slug) => {
        const s = sessionOf(slug)
        if (!s) return []
        if (status === 'in_progress' && s.status !== 'IN_PROGRESS') return []
        if (status === 'completed' && s.status !== 'COMPLETED') return []
        return [s]
      })
      const { slice, meta } = page(items, q)
      return envelope(slice, meta)
    }
    if ((m = path.match(/^\/me\/cooking\/([^/]+)\/start$/)) && method === 'POST') {
      const slug = m[1] ?? ''
      const detail = state.recipes.find((r) => r.slug === slug)
      if (!detail) return failure(404, 'NOT_FOUND', 'Recipe not found')
      const requested = (body as { servings?: number | null } | undefined)?.servings
      const existing = state.sessions.get(slug)
      if (existing && existing.status === 'IN_PROGRESS') {
        if (requested !== undefined) existing.servings = requested
        return envelope(sessionOf(slug), undefined, 200)
      }
      state.sessions.set(slug, { step: 1, servings: requested ?? null, status: 'IN_PROGRESS', times: existing?.times ?? 0, completedAt: null })
      return envelope(sessionOf(slug), undefined, 201)
    }
    if ((m = path.match(/^\/me\/cooking\/([^/]+)\/complete$/)) && method === 'POST') {
      const slug = m[1] ?? ''
      const row = state.sessions.get(slug)
      if (!row) return failure(404, 'NOT_FOUND', 'You have not started cooking this recipe')
      if (row.status !== 'COMPLETED') {
        row.status = 'COMPLETED'
        row.times += 1
        row.completedAt = '2026-11-10T11:00:00.000Z'
      }
      return envelope(sessionOf(slug))
    }
    if ((m = path.match(/^\/me\/cooking\/([^/]+)$/)) && method === 'PATCH') {
      const slug = m[1] ?? ''
      const row = state.sessions.get(slug)
      const detail = state.recipes.find((r) => r.slug === slug)
      if (!row || !detail) return failure(404, 'NOT_FOUND', 'You have not started cooking this recipe')
      const change = body as { currentStep?: number; servings?: number | null }
      if (change.currentStep !== undefined && change.currentStep > detail.steps.length) return failure(422, 'INVALID_STEP', 'currentStep must be a step of this recipe', [{ path: 'currentStep', message: `must be between 1 and ${detail.steps.length}` }])
      if (row.status === 'COMPLETED') return failure(409, 'CONFLICT', 'This cooking session is finished. Start cooking again to change it.')
      if (change.currentStep !== undefined) row.step = change.currentStep
      if (change.servings !== undefined) row.servings = change.servings
      return envelope(sessionOf(slug))
    }
    return failure(404, 'NOT_FOUND', `No route for ${method} ${path}`)
  }

  vi.stubGlobal('fetch', vi.fn(handler))
  return state
}
