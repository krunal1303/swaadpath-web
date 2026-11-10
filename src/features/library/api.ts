import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/services'

export const libraryKeys = {
  favorites: ['library', 'favorites'] as const,
  sessions: ['library', 'sessions'] as const,
  stats: ['library', 'stats'] as const,
}

export function useFavoriteIds() {
  return useQuery({ queryKey: libraryKeys.favorites, queryFn: () => api.library.listFavoriteIds() })
}

/** Optimistic toggle — the heart responds instantly and rolls back if the request fails. */
export function useToggleFavorite() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (recipeId: string) => api.library.toggleFavorite(recipeId),
    onMutate: async (recipeId) => {
      await queryClient.cancelQueries({ queryKey: libraryKeys.favorites })
      const previous = queryClient.getQueryData<string[]>(libraryKeys.favorites) ?? []
      const next = previous.includes(recipeId) ? previous.filter((id) => id !== recipeId) : [recipeId, ...previous]
      queryClient.setQueryData(libraryKeys.favorites, next)
      return { previous }
    },
    onError: (_error, _id, context) => {
      if (context) queryClient.setQueryData(libraryKeys.favorites, context.previous)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: libraryKeys.favorites }),
  })
}

export function useCookingSessions() {
  return useQuery({ queryKey: libraryKeys.sessions, queryFn: () => api.library.listCookingSessions() })
}

export function useSaveCookingProgress() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: api.library.saveCookingProgress,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: libraryKeys.sessions })
      void queryClient.invalidateQueries({ queryKey: libraryKeys.stats })
    },
  })
}

export function useCookingStats() {
  return useQuery({ queryKey: libraryKeys.stats, queryFn: () => api.library.getStats() })
}
