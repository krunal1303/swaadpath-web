import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import type { RecipeQuery, RecipeSort } from '@/services'
import type { Diet, Difficulty } from '@/types/domain'

export interface ExploreFilters {
  q: string
  category: string
  diet: Diet | ''
  difficulty: Difficulty | ''
  time: '' | '20' | '30' | '60'
  sort: RecipeSort
}

const defaults: ExploreFilters = { q: '', category: '', diet: '', difficulty: '', time: '', sort: 'popular' }

/** Explore filters live in the URL so results are shareable and survive back/forward. */
export function useExploreFilters() {
  const [params, setParams] = useSearchParams()

  const filters = useMemo<ExploreFilters>(
    () => ({
      q: params.get('q') ?? defaults.q,
      category: params.get('category') ?? defaults.category,
      diet: (params.get('diet') as ExploreFilters['diet']) ?? defaults.diet,
      difficulty: (params.get('difficulty') as ExploreFilters['difficulty']) ?? defaults.difficulty,
      time: (params.get('time') as ExploreFilters['time']) ?? defaults.time,
      sort: (params.get('sort') as RecipeSort) ?? defaults.sort,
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
  const activeCount = [filters.diet, filters.difficulty, filters.time].filter(Boolean).length + (filters.sort !== 'popular' ? 1 : 0)

  const query: RecipeQuery = {
    search: filters.q || undefined,
    category: filters.category || undefined,
    diet: filters.diet || undefined,
    difficulty: filters.difficulty || undefined,
    maxMinutes: filters.time ? Number(filters.time) : undefined,
    sort: filters.sort,
    pageSize: 60,
  }

  return { filters, update, clear, activeCount, query }
}
