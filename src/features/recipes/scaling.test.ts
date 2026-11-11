import { describe, expect, it } from 'vitest'
import { formatScaledEnglish, isValidServings, scaleIngredient, type ScalingMode, type ScalingUnit } from './scaling'

interface Vector {
  label: string
  quantity: number | null
  quantityMax?: number | null
  unit: ScalingUnit
  mode: ScalingMode
  base: number
  target: number
  name?: string
  pieceSize?: string
  expected: string
}

/** The shared test vectors from docs/API.md §4. The frontend implementation must produce exactly these. */
const VECTORS: Vector[] = [
  { label: '250 g (4) LINEAR → 2', quantity: 250, unit: 'G', mode: 'LINEAR', base: 4, target: 2, expected: '125 g' },
  { label: '250 g (4) LINEAR → 6', quantity: 250, unit: 'G', mode: 'LINEAR', base: 4, target: 6, expected: '375 g' },
  { label: '750 g (4) LINEAR → 8', quantity: 750, unit: 'G', mode: 'LINEAR', base: 4, target: 8, expected: '1.5 kg' },
  { label: '1 cup (4) LINEAR → 5', quantity: 1, unit: 'CUP', mode: 'LINEAR', base: 4, target: 5, expected: '1¼ cups' },
  { label: '1 cup (3) LINEAR → 4', quantity: 1, unit: 'CUP', mode: 'LINEAR', base: 3, target: 4, expected: '1⅓ cups' },
  { label: '½ cup (4) LINEAR → 1', quantity: 0.5, unit: 'CUP', mode: 'LINEAR', base: 4, target: 1, expected: '2 tbsp' },
  { label: '1 tbsp (4) LINEAR → 1', quantity: 1, unit: 'TBSP', mode: 'LINEAR', base: 4, target: 1, expected: '¾ tsp' },
  { label: '3 tsp (4) LINEAR → 6', quantity: 3, unit: 'TSP', mode: 'LINEAR', base: 4, target: 6, expected: '1½ tbsp' },
  { label: '½ tsp (4) LINEAR → 1', quantity: 0.5, unit: 'TSP', mode: 'LINEAR', base: 4, target: 1, expected: '⅛ tsp' },
  { label: '¼ tsp (4) LINEAR → 1', quantity: 0.25, unit: 'TSP', mode: 'LINEAR', base: 4, target: 1, expected: 'a pinch' },
  { label: '1 tsp (3) LINEAR → 5', quantity: 1, unit: 'TSP', mode: 'LINEAR', base: 3, target: 5, expected: '1¾ tsp' },
  { label: '1 tsp (3) ADJUST_TO_TASTE → 5', quantity: 1, unit: 'TSP', mode: 'ADJUST_TO_TASTE', base: 3, target: 5, expected: '1 tsp · start with this amount and adjust to taste' },
  { label: '2 medium onions (4) LINEAR → 5', quantity: 2, unit: 'PIECE', mode: 'LINEAR', base: 4, target: 5, name: 'onions', pieceSize: 'MEDIUM', expected: '2½ medium onions' },
  { label: '2–3 green chillies (4) ADJUST_TO_TASTE → 2', quantity: 2, quantityMax: 3, unit: 'PIECE', mode: 'ADJUST_TO_TASTE', base: 4, target: 2, name: 'green chillies', expected: '2–3 green chillies · start with this amount and adjust to taste' },
  { label: '1 tsp salt (4) ADJUST_TO_TASTE → 4 (no hint at base)', quantity: 1, unit: 'TSP', mode: 'ADJUST_TO_TASTE', base: 4, target: 4, name: 'salt', expected: '1 tsp salt' },
  { label: '1 bay leaf (4) FIXED → 12', quantity: 1, unit: 'PIECE', mode: 'FIXED', base: 4, target: 12, name: 'bay leaf', expected: '1 bay leaf' },
  { label: '1 pinch hing (4) LINEAR → 8', quantity: 1, unit: 'PINCH', mode: 'LINEAR', base: 4, target: 8, name: 'hing', expected: '2 pinches hing' },
  { label: 'salt, to taste (4) → 10', quantity: null, unit: 'TO_TASTE', mode: 'LINEAR', base: 4, target: 10, expected: 'to taste' },
]

const run = (v: Vector) =>
  formatScaledEnglish(scaleIngredient({ quantity: v.quantity, quantityMax: v.quantityMax ?? null, unit: v.unit, scalingMode: v.mode }, v.base, v.target), { name: v.name, pieceSize: v.pieceSize })

describe('serving scaling: shared API.md §4 test vectors', () => {
  it.each(VECTORS)('$label', (vector) => {
    expect(run(vector)).toBe(vector.expected)
  })
})

describe('serving scaling: rules', () => {
  const line = (quantity: number | null, unit: ScalingUnit, mode: ScalingMode = 'LINEAR', quantityMax: number | null = null) => ({ quantity, quantityMax, unit, scalingMode: mode })

  it('never changes the base amount at the base serving count', () => {
    for (const [quantity, unit] of [[250, 'G'], [1, 'CUP'], [2, 'PIECE'], [1.5, 'TSP'], [2, 'TBSP']] as const) {
      const amount = scaleIngredient(line(quantity, unit), 4, 4)
      expect(amount).toMatchObject({ kind: 'amount', value: quantity, unit, adjustHint: false })
    }
  })

  it('FIXED and ADJUST_TO_TASTE keep the base amount at every serving count; only ADJUST_TO_TASTE adds the hint off-base', () => {
    for (let target = 1; target <= 20; target += 1) {
      expect(scaleIngredient(line(1, 'TSP', 'FIXED'), 4, target)).toMatchObject({ value: 1, unit: 'TSP', adjustHint: false })
      expect(scaleIngredient(line(1, 'TSP', 'ADJUST_TO_TASTE'), 4, target)).toMatchObject({ value: 1, unit: 'TSP', adjustHint: target !== 4 })
    }
  })

  it('keeps textual amounts textual at every serving count', () => {
    for (const unit of ['TO_TASTE', 'AS_REQUIRED'] as const) {
      for (let target = 1; target <= 20; target += 1) expect(scaleIngredient(line(null, unit), 4, target)).toEqual({ kind: 'text', unit })
    }
  })

  it('rounds exact halves up, and a positive amount never becomes zero', () => {
    expect(scaleIngredient(line(5, 'G'), 4, 2)).toMatchObject({ value: 3, unit: 'G' }) // 2.5 g → 3 (grid 1, half up)
    expect(scaleIngredient(line(1, 'G'), 20, 1)).toMatchObject({ value: 1, unit: 'G' }) // 0.05 g never shows as 0
    expect(scaleIngredient(line(1, 'CLOVE'), 20, 1)).toMatchObject({ value: 0.5, unit: 'CLOVE' })
  })

  it('converts once more when rounding crosses a unit threshold (990 g → 1 kg)', () => {
    expect(scaleIngredient(line(990, 'G'), 4, 4)).toMatchObject({ value: 1, unit: 'KG' })
    expect(scaleIngredient(line(1, 'KG'), 4, 1)).toMatchObject({ value: 250, unit: 'G' })
    expect(scaleIngredient(line(1, 'L'), 4, 2)).toMatchObject({ value: 500, unit: 'ML' })
  })

  it('scales both ends of a range, and shows one value when they round together', () => {
    expect(scaleIngredient(line(2, 'PIECE', 'LINEAR', 3), 4, 8)).toMatchObject({ value: 4, valueMax: 6 })
    expect(scaleIngredient(line(1, 'G', 'LINEAR', 1.2), 20, 1)).toMatchObject({ value: 1, valueMax: null })
  })

  it('works for every serving count from 1 to 20 without producing zero, NaN or negative amounts', () => {
    const units: ScalingUnit[] = ['G', 'KG', 'ML', 'L', 'TSP', 'TBSP', 'CUP', 'PIECE', 'CLOVE', 'INCH', 'SPRIG', 'BUNCH', 'PINCH']
    for (const unit of units) {
      for (const quantity of [0.125, 0.5, 1, 2.5, 7, 250, 1500]) {
        for (let base = 1; base <= 20; base += 3) {
          for (let target = 1; target <= 20; target += 1) {
            const amount = scaleIngredient(line(quantity, unit), base, target)
            expect(amount.kind).toBe('amount')
            if (amount.kind === 'amount') {
              expect(Number.isFinite(amount.value) && amount.value > 0, `${quantity} ${unit} ${base}→${target}`).toBe(true)
            }
          }
        }
      }
    }
  })

  it('refuses to invent numbers: invalid servings or a numeric unit without a quantity throw', () => {
    expect(() => scaleIngredient(line(1, 'CUP'), 4, 0)).toThrow(RangeError)
    expect(() => scaleIngredient(line(1, 'CUP'), 4, 21)).toThrow(RangeError)
    expect(() => scaleIngredient(line(1, 'CUP'), 4, 2.5)).toThrow(RangeError)
    expect(() => scaleIngredient(line(1, 'CUP'), 0, 2)).toThrow(RangeError)
    expect(() => scaleIngredient(line(null, 'CUP'), 4, 2)).toThrow(RangeError)
    expect(() => scaleIngredient(line(-1, 'CUP'), 4, 2)).toThrow(RangeError)
    expect(() => scaleIngredient(line(3, 'PIECE', 'LINEAR', 2), 4, 2)).toThrow(RangeError)
  })

  it('validates whole serving counts from 1 to 20', () => {
    expect([0, 1, 20, 21, 2.5, -1, Number.NaN].map(isValidServings)).toEqual([false, true, true, false, false, false, false])
  })
})
