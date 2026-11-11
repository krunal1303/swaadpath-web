import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, isApiError } from '../api/errors'
import { http, httpEnvelope } from './client'
import { httpServices } from './httpServices'

function respond(body: unknown, init: ResponseInit = {}) {
  return new Response(body === null ? null : JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' }, ...init })
}

const fetchMock = vi.fn<typeof fetch>()
/** A fresh Response per call (a body can only be read once). */
const reply = (body: unknown, init: ResponseInit = {}) => fetchMock.mockImplementation(() => Promise.resolve(respond(body, init)))
beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  vi.unstubAllGlobals()
})

const lastCall = () => {
  const [url, init] = fetchMock.mock.calls.at(-1) ?? []
  return { url: String(url), init: (init ?? {}) as RequestInit & { headers: Record<string, string> } }
}

describe('HTTP client', () => {
  it('calls the same-origin /api/v1 prefix with cookies, and never sends a token', async () => {
    window.localStorage.setItem('swaadpath.token', 'leftover-token')
    reply({ success: true, message: 'OK', data: [] })
    await http('/recipes', { query: { q: 'dal', page: 2, empty: '', missing: undefined } })
    const { url, init } = lastCall()
    expect(url).toBe('/api/v1/recipes?q=dal&page=2')
    expect(url).not.toMatch(/^https?:/) // the API host never appears in the browser
    expect(init.credentials).toBe('include')
    expect(init.headers).not.toHaveProperty('Authorization')
    expect(Object.keys(init.headers).map((k) => k.toLowerCase())).not.toContain('authorization')
  })

  it('sends JSON bodies with a JSON content type, and nothing extra on reads', async () => {
    reply({ success: true, message: 'OK', data: { ok: true } })
    await http('/me/cooking/dal/start', { method: 'POST', body: { servings: 6 } })
    expect(lastCall().init.method).toBe('POST')
    expect(lastCall().init.headers['Content-Type']).toBe('application/json')
    expect(lastCall().init.body).toBe('{"servings":6}')
    await http('/recipes')
    expect(lastCall().init.headers).not.toHaveProperty('Content-Type')
  })

  it('unwraps the success envelope into data and meta', async () => {
    reply({ success: true, message: 'Recipes fetched successfully', data: [{ slug: 'a' }], meta: { page: 1, total: 1 } })
    const result = await httpEnvelope<{ slug: string }[]>('/recipes')
    expect(result.data).toEqual([{ slug: 'a' }])
    expect(result.meta).toEqual({ page: 1, total: 1 })
  })

  it('treats 204 as success with no data', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
    await expect(http('/me/favorites/dal', { method: 'DELETE' })).resolves.toBeUndefined()
  })

  it.each([
    [400, 'VALIDATION_ERROR', 'isValidation'],
    [401, 'UNAUTHENTICATED', 'isUnauthorized'],
    [403, 'CSRF_REJECTED', 'isForbidden'],
    [404, 'NOT_FOUND', 'isNotFound'],
    [409, 'CONFLICT', 'isConflict'],
    [422, 'INVALID_STEP', 'isValidation'],
    [429, 'RATE_LIMITED', 'isRateLimited'],
  ] as const)('maps the %i error envelope (%s) to a typed ApiError', async (status, code, flag) => {
    reply({ success: false, message: `Message for ${code}`, code, errors: [{ path: 'currentStep', message: 'must be between 1 and 3' }], requestId: 'r1' }, { status, headers: { 'Content-Type': 'application/json', 'Retry-After': '15' } })
    const error = await http('/x').catch((e: unknown) => e)
    expect(isApiError(error)).toBe(true)
    const api = error as ApiError
    expect(api).toMatchObject({ status, code, message: `Message for ${code}`, fieldErrors: [{ path: 'currentStep', message: 'must be between 1 and 3' }] })
    expect(api[flag]).toBe(true)
    expect(api.retryAfterSeconds).toBe(15)
  })

  it('survives non-JSON error bodies (a proxy error page)', async () => {
    fetchMock.mockResolvedValue(new Response('<html>Bad gateway</html>', { status: 502, statusText: 'Bad Gateway' }))
    const error = (await http('/x').catch((e: unknown) => e)) as ApiError
    expect(error).toMatchObject({ status: 502, message: 'Bad Gateway', fieldErrors: [] })
  })

  it('reports a dropped connection as a network error, not a crash', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    const error = (await http('/x').catch((e: unknown) => e)) as ApiError
    expect(error).toMatchObject({ status: 0, code: 'NETWORK_ERROR' })
    expect(error.isNetwork).toBe(true)
  })

  it('rejects a success response that is not the envelope', async () => {
    reply({ unexpected: true })
    await expect(http('/x')).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
    fetchMock.mockResolvedValue(new Response('not json', { status: 200 }))
    await expect(http('/x')).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })
})

describe('service layer', () => {
  it('auth.getCurrentUser: a signed-out visitor is null (401), any other failure is an error', async () => {
    fetchMock.mockResolvedValueOnce(respond({ success: false, message: 'Please sign in', code: 'UNAUTHENTICATED', errors: [], requestId: 'r' }, { status: 401 }))
    await expect(httpServices.auth.getCurrentUser()).resolves.toBeNull()
    fetchMock.mockResolvedValueOnce(respond({ success: false, message: 'Boom', code: 'INTERNAL_ERROR', errors: [], requestId: 'r' }, { status: 500 }))
    await expect(httpServices.auth.getCurrentUser()).rejects.toMatchObject({ status: 500 })
    fetchMock.mockResolvedValueOnce(respond({ success: true, message: 'OK', data: { user: { id: 'u', name: 'A', email: 'a@b.co', role: 'USER' } } }))
    await expect(httpServices.auth.getCurrentUser()).resolves.toMatchObject({ role: 'USER' })
  })

  it('list endpoints become { items, page, pageSize, total, totalPages }', async () => {
    reply({ success: true, message: 'OK', data: [{ slug: 'a' }, { slug: 'b' }], meta: { page: 2, pageSize: 2, total: 5, totalPages: 3, language: 'en' } })
    await expect(httpServices.recipes.list({ page: 2, pageSize: 2, lang: 'en' })).resolves.toEqual({ items: [{ slug: 'a' }, { slug: 'b' }], page: 2, pageSize: 2, total: 5, totalPages: 3 })
    expect(lastCall().url).toBe('/api/v1/recipes?page=2&pageSize=2&lang=en')
  })

  it('addresses recipes by (encoded) slug and passes the language', async () => {
    reply({ success: true, message: 'OK', data: { slug: 'dal-tadka' } })
    await httpServices.recipes.getBySlug('dal-tadka', 'hi')
    expect(lastCall().url).toBe('/api/v1/recipes/dal-tadka?lang=hi')
    await httpServices.library.addFavorite('a/b c')
    expect(lastCall().url).toBe('/api/v1/me/favorites/a%2Fb%20c')
    expect(lastCall().init.method).toBe('PUT')
  })

  it('maps the cooking calls to the documented endpoints and bodies', async () => {
    reply({ success: true, message: 'OK', data: {} })
    await httpServices.library.startCooking('dal', { servings: 6, lang: 'en' })
    expect([lastCall().url, lastCall().init.method, lastCall().init.body]).toEqual(['/api/v1/me/cooking/dal/start?lang=en', 'POST', '{"servings":6}'])
    await httpServices.library.updateCooking('dal', { currentStep: 2 }, 'hi')
    expect([lastCall().url, lastCall().init.method, lastCall().init.body]).toEqual(['/api/v1/me/cooking/dal?lang=hi', 'PATCH', '{"currentStep":2}'])
    await httpServices.library.completeCooking('dal', 'en')
    expect([lastCall().url, lastCall().init.method]).toEqual(['/api/v1/me/cooking/dal/complete?lang=en', 'POST'])
  })
})
