/**
 * Domain types. They mirror the backend's public API (swaadpath.api docs/API.md) exactly: enum values are the API's
 * upper-case values, recipes are identified by `slug` (there is no recipe id), and text arrives already in the
 * requested language (`?lang=`), with the server falling back to English per field.
 */

export type Locale = 'en' | 'hi'

export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD'
export type DietaryType = 'VEGETARIAN' | 'EGGETARIAN' | 'NON_VEGETARIAN' | 'VEGAN'
export type QualityStatus = 'UNREVIEWED' | 'SOURCE_REVIEWED' | 'KITCHEN_TESTED'
export type SourceType = 'ORIGINAL' | 'ADAPTED' | 'LICENSED_IMPORT' | 'COMMUNITY'
export type LicenseCode = 'OWN_WORK' | 'CONTRIBUTOR_GRANT' | 'WRITTEN_PERMISSION' | 'PUBLIC_DOMAIN' | 'CC0_1_0' | 'CC_BY_4_0' | 'CC_BY_SA_4_0'
export type Unit = 'G' | 'KG' | 'ML' | 'L' | 'TSP' | 'TBSP' | 'CUP' | 'PIECE' | 'CLOVE' | 'INCH' | 'SPRIG' | 'BUNCH' | 'PINCH' | 'TO_TASTE' | 'AS_REQUIRED'
export type ScalingMode = 'LINEAR' | 'ADJUST_TO_TASTE' | 'FIXED'
export type Role = 'USER' | 'EDITOR' | 'ADMIN'

export interface ApiImage {
  url: string
  alt: string | null
  credit: { name: string; url: string | null } | null
}

export interface Category {
  slug: string
  name: string
  description: string | null
  parentSlug: string | null
  sortOrder: number
  image: ApiImage | null
  /** Public recipes in this category and its sub-categories. */
  recipeCount: number
}

export interface Cuisine {
  slug: string
  recipeCount: number
}

export interface RecipeSummary {
  slug: string
  name: string
  description: string
  image: ApiImage | null
  category: { slug: string; name: string }
  cuisine: string
  difficulty: Difficulty
  dietaryType: DietaryType
  preparationTime: number
  cookingTime: number
  totalTime: number
  servings: number
  caloriesPerServing: number | null
  allergens: string[]
  isFeatured: boolean
  cookedCount: number
  publishedAt: string
  qualityStatus: QualityStatus
  sourceType: SourceType
}

export interface RecipeIngredient {
  ingredient: { slug: string; name: string; allergens: string[] }
  /** Base amount for `servings`; null only for TO_TASTE / AS_REQUIRED. */
  quantity: number | null
  quantityMax: number | null
  unit: Unit
  pieceSize: 'SMALL' | 'MEDIUM' | 'LARGE' | null
  scalingMode: ScalingMode
  preparationNote: string | null
  isOptional: boolean
}

export interface RecipeStep {
  stepNumber: number
  title: string
  instruction: string
  tips: string | null
  durationSeconds: number | null
  temperatureC: number | null
  heatLevel: 'LOW' | 'MEDIUM' | 'HIGH' | null
  images: ApiImage[]
}

export interface RecipeDetail extends RecipeSummary {
  tips: string | null
  equipment: string[]
  scaling: { minServings: 1; maxServings: 20; maxBatchServings: number | null; notes: string | null }
  ingredients: RecipeIngredient[]
  source: {
    type: SourceType
    name: string | null
    url: string | null
    originalAuthor: string | null
    license: { code: LicenseCode; name: string; url: string | null }
    attribution: string | null
    aiAssisted: boolean
  }
  quality: { status: QualityStatus; kitchenTest: { testedOn: string; servingsTested: number } | null }
  steps: RecipeStep[]
  images: ApiImage[]
  author: { name: string }
  availableLanguages: Locale[]
  updatedAt: string
}

export interface FavoriteRecipe extends RecipeSummary {
  favoritedAt: string
}

export type CookingStatus = 'IN_PROGRESS' | 'COMPLETED'

export interface CookingSession {
  recipe: RecipeSummary
  status: CookingStatus
  /** The step the cook is on (1-based). */
  currentStep: number
  totalSteps: number
  /** Chosen servings (1–20); null = the recipe's base servings. */
  servings: number | null
  timesCompleted: number
  startedAt: string
  lastActivityAt: string
  completedAt: string | null
}

export interface User {
  id: string
  name: string
  email: string
  role: Role
  preferences: { language: Locale; skillLevel: string; dietaryType: string | null; timezone: string }
}

export interface Paginated<T> {
  items: T[]
  page: number
  pageSize: number
  total: number
  totalPages: number
}
