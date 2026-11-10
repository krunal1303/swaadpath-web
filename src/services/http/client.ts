/**
 * Minimal fetch wrapper for the real backend. Kept dependency-free on purpose.
 * The Hono backend is expected to return JSON and use standard HTTP status codes.
 */
import { env } from '@/lib/env'
import { ApiError } from '../api/errors'
import { tokenStore } from '../tokenStore'

type Query = Record<string, string | number | boolean | undefined | null>

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  query?: object
  body?: unknown
  signal?: AbortSignal
}

function buildUrl(path: string, query?: object): string {
  const url = new URL(path.replace(/^\//, ''), env.apiBaseUrl.endsWith('/') ? env.apiBaseUrl : `${env.apiBaseUrl}/`)
  for (const [key, value] of Object.entries((query ?? {}) as Query)) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value))
  }
  return url.toString()
}

export async function http<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = tokenStore.get()
  const response = await fetch(buildUrl(path, options.query), {
    method: options.method ?? 'GET',
    signal: options.signal,
    headers: {
      Accept: 'application/json',
      ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  })

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { message?: string; code?: string } | null
    throw new ApiError(payload?.message ?? response.statusText, response.status, payload?.code)
  }

  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}
