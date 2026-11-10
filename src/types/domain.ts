/**
 * Domain models shared by the client and admin apps.
 * These mirror the API contract the backend (Hono + Prisma) is expected to return.
 * Translatable content is delivered as a `Localized` object so the admin can edit
 * both languages and the client can switch language without refetching.
 */

export type Locale = 'en' | 'hi'

export type Localized = Record<Locale, string>

export type Difficulty = 'easy' | 'medium' | 'hard'
export type Diet = 'veg' | 'non-veg' | 'egg'
export type RecipeStatus = 'draft' | 'in_review' | 'published' | 'rejected'

export interface Category {
  id: string
  slug: string
  name: Localized
  description: Localized
  image: string
  recipeCount: number
}

export interface IngredientItem {
  id: string
  ingredientId: string
  name: Localized
  /** Quantity for the recipe's base servings. `null` means "to taste". */
  quantity: number | null
  unit: string
  note?: Localized
  group?: Localized
}

export interface RecipeStep {
  id: string
  order: number
  title: Localized
  instruction: Localized
  /** Optional timer for the step, in minutes. */
  timerMinutes?: number
  tip?: Localized
}

export interface RecipeAuthor {
  name: string
  avatar?: string
}

export interface RecipeSummary {
  id: string
  slug: string
  title: Localized
  description: Localized
  image: string
  categoryId: string
  region: Localized
  diet: Diet
  difficulty: Difficulty
  prepMinutes: number
  cookMinutes: number
  servings: number
  rating: number
  ratingCount: number
  calories: number
  tags: string[]
  isFeatured: boolean
  /** Rough popularity score used for "Popular" ordering. */
  cookedCount: number
}

export interface Recipe extends RecipeSummary {
  ingredients: IngredientItem[]
  steps: RecipeStep[]
  equipment: Localized[]
  author: RecipeAuthor
  status: RecipeStatus
  createdAt: string
  updatedAt: string
}

export interface Ingredient {
  id: string
  name: Localized
  category: 'vegetable' | 'spice' | 'dairy' | 'grain' | 'pulse' | 'protein' | 'oil' | 'other'
  defaultUnit: string
  usedInRecipes: number
}

export interface CookingSession {
  id: string
  recipeId: string
  recipeSlug: string
  currentStep: number
  totalSteps: number
  startedAt: string
  updatedAt: string
  completedAt: string | null
}

export interface User {
  id: string
  name: string
  email: string
  avatar?: string
  role: 'cook' | 'editor' | 'admin'
  preferredLocale: Locale
  joinedAt: string
  status: 'active' | 'suspended'
  recipesCooked: number
}

export interface UserStats {
  recipesCooked: number
  minutesCooked: number
  currentStreak: number
  skillsLearned: number
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
  /** Recipes the assistant suggests alongside its answer. */
  suggestedRecipeSlugs?: string[]
}

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}
