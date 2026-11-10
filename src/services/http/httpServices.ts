/**
 * Real backend implementations. Each method documents the REST endpoint the Hono API should expose.
 * Activate with VITE_API_MODE=http.
 */
import type { Category, ChatMessage, CookingSession, Paginated, Recipe, RecipeSummary, User, UserStats } from '@/types/domain'
import type { Services } from '../api/contracts'
import { tokenStore } from '../tokenStore'
import { http } from './client'

export const httpServices: Services = {
  recipes: {
    list: (query) => http<Paginated<RecipeSummary>>('/recipes', { query }), // GET /recipes?search&category&diet&difficulty&maxMinutes&sort&page&pageSize
    getBySlug: (slug) => http<Recipe>(`/recipes/${encodeURIComponent(slug)}`), // GET /recipes/:slug
    listCategories: () => http<Category[]>('/categories'), // GET /categories
  },

  library: {
    listFavoriteIds: () => http<string[]>('/me/favorites'), // GET /me/favorites
    toggleFavorite: (recipeId) => http(`/me/favorites/${recipeId}/toggle`, { method: 'POST' }), // POST /me/favorites/:recipeId/toggle
    listCookingSessions: () => http<CookingSession[]>('/me/cooking-sessions'), // GET /me/cooking-sessions
    saveCookingProgress: (input) => http<CookingSession>('/me/cooking-sessions', { method: 'PUT', body: input }), // PUT /me/cooking-sessions
    getStats: () => http<UserStats>('/me/stats'), // GET /me/stats
  },

  auth: {
    async login(input) {
      const session = await http<{ user: User; token: string }>('/auth/login', { method: 'POST', body: input })
      tokenStore.set(session.token)
      return session
    },
    async register(input) {
      const session = await http<{ user: User; token: string }>('/auth/register', { method: 'POST', body: input })
      tokenStore.set(session.token)
      return session
    },
    requestPasswordReset: (email) => http<void>('/auth/password-reset', { method: 'POST', body: { email } }),
    async logout() {
      await http<void>('/auth/logout', { method: 'POST' }).finally(() => tokenStore.clear())
    },
    getCurrentUser: () => (tokenStore.get() ? http<User>('/me') : Promise.resolve(null)), // GET /me
    updatePreferences: (input) => http<User>('/me/preferences', { method: 'PATCH', body: input }),
  },

  assistant: {
    sendMessage: (input) => http<ChatMessage>('/assistant/messages', { method: 'POST', body: input }), // POST /assistant/messages
  },

  admin: {
    listRecipes: (query) => http<Paginated<Recipe>>('/admin/recipes', { query }),
    getRecipe: (id) => http<Recipe>(`/admin/recipes/${id}`),
    saveRecipe: (id, input) =>
      id ? http<Recipe>(`/admin/recipes/${id}`, { method: 'PUT', body: input }) : http<Recipe>('/admin/recipes', { method: 'POST', body: input }),
    reviewRecipe: (id, decision) => http<Recipe>(`/admin/recipes/${id}/review`, { method: 'POST', body: decision }),
  },
}
