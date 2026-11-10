/**
 * In-memory mock database. Per-user state (favourites, cooking sessions, session user) is
 * persisted to localStorage so the prototype feels real across reloads.
 */
import { storage } from '@/lib/storage'
import type { CookingSession, Recipe, User } from '@/types/domain'
import { recipes } from './data/recipes'

const KEYS = {
  favorites: 'swaadpath.mock.favorites',
  sessions: 'swaadpath.mock.sessions',
  user: 'swaadpath.mock.user',
}

const day = 24 * 60 * 60 * 1000
const iso = (offsetDays: number) => new Date(Date.now() - offsetDays * day).toISOString()

/** Seed history so My Cooking has something to show on first visit. */
function seedSessions(): CookingSession[] {
  const pick = (slug: string) => recipes.find((r) => r.slug === slug)!
  const seeds: Array<[string, number, number | null, number]> = [
    ['paneer-butter-masala', 3, null, 0.1],
    ['masala-chai', 4, 1, 1],
    ['dal-tadka', 6, 2, 2],
    ['vegetable-upma', 3, 4, 4],
    ['pav-bhaji', 5, 6, 6],
  ]
  return seeds.map(([slug, step, completedDaysAgo, updatedDaysAgo]) => {
    const recipe = pick(slug)
    return {
      id: `ses-${slug}`,
      recipeId: recipe.id,
      recipeSlug: slug,
      currentStep: completedDaysAgo === null ? step : recipe.steps.length,
      totalSteps: recipe.steps.length,
      startedAt: iso(updatedDaysAgo + 0.05),
      updatedAt: iso(updatedDaysAgo),
      completedAt: completedDaysAgo === null ? null : iso(completedDaysAgo),
    }
  })
}

export const db = {
  recipes: structuredClone(recipes) as Recipe[],

  get favorites(): string[] {
    return storage.get<string[]>(KEYS.favorites, ['rcp-001', 'rcp-004', 'rcp-007'])
  },
  set favorites(ids: string[]) {
    storage.set(KEYS.favorites, ids)
  },

  get sessions(): CookingSession[] {
    return storage.get<CookingSession[]>(KEYS.sessions, seedSessions())
  },
  set sessions(value: CookingSession[]) {
    storage.set(KEYS.sessions, value)
  },

  get user(): User | null {
    return storage.get<User | null>(KEYS.user, null)
  },
  set user(value: User | null) {
    if (value) storage.set(KEYS.user, value)
    else storage.remove(KEYS.user)
  },
}
