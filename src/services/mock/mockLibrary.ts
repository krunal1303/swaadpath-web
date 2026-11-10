import type { LibraryApi } from '../api/contracts'
import { db } from './db'
import { delay } from './delay'

export const mockLibraryApi: LibraryApi = {
  async listFavoriteIds() {
    await delay(200)
    return db.favorites
  },

  async toggleFavorite(recipeId) {
    await delay(150)
    const current = db.favorites
    const isFavorite = !current.includes(recipeId)
    db.favorites = isFavorite ? [recipeId, ...current] : current.filter((id) => id !== recipeId)
    return { recipeId, isFavorite }
  },

  async listCookingSessions() {
    await delay()
    return [...db.sessions].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  },

  async saveCookingProgress({ recipeId, recipeSlug, currentStep, totalSteps }) {
    await delay(120)
    const now = new Date().toISOString()
    const sessions = db.sessions
    const existing = sessions.find((s) => s.recipeId === recipeId && !s.completedAt)
    const session = {
      id: existing?.id ?? `ses-${recipeSlug}-${Date.now()}`,
      recipeId,
      recipeSlug,
      currentStep,
      totalSteps,
      startedAt: existing?.startedAt ?? now,
      updatedAt: now,
      completedAt: currentStep >= totalSteps ? now : null,
    }
    db.sessions = [session, ...sessions.filter((s) => s.id !== session.id)]
    return session
  },

  async getStats() {
    await delay(200)
    const completed = db.sessions.filter((s) => s.completedAt)
    const minutes = completed.reduce((sum, s) => {
      const recipe = db.recipes.find((r) => r.id === s.recipeId)
      return sum + (recipe ? recipe.prepMinutes + recipe.cookMinutes : 0)
    }, 0)
    return {
      recipesCooked: completed.length + 9,
      minutesCooked: minutes + 340,
      currentStreak: 4,
      skillsLearned: 7,
    }
  },
}
