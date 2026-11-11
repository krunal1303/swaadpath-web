import type { ContributionContent, DietaryType, Difficulty, Locale, ProvenanceOrigin, Unit } from '@/types/domain'

/**
 * The contribution form. Numbers are typed as text so a half-typed "1/" is not lost; `toContent` turns the form into
 * the API's content and `validate` mirrors the server's rules (the server is still the authority and re-checks all of
 * them). Error values are translation keys so the screens can show them in the reader's language.
 */

export const UNITS: Unit[] = ['G', 'KG', 'ML', 'L', 'TSP', 'TBSP', 'CUP', 'PIECE', 'CLOVE', 'INCH', 'SPRIG', 'BUNCH', 'PINCH', 'TO_TASTE', 'AS_REQUIRED']
export const TEXTUAL_UNITS: ReadonlySet<Unit> = new Set<Unit>(['TO_TASTE', 'AS_REQUIRED'])
export const DIFFICULTIES: Difficulty[] = ['EASY', 'MEDIUM', 'HARD']
export const DIETS: DietaryType[] = ['VEGETARIAN', 'EGGETARIAN', 'NON_VEGETARIAN', 'VEGAN']
export const ORIGINS: ProvenanceOrigin[] = ['OWN', 'FAMILY', 'FRIEND_OR_COMMUNITY']

export const LIMITS = { title: 160, description: 1000, ingredients: 60, steps: 40, instruction: 3000, tips: 2000, story: 1000, note: 200, ingredientName: 120, provenanceNote: 500, creditName: 80 } as const

export interface IngredientRow {
  name: string
  quantity: string
  quantityMax: string
  unit: Unit | ''
  note: string
}

export interface FormState {
  language: Locale
  title: string
  description: string
  servings: string
  preparationTime: string
  cookingTime: string
  difficulty: Difficulty | ''
  dietaryType: DietaryType | ''
  categorySlug: string
  cuisine: string
  ingredients: IngredientRow[]
  steps: { instruction: string }[]
  tips: string
  story: string
  provenanceOrigin: ProvenanceOrigin | ''
  provenanceNote: string
}

export const emptyIngredient = (): IngredientRow => ({ name: '', quantity: '', quantityMax: '', unit: '', note: '' })

export function emptyForm(language: Locale): FormState {
  return {
    language,
    title: '',
    description: '',
    servings: '4',
    preparationTime: '',
    cookingTime: '',
    difficulty: '',
    dietaryType: '',
    categorySlug: '',
    cuisine: '',
    ingredients: [emptyIngredient()],
    steps: [{ instruction: '' }],
    tips: '',
    story: '',
    provenanceOrigin: '',
    provenanceNote: '',
  }
}

const text = (value: number | undefined) => (value === undefined ? '' : String(value))

export function fromContent(content: ContributionContent, language: Locale): FormState {
  return {
    language,
    title: content.title,
    description: content.description ?? '',
    servings: text(content.servings),
    preparationTime: text(content.preparationTime),
    cookingTime: text(content.cookingTime),
    difficulty: content.difficulty ?? '',
    dietaryType: content.dietaryType ?? '',
    categorySlug: content.categorySlug ?? '',
    cuisine: content.cuisine ?? '',
    ingredients: content.ingredients.length === 0 ? [emptyIngredient()] : content.ingredients.map((line) => ({ name: line.name, quantity: text(line.quantity), quantityMax: text(line.quantityMax), unit: line.unit ?? '', note: line.note ?? '' })),
    steps: content.steps.length === 0 ? [{ instruction: '' }] : content.steps.map((step) => ({ instruction: step.instruction })),
    tips: content.tips ?? '',
    story: content.story ?? '',
    provenanceOrigin: content.provenance?.origin ?? '',
    provenanceNote: content.provenance?.note ?? '',
  }
}

/** "2", "2.5", "2,5", "1/2" and "1 1/2" → number; empty → undefined; anything else → NaN. */
export function parseQuantity(input: string): number | undefined {
  const value = input.trim().replace(',', '.')
  if (value === '') return undefined
  const mixed = /^(\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(value)
  if (mixed) return Number(mixed[2]) > 0 && Number(mixed[3]) > 0 ? roundTo3(Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3])) : NaN
  const fraction = /^(\d+)\s*\/\s*(\d+)$/.exec(value)
  if (fraction) return Number(fraction[2]) > 0 ? roundTo3(Number(fraction[1]) / Number(fraction[2])) : NaN
  return /^\d+(\.\d+)?$/.test(value) ? roundTo3(Number(value)) : NaN
}

const roundTo3 = (n: number) => Math.round(n * 1000) / 1000
const wholeNumber = (input: string): number | undefined => (/^\d+$/.test(input.trim()) ? Number(input.trim()) : input.trim() === '' ? undefined : NaN)
const optional = (value: string): string | undefined => (value.trim() === '' ? undefined : value.trim())

/** Blank rows are dropped; unparseable numbers become undefined (validation reports them before saving). */
export function toContent(form: FormState): ContributionContent {
  const finite = (n: number | undefined) => (n === undefined || Number.isNaN(n) ? undefined : n)
  const ingredients = form.ingredients
    .filter((row) => row.name.trim() !== '' || row.quantity.trim() !== '' || row.unit !== '' || row.note.trim() !== '')
    .map((row) => {
      const quantity = finite(parseQuantity(row.quantity))
      const quantityMax = finite(parseQuantity(row.quantityMax))
      const note = optional(row.note)
      return { name: row.name.trim(), ...(quantity === undefined ? {} : { quantity }), ...(quantityMax === undefined ? {} : { quantityMax }), ...(row.unit === '' ? {} : { unit: row.unit }), ...(note === undefined ? {} : { note }) }
    })
  const steps = form.steps.filter((step) => step.instruction.trim() !== '').map((step) => ({ instruction: step.instruction.trim() }))
  const description = optional(form.description)
  const servings = finite(wholeNumber(form.servings))
  const preparationTime = finite(wholeNumber(form.preparationTime))
  const cookingTime = finite(wholeNumber(form.cookingTime))
  const tips = optional(form.tips)
  const story = optional(form.story)
  const note = optional(form.provenanceNote)
  return {
    schemaVersion: 1,
    title: form.title.trim(),
    ...(description === undefined ? {} : { description }),
    ...(servings === undefined ? {} : { servings }),
    ...(preparationTime === undefined ? {} : { preparationTime }),
    ...(cookingTime === undefined ? {} : { cookingTime }),
    ...(form.difficulty === '' ? {} : { difficulty: form.difficulty }),
    ...(form.dietaryType === '' ? {} : { dietaryType: form.dietaryType }),
    ...(form.categorySlug === '' ? {} : { categorySlug: form.categorySlug }),
    ...(form.cuisine === '' ? {} : { cuisine: form.cuisine }),
    ingredients,
    steps,
    ...(tips === undefined ? {} : { tips }),
    ...(story === undefined ? {} : { story }),
    ...(form.provenanceOrigin === '' ? {} : { provenance: { origin: form.provenanceOrigin, ...(note === undefined ? {} : { note }) } }),
  }
}

/** Field path → translation key of the problem. */
export type FormErrors = Record<string, string>

const E = (key: string) => `contribute.errors.${key}`

/**
 * `save`: what a draft needs (a title and well-formed values). `submit`: everything the editors need, matching the
 * server's strict rules. Rows that are completely blank are ignored (they are dropped when saving).
 */
export function validate(form: FormState, mode: 'save' | 'submit'): FormErrors {
  const errors: FormErrors = {}
  const title = form.title.trim()
  if (title.length < 3) errors.title = E('titleShort')
  else if (title.length > LIMITS.title) errors.title = E('tooLong')

  const bad = (field: string, value: string, max: number) => {
    if (value.trim().length > max) errors[field] = E('tooLong')
  }
  bad('description', form.description, LIMITS.description)
  bad('tips', form.tips, LIMITS.tips)
  bad('story', form.story, LIMITS.story)
  bad('provenanceNote', form.provenanceNote, LIMITS.provenanceNote)

  const servings = wholeNumber(form.servings)
  if (Number.isNaN(servings) || (servings !== undefined && (servings < 1 || servings > 20))) errors.servings = E('servingsRange')
  for (const field of ['preparationTime', 'cookingTime'] as const) {
    const minutes = wholeNumber(form[field])
    if (Number.isNaN(minutes) || (minutes !== undefined && minutes > 1440)) errors[field] = E('minutesRange')
  }

  const rows = form.ingredients.map((row, index) => ({ row, index })).filter(({ row }) => row.name.trim() !== '' || row.quantity.trim() !== '' || row.unit !== '' || row.note.trim() !== '')
  if (rows.length > LIMITS.ingredients) errors.ingredients = E('tooManyIngredients')
  for (const { row, index } of rows) {
    const base = `ingredients.${index}`
    if (row.name.trim() === '') errors[`${base}.name`] = E('ingredientName')
    else if (row.name.trim().length > LIMITS.ingredientName) errors[`${base}.name`] = E('tooLong')
    if (row.note.trim().length > LIMITS.note) errors[`${base}.note`] = E('tooLong')
    const quantity = parseQuantity(row.quantity)
    const max = parseQuantity(row.quantityMax)
    if (quantity !== undefined && (Number.isNaN(quantity) || quantity <= 0)) errors[`${base}.quantity`] = E('quantityInvalid')
    if (max !== undefined && (Number.isNaN(max) || max <= 0)) errors[`${base}.quantityMax`] = E('quantityInvalid')
    else if (max !== undefined && quantity !== undefined && !Number.isNaN(quantity) && max <= quantity) errors[`${base}.quantityMax`] = E('quantityMaxHigher')
    if (mode === 'submit') {
      if (row.unit === '') errors[`${base}.unit`] = E('unitRequired')
      else if (TEXTUAL_UNITS.has(row.unit)) {
        if (quantity !== undefined) errors[`${base}.quantity`] = E('quantityEmptyForUnit')
      } else if (quantity === undefined) errors[`${base}.quantity`] = E('quantityRequired')
    }
  }

  const stepRows = form.steps.map((step, index) => ({ step, index })).filter(({ step }) => step.instruction.trim() !== '')
  if (stepRows.length > LIMITS.steps) errors.steps = E('tooManySteps')
  for (const { step, index } of stepRows) if (step.instruction.trim().length > LIMITS.instruction) errors[`steps.${index}.instruction`] = E('tooLong')

  if (mode === 'submit') {
    if (form.description.trim() === '') errors.description = E('required')
    if (servings === undefined) errors.servings = E('required')
    const prep = wholeNumber(form.preparationTime)
    const cook = wholeNumber(form.cookingTime)
    if (prep === undefined) errors.preparationTime = E('required')
    if (cook === undefined) errors.cookingTime = E('required')
    if (prep !== undefined && cook !== undefined && !Number.isNaN(prep) && !Number.isNaN(cook) && prep + cook < 1) errors.cookingTime = E('timeZero')
    if (form.difficulty === '') errors.difficulty = E('required')
    if (form.provenanceOrigin === '') errors.provenanceOrigin = E('provenanceRequired')
    if (rows.length === 0) errors.ingredients = E('needIngredient')
    if (stepRows.length === 0) errors.steps = E('needStep')
  }
  return errors
}

/** Server field paths look like `content.ingredients.1.quantity`; the form uses the same path without `content.`. */
export function serverFieldErrors(fieldErrors: { path: string; message: string }[]): Record<string, string> {
  const result: Record<string, string> = {}
  for (const issue of fieldErrors) {
    const path = issue.path.replace(/^content\./, '')
    result[path === 'provenance' ? 'provenanceOrigin' : path] ??= issue.message
  }
  return result
}

/** Which order to show problems in (and which field to scroll to). */
export function firstErrorPath(errors: FormErrors): string | undefined {
  const order = ['title', 'description', 'servings', 'preparationTime', 'cookingTime', 'difficulty', 'provenanceOrigin', 'ingredients', 'steps']
  const keys = Object.keys(errors)
  return order.find((key) => key in errors) ?? keys.find((key) => key.startsWith('ingredients.')) ?? keys.find((key) => key.startsWith('steps.')) ?? keys[0]
}

export const isEditable = (status: string) => status === 'DRAFT' || status === 'CHANGES_REQUESTED'
