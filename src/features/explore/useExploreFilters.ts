import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import type { RecipeQuery, RecipeSort } from '@/services'

export const DIETS = ['vegetarian', 'eggetarian', 'non-vegetarian', 'vegan'] as const
export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const
export const TIMES = ['20', '30', '60'] as const
export const SORTS = ['popular', 'quickest', 'newest', 'name'] as const

export interface ExploreFilters {
  q: string
  category: string
  cuisine: string
  diet: (typeof DIETS)[number] | ''
  difficulty: (typeof DIFFICULTIES)[number] | ''
  time: (typeof TIMES)[number] | ''
  sort: RecipeSort
}

const defaults: ExploreFilters = { q: '', category: '', cuisine: '', diet: '', difficulty: '', time: '', sort: 'popular' }
export const PAGE_SIZE = 12

/** A URL value is only used if it is one the API accepts; anything else (a stale or hand-edited link) is ignored. */
function pick<T extends string>(value: string | null, allowed: readonly T[], fallback: T | ''): T | '' {
  return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : fallback
}

const slug = (value: string | null) => (value !== null && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value) && value.length <= 80 ? value : '')

/** Explore filters live in the URL so results are shareable and survive back/forward. */
export function useExploreFilters() {
  const [params, setParams] = useSearchParams()

  const filters = useMemo<ExploreFilters>(
    () => ({
      q: (params.get('q') ?? '').slice(0, 80),
      category: slug(params.get('category')),
      cuisine: slug(params.get('cuisine')),
      diet: pick(params.get('diet'), DIETS, ''),
      difficulty: pick(params.get('difficulty'), DIFFICULTIES, ''),
      time: pick(params.get('time'), TIMES, ''),
      sort: pick(params.get('sort'), SORTS, defaults.sort) || defaults.sort,
    }),
    [params],
  )

  const update = useCallback(
    (patch: Partial<ExploreFilters>) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          for (const [key, value] of Object.entries(patch)) {
            if (!value || value === defaults[key as keyof ExploreFilters]) next.delete(key)
            else next.set(key, value)
          }
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  const clear = useCallback(() => setParams(filters.q ? { q: filters.q } : {}, { replace: true }), [setParams, filters.q])

  /** Panel filters only (search and category are shown separately). */
  const activeCount = [filters.diet, filters.difficulty, filters.time, filters.cuisine].filter(Boolean).length + (filters.sort !== defaults.sort ? 1 : 0)

  const query: RecipeQuery = {
    // The API needs at least 2 characters; a single typed letter shows everything until the next one.
    q: filters.q.trim().length >= 2 ? filters.q.trim() : undefined,
    category: filters.category || undefined,
    cuisine: filters.cuisine || undefined,
    diet: filters.diet || undefined,
    difficulty: filters.difficulty || undefined,
    maxTime: filters.time ? Number(filters.time) : undefined,
    sort: filters.sort,
    pageSize: PAGE_SIZE,
  }

  return { filters, update, clear, activeCount, query }
}
