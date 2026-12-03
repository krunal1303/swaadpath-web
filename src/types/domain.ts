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

/**
 * Estimated by the API from the ingredient lines (never typed in by hand). Present only when every counted ingredient has
 * nutrition data: a missing estimate is `null`, never a partial or invented one.
 */
export interface RecipeNutrition {
  /** For one serving of the recipe as written. */
  perServing: { calories: number; proteinG: number; carbsG: number; fatG: number; weightG: number }
  /** For 100 g of the prepared dish. */
  per100g: { calories: number; proteinG: number; carbsG: number; fatG: number }
  /** Share of the macro energy; always adds up to 100. */
  macroSplit: { proteinPercent: number; carbsPercent: number; fatPercent: number }
  highProtein: boolean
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
  nutrition: RecipeNutrition | null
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

// ───────────────────────── Community contributions (M6) ─────────────────────────

export type ContributionStatus = 'DRAFT' | 'SUBMITTED' | 'CHANGES_REQUESTED' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN'
export type ProvenanceOrigin = 'OWN' | 'FAMILY' | 'FRIEND_OR_COMMUNITY'

/** What the contributor wrote. Free text; an editor maps it onto the recipe catalogue when accepting. */
export interface ContributionContent {
  schemaVersion: 1
  title: string
  description?: string
  servings?: number
  preparationTime?: number
  cookingTime?: number
  difficulty?: Difficulty
  dietaryType?: DietaryType
  categorySlug?: string
  cuisine?: string
  ingredients: { name: string; quantity?: number; quantityMax?: number; unit?: Unit; note?: string }[]
  steps: { title?: string; instruction: string }[]
  tips?: string
  story?: string
  provenance?: { origin: ProvenanceOrigin; note?: string }
}

export type ContributionRecipeState = { state: 'IN_PREPARATION' | 'ARCHIVED'; slug: null } | { state: 'PUBLISHED'; slug: string }

export interface ContributionSummary {
  id: string
  title: string
  status: ContributionStatus
  language: Locale
  submittedAt: string | null
  updatedAt: string
  /** Editor feedback or the rejection reason; set only while it applies. */
  reviewNotes: string | null
  recipe: ContributionRecipeState | null
}

export interface ContributionHistoryEvent {
  event: 'submitted' | 'changes_requested' | 'accepted' | 'rejected' | 'withdrawn'
  at: string
  by: 'you' | 'editorial team'
  notes: string | null
}

export interface ContributionDetail extends ContributionSummary {
  revision: number
  content: ContributionContent
  creditName: string | null
  termsVersion: number | null
  termsAcceptedAt: string | null
  createdAt: string
  history: ContributionHistoryEvent[]
}

export interface ContributionTerms {
  /** False while contributions are switched off: the form must not be offered. */
  enabled: boolean
  version: number
  status: 'DRAFT_PENDING_LEGAL_REVIEW'
  text: string
}

export interface ContributionDraftInput {
  language: Locale
  content: ContributionContent
}

export interface ContributionSubmitInput {
  revision: number
  creditName: string
  termsVersion: number
  confirmations: Record<'ownOrFamilyRecipe' | 'notCopiedFromPublishedWork' | 'grantLicence' | 'adultOrGuardianConsent', true>
}

// Editorial review (EDITOR and ADMIN only; the server enforces it)
export type ReviewStatusFilter = 'submitted' | 'changes_requested' | 'accepted' | 'rejected' | 'withdrawn' | 'all'

export interface ReviewQueueItem {
  id: string
  title: string
  language: Locale
  status: ContributionStatus
  creditName: string | null
  /** Staff only: the account name, never the email. */
  contributor: { id: string; name: string }
  submittedAt: string | null
  updatedAt: string
  reviewNotes: string | null
}

export interface ReviewDetail extends ReviewQueueItem {
  revision: number
  content: ContributionContent
  termsVersion: number | null
  termsAcceptedAt: string | null
  history: { event: ContributionHistoryEvent['event']; at: string; notes: string | null; actor: { name: string; role: Role } | null }[]
  contributorStats: Record<'submitted' | 'accepted' | 'rejected' | 'withdrawn', number>
  recipe: { id: string; state: ContributionRecipeState['state']; slug: string | null } | null
  suggestions: { ingredients: ({ ingredientId: string; name: string } | null)[]; category: { id: string; slug: string } | null }
}

export interface ReviewLookups {
  categories: { id: string; slug: string; name: string }[]
  ingredients: { id: string; name: string; defaultUnit: Unit; defaultScalingMode: ScalingMode }[]
}

export interface AcceptInput {
  categoryId: string
  cuisine: string
  difficulty: Difficulty
  dietaryType: DietaryType
  ingredients: { ingredientId: string; scalingMode?: ScalingMode }[]
  english?: { name: string; description: string; tips?: string; steps: { title: string; instruction: string }[] }
}

// ───────────────────────── Admin and editorial management (M7) ─────────────────────────
// Mirrors docs/API.md "Admin" in swaadpath.api. Every one of these calls is checked by role on the server.

export type RecipeStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
export type VerificationStatus = 'PENDING' | 'IN_REVIEW' | 'VERIFIED' | 'REJECTED'
export type RecipeVersionState = 'DRAFT' | 'IN_REVIEW' | 'VERIFIED' | 'REJECTED' | 'PUBLISHED' | 'SUPERSEDED' | 'DISCARDED'
export type HeatLevel = 'LOW' | 'MEDIUM' | 'HIGH'
export type PieceSize = 'SMALL' | 'MEDIUM' | 'LARGE'

export interface DraftTranslation {
  name: string
  description: string
  tips?: string
  equipment: string[]
  scalingNotes?: string
}

export interface DraftStepText {
  title: string
  instruction: string
  tips?: string
}

/** The strict recipe content the API stores in a version (RecipeContent). */
export interface RecipeDraftContent {
  schemaVersion: 1
  slug: string
  categoryId: string
  cuisine: string
  difficulty: Difficulty
  dietaryType: DietaryType
  preparationTime: number
  cookingTime: number
  servings: number
  maxBatchServings?: number | null
  caloriesPerServing?: number | null
  translations: { en: DraftTranslation; hi?: DraftTranslation }
  ingredients: {
    ingredientId: string
    quantity: number | null
    quantityMax?: number | null
    unit: Unit
    pieceSize?: PieceSize | null
    scalingMode: ScalingMode
    preparationNote?: { en: string; hi?: string }
    isOptional?: boolean
  }[]
  steps: {
    stepNumber: number
    durationSeconds?: number
    temperatureC?: number
    heatLevel?: HeatLevel
    translations: { en: DraftStepText; hi?: DraftStepText }
    imageMediaIds?: string[]
  }[]
  images: { mediaId: string; altText?: { en: string; hi?: string } }[]
  source: {
    type: SourceType
    license: LicenseCode
    name?: string
    url?: string
    originalAuthor?: string
    licenseNotes?: string
    attributionText?: string
    importedAt?: string
  }
  aiAssisted: boolean
}

export interface ReviewChecklist {
  sourceReviewed?: boolean
  licenceAllowsReuse?: boolean
  attributionComplete?: boolean
  quantitiesChecked?: boolean
  scalingModesChecked?: boolean
  hindiReviewed?: boolean
  cookingMeaningUnchanged?: boolean
}

export type AdminRecipeState = 'draft' | 'in_review' | 'verified' | 'rejected' | 'published' | 'archived' | 'never_published'

export interface AdminRecipeRow {
  id: string
  slug: string
  title: string
  status: RecipeStatus
  verificationStatus: VerificationStatus
  qualityStatus: QualityStatus
  isFeatured: boolean
  isCommunity: boolean
  aiAssisted: boolean
  category: string
  cuisine: string
  publishedVersion: number | null
  draft: { version: number; state: RecipeVersionState; revision: number; updatedAt: string } | null
  updatedAt: string
}

export interface RecipeCapabilities {
  edit: boolean
  submit: boolean
  discardDraft: boolean
  verify: boolean
  reject: boolean
  publish: boolean
  archive: boolean
  unarchive: boolean
  feature: boolean
  delete: boolean
  recordKitchenTest: boolean
}

export interface AdminRecipeDetail {
  recipe: {
    id: string
    slug: string
    status: RecipeStatus
    verificationStatus: VerificationStatus
    qualityStatus: QualityStatus
    kitchenTestId: string | null
    isFeatured: boolean
    aiAssisted: boolean
    category: { id: string; slug: string }
    cuisine: string
    publishedAt: string | null
    createdAt: string
    updatedAt: string
    createdBy: string
    verifiedBy: string | null
    verifiedAt: string | null
    contributor: { id: string; name: string } | null
    contributionId: string | null
    source: { type: SourceType | null; name: string | null; url: string | null; originalAuthor: string | null; license: LicenseCode | null; licenseNotes: string | null; attributionText: string | null; importedAt: string | null }
    attributionLocked: boolean
  }
  published: { version: number; publishedAt: string | null; publishedBy: string | null; content: RecipeDraftContent } | null
  draft: {
    version: number
    state: RecipeVersionState
    revision: number
    content: RecipeDraftContent
    basedOnVersion: number | null
    reviewNotes: string | null
    reviewChecklist: ReviewChecklist | null
    submittedBy: string | null
    submittedAt: string | null
    reviewedBy: string | null
    reviewedAt: string | null
    updatedBy: string | null
    updatedAt: string
  } | null
  can: RecipeCapabilities
}

export interface AdminVersionRow {
  version: number
  state: RecipeVersionState
  title: string
  revision: number
  isLive: boolean
  isOpenDraft: boolean
  createdBy: string
  createdAt: string
  reviewedBy: string | null
  reviewedAt: string | null
  reviewNotes: string | null
  publishedBy: string | null
  publishedAt: string | null
}

export interface AdminVersionDetail {
  version: number
  state: RecipeVersionState
  title: string
  revision: number
  createdBy: string
  createdAt: string
  reviewNotes: string | null
  reviewChecklist: ReviewChecklist | null
  content: RecipeDraftContent
}

export interface AdminKitchenTest {
  id: string
  version: number
  outcome: 'PASSED' | 'NEEDS_CHANGES'
  testedOn: string
  servingsTested: number
  testerName: string
  notes: string
  recordedBy: string
  createdAt: string
  isCurrent: boolean
  matchesLiveCooking: boolean
}

export interface KitchenTestInput {
  outcome: 'PASSED' | 'NEEDS_CHANGES'
  testedOn: string
  servingsTested: number
  testerName: string
  notes: string
}

export interface DashboardStats {
  recipes: { published: number; archived: number; neverPublished: number; featured: number; drafts: number; awaitingReview: number; awaitingPublication: number; rejected: number }
  contributions: { awaitingReview: number; changesRequested: number }
  /** Administrators only. */
  users: { total: number; active: number; deactivated: number; editors: number; admins: number } | null
  generatedAt: string
}

export interface AdminTranslationText {
  name: string
  description: string | null
}

export interface AdminCategory {
  id: string
  slug: string
  parentId: string | null
  isActive: boolean
  sortOrder: number
  translations: { en: AdminTranslationText | null; hi: AdminTranslationText | null }
  recipeCount: number
  childCount: number
}

export interface CategoryInput {
  slug: string
  parentId?: string | null
  isActive?: boolean
  sortOrder?: number
  translations: { en: { name: string; description?: string }; hi?: { name: string; description?: string } }
}

export type CategoryPatch = Partial<Omit<CategoryInput, 'translations'>> & { translations?: { en?: { name: string; description?: string }; hi?: { name: string; description?: string } | null } }

export type IngredientCategory = 'VEGETABLE' | 'FRUIT' | 'SPICE' | 'HERB' | 'DAIRY' | 'GRAIN' | 'PULSE' | 'PROTEIN' | 'OIL' | 'OTHER'
export type Allergen = 'GLUTEN' | 'MILK' | 'EGGS' | 'FISH' | 'CRUSTACEANS' | 'PEANUTS' | 'TREE_NUTS' | 'SOY' | 'SESAME' | 'MUSTARD' | 'SULPHITES'

/** Reference values per 100 g for an ingredient; `gramsPerMl` and `gramsPerUnit` convert volumes and counts to grams. */
export type CountUnit = 'PIECE' | 'CLOVE' | 'INCH' | 'SPRIG' | 'BUNCH'
export interface IngredientNutrition {
  caloriesPer100g: number
  proteinPer100g: number
  carbsPer100g: number
  fatPer100g: number
  gramsPerMl?: number | null
  gramsPerUnit?: Partial<Record<CountUnit, number>> | null
}

export interface AdminIngredient {
  id: string
  slug: string
  defaultUnit: Unit
  defaultScalingMode: ScalingMode
  category: IngredientCategory
  allergens: Allergen[]
  isActive: boolean
  translations: { en: AdminTranslationText | null; hi: AdminTranslationText | null }
  usedByRecipes: number
  /** Null = no nutrition data (recipes using this ingredient then show no nutrition estimate). */
  nutrition: IngredientNutrition | null
}

export interface IngredientInput {
  slug: string
  defaultUnit: Unit
  defaultScalingMode?: ScalingMode
  category: IngredientCategory
  allergens?: Allergen[]
  isActive?: boolean
  /** Omit or null = no nutrition data. On a patch: an object replaces all nutrition values, null clears them, omitted leaves them. */
  nutrition?: IngredientNutrition | null
  translations: { en: { name: string; description?: string }; hi?: { name: string; description?: string } }
}

export type IngredientPatch = Partial<Omit<IngredientInput, 'translations'>> & { translations?: { en?: { name: string; description?: string }; hi?: { name: string; description?: string } | null } }

export type TranslationEntity = 'recipe' | 'category' | 'ingredient'

export interface RecipeTranslationRow {
  id: string
  slug: string
  title: string
  source: 'draft' | 'live'
  status: string
  steps: number
  hindi: { name: boolean; description: boolean; stepsTranslated: number }
  complete: boolean
}

export interface CatalogueTranslationRow {
  id: string
  slug: string
  en: AdminTranslationText | null
  hi: AdminTranslationText | null
  complete: boolean
}

export interface AdminUserRow {
  id: string
  name: string
  email: string
  role: Role
  isActive: boolean
  createdAt: string
  lastLoginAt: string | null
}

export interface AuditActor {
  id: string
  name: string
  role: Role
}

export interface AdminUserDetail extends AdminUserRow {
  preference: { language: 'EN' | 'HI'; skillLevel: string; dietaryType: string | null; timezone: string } | null
  counts: { favorites: number; cookingSessions: number; activeSessions: number; contributions: Record<string, number> }
  history: { id: string; at: string; action: string; actor: AuditActor | null; metadata: Record<string, string | number | boolean | null> }[]
}

export interface AuditEntry {
  id: string
  at: string
  action: string
  entityType: 'recipe' | 'contribution' | 'category' | 'ingredient' | 'user'
  entityId: string
  entityLabel: string | null
  actor: AuditActor | null
  metadata: Record<string, string | number | boolean | null>
}

export interface AuditQuery {
  entityType?: AuditEntry['entityType']
  action?: string
  actorId?: string
  entityId?: string
  from?: string
  to?: string
  page?: number
  pageSize?: number
}
