import { vi } from 'vitest'
import type { Category, CookingSession, RecipeDetail, User } from '@/types/domain'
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

export interface FakeApi {
  calls: Call[]
  user: User | null
  recipes: RecipeDetail[]
  categories: Category[]
  favorites: string[]
  sessions: Map<string, SessionRow>
  /** Make the next request whose path starts with `path` fail with this status/code. */
  failNext: (path: string, status: number, code?: string) => void
  callsTo: (method: string, path: RegExp | string) => Call[]
}

const envelope = (data: unknown, meta?: object, status = 200) =>
  new Response(JSON.stringify({ success: true, message: 'OK', data, ...(meta ? { meta } : {}) }), { status, headers: { 'Content-Type': 'application/json' } })

const failure = (status: number, code: string, message: string, errors: { path: string; message: string }[] = [], headers: Record<string, string> = {}) =>
  new Response(JSON.stringify({ success: false, message, code, errors, requestId: 'test-request' }), { status, headers: { 'Content-Type': 'application/json', ...headers } })

export function installFakeApi(initial: { user?: User | null; recipes?: RecipeDetail[]; categories?: Category[]; favorites?: string[]; sessions?: Record<string, Partial<SessionRow>> } = {}): FakeApi {
  const failures: { path: string; status: number; code: string }[] = []
  const state: FakeApi = {
    calls: [],
    user: initial.user ?? null,
    recipes: initial.recipes ?? [],
    categories: initial.categories ?? [],
    favorites: [...(initial.favorites ?? [])],
    sessions: new Map(Object.entries(initial.sessions ?? {}).map(([slug, row]) => [slug, { step: 1, servings: null, status: 'IN_PROGRESS', times: 0, completedAt: null, ...row }])),
    failNext: (path, status, code = 'INTERNAL_ERROR') => void failures.push({ path, status, code }),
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
      if (q.get('category')) items = items.filter((r) => r.category.slug === q.get('category'))
      if (q.get('featured') === 'true') items = items.filter((r) => r.isFeatured)
      if (q.get('difficulty')) items = items.filter((r) => r.difficulty === q.get('difficulty')?.toUpperCase())
      const { slice, meta } = page(items.map(summaryOf), q)
      return envelope(slice, meta)
    }
    if ((m = path.match(/^\/recipes\/([^/]+)$/)) && method === 'GET') {
      const found = state.recipes.find((r) => r.slug === m?.[1])
      return found ? envelope(found, { language: q.get('lang') ?? 'en' }) : failure(404, 'NOT_FOUND', 'Recipe not found')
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
