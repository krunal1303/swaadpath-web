import type { DietaryType, Difficulty, HeatLevel, LicenseCode, PieceSize, RecipeDraftContent, ScalingMode, SourceType, Unit } from '@/types/domain'

/**
 * The recipe editor's form. Numbers are text while typing; `toContent` builds the strict content the API stores
 * (RecipeContent) and `problemsOf` checks the same rules, with the same field paths the server uses, so a server error
 * and a local one land on the same field. The server remains the authority and checks everything again.
 */

export const UNITS: Unit[] = ['G', 'KG', 'ML', 'L', 'TSP', 'TBSP', 'CUP', 'PIECE', 'CLOVE', 'INCH', 'SPRIG', 'BUNCH', 'PINCH', 'TO_TASTE', 'AS_REQUIRED']
export const UNIT_LABEL: Record<Unit, string> = { G: 'g', KG: 'kg', ML: 'ml', L: 'l', TSP: 'tsp', TBSP: 'tbsp', CUP: 'cup', PIECE: 'piece', CLOVE: 'clove', INCH: 'inch', SPRIG: 'sprig', BUNCH: 'bunch', PINCH: 'pinch', TO_TASTE: 'to taste', AS_REQUIRED: 'as required' }
export const TEXTUAL_UNITS: ReadonlySet<Unit> = new Set<Unit>(['TO_TASTE', 'AS_REQUIRED'])
export const SCALING_LABEL: Record<ScalingMode, string> = { LINEAR: 'Scales with servings', ADJUST_TO_TASTE: 'Adjust to taste', FIXED: 'Stays the same' }
export const SOURCE_TYPES: { value: SourceType; label: string }[] = [
  { value: 'ORIGINAL', label: 'Original SwaadPath recipe' },
  { value: 'ADAPTED', label: 'Adapted from another source' },
  { value: 'LICENSED_IMPORT', label: 'Licensed import' },
  { value: 'COMMUNITY', label: 'Community contribution' },
]
export const LICENSE_LABEL: Record<LicenseCode, string> = {
  OWN_WORK: 'Own work',
  CONTRIBUTOR_GRANT: 'Contributor grant',
  WRITTEN_PERMISSION: 'Written permission',
  PUBLIC_DOMAIN: 'Public domain',
  CC0_1_0: 'CC0 1.0',
  CC_BY_4_0: 'CC BY 4.0',
  CC_BY_SA_4_0: 'CC BY-SA 4.0',
}
/** Mirrors the API's allowed licences per source type. */
export const ALLOWED_LICENSES: Record<SourceType, LicenseCode[]> = {
  ORIGINAL: ['OWN_WORK'],
  ADAPTED: ['OWN_WORK', 'WRITTEN_PERMISSION', 'PUBLIC_DOMAIN', 'CC0_1_0', 'CC_BY_4_0', 'CC_BY_SA_4_0'],
  LICENSED_IMPORT: ['WRITTEN_PERMISSION', 'PUBLIC_DOMAIN', 'CC0_1_0', 'CC_BY_4_0', 'CC_BY_SA_4_0'],
  COMMUNITY: ['CONTRIBUTOR_GRANT'],
}

export interface FormIngredient {
  key: string
  ingredientId: string
  ingredientName: string
  quantity: string
  quantityMax: string
  unit: Unit
  pieceSize: PieceSize | ''
  scalingMode: ScalingMode
  noteEn: string
  noteHi: string
  optional: boolean
}

export interface FormStep {
  key: string
  titleEn: string
  instructionEn: string
  tipsEn: string
  titleHi: string
  instructionHi: string
  tipsHi: string
  durationMinutes: string
  temperatureC: string
  heatLevel: HeatLevel | ''
  imageMediaIds: string[]
}

export interface RecipeForm {
  slug: string
  categoryId: string
  cuisine: string
  difficulty: Difficulty
  dietaryType: DietaryType
  preparationTime: string
  cookingTime: string
  servings: string
  maxBatchServings: string
  calories: string
  nameEn: string
  descriptionEn: string
  tipsEn: string
  equipmentEn: string
  scalingNotesEn: string
  nameHi: string
  descriptionHi: string
  tipsHi: string
  equipmentHi: string
  scalingNotesHi: string
  ingredients: FormIngredient[]
  steps: FormStep[]
  /** Images are managed outside this form (no uploads in this version); they are carried through unchanged. */
  images: RecipeDraftContent['images']
  sourceType: SourceType
  license: LicenseCode
  sourceName: string
  sourceUrl: string
  originalAuthor: string
  licenseNotes: string
  attributionText: string
  importedAt: string
  aiAssisted: boolean
}

let counter = 0
const nextKey = () => `k${(counter += 1)}`

export const blankIngredient = (): FormIngredient => ({ key: nextKey(), ingredientId: '', ingredientName: '', quantity: '', quantityMax: '', unit: 'G', pieceSize: '', scalingMode: 'LINEAR', noteEn: '', noteHi: '', optional: false })
export const blankStep = (): FormStep => ({ key: nextKey(), titleEn: '', instructionEn: '', tipsEn: '', titleHi: '', instructionHi: '', tipsHi: '', durationMinutes: '', temperatureC: '', heatLevel: '', imageMediaIds: [] })

export function blankForm(): RecipeForm {
  return {
    slug: '',
    categoryId: '',
    cuisine: '',
    difficulty: 'EASY',
    dietaryType: 'VEGETARIAN',
    preparationTime: '',
    cookingTime: '',
    servings: '4',
    maxBatchServings: '',
    calories: '',
    nameEn: '',
    descriptionEn: '',
    tipsEn: '',
    equipmentEn: '',
    scalingNotesEn: '',
    nameHi: '',
    descriptionHi: '',
    tipsHi: '',
    equipmentHi: '',
    scalingNotesHi: '',
    ingredients: [blankIngredient()],
    steps: [blankStep()],
    images: [],
    sourceType: 'ORIGINAL',
    license: 'OWN_WORK',
    sourceName: '',
    sourceUrl: '',
    originalAuthor: '',
    licenseNotes: '',
    attributionText: '',
    importedAt: '',
    aiAssisted: false,
  }
}

const text = (value: number | null | undefined) => (value === null || value === undefined ? '' : String(value))

/** `names` resolves ingredient ids to the names the picker shows. */
export function toForm(content: RecipeDraftContent, names: Record<string, string> = {}): RecipeForm {
  const { en, hi } = content.translations
  return {
    slug: content.slug,
    categoryId: content.categoryId,
    cuisine: content.cuisine,
    difficulty: content.difficulty,
    dietaryType: content.dietaryType,
    preparationTime: text(content.preparationTime),
    cookingTime: text(content.cookingTime),
    servings: text(content.servings),
    maxBatchServings: text(content.maxBatchServings),
    calories: text(content.caloriesPerServing),
    nameEn: en.name,
    descriptionEn: en.description,
    tipsEn: en.tips ?? '',
    equipmentEn: en.equipment.join('\n'),
    scalingNotesEn: en.scalingNotes ?? '',
    nameHi: hi?.name ?? '',
    descriptionHi: hi?.description ?? '',
    tipsHi: hi?.tips ?? '',
    equipmentHi: hi?.equipment.join('\n') ?? '',
    scalingNotesHi: hi?.scalingNotes ?? '',
    ingredients: content.ingredients.map((line) => ({
      key: nextKey(),
      ingredientId: line.ingredientId,
      ingredientName: names[line.ingredientId] ?? '',
      quantity: text(line.quantity),
      quantityMax: text(line.quantityMax),
      unit: line.unit,
      pieceSize: line.pieceSize ?? '',
      scalingMode: line.scalingMode,
      noteEn: line.preparationNote?.en ?? '',
      noteHi: line.preparationNote?.hi ?? '',
      optional: line.isOptional ?? false,
    })),
    steps: content.steps.map((step) => ({
      key: nextKey(),
      titleEn: step.translations.en.title,
      instructionEn: step.translations.en.instruction,
      tipsEn: step.translations.en.tips ?? '',
      titleHi: step.translations.hi?.title ?? '',
      instructionHi: step.translations.hi?.instruction ?? '',
      tipsHi: step.translations.hi?.tips ?? '',
      durationMinutes: step.durationSeconds === undefined ? '' : String(Math.round((step.durationSeconds / 60) * 100) / 100),
      temperatureC: text(step.temperatureC),
      heatLevel: step.heatLevel ?? '',
      imageMediaIds: step.imageMediaIds ?? [],
    })),
    images: content.images,
    sourceType: content.source.type,
    license: content.source.license,
    sourceName: content.source.name ?? '',
    sourceUrl: content.source.url ?? '',
    originalAuthor: content.source.originalAuthor ?? '',
    licenseNotes: content.source.licenseNotes ?? '',
    attributionText: content.source.attributionText ?? '',
    importedAt: content.source.importedAt ?? '',
    aiAssisted: content.aiAssisted,
  }
}

const num = (value: string): number | undefined => {
  const cleaned = value.trim().replace(',', '.')
  if (cleaned === '') return undefined
  const n = Number(cleaned)
  return Number.isFinite(n) ? n : Number.NaN
}
const opt = (value: string): string | undefined => (value.trim() === '' ? undefined : value.trim())
const lines = (value: string): string[] => value.split('\n').map((line) => line.trim()).filter(Boolean)

export function slugify(name: string): string {
  return name
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)
    .replace(/-+$/, '')
}

export function toContent(form: RecipeForm): RecipeDraftContent {
  const ingredientRows = form.ingredients.filter((row) => row.ingredientId !== '' || row.quantity.trim() !== '')
  const hasHindi = form.nameHi.trim() !== '' || form.descriptionHi.trim() !== ''
  const stepRows = form.steps.filter((s) => s.titleEn.trim() !== '' || s.instructionEn.trim() !== '' || s.titleHi.trim() !== '' || s.instructionHi.trim() !== '')
  const translation = (name: string, description: string, tips: string, equipment: string, scalingNotes: string) => ({
    name: name.trim(),
    description: description.trim(),
    ...(opt(tips) === undefined ? {} : { tips: opt(tips) as string }),
    equipment: lines(equipment),
    ...(opt(scalingNotes) === undefined ? {} : { scalingNotes: opt(scalingNotes) as string }),
  })
  const stepText = (title: string, instruction: string, tips: string) => ({ title: title.trim(), instruction: instruction.trim(), ...(opt(tips) === undefined ? {} : { tips: opt(tips) as string }) })
  const maxBatch = num(form.maxBatchServings)
  const calories = num(form.calories)
  return {
    schemaVersion: 1,
    slug: form.slug.trim(),
    categoryId: form.categoryId,
    cuisine: form.cuisine.trim().toLowerCase(),
    difficulty: form.difficulty,
    dietaryType: form.dietaryType,
    preparationTime: num(form.preparationTime) ?? Number.NaN,
    cookingTime: num(form.cookingTime) ?? Number.NaN,
    servings: num(form.servings) ?? Number.NaN,
    ...(maxBatch === undefined ? {} : { maxBatchServings: maxBatch }),
    ...(calories === undefined ? {} : { caloriesPerServing: calories }),
    translations: {
      en: translation(form.nameEn, form.descriptionEn, form.tipsEn, form.equipmentEn, form.scalingNotesEn),
      ...(hasHindi ? { hi: translation(form.nameHi, form.descriptionHi, form.tipsHi, form.equipmentHi, form.scalingNotesHi) } : {}),
    },
    ingredients: ingredientRows.map((row) => {
      const quantity = num(row.quantity)
      const quantityMax = num(row.quantityMax)
      return {
        ingredientId: row.ingredientId,
        quantity: TEXTUAL_UNITS.has(row.unit) ? null : (quantity ?? Number.NaN),
        ...(quantityMax === undefined ? {} : { quantityMax }),
        unit: row.unit,
        ...(row.unit === 'PIECE' && row.pieceSize !== '' ? { pieceSize: row.pieceSize } : {}),
        scalingMode: row.scalingMode,
        ...(opt(row.noteEn) === undefined && opt(row.noteHi) === undefined ? {} : { preparationNote: { en: row.noteEn.trim(), ...(opt(row.noteHi) === undefined ? {} : { hi: row.noteHi.trim() }) } }),
        ...(row.optional ? { isOptional: true } : {}),
      }
    }),
    steps: stepRows.map((s, index) => {
      const duration = num(s.durationMinutes)
      const temperature = num(s.temperatureC)
      const hiPresent = s.titleHi.trim() !== '' || s.instructionHi.trim() !== ''
      return {
        stepNumber: index + 1,
        ...(duration === undefined ? {} : { durationSeconds: Math.round(duration * 60) }),
        ...(temperature === undefined ? {} : { temperatureC: temperature }),
        ...(s.heatLevel === '' ? {} : { heatLevel: s.heatLevel }),
        translations: { en: stepText(s.titleEn, s.instructionEn, s.tipsEn), ...(hiPresent ? { hi: stepText(s.titleHi, s.instructionHi, s.tipsHi) } : {}) },
        ...(s.imageMediaIds.length > 0 ? { imageMediaIds: s.imageMediaIds } : {}),
      }
    }),
    images: form.images,
    source: {
      type: form.sourceType,
      license: form.license,
      ...(opt(form.sourceName) === undefined ? {} : { name: opt(form.sourceName) as string }),
      ...(opt(form.sourceUrl) === undefined ? {} : { url: opt(form.sourceUrl) as string }),
      ...(opt(form.originalAuthor) === undefined ? {} : { originalAuthor: opt(form.originalAuthor) as string }),
      ...(opt(form.licenseNotes) === undefined ? {} : { licenseNotes: opt(form.licenseNotes) as string }),
      ...(opt(form.attributionText) === undefined ? {} : { attributionText: opt(form.attributionText) as string }),
      ...(opt(form.importedAt) === undefined ? {} : { importedAt: opt(form.importedAt) as string }),
    },
    aiAssisted: form.aiAssisted,
  }
}

export interface Problem {
  path: string
  message: string
}

const int = (value: string, min: number, max: number) => {
  const n = num(value)
  return n !== undefined && Number.isInteger(n) && n >= min && n <= max
}

/** The same rules the API applies, in the same field paths. */
export function problemsOf(form: RecipeForm): Problem[] {
  const problems: Problem[] = []
  const add = (path: string, message: string) => problems.push({ path, message })
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug.trim()) || form.slug.trim().length > 120) add('slug', 'Use lower-case letters, digits and single hyphens (up to 120 characters)')
  if (form.categoryId === '') add('categoryId', 'Choose a category')
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.cuisine.trim().toLowerCase()) || form.cuisine.trim().length > 40) add('cuisine', 'Use a short key such as north-indian')
  if (!int(form.preparationTime, 0, 1440)) add('preparationTime', 'Whole minutes, 0 to 1440')
  if (!int(form.cookingTime, 0, 1440)) add('cookingTime', 'Whole minutes, 0 to 1440')
  if (!int(form.servings, 1, 20)) add('servings', 'A whole number from 1 to 20')
  if (form.maxBatchServings.trim() !== '' && !int(form.maxBatchServings, 1, 20)) add('maxBatchServings', 'A whole number from 1 to 20')
  if (form.calories.trim() !== '' && !int(form.calories, 0, 10_000)) add('caloriesPerServing', 'A whole number from 0 to 10,000')

  if (form.nameEn.trim() === '') add('translations.en.name', 'The English name is required')
  if (form.descriptionEn.trim() === '') add('translations.en.description', 'The English description is required')
  if (form.nameHi.trim() !== '' && form.descriptionHi.trim() === '') add('translations.hi.description', 'Add the Hindi description too, or clear the Hindi name')
  if (form.descriptionHi.trim() !== '' && form.nameHi.trim() === '') add('translations.hi.name', 'Add the Hindi name too, or clear the Hindi description')

  const lineRows = form.ingredients.map((row, index) => ({ row, index })).filter(({ row }) => row.ingredientId !== '' || row.quantity.trim() !== '')
  if (lineRows.length === 0) add('ingredients', 'Add at least one ingredient')
  for (const { row, index } of lineRows) {
    const base = `ingredients.${index}`
    if (row.ingredientId === '') add(`${base}.ingredientId`, 'Choose an ingredient')
    const q = num(row.quantity)
    if (TEXTUAL_UNITS.has(row.unit)) {
      if (q !== undefined) add(`${base}.quantity`, `Leave the amount empty for "${UNIT_LABEL[row.unit]}"`)
    } else if (q === undefined || Number.isNaN(q) || q <= 0) add(`${base}.quantity`, 'Enter an amount greater than zero')
    const max = num(row.quantityMax)
    if (max !== undefined && (Number.isNaN(max) || q === undefined || Number.isNaN(q) || max <= q)) add(`${base}.quantityMax`, 'Must be greater than the amount')
    if (row.noteHi.trim() !== '' && row.noteEn.trim() === '') add(`${base}.preparationNote.en`, 'Add the English note too')
  }

  const stepRows = form.steps.map((s, index) => ({ s, index })).filter(({ s }) => s.titleEn.trim() !== '' || s.instructionEn.trim() !== '' || s.titleHi.trim() !== '' || s.instructionHi.trim() !== '')
  if (stepRows.length === 0) add('steps', 'Add at least one step')
  stepRows.forEach(({ s, index }, position) => {
    const base = `steps.${position}.translations`
    if (s.titleEn.trim() === '') add(`${base}.en.title`, `Step ${index + 1}: English title is required`)
    if (s.instructionEn.trim() === '') add(`${base}.en.instruction`, `Step ${index + 1}: English instruction is required`)
    const hiTitle = s.titleHi.trim() !== ''
    const hiInstruction = s.instructionHi.trim() !== ''
    if (hiTitle !== hiInstruction) add(`${base}.hi.${hiTitle ? 'instruction' : 'title'}`, `Step ${index + 1}: add both the Hindi title and instruction, or neither`)
    const d = num(s.durationMinutes)
    if (d !== undefined && (Number.isNaN(d) || d <= 0 || d * 60 > 86_400)) add(`steps.${position}.durationSeconds`, 'Minutes, greater than zero')
    const t = num(s.temperatureC)
    if (t !== undefined && (Number.isNaN(t) || !Number.isInteger(t) || t < 0 || t > 300)) add(`steps.${position}.temperatureC`, '0 to 300 °C')
  })

  if (!ALLOWED_LICENSES[form.sourceType].includes(form.license)) add('source.license', `${LICENSE_LABEL[form.license]} is not allowed for this source type`)
  if (form.sourceType !== 'ORIGINAL' && form.sourceName.trim() === '') add('source.name', 'The source name is required')
  if (form.sourceType === 'COMMUNITY' && form.originalAuthor.trim() === '') add('source.originalAuthor', 'The credit name is required')
  if (form.sourceType === 'LICENSED_IMPORT' && form.importedAt.trim() === '') add('source.importedAt', 'The import date is required')
  if ((form.license === 'CC_BY_4_0' || form.license === 'CC_BY_SA_4_0') && form.attributionText.trim() === '') add('source.attributionText', 'The attribution text is required for this licence')
  if ((form.license === 'WRITTEN_PERMISSION' || form.license === 'CONTRIBUTOR_GRANT') && form.licenseNotes.trim() === '') add('source.licenseNotes', 'A permission or consent reference is required')
  if (form.sourceUrl.trim() !== '' && !/^https:\/\//i.test(form.sourceUrl.trim())) add('source.url', 'Use an https:// address')
  return problems
}

/** Server paths use `steps.0.…` over the saved (blank-free) arrays; this maps them back for display. */
export const problemMap = (problems: Problem[]): Record<string, string> => {
  const map: Record<string, string> = {}
  for (const problem of problems) map[problem.path] ??= problem.message
  return map
}

/** Drops completely blank ingredient and step rows, so row numbers match the paths the API reports. */
export function compact(form: RecipeForm): RecipeForm {
  const ingredients = form.ingredients.filter((row) => row.ingredientId !== '' || row.quantity.trim() !== '')
  const steps = form.steps.filter((s) => s.titleEn.trim() !== '' || s.instructionEn.trim() !== '' || s.titleHi.trim() !== '' || s.instructionHi.trim() !== '')
  return { ...form, ingredients: ingredients.length > 0 ? ingredients : [blankIngredient()], steps: steps.length > 0 ? steps : [blankStep()] }
}
