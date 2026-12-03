/**
 * Service contracts. UI code depends only on these interfaces, which mirror the backend's `/api/v1` public API.
 */
import type {
  AcceptInput,
  AdminCategory,
  AdminIngredient,
  AdminKitchenTest,
  AdminRecipeDetail,
  AdminRecipeRow,
  AdminRecipeState,
  AdminUserDetail,
  AdminUserRow,
  AdminVersionDetail,
  AdminVersionRow,
  AuditEntry,
  AuditQuery,
  CatalogueTranslationRow,
  CategoryInput,
  CategoryPatch,
  DashboardStats,
  IngredientInput,
  IngredientPatch,
  KitchenTestInput,
  RecipeDraftContent,
  RecipeTranslationRow,
  ReviewChecklist,
  Role,
  TranslationEntity,
  Category,
  ContributionDetail,
  ContributionDraftInput,
  ContributionSubmitInput,
  ContributionSummary,
  ContributionTerms,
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
  ReviewDetail,
  ReviewLookups,
  ReviewQueueItem,
  ReviewStatusFilter,
  RecipeSummary,
  SourceType,
  User,
} from '@/types/domain'

/** Lets a caller cancel a request that is no longer wanted (a superseded search, a closed picker). */
export interface CallOptions {
  signal?: AbortSignal | undefined
}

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
  list(query?: RecipeQuery, options?: CallOptions): Promise<Paginated<RecipeSummary>>
  getBySlug(slug: string, lang: Locale, options?: CallOptions): Promise<RecipeDetail>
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

/** Recipe contributions (M6). Every call except `getTerms` answers 503 CONTRIBUTIONS_DISABLED while the feature is off. */
export interface ContributionsApi {
  /** Always available; `enabled` says whether contributing is open. */
  getTerms(): Promise<ContributionTerms>
  list(query?: { page?: number; pageSize?: number }): Promise<Paginated<ContributionSummary>>
  get(id: string): Promise<ContributionDetail>
  create(input: ContributionDraftInput): Promise<ContributionDetail>
  update(id: string, input: ContributionDraftInput & { revision: number }): Promise<ContributionDetail>
  submit(id: string, input: ContributionSubmitInput): Promise<ContributionDetail>
  withdraw(id: string): Promise<ContributionDetail>
  remove(id: string): Promise<void>
}

/** Editorial review of contributions. EDITOR and ADMIN only; the server rejects everyone else (401/403). */
export interface ReviewApi {
  list(query: { status: ReviewStatusFilter; page?: number; pageSize?: number }): Promise<Paginated<ReviewQueueItem>>
  get(id: string): Promise<ReviewDetail>
  lookups(): Promise<ReviewLookups>
  requestChanges(id: string, notes: string): Promise<ReviewDetail>
  accept(id: string, input: AcceptInput): Promise<{ recipeId: string; contribution: ReviewDetail }>
  /** ADMIN only. */
  reject(id: string, notes: string): Promise<ReviewDetail>
}

/** Administration (M7). EDITOR and ADMIN only unless noted; the server enforces every role rule (401/403), whatever the UI shows. */
export interface AdminApi {
  dashboard(): Promise<DashboardStats>

  listRecipes(query: { q?: string; state?: AdminRecipeState; category?: string; cuisine?: string; community?: boolean; sort?: 'updated' | 'title' | 'created'; page?: number; pageSize?: number }, options?: CallOptions): Promise<Paginated<AdminRecipeRow>>
  getRecipe(id: string): Promise<AdminRecipeDetail>
  createRecipe(content: RecipeDraftContent): Promise<AdminRecipeDetail>
  saveRecipe(id: string, input: { content: RecipeDraftContent; revision?: number; attributionChangeReason?: string }): Promise<AdminRecipeDetail>
  submitRecipe(id: string, revision: number): Promise<AdminRecipeDetail>
  discardDraft(id: string): Promise<AdminRecipeDetail>
  /** ADMIN only. */
  verifyRecipe(id: string, input: { revision: number; notes?: string; checklist?: ReviewChecklist }): Promise<AdminRecipeDetail>
  /** ADMIN only. */
  rejectRecipe(id: string, input: { revision: number; notes: string }): Promise<AdminRecipeDetail>
  /** ADMIN only. */
  publishRecipe(id: string): Promise<AdminRecipeDetail>
  /** ADMIN only. */
  archiveRecipe(id: string): Promise<AdminRecipeDetail>
  /** ADMIN only. */
  unarchiveRecipe(id: string): Promise<AdminRecipeDetail>
  /** ADMIN only. */
  setFeatured(id: string, isFeatured: boolean): Promise<AdminRecipeDetail>
  /** ADMIN only; only recipes that were never published. */
  deleteRecipe(id: string): Promise<void>
  listVersions(id: string): Promise<AdminVersionRow[]>
  getVersion(id: string, version: number): Promise<AdminVersionDetail>
  listKitchenTests(id: string): Promise<AdminKitchenTest[]>
  /** ADMIN only. */
  recordKitchenTest(id: string, input: KitchenTestInput): Promise<{ tests: AdminKitchenTest[]; recipe: AdminRecipeDetail }>

  listCategories(): Promise<AdminCategory[]>
  createCategory(input: CategoryInput): Promise<AdminCategory>
  updateCategory(id: string, patch: CategoryPatch): Promise<AdminCategory>
  /** ADMIN only; refused while recipes or sub-categories use it. */
  deleteCategory(id: string): Promise<void>

  listIngredients(query: { q?: string; category?: string; active?: boolean; missing?: 'hi' | 'nutrition'; ids?: string[]; page?: number; pageSize?: number }, options?: CallOptions): Promise<Paginated<AdminIngredient>>
  createIngredient(input: IngredientInput): Promise<AdminIngredient>
  updateIngredient(id: string, patch: IngredientPatch): Promise<AdminIngredient>
  /** ADMIN only; refused while recipes or drafts use it (deactivate instead). */
  deleteIngredient(id: string): Promise<void>

  listTranslations(query: { entity: 'recipe'; missing?: 'hi'; q?: string; page?: number; pageSize?: number }): Promise<Paginated<RecipeTranslationRow>>
  listTranslations(query: { entity: 'category' | 'ingredient'; missing?: 'hi'; q?: string; page?: number; pageSize?: number }): Promise<Paginated<CatalogueTranslationRow>>
  listTranslations(query: { entity: TranslationEntity; missing?: 'hi'; q?: string; page?: number; pageSize?: number }): Promise<Paginated<RecipeTranslationRow | CatalogueTranslationRow>>

  /** ADMIN only. */
  listUsers(query: { q?: string; role?: Role; status?: 'active' | 'inactive'; page?: number; pageSize?: number }): Promise<Paginated<AdminUserRow>>
  /** ADMIN only. */
  getUser(id: string): Promise<AdminUserDetail>
  /** ADMIN only. */
  setUserActive(id: string, isActive: boolean): Promise<AdminUserRow>
  /** ADMIN only: USER or EDITOR, never ADMIN. */
  setUserRole(id: string, role: 'USER' | 'EDITOR'): Promise<AdminUserRow>

  /** Read-only. */
  listAudit(query: AuditQuery): Promise<Paginated<AuditEntry>>
}

export interface Services {
  recipes: RecipesApi
  library: LibraryApi
  auth: AuthApi
  contributions: ContributionsApi
  review: ReviewApi
  admin: AdminApi
}

export type { CookingStatus, QualityStatus }
