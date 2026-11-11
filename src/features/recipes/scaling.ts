/**
 * Serving-size calculation (docs/API.md §4 in swaadpath.api, decision D19). A copy of the backend's reference
 * implementation, checked against the same shared test vectors in scaling.test.ts; keep the two in step.
 *
 * The API returns base quantities only. Everything here is a display calculation that always starts from the base
 * amount, so rounding errors never accumulate. Pure: no I/O.
 */

export type ScalingUnit =
  | 'G'
  | 'KG'
  | 'ML'
  | 'L'
  | 'TSP'
  | 'TBSP'
  | 'CUP'
  | 'PIECE'
  | 'CLOVE'
  | 'INCH'
  | 'SPRIG'
  | 'BUNCH'
  | 'PINCH'
  | 'TO_TASTE'
  | 'AS_REQUIRED'

export type ScalingMode = 'LINEAR' | 'ADJUST_TO_TASTE' | 'FIXED'

export const MIN_SERVINGS = 1
export const MAX_SERVINGS = 20

export interface ScalableIngredient {
  quantity: number | null
  quantityMax: number | null
  unit: ScalingUnit
  scalingMode: ScalingMode
}

export type ScaledAmount =
  /** "to taste" / "as required": no number at all. */
  | { kind: 'text'; unit: 'TO_TASTE' | 'AS_REQUIRED' }
  | {
      kind: 'amount'
      value: number
      /** Upper end of a range ("2–3"); null for a single amount (also when both ends round to the same value). */
      valueMax: number | null
      unit: ScalingUnit
      /** True when the amount is shown as "a pinch" (a tiny teaspoon amount or exactly one PINCH). */
      aPinch: boolean
      /** "Start with this amount and adjust to taste." (ADJUST_TO_TASTE at a non-base serving count.) */
      adjustHint: boolean
    }

const EPS = 1e-9

/** Nearest multiple of `step`; exact halves round up; a positive amount never becomes zero. */
function roundToStep(value: number, step: number): number {
  const rounded = Math.floor(value / step + 0.5 + EPS) * step
  return rounded <= 0 ? step : rounded
}

const CUP_FRACTIONS = [0, 1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4, 1]

function roundCups(value: number): number {
  const whole = Math.floor(value + EPS)
  const fraction = value - whole
  let best = CUP_FRACTIONS[0] ?? 0
  let bestDistance = Infinity
  for (const candidate of CUP_FRACTIONS) {
    const distance = Math.abs(fraction - candidate)
    // `<` keeps the lower candidate on an exact tie, so halves are handled below.
    if (distance < bestDistance - EPS) {
      best = candidate
      bestDistance = distance
    }
  }
  // Exact halfway between two candidates rounds up (the loop above kept the lower one).
  for (let i = 0; i < CUP_FRACTIONS.length - 1; i += 1) {
    const low = CUP_FRACTIONS[i] ?? 0
    const high = CUP_FRACTIONS[i + 1] ?? 1
    if (Math.abs(fraction - (low + high) / 2) < EPS) best = high
  }
  const result = whole + best
  return result <= 0 ? 1 / 4 : result
}

function gridFor(unit: ScalingUnit, value: number): number | 'cup' {
  switch (unit) {
    case 'G':
    case 'ML':
      return value < 10 ? 1 : value < 250 ? 5 : 25
    case 'KG':
    case 'L':
      return 0.05
    case 'TSP':
      return value < 1 / 4 ? 1 / 8 : 1 / 4
    case 'TBSP':
      return 1 / 2
    case 'CUP':
      return 'cup'
    case 'PIECE':
      return value < 3 ? 1 / 2 : 1
    case 'CLOVE':
    case 'INCH':
    case 'SPRIG':
    case 'BUNCH':
      return 1 / 2
    default:
      return 1
  }
}

function roundOnGrid(unit: ScalingUnit, value: number): number {
  const grid = gridFor(unit, value)
  return grid === 'cup' ? roundCups(value) : roundToStep(value, grid)
}

const onGrid = (value: number, step: number): boolean => Math.abs(value / step - Math.round(value / step)) < 1e-7

/** Moves to a friendlier unit when a threshold is crossed; returns the same unit and value when none applies. */
function convert(unit: ScalingUnit, value: number): { unit: ScalingUnit; value: number } {
  switch (unit) {
    case 'G':
      return value >= 1000 ? { unit: 'KG', value: value / 1000 } : { unit, value }
    case 'ML':
      return value >= 1000 ? { unit: 'L', value: value / 1000 } : { unit, value }
    case 'KG':
      return value < 1 ? { unit: 'G', value: value * 1000 } : { unit, value }
    case 'L':
      return value < 1 ? { unit: 'ML', value: value * 1000 } : { unit, value }
    case 'TSP':
      if (value < 1 / 8) return { unit: 'PINCH', value: 1 }
      // 3 tsp = 1 tbsp, but only switch when the result lands exactly on the tablespoon grid (½).
      return value >= 3 && onGrid(value / 3, 1 / 2) ? { unit: 'TBSP', value: value / 3 } : { unit, value }
    case 'TBSP':
      if (value < 1 / 2) return { unit: 'TSP', value: value * 3 }
      // 16 tbsp = 1 cup; only switch when the result is an exact quarter cup.
      return value >= 4 && onGrid(value / 16, 1 / 4) ? { unit: 'CUP', value: value / 16 } : { unit, value }
    case 'CUP':
      return value < 1 / 4 ? { unit: 'TBSP', value: value * 16 } : { unit, value }
    default:
      return { unit, value }
  }
}

/** scale → choose the display unit → round on that unit's grid → convert once more if rounding crossed a threshold. */
function toDisplay(unit: ScalingUnit, value: number): { unit: ScalingUnit; value: number } {
  let current = convert(unit, value)
  for (let pass = 0; pass < 3; pass += 1) {
    if (current.unit === 'PINCH') return current
    const rounded = { unit: current.unit, value: roundOnGrid(current.unit, current.value) }
    const next = convert(rounded.unit, rounded.value)
    if (next.unit === rounded.unit) return rounded
    current = next
  }
  return current
}

export function isValidServings(servings: number): boolean {
  return Number.isInteger(servings) && servings >= MIN_SERVINGS && servings <= MAX_SERVINGS
}

/**
 * Display amount of one ingredient for `target` servings of a recipe written for `base` servings.
 * Throws RangeError on an invalid serving count or an ingredient that cannot be shown without inventing a number
 * (a numeric unit without a quantity), instead of silently producing a wrong amount.
 */
export function scaleIngredient(ingredient: ScalableIngredient, base: number, target: number): ScaledAmount {
  if (!isValidServings(base) || !isValidServings(target)) throw new RangeError('Servings must be whole numbers from 1 to 20')
  if (ingredient.unit === 'TO_TASTE' || ingredient.unit === 'AS_REQUIRED') return { kind: 'text', unit: ingredient.unit }
  if (ingredient.quantity === null || !(ingredient.quantity > 0)) throw new RangeError('A numeric unit needs a positive quantity')
  if (ingredient.quantityMax !== null && !(ingredient.quantityMax > ingredient.quantity)) throw new RangeError('quantityMax must exceed quantity')

  const factor = ingredient.scalingMode === 'LINEAR' ? target / base : 1
  const place = (quantity: number) => toDisplay(ingredient.unit, quantity * factor)
  const low = place(ingredient.quantity)
  const high = ingredient.quantityMax === null ? null : place(ingredient.quantityMax)
  const sameEnds = high !== null && high.unit === low.unit && Math.abs(high.value - low.value) < EPS

  return {
    kind: 'amount',
    value: low.value,
    valueMax: high === null || sameEnds || high.unit !== low.unit ? null : high.value,
    unit: low.unit,
    aPinch: low.unit === 'PINCH' && low.value === 1,
    adjustHint: ingredient.scalingMode === 'ADJUST_TO_TASTE' && target !== base,
  }
}

// ─────────────────────── English display (used by tests and as a reference for the frontend) ───────────────────────

const FRACTIONS: [number, string][] = [
  [1 / 8, '⅛'],
  [1 / 4, '¼'],
  [1 / 3, '⅓'],
  [1 / 2, '½'],
  [2 / 3, '⅔'],
  [3 / 4, '¾'],
]

const METRIC = new Set<ScalingUnit>(['G', 'KG', 'ML', 'L'])

export function formatNumber(value: number, unit: ScalingUnit): string {
  if (METRIC.has(unit)) return String(Number(value.toFixed(2)))
  const whole = Math.floor(value + EPS)
  const fraction = value - whole
  if (Math.abs(fraction) < 1e-7) return String(whole)
  for (const [number, glyph] of FRACTIONS) {
    if (Math.abs(fraction - number) < 1e-7) return whole === 0 ? glyph : `${whole}${glyph}`
  }
  return String(Number(value.toFixed(2)))
}

const UNIT_WORDS: Record<ScalingUnit, [string, string]> = {
  G: ['g', 'g'],
  KG: ['kg', 'kg'],
  ML: ['ml', 'ml'],
  L: ['l', 'l'],
  TSP: ['tsp', 'tsp'],
  TBSP: ['tbsp', 'tbsp'],
  CUP: ['cup', 'cups'],
  PIECE: ['', ''],
  CLOVE: ['clove', 'cloves'],
  INCH: ['inch', 'inches'],
  SPRIG: ['sprig', 'sprigs'],
  BUNCH: ['bunch', 'bunches'],
  PINCH: ['pinch', 'pinches'],
  TO_TASTE: ['', ''],
  AS_REQUIRED: ['', ''],
}

export const ADJUST_HINT_EN = 'Start with this amount and adjust to taste.'

export function formatScaledEnglish(amount: ScaledAmount, options: { name?: string; pieceSize?: string | null } = {}): string {
  if (amount.kind === 'text') return `${options.name ?? ''}${options.name ? ', ' : ''}${amount.unit === 'TO_TASTE' ? 'to taste' : 'as required'}`
  const extra = [options.pieceSize?.toLowerCase(), options.name].filter(Boolean).join(' ')
  const hint = amount.adjustHint ? ` · ${ADJUST_HINT_EN.toLowerCase().slice(0, -1)}` : ''
  if (amount.aPinch) return `a pinch${extra ? ` ${extra}` : ''}${hint}`
  const plural = amount.valueMax !== null || amount.value > 1
  const words = UNIT_WORDS[amount.unit][plural ? 1 : 0]
  const number = amount.valueMax === null ? formatNumber(amount.value, amount.unit) : `${formatNumber(amount.value, amount.unit)}–${formatNumber(amount.valueMax, amount.unit)}`
  return [number, words, extra].filter(Boolean).join(' ') + hint
}
