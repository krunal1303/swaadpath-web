/** Backend implementations: one call per endpoint of `/api/v1` (docs/API.md in swaadpath.api). */
import type {
  Category,
  ContributionDetail,
  ContributionSummary,
  ContributionTerms,
  CookingSession,
  Cuisine,
  FavoriteRecipe,
  Paginated,
  RecipeDetail,
  RecipeSummary,
  ReviewDetail,
  ReviewLookups,
  ReviewQueueItem,
  User,
} from '@/types/domain'
import { ApiError } from '../api/errors'
import type { Services } from '../api/contracts'
import { http, httpEnvelope } from './client'

/** List endpoints return `data: []` plus pagination in `meta`; the UI wants `{ items, total, ... }`. */
async function paginated<T>(path: string, query: object | undefined): Promise<Paginated<T>> {
  const { data, meta } = await httpEnvelope<T[]>(path, { query })
  const m = meta as Partial<Paginated<T>>
  return { items: data, page: m.page ?? 1, pageSize: m.pageSize ?? data.length, total: m.total ?? data.length, totalPages: m.totalPages ?? 1 }
}

const slug = (value: string) => encodeURIComponent(value)

export const httpServices: Services = {
  recipes: {
    list: (query) => paginated<RecipeSummary>('/recipes', query),
    getBySlug: (value, lang) => http<RecipeDetail>(`/recipes/${slug(value)}`, { query: { lang } }),
    listCategories: (lang) => http<Category[]>('/categories', { query: { lang } }),
    listCuisines: () => http<Cuisine[]>('/cuisines'),
  },

  library: {
    listFavoriteSlugs: () => http<string[]>('/me/favorites/slugs'),
    listFavorites: (query) => paginated<FavoriteRecipe>('/me/favorites', query),
    addFavorite: async (value) => {
      await http<unknown>(`/me/favorites/${slug(value)}`, { method: 'PUT' })
    },
    removeFavorite: (value) => http<void>(`/me/favorites/${slug(value)}`, { method: 'DELETE' }),

    listCookingSessions: (query) => paginated<CookingSession>('/me/cooking', query),
    startCooking: (value, { servings, lang }) =>
      http<CookingSession>(`/me/cooking/${slug(value)}/start`, { method: 'POST', query: { lang }, body: servings === undefined ? {} : { servings } }),
    updateCooking: (value, input, lang) => http<CookingSession>(`/me/cooking/${slug(value)}`, { method: 'PATCH', query: { lang }, body: input }),
    completeCooking: (value, lang) => http<CookingSession>(`/me/cooking/${slug(value)}/complete`, { method: 'POST', query: { lang } }),
  },

  contributions: {
    getTerms: () => http<ContributionTerms>('/contributions/terms'),
    list: (query) => paginated<ContributionSummary>('/contributions', query),
    get: (id) => http<ContributionDetail>(`/contributions/${slug(id)}`),
    create: (input) => http<ContributionDetail>('/contributions', { method: 'POST', body: input }),
    update: (id, input) => http<ContributionDetail>(`/contributions/${slug(id)}`, { method: 'PATCH', body: input }),
    submit: (id, input) => http<ContributionDetail>(`/contributions/${slug(id)}/submit`, { method: 'POST', body: input }),
    withdraw: (id) => http<ContributionDetail>(`/contributions/${slug(id)}/withdraw`, { method: 'POST', body: {} }),
    remove: (id) => http<void>(`/contributions/${slug(id)}`, { method: 'DELETE' }),
  },

  review: {
    list: (query) => paginated<ReviewQueueItem>('/admin/contributions', query),
    get: (id) => http<ReviewDetail>(`/admin/contributions/${slug(id)}`),
    lookups: () => http<ReviewLookups>('/admin/contributions/lookups'),
    requestChanges: (id, notes) => http<ReviewDetail>(`/admin/contributions/${slug(id)}/request-changes`, { method: 'POST', body: { notes } }),
    accept: (id, input) => http<{ recipeId: string; contribution: ReviewDetail }>(`/admin/contributions/${slug(id)}/accept`, { method: 'POST', body: input }),
    reject: (id, notes) => http<ReviewDetail>(`/admin/contributions/${slug(id)}/reject`, { method: 'POST', body: { notes } }),
  },

  auth: {
    async getCurrentUser() {
      try {
        return (await http<{ user: User }>('/auth/me')).user
      } catch (error) {
        if (error instanceof ApiError && error.isUnauthorized) return null
        throw error
      }
    },
    async login(input) {
      return (await http<{ user: User }>('/auth/login', { method: 'POST', body: input })).user
    },
    async register(input) {
      return (await http<{ user: User }>('/auth/register', { method: 'POST', body: input })).user
    },
    logout: () => http<void>('/auth/logout', { method: 'POST' }),
  },
}
