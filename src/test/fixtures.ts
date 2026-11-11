import type { FakeContribution } from './fakeApi'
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
