import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { api, type RecipeQuery } from '@/services'
import { useLocale } from '@/hooks/useLocale'

/** Content is requested per language, so the locale is part of every key: switching language refetches. */
export const recipeKeys = {
  all: ['recipes'] as const,
  list: (locale: string, query: RecipeQuery) => ['recipes', 'list', locale, query] as const,
  detail: (locale: string, slug: string) => ['recipes', 'detail', locale, slug] as const,
  categories: (locale: string) => ['categories', locale] as const,
  cuisines: ['cuisines'] as const,
}

export function useRecipes(query: RecipeQuery = {}) {
  const { locale } = useLocale()
  return useQuery({
    queryKey: recipeKeys.list(locale, query),
    queryFn: ({ signal }) => api.recipes.list({ ...query, lang: locale }, { signal }),
    placeholderData: keepPreviousData,
  })
}

/** Explore: pages of results with a "Show more" button. */
export function useInfiniteRecipes(query: RecipeQuery) {
  const { locale } = useLocale()
  return useInfiniteQuery({
    queryKey: [...recipeKeys.list(locale, query), 'infinite'],
    queryFn: ({ pageParam, signal }) => api.recipes.list({ ...query, lang: locale, page: pageParam }, { signal }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
  })
}

export function useRecipe(slug: string | undefined) {
  const { locale } = useLocale()
  return useQuery({
    queryKey: recipeKeys.detail(locale, slug ?? ''),
    queryFn: ({ signal }) => api.recipes.getBySlug(slug ?? '', locale, { signal }),
    enabled: Boolean(slug),
  })
}

export function useCategories() {
  const { locale } = useLocale()
  return useQuery({
    queryKey: recipeKeys.categories(locale),
    queryFn: () => api.recipes.listCategories(locale),
    staleTime: 10 * 60_000,
  })
}

export function useCuisines() {
  return useQuery({ queryKey: recipeKeys.cuisines, queryFn: () => api.recipes.listCuisines(), staleTime: 10 * 60_000 })
}
