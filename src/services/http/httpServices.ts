/** Backend implementations: one call per endpoint of `/api/v1` (docs/API.md in swaadpath.api). */
import type {
  AdminCategory,
  AdminIngredient,
  AdminKitchenTest,
  AdminRecipeDetail,
  AdminRecipeRow,
  AdminUserDetail,
  AdminUserRow,
  AdminVersionDetail,
  AdminVersionRow,
  AuditEntry,
  CatalogueTranslationRow,
  DashboardStats,
  RecipeTranslationRow,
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
async function paginated<T>(path: string, query: object | undefined, signal?: AbortSignal): Promise<Paginated<T>> {
  const { data, meta } = await httpEnvelope<T[]>(path, { query, ...(signal ? { signal } : {}) })
  const m = meta as Partial<Paginated<T>>
  return { items: data, page: m.page ?? 1, pageSize: m.pageSize ?? data.length, total: m.total ?? data.length, totalPages: m.totalPages ?? 1 }
}

const slug = (value: string) => encodeURIComponent(value)

export const httpServices: Services = {
  recipes: {
    list: (query, options) => paginated<RecipeSummary>('/recipes', query, options?.signal),
    getBySlug: (value, lang, options) => http<RecipeDetail>(`/recipes/${slug(value)}`, { query: { lang }, ...(options?.signal ? { signal: options.signal } : {}) }),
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

  admin: {
    dashboard: () => http<DashboardStats>('/admin/dashboard/stats'),

    listRecipes: (query, options) => paginated<AdminRecipeRow>('/admin/recipes', query, options?.signal),
    getRecipe: (id) => http<AdminRecipeDetail>(`/admin/recipes/${slug(id)}`),
    createRecipe: (content) => http<AdminRecipeDetail>('/admin/recipes', { method: 'POST', body: { content } }),
    saveRecipe: (id, input) => http<AdminRecipeDetail>(`/admin/recipes/${slug(id)}`, { method: 'PATCH', body: input }),
    submitRecipe: (id, revision) => http<AdminRecipeDetail>(`/admin/recipes/${slug(id)}/submit`, { method: 'POST', body: { revision } }),
    discardDraft: (id) => http<AdminRecipeDetail>(`/admin/recipes/${slug(id)}/discard-draft`, { method: 'POST', body: {} }),
    verifyRecipe: (id, input) => http<AdminRecipeDetail>(`/admin/recipes/${slug(id)}/verify`, { method: 'POST', body: input }),
    rejectRecipe: (id, input) => http<AdminRecipeDetail>(`/admin/recipes/${slug(id)}/reject`, { method: 'POST', body: input }),
    publishRecipe: (id) => http<AdminRecipeDetail>(`/admin/recipes/${slug(id)}/publish`, { method: 'POST', body: {} }),
    archiveRecipe: (id) => http<AdminRecipeDetail>(`/admin/recipes/${slug(id)}/archive`, { method: 'POST', body: {} }),
    unarchiveRecipe: (id) => http<AdminRecipeDetail>(`/admin/recipes/${slug(id)}/unarchive`, { method: 'POST', body: {} }),
    setFeatured: (id, isFeatured) => http<AdminRecipeDetail>(`/admin/recipes/${slug(id)}/featured`, { method: 'PATCH', body: { isFeatured } }),
    deleteRecipe: (id) => http<void>(`/admin/recipes/${slug(id)}`, { method: 'DELETE' }),
    listVersions: (id) => http<AdminVersionRow[]>(`/admin/recipes/${slug(id)}/versions`),
    getVersion: (id, version) => http<AdminVersionDetail>(`/admin/recipes/${slug(id)}/versions/${version}`),
    listKitchenTests: (id) => http<AdminKitchenTest[]>(`/admin/recipes/${slug(id)}/kitchen-tests`),
    recordKitchenTest: (id, input) => http<{ tests: AdminKitchenTest[]; recipe: AdminRecipeDetail }>(`/admin/recipes/${slug(id)}/kitchen-tests`, { method: 'POST', body: input }),

    listCategories: () => http<AdminCategory[]>('/admin/categories'),
    createCategory: (input) => http<AdminCategory>('/admin/categories', { method: 'POST', body: input }),
    updateCategory: (id, patch) => http<AdminCategory>(`/admin/categories/${slug(id)}`, { method: 'PATCH', body: patch }),
    deleteCategory: (id) => http<void>(`/admin/categories/${slug(id)}`, { method: 'DELETE' }),

    listIngredients: ({ ids, ...rest }, options) => paginated<AdminIngredient>('/admin/ingredients', { ...rest, ...(ids === undefined ? {} : { ids: ids.join(',') }) }, options?.signal),
    createIngredient: (input) => http<AdminIngredient>('/admin/ingredients', { method: 'POST', body: input }),
    updateIngredient: (id, patch) => http<AdminIngredient>(`/admin/ingredients/${slug(id)}`, { method: 'PATCH', body: patch }),
    deleteIngredient: (id) => http<void>(`/admin/ingredients/${slug(id)}`, { method: 'DELETE' }),

    listTranslations: ((query: object) => paginated<RecipeTranslationRow | CatalogueTranslationRow>('/admin/translations', query)) as never,

    listUsers: (query) => paginated<AdminUserRow>('/admin/users', query),
    getUser: (id) => http<AdminUserDetail>(`/admin/users/${slug(id)}`),
    setUserActive: (id, isActive) => http<AdminUserRow>(`/admin/users/${slug(id)}/status`, { method: 'PATCH', body: { isActive } }),
    setUserRole: (id, role) => http<AdminUserRow>(`/admin/users/${slug(id)}/role`, { method: 'PATCH', body: { role } }),

    listAudit: (query) => paginated<AuditEntry>('/admin/audit', query),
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
