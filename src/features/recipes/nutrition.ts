import type { Locale, RecipeNutrition } from '@/types/domain'

/** Whole numbers stay whole; fractions show one decimal ("12.5"). Locale only changes grouping, never the digits. */
export function formatMacro(value: number, locale: Locale = 'en'): string {
  return new Intl.NumberFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', { maximumFractionDigits: 1 }).format(value)
}

export type GymSort = 'recommended' | 'protein' | 'calories'
export const GYM_SORTS: readonly GymSort[] = ['recommended', 'protein', 'calories']

/**
 * Orders a page of recipes by their estimated nutrition. `recommended` keeps the API's order. Recipes without an
 * estimate go last (never treated as zero), and ties keep the API's order, so the result is stable.
 */
export function sortByNutrition<T extends { nutrition: RecipeNutrition | null }>(items: readonly T[], sort: GymSort): T[] {
  if (sort === 'recommended') return [...items]
  const value = (item: T) => (sort === 'protein' ? item.nutrition?.perServing.proteinG : item.nutrition?.perServing.calories)
  const direction = sort === 'protein' ? -1 : 1
  return items
    .map((item, index) => ({ item, index, key: value(item) }))
    .sort((a, b) => {
      if (a.key === undefined || b.key === undefined) return a.key === b.key ? a.index - b.index : a.key === undefined ? 1 : -1
      return (a.key - b.key) * direction || a.index - b.index
    })
    .map(({ item }) => item)
}
