/**
 * The one place that talks to the backend.
 *  - Same-origin `/api/v1` requests (through the Vercel proxy, or Vite's in development); the browser attaches
 *    `Origin` itself, which the backend's CSRF check requires on writes. No API host is hardcoded.
 *  - Authentication is the server's HttpOnly session cookie (`credentials: 'include'`). No token is ever read,
 *    stored or sent from JavaScript.
 *  - Understands the real envelope: `{ success, message, data, meta }` and `{ success: false, code, message, errors }`.
 */
import { env } from '@/lib/env'
import { ApiError, type FieldError } from '../api/errors'

type Query = Record<string, string | number | boolean | undefined | null>

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  query?: object
  body?: unknown
  signal?: AbortSignal
}

export interface Envelope<T> {
  data: T
  meta: Record<string, unknown>
}

function buildUrl(path: string, query?: object): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries((query ?? {}) as Query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  }
  const search = params.toString()
  return `${env.apiBaseUrl}${path.startsWith('/') ? path : `/${path}`}${search ? `?${search}` : ''}`
}

interface ErrorBody {
  message?: string
  code?: string
  errors?: FieldError[]
}

async function toApiError(response: Response): Promise<ApiError> {
  let body: ErrorBody | null = null
  try {
    body = (await response.json()) as ErrorBody | null
  } catch {
    body = null
  }
  const retryAfter = Number(response.headers.get('Retry-After'))
  return new ApiError(
    body?.message ?? (response.statusText || 'Request failed'),
    response.status,
    body?.code,
    Array.isArray(body?.errors) ? body.errors : [],
    Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
  )
}

/** Returns `data` and `meta` of a successful response. 204 responses have no data (undefined). */
export async function httpEnvelope<T>(path: string, options: RequestOptions = {}): Promise<Envelope<T>> {
  let response: Response
  try {
    response = await fetch(buildUrl(path, options.query), {
      method: options.method ?? 'GET',
      signal: options.signal,
      credentials: 'include',
      // Responses are per user and per moment (the API sends no-store too): never reuse one from the HTTP cache.
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError('Network error', 0, 'NETWORK_ERROR')
  }

  if (!response.ok) throw await toApiError(response)
  if (response.status === 204) return { data: undefined as T, meta: {} }

  let body: { data?: T; meta?: Record<string, unknown> } | null
  try {
    body = (await response.json()) as { data?: T; meta?: Record<string, unknown> } | null
  } catch {
    throw new ApiError('The server sent an unreadable response', response.status, 'INVALID_RESPONSE')
  }
  if (body === null || typeof body !== 'object' || !('data' in body)) throw new ApiError('The server sent an unexpected response', response.status, 'INVALID_RESPONSE')
  return { data: body.data as T, meta: body.meta ?? {} }
}

export async function http<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return (await httpEnvelope<T>(path, options)).data
}
