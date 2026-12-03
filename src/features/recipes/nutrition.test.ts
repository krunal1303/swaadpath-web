import { describe, expect, it } from 'vitest'
import type { RecipeNutrition } from '@/types/domain'
import { formatMacro, sortByNutrition } from './nutrition'

const n = (proteinG: number, calories: number): RecipeNutrition => ({
  perServing: { calories, proteinG, carbsG: 40, fatG: 10, weightG: 300 },
  per100g: { calories: 150, proteinG: 10, carbsG: 14, fatG: 3 },
  macroSplit: { proteinPercent: 30, carbsPercent: 50, fatPercent: 20 },
  highProtein: true,
})
const item = (slug: string, nutrition: RecipeNutrition | null) => ({ slug, nutrition })
const slugs = (items: { slug: string }[]) => items.map((i) => i.slug)

describe('sortByNutrition', () => {
  const items = [item('a-none', null), item('b-mid', n(25, 400)), item('c-high', n(40, 500)), item('d-low', n(10, 250)), item('e-none', null), item('f-mid-too', n(25, 300))]

  it('keeps the API order for "recommended" and never changes the input', () => {
    const copy = [...items]
    expect(slugs(sortByNutrition(items, 'recommended'))).toEqual(slugs(items))
    expect(items).toEqual(copy)
  })

  it('puts the most protein first, ties in the API order, and recipes without an estimate last (never as zero)', () => {
    expect(slugs(sortByNutrition(items, 'protein'))).toEqual(['c-high', 'b-mid', 'f-mid-too', 'd-low', 'a-none', 'e-none'])
  })

  it('puts the fewest calories first, with the same rules for ties and missing estimates', () => {
    expect(slugs(sortByNutrition(items, 'calories'))).toEqual(['d-low', 'f-mid-too', 'b-mid', 'c-high', 'a-none', 'e-none'])
  })

  it('handles an empty list and a list with no estimates at all', () => {
    expect(sortByNutrition([], 'protein')).toEqual([])
    expect(slugs(sortByNutrition([item('x', null), item('y', null)], 'protein'))).toEqual(['x', 'y'])
  })
})

describe('formatMacro', () => {
  it('shows whole numbers whole and fractions with one decimal', () => {
    expect(formatMacro(39)).toBe('39')
    expect(formatMacro(12.5)).toBe('12.5')
    expect(formatMacro(0)).toBe('0')
    expect(formatMacro(1234.56)).toBe('1,234.6')
  })
  it('keeps Latin digits in Hindi', () => {
    expect(formatMacro(40.7, 'hi')).toBe('40.7')
  })
})
