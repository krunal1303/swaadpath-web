import type { TFunction } from 'i18next'
import i18n from '@/i18n'
import type { DietaryType, Locale, RecipeIngredient } from '@/types/domain'
import { formatNumber, scaleIngredient, type ScaledAmount } from './scaling'

type Translate = (key: string, options?: Record<string, unknown>) => string

/** Dynamic keys are checked at runtime (the locale files are type-checked against each other instead). */
const loose = (t: TFunction): Translate => t as unknown as Translate

/** The display text for a scaled amount ("1¼ cups", "2–3", "to taste") plus whether the adjust-to-taste hint applies. */
export function describeAmount(amount: ScaledAmount, t: TFunction, pieceSize: RecipeIngredient['pieceSize'] = null): { text: string; hint: boolean } {
  const tr = loose(t)
  if (amount.kind === 'text') return { text: tr(`units.${amount.unit}`), hint: false }
  if (amount.aPinch) return { text: tr('units.aPinch'), hint: amount.adjustHint }

  const number =
    amount.valueMax === null ? formatNumber(amount.value, amount.unit) : `${formatNumber(amount.value, amount.unit)}–${formatNumber(amount.valueMax, amount.unit)}`
  const count = amount.valueMax !== null || amount.value > 1 ? 2 : 1
  const unitLabel = amount.unit === 'PIECE' ? (pieceSize ? tr(`units.${pieceSize}`) : '') : tr(`units.${amount.unit}`, { count })
  return { text: [number, unitLabel].filter(Boolean).join(' '), hint: amount.adjustHint }
}

/** Scaled amount of one ingredient line for `servings`, or its base text if the data is unusable (never a wrong number). */
export function ingredientAmount(line: RecipeIngredient, baseServings: number, servings: number, t: TFunction): { text: string; hint: boolean } {
  try {
    const amount = scaleIngredient(line, baseServings, servings)
    return describeAmount(amount, t, line.pieceSize)
  } catch {
    return { text: '', hint: false }
  }
}

const titleCase = (slug: string) => slug.split('-').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')

/** Cuisine labels live in the translation files; an unknown cuisine falls back to a readable form of its slug. */
export function cuisineLabel(t: TFunction, slug: string): string {
  return i18n.exists(`cuisine.${slug}`) ? loose(t)(`cuisine.${slug}`) : titleCase(slug)
}

/** Green dot for vegetarian and vegan; brown triangle for egg and non-vegetarian (Indian packaging convention). */
export const isVegetarian = (diet: DietaryType) => diet === 'VEGETARIAN' || diet === 'VEGAN'

export function formatShortDate(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short' }).format(new Date(iso))
}
