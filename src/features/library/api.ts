import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useToast } from '@/components/ui'
import { useSession, privateKey } from '@/features/auth/api'
import { useLocale } from '@/hooks/useLocale'
import { api } from '@/services'
import type { CookingSession, Paginated } from '@/types/domain'

/** Everything here is private: it starts with `['me']`, is only fetched for a signed-in user, and is dropped on sign-out. */
export const libraryKeys = {
  favoriteSlugs: [...privateKey, 'favorites', 'slugs'] as const,
  favorites: (locale: string) => [...privateKey, 'favorites', 'list', locale] as const,
  allFavorites: [...privateKey, 'favorites'] as const,
  sessions: (status: string, locale: string) => [...privateKey, 'cooking', status, locale] as const,
  allSessions: [...privateKey, 'cooking'] as const,
}

const PAGE_SIZE = 12

/** Slugs of the signed-in user's favourites (empty for guests, without any request). */
export function useFavoriteSlugs() {
  const { user } = useSession()
  return useQuery({ queryKey: libraryKeys.favoriteSlugs, queryFn: () => api.library.listFavoriteSlugs(), enabled: Boolean(user) })
}

export function useFavorites() {
  const { user } = useSession()
  const { locale } = useLocale()
  return useInfiniteQuery({
    queryKey: libraryKeys.favorites(locale),
    queryFn: ({ pageParam }) => api.library.listFavorites({ page: pageParam, pageSize: PAGE_SIZE, lang: locale }),
    initialPageParam: 1,
    getNextPageParam: (last: Paginated<unknown>) => (last.page < last.totalPages ? last.page + 1 : undefined),
    enabled: Boolean(user),
  })
}

/** Sends a guest to sign in and brings them back to where they were. */
export function useSignInRedirect() {
  const navigate = useNavigate()
  const location = useLocation()
  return () => void navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`)
}

/**
 * Save / unsave. The heart responds instantly (optimistic) and rolls back if the request fails; guests are sent to
 * sign in instead of getting a failing request.
 */
export function useToggleFavorite() {
  const queryClient = useQueryClient()
  const { user, isLoading: sessionLoading } = useSession()
  const signIn = useSignInRedirect()
  const toast = useToast()
  const { t } = useTranslation()

  const mutation = useMutation({
    mutationKey: [...privateKey, 'toggle-favorite'],
    mutationFn: ({ slug, save }: { slug: string; save: boolean }) => (save ? api.library.addFavorite(slug) : api.library.removeFavorite(slug)),
    onMutate: async ({ slug, save }) => {
      await queryClient.cancelQueries({ queryKey: libraryKeys.favoriteSlugs })
      const previous = queryClient.getQueryData<string[]>(libraryKeys.favoriteSlugs) ?? []
      queryClient.setQueryData(libraryKeys.favoriteSlugs, save ? [slug, ...previous.filter((s) => s !== slug)] : previous.filter((s) => s !== slug))
      return { previous }
    },
    onError: (_error, _vars, context) => {
      if (context) queryClient.setQueryData(libraryKeys.favoriteSlugs, context.previous)
    },
    onSuccess: (_data, { save }) => {
      if (!save) toast.show(t('favorites.removed'))
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: libraryKeys.allFavorites }),
  })

  return {
    toggle: (slug: string, currentlySaved: boolean) => {
      // While the session is still being resolved we do not know yet whether this is a guest: ignore the tap (do not send a signed-in
      // user to the sign-in page). Once it is known, the next tap works.
      if (sessionLoading) return
      if (!user) return signIn()
      mutation.mutate({ slug, save: !currentlySaved })
    },
    isPending: mutation.isPending,
  }
}

export function useCookingSessions(status: 'in_progress' | 'completed') {
  const { user } = useSession()
  const { locale } = useLocale()
  return useQuery({
    queryKey: libraryKeys.sessions(status, locale),
    queryFn: () => api.library.listCookingSessions({ status, pageSize: 50, lang: locale }),
    enabled: Boolean(user),
  })
}

export function useStartCooking() {
  const queryClient = useQueryClient()
  const { locale } = useLocale()
  return useMutation({
    mutationKey: [...privateKey, 'start-cooking'],
    mutationFn: ({ slug, servings }: { slug: string; servings?: number | null }) => api.library.startCooking(slug, { servings, lang: locale }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: libraryKeys.allSessions }),
  })
}

/** Saves run one after another per recipe (a mutation scope), so quick taps cannot be applied out of order. */
export function useUpdateCooking(slug: string) {
  const queryClient = useQueryClient()
  const { locale } = useLocale()
  return useMutation({
    mutationKey: [...privateKey, 'update-cooking'],
    scope: { id: `cooking:${slug}` },
    mutationFn: (input: { currentStep?: number; servings?: number | null }) => api.library.updateCooking(slug, input, locale),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: libraryKeys.allSessions }),
  })
}

export function useCompleteCooking() {
  const queryClient = useQueryClient()
  const { locale } = useLocale()
  return useMutation({
    mutationKey: [...privateKey, 'complete-cooking'],
    mutationFn: (slug: string) => api.library.completeCooking(slug, locale),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: libraryKeys.allSessions }),
  })
}

/** The in-progress session for a recipe, if the user has one (from the cached in-progress list). */
export function findSession(sessions: Paginated<CookingSession> | undefined, slug: string): CookingSession | undefined {
  return sessions?.items.find((session) => session.recipe.slug === slug)
}
