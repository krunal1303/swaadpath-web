/**
 * Service contracts. UI code depends only on these interfaces — never on a concrete
 * implementation — so the mock layer can be swapped for the real backend without UI changes.
 */
import type {
  Category,
  ChatMessage,
  CookingSession,
  Diet,
  Difficulty,
  Locale,
  Paginated,
  Recipe,
  RecipeStatus,
  RecipeSummary,
  User,
  UserStats,
} from '@/types/domain'

export type RecipeSort = 'popular' | 'rating' | 'quickest' | 'newest'

export interface RecipeQuery {
  search?: string
  category?: string
  diet?: Diet
  difficulty?: Difficulty
  /** Upper bound for prep + cook time. */
  maxMinutes?: number
  featured?: boolean
  sort?: RecipeSort
  page?: number
  pageSize?: number
}

export interface RecipesApi {
  list(query?: RecipeQuery): Promise<Paginated<RecipeSummary>>
  getBySlug(slug: string): Promise<Recipe>
  listCategories(): Promise<Category[]>
}

export interface LibraryApi {
  listFavoriteIds(): Promise<string[]>
  toggleFavorite(recipeId: string): Promise<{ recipeId: string; isFavorite: boolean }>
  listCookingSessions(): Promise<CookingSession[]>
  saveCookingProgress(input: { recipeId: string; recipeSlug: string; currentStep: number; totalSteps: number }): Promise<CookingSession>
  getStats(): Promise<UserStats>
}

export interface Credentials {
  email: string
  password: string
}

export interface RegisterInput extends Credentials {
  name: string
}

export interface AuthSession {
  user: User
  token: string
}

export interface AuthApi {
  login(input: Credentials): Promise<AuthSession>
  register(input: RegisterInput): Promise<AuthSession>
  requestPasswordReset(email: string): Promise<void>
  logout(): Promise<void>
  getCurrentUser(): Promise<User | null>
  updatePreferences(input: { preferredLocale: Locale }): Promise<User>
}

export interface AssistantApi {
  /** Sends a message and returns the assistant's reply. Streaming can be added behind this later. */
  sendMessage(input: { message: string; history: ChatMessage[]; recipeSlug?: string; locale: Locale }): Promise<ChatMessage>
}

/* --------------------------------------------- Admin --------------------------------------------- */

export interface AdminRecipeQuery extends RecipeQuery {
  status?: RecipeStatus | 'all'
}

export type RecipeInput = Omit<Recipe, 'id' | 'createdAt' | 'updatedAt' | 'rating' | 'ratingCount' | 'cookedCount'>

export interface ReviewDecision {
  decision: 'approve' | 'request_changes' | 'reject'
  notes: string
  checklist: Record<string, boolean>
}

export interface AdminApi {
  listRecipes(query?: AdminRecipeQuery): Promise<Paginated<Recipe>>
  getRecipe(id: string): Promise<Recipe>
  saveRecipe(id: string | null, input: RecipeInput): Promise<Recipe>
  reviewRecipe(id: string, decision: ReviewDecision): Promise<Recipe>
}

export interface Services {
  recipes: RecipesApi
  library: LibraryApi
  auth: AuthApi
  assistant: AssistantApi
  admin: AdminApi
}
