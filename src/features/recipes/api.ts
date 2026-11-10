import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api, type RecipeQuery } from '@/services'

export const recipeKeys = {
  all: ['recipes'] as const,
  list: (query: RecipeQuery) => ['recipes', 'list', query] as const,
  detail: (slug: string) => ['recipes', 'detail', slug] as const,
  categories: ['categories'] as const,
}

export function useRecipes(query: RecipeQuery = {}) {
  return useQuery({
    queryKey: recipeKeys.list(query),
    queryFn: () => api.recipes.list(query),
    placeholderData: keepPreviousData,
  })
}

export function useRecipe(slug: string | undefined) {
  return useQuery({
    queryKey: recipeKeys.detail(slug ?? ''),
    queryFn: () => api.recipes.getBySlug(slug!),
    enabled: Boolean(slug),
  })
}

export function useCategories() {
  return useQuery({
    queryKey: recipeKeys.categories,
    queryFn: () => api.recipes.listCategories(),
    staleTime: 10 * 60_000,
  })
}
