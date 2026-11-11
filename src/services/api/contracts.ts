/**
 * Service contracts. UI code depends only on these interfaces, which mirror the backend's `/api/v1` public API.
 * (The AI assistant and admin contracts that used to live here were mock-only; they return with their milestones.)
 */
import type {
  Category,
  CookingSession,
  CookingStatus,
  Cuisine,
  DietaryType,
  Difficulty,
  FavoriteRecipe,
  Locale,
  Paginated,
  QualityStatus,
  RecipeDetail,
  RecipeSummary,
  SourceType,
  User,
} from '@/types/domain'

export type RecipeSort = 'newest' | 'quickest' | 'popular' | 'name'

export interface RecipeQuery {
  /** Recipe name, at least 2 characters (shorter text is not sent). */
  q?: string
  category?: string
  cuisine?: string
  difficulty?: Lowercase<Difficulty> | Difficulty
  diet?: Lowercase<DietaryType> | DietaryType | 'non-vegetarian'
  maxPrepTime?: number
  maxCookTime?: number
  /** Preparation + cooking, in minutes. */
  maxTime?: number
  quality?: 'source_reviewed' | 'kitchen_tested'
  source?: SourceType | Lowercase<SourceType>
  featured?: boolean
  sort?: RecipeSort
  page?: number
  pageSize?: number
  lang?: Locale
}

export interface RecipesApi {
  list(query?: RecipeQuery): Promise<Paginated<RecipeSummary>>
  getBySlug(slug: string, lang: Locale): Promise<RecipeDetail>
  listCategories(lang: Locale): Promise<Category[]>
  listCuisines(): Promise<Cuisine[]>
}

export interface PageQuery {
  page?: number
  pageSize?: number
  lang?: Locale
}

export interface LibraryApi {
  /** Slugs of every saved (public) recipe, newest first — for the hearts on cards. */
  listFavoriteSlugs(): Promise<string[]>
  listFavorites(query?: PageQuery): Promise<Paginated<FavoriteRecipe>>
  /** Idempotent. */
  addFavorite(slug: string): Promise<void>
  /** Idempotent: removing a recipe that is not a favourite succeeds. */
  removeFavorite(slug: string): Promise<void>

  listCookingSessions(query?: PageQuery & { status?: 'in_progress' | 'completed' }): Promise<Paginated<CookingSession>>
  /** Starts, or resumes an active session. A finished session restarts at step 1. */
  startCooking(slug: string, input: { servings?: number | null; lang: Locale }): Promise<CookingSession>
  updateCooking(slug: string, input: { currentStep?: number; servings?: number | null }, lang: Locale): Promise<CookingSession>
  completeCooking(slug: string, lang: Locale): Promise<CookingSession>
}

export interface Credentials {
  email: string
  password: string
}

export interface RegisterInput extends Credentials {
  name: string
  language: Locale
}

export interface AuthApi {
  /** The signed-in user, or null for guests (a 401 from the server is not an error here). */
  getCurrentUser(): Promise<User | null>
  login(input: Credentials): Promise<User>
  register(input: RegisterInput): Promise<User>
  logout(): Promise<void>
}

export interface Services {
  recipes: RecipesApi
  library: LibraryApi
  auth: AuthApi
}

export type { CookingStatus, QualityStatus }
