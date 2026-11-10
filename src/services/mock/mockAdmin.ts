import type { Recipe } from '@/types/domain'
import type { AdminApi } from '../api/contracts'
import { ApiError } from '../api/errors'
import { db } from './db'
import { delay } from './delay'
import { filterRecipes, paginate } from './mockRecipes'

function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export const mockAdminApi: AdminApi = {
  async listRecipes(query = {}) {
    await delay()
    const scoped = !query.status || query.status === 'all' ? db.recipes : db.recipes.filter((r) => r.status === query.status)
    return paginate(filterRecipes(scoped, { ...query, sort: query.sort ?? 'newest' }), query.page, query.pageSize ?? 10)
  },

  async getRecipe(id) {
    await delay()
    const recipe = db.recipes.find((r) => r.id === id)
    if (!recipe) throw new ApiError('Recipe not found', 404)
    return structuredClone(recipe)
  },

  async saveRecipe(id, input) {
    await delay(600)
    const now = new Date().toISOString()
    if (id) {
      const index = db.recipes.findIndex((r) => r.id === id)
      const existing = db.recipes[index]
      if (!existing) throw new ApiError('Recipe not found', 404)
      const updated: Recipe = { ...existing, ...input, updatedAt: now }
      db.recipes[index] = updated
      return structuredClone(updated)
    }
    const created: Recipe = {
      ...input,
      id: `rcp-${String(db.recipes.length + 1).padStart(3, '0')}`,
      slug: input.slug || slugify(input.title.en),
      rating: 0,
      ratingCount: 0,
      cookedCount: 0,
      createdAt: now,
      updatedAt: now,
    }
    db.recipes.unshift(created)
    return structuredClone(created)
  },

  async reviewRecipe(id, { decision }) {
    await delay(500)
    const recipe = db.recipes.find((r) => r.id === id)
    if (!recipe) throw new ApiError('Recipe not found', 404)
    recipe.status = decision === 'approve' ? 'published' : decision === 'reject' ? 'rejected' : 'draft'
    recipe.updatedAt = new Date().toISOString()
    return structuredClone(recipe)
  },
}
