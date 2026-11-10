import type { Paginated, Recipe, RecipeSummary } from '@/types/domain'
import type { RecipeQuery, RecipesApi } from '../api/contracts'
import { ApiError } from '../api/errors'
import { categories } from './data/categories'
import { db } from './db'
import { delay } from './delay'

export function toSummary(recipe: Recipe): RecipeSummary {
  const { ingredients: _i, steps: _s, equipment: _e, author: _a, status: _st, createdAt: _c, updatedAt: _u, ...summary } = recipe
  return summary
}

export function filterRecipes(source: Recipe[], query: RecipeQuery = {}): Recipe[] {
  const search = query.search?.trim().toLowerCase()
  const category = query.category ? categories.find((c) => c.slug === query.category) : undefined

  const result = source.filter((recipe) => {
    if (search) {
      const haystack = [recipe.title.en, recipe.title.hi, recipe.region.en, ...recipe.tags, ...recipe.ingredients.map((i) => i.name.en)]
        .join(' ')
        .toLowerCase()
      if (!haystack.includes(search)) return false
    }
    if (query.category && recipe.categoryId !== category?.id) return false
    if (query.diet && recipe.diet !== query.diet) return false
    if (query.difficulty && recipe.difficulty !== query.difficulty) return false
    if (query.maxMinutes && recipe.prepMinutes + recipe.cookMinutes > query.maxMinutes) return false
    if (query.featured && !recipe.isFeatured) return false
    return true
  })

  const sorters: Record<NonNullable<RecipeQuery['sort']>, (a: Recipe, b: Recipe) => number> = {
    popular: (a, b) => b.cookedCount - a.cookedCount,
    rating: (a, b) => b.rating - a.rating || b.ratingCount - a.ratingCount,
    quickest: (a, b) => a.prepMinutes + a.cookMinutes - (b.prepMinutes + b.cookMinutes),
    newest: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
  }
  return result.sort(sorters[query.sort ?? 'popular'])
}

export function paginate<T>(items: T[], page = 1, pageSize = 24): Paginated<T> {
  const start = (page - 1) * pageSize
  return { items: items.slice(start, start + pageSize), total: items.length, page, pageSize }
}

export const mockRecipesApi: RecipesApi = {
  async list(query) {
    await delay()
    const published = db.recipes.filter((r) => r.status === 'published')
    const filtered = filterRecipes(published, query)
    const page = paginate(filtered, query?.page, query?.pageSize)
    return { ...page, items: page.items.map(toSummary) }
  },

  async getBySlug(slug) {
    await delay()
    const recipe = db.recipes.find((r) => r.slug === slug && r.status === 'published')
    if (!recipe) throw new ApiError('Recipe not found', 404)
    return structuredClone(recipe)
  },

  async listCategories() {
    await delay(200)
    return categories.map((category) => ({
      ...category,
      recipeCount: db.recipes.filter((r) => r.categoryId === category.id && r.status === 'published').length,
    }))
  },
}
