import type { FakeContribution } from './fakeApi'
import type { AdminCategory, AdminIngredient, AdminRecipeDetail, AdminUserRow, RecipeDraftContent } from '@/types/domain'
import type { CookingSession, RecipeDetail, RecipeIngredient, RecipeStep, RecipeSummary, User } from '@/types/domain'

export const user: User = {
  id: 'user-1',
  name: 'Asha Verma',
  email: 'asha@example.com',
  role: 'USER',
  preferences: { language: 'en', skillLevel: 'BEGINNER', dietaryType: null, timezone: 'Asia/Kolkata' },
}

export function ingredient(name: string, overrides: Partial<RecipeIngredient> = {}): RecipeIngredient {
  return {
    ingredient: { slug: name.toLowerCase().replaceAll(' ', '-'), name, allergens: [] },
    quantity: 1,
    quantityMax: null,
    unit: 'CUP',
    pieceSize: null,
    scalingMode: 'LINEAR',
    preparationNote: null,
    isOptional: false,
    ...overrides,
  }
}

export function step(stepNumber: number, title: string, overrides: Partial<RecipeStep> = {}): RecipeStep {
  return { stepNumber, title, instruction: `${title} carefully.`, tips: null, durationSeconds: null, temperatureC: null, heatLevel: null, images: [], ...overrides }
}

export function recipe(slug: string, name: string, overrides: Partial<RecipeDetail> = {}): RecipeDetail {
  return {
    slug,
    name,
    description: `${name} description.`,
    image: { url: `https://images.unsplash.com/photo-${slug}?w=1200&q=75&auto=format&fit=crop`, alt: name, credit: null },
    category: { slug: 'curries', name: 'Curries' },
    cuisine: 'punjabi',
    difficulty: 'EASY',
    dietaryType: 'VEGETARIAN',
    preparationTime: 10,
    cookingTime: 20,
    totalTime: 30,
    servings: 4,
    caloriesPerServing: 210,
    nutrition: null,
    allergens: [],
    isFeatured: false,
    cookedCount: 0,
    publishedAt: '2026-11-10T10:00:00.000Z',
    qualityStatus: 'UNREVIEWED',
    sourceType: 'ORIGINAL',
    tips: null,
    equipment: ['Pressure cooker'],
    scaling: { minServings: 1, maxServings: 20, maxBatchServings: 8, notes: null },
    ingredients: [
      ingredient('Toor dal', { quantity: 1, unit: 'CUP', scalingMode: 'LINEAR' }),
      ingredient('Salt', { quantity: 1, unit: 'TSP', scalingMode: 'ADJUST_TO_TASTE' }),
      ingredient('Bay leaf', { quantity: 1, unit: 'PIECE', scalingMode: 'FIXED' }),
      ingredient('Ghee', { quantity: null, unit: 'AS_REQUIRED', scalingMode: 'FIXED' }),
    ],
    source: { type: 'ORIGINAL', name: null, url: null, originalAuthor: null, license: { code: 'OWN_WORK', name: 'Original work by SwaadPath', url: null }, attribution: null, aiAssisted: false },
    quality: { status: 'UNREVIEWED', kitchenTest: null },
    steps: [step(1, 'Boil the dal'), step(2, 'Make the tadka', { durationSeconds: 300 }), step(3, 'Serve hot')],
    images: [{ url: `https://images.unsplash.com/photo-${slug}?w=1200&q=75&auto=format&fit=crop`, alt: name, credit: null }],
    author: { name: 'SwaadPath Kitchen' },
    availableLanguages: ['en', 'hi'],
    updatedAt: '2026-11-10T10:00:00.000Z',
    ...overrides,
  }
}

/** The list shape of a recipe: no ingredients, steps or source. */
export function summaryOf(detail: RecipeDetail): RecipeSummary {
  const { tips: _tips, equipment: _equipment, scaling: _scaling, ingredients: _ingredients, source: _source, quality: _quality, steps: _steps, images: _images, author: _author, availableLanguages: _languages, updatedAt: _updated, ...summary } = detail
  return summary
}

export function session(detail: RecipeDetail, overrides: Partial<CookingSession> = {}): CookingSession {
  return {
    recipe: summaryOf(detail),
    status: 'IN_PROGRESS',
    currentStep: 1,
    totalSteps: detail.steps.length,
    servings: null,
    timesCompleted: 0,
    startedAt: '2026-11-10T10:00:00.000Z',
    lastActivityAt: '2026-11-10T10:05:00.000Z',
    completedAt: null,
    ...overrides,
  }
}

export const editorUser: User = { ...user, id: 'editor-1', name: 'Ravi Editor', email: 'ravi@example.com', role: 'EDITOR' }
export const adminUser: User = { ...user, id: 'admin-1', name: 'Meera Admin', email: 'meera@example.com', role: 'ADMIN' }

/** A complete English contribution; tests override what they care about. */
export function contribution(overrides: Partial<FakeContribution> = {}): FakeContribution {
  return {
    id: 'contribution-1',
    ownerId: user.id,
    contributorName: user.name,
    title: 'Grandma Dal',
    status: 'DRAFT',
    language: 'en',
    submittedAt: null,
    updatedAt: '2026-11-10T10:00:00.000Z',
    reviewNotes: null,
    recipe: null,
    revision: 1,
    content: {
      schemaVersion: 1,
      title: 'Grandma Dal',
      description: 'A simple family dal.',
      servings: 4,
      preparationTime: 10,
      cookingTime: 25,
      difficulty: 'EASY',
      ingredients: [
        { name: 'Toor dal', quantity: 1, unit: 'CUP' },
        { name: 'Salt', unit: 'TO_TASTE' },
      ],
      steps: [{ instruction: 'Boil the dal until soft.' }, { instruction: 'Temper and serve hot.' }],
      provenance: { origin: 'FAMILY', note: 'From my grandmother' },
    },
    creditName: null,
    termsVersion: null,
    termsAcceptedAt: null,
    createdAt: '2026-11-10T09:00:00.000Z',
    history: [],
    ...overrides,
  }
}

export const category = (overrides: Partial<AdminCategory> = {}): AdminCategory => ({
  id: 'cat-1',
  slug: 'curries',
  parentId: null,
  isActive: true,
  sortOrder: 0,
  translations: { en: { name: 'Curries', description: null }, hi: null },
  recipeCount: 0,
  childCount: 0,
  ...overrides,
})

export const adminIngredient = (overrides: Partial<AdminIngredient> = {}): AdminIngredient => ({
  id: 'ing-dal',
  slug: 'toor-dal',
  defaultUnit: 'CUP',
  defaultScalingMode: 'LINEAR',
  category: 'PULSE',
  allergens: [],
  isActive: true,
  translations: { en: { name: 'Toor dal', description: null }, hi: { name: 'तुअर दाल', description: null } },
  usedByRecipes: 0,
  nutrition: null,
  ...overrides,
})

export function draftContent(overrides: Partial<RecipeDraftContent> = {}): RecipeDraftContent {
  return {
    schemaVersion: 1,
    slug: 'dal-tadka',
    categoryId: 'cat-1',
    cuisine: 'north-indian',
    difficulty: 'EASY',
    dietaryType: 'VEGETARIAN',
    preparationTime: 10,
    cookingTime: 25,
    servings: 4,
    translations: { en: { name: 'Dal Tadka', description: 'A simple dal.', equipment: [] }, hi: { name: 'दाल तड़का', description: 'सादी दाल।', equipment: [] } },
    ingredients: [{ ingredientId: 'ing-dal', quantity: 1, unit: 'CUP', scalingMode: 'LINEAR' }],
    steps: [{ stepNumber: 1, translations: { en: { title: 'Boil', instruction: 'Boil the dal.' }, hi: { title: 'उबालें', instruction: 'दाल उबालें।' } } }],
    images: [],
    source: { type: 'ORIGINAL', license: 'OWN_WORK' },
    aiAssisted: false,
    ...overrides,
  }
}

/** A recipe as the admin API returns it. `state` picks which of live / draft exist. */
export function adminRecipe(options: { id?: string; slug?: string; name?: string; live?: boolean; draft?: 'DRAFT' | 'IN_REVIEW' | 'VERIFIED' | 'REJECTED' | null; status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'; contributor?: { id: string; name: string } | null; quality?: 'UNREVIEWED' | 'SOURCE_REVIEWED' | 'KITCHEN_TESTED'; draftName?: string } = {}): AdminRecipeDetail {
  const slug = options.slug ?? 'dal-tadka'
  const name = options.name ?? 'Dal Tadka'
  const live = options.live ?? true
  const draftState = options.draft === undefined ? null : options.draft
  const contributor = options.contributor ?? null
  const base = draftContent({ slug, translations: { en: { name, description: 'A simple dal.', equipment: [] }, hi: { name: 'दाल तड़का', description: 'सादी दाल।', equipment: [] } }, ...(contributor ? { source: { type: 'COMMUNITY' as const, license: 'CONTRIBUTOR_GRANT' as const, name: 'SwaadPath community', originalAuthor: 'Grandma Sita', licenseNotes: 'Contribution c1; terms v1' } } : {}) })
  const draftContentValue = options.draftName ? { ...base, translations: { ...base.translations, en: { ...base.translations.en, name: options.draftName } } } : base
  return {
    recipe: {
      id: options.id ?? 'recipe-1',
      slug,
      status: options.status ?? (live ? 'PUBLISHED' : 'DRAFT'),
      verificationStatus: live ? 'VERIFIED' : 'PENDING',
      qualityStatus: options.quality ?? 'UNREVIEWED',
      kitchenTestId: null,
      isFeatured: false,
      aiAssisted: false,
      category: { id: 'cat-1', slug: 'curries' },
      cuisine: 'north-indian',
      publishedAt: live ? '2026-11-10T10:00:00.000Z' : null,
      createdAt: '2026-11-10T09:00:00.000Z',
      updatedAt: '2026-11-11T09:00:00.000Z',
      createdBy: 'Ravi Editor',
      verifiedBy: live ? 'Meera Admin' : null,
      verifiedAt: live ? '2026-11-10T09:30:00.000Z' : null,
      contributor,
      contributionId: contributor ? 'contribution-1' : null,
      source: contributor ? { type: 'COMMUNITY', name: 'SwaadPath community', url: null, originalAuthor: 'Grandma Sita', license: 'CONTRIBUTOR_GRANT', licenseNotes: 'Contribution c1; terms v1', attributionText: null, importedAt: null } : { type: 'ORIGINAL', name: null, url: null, originalAuthor: null, license: 'OWN_WORK', licenseNotes: null, attributionText: null, importedAt: null },
      attributionLocked: live || contributor !== null,
    },
    published: live ? { version: 1, publishedAt: '2026-11-10T10:00:00.000Z', publishedBy: 'Meera Admin', content: base } : null,
    draft: draftState === null ? null : { version: live ? 2 : 1, state: draftState, revision: 1, content: draftContentValue, basedOnVersion: live ? 1 : null, reviewNotes: draftState === 'REJECTED' ? 'Please recheck the quantities.' : null, reviewChecklist: null, submittedBy: draftState === 'DRAFT' ? null : 'Ravi Editor', submittedAt: null, reviewedBy: draftState === 'REJECTED' ? 'Meera Admin' : null, reviewedAt: null, updatedBy: 'Ravi Editor', updatedAt: '2026-11-11T09:00:00.000Z' },
    can: {} as AdminRecipeDetail['can'],
  }
}

export const adminUserRow = (overrides: Partial<AdminUserRow> = {}): AdminUserRow => ({ id: 'user-1', name: 'Asha Verma', email: 'asha@example.com', role: 'USER', isActive: true, createdAt: '2026-11-01T10:00:00.000Z', lastLoginAt: '2026-11-10T10:00:00.000Z', ...overrides })
