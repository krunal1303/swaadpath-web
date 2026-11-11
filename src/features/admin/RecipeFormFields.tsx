import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { Button, Card, IconButton, Input, Select, Textarea } from '@/components/ui'
import type { AdminCategory, DietaryType, Difficulty, HeatLevel, PieceSize, ScalingMode } from '@/types/domain'
import { IngredientPicker } from './IngredientPicker'
import { ALLOWED_LICENSES, LICENSE_LABEL, SCALING_LABEL, SOURCE_TYPES, UNITS, UNIT_LABEL, blankIngredient, blankStep, slugify, type RecipeForm } from './recipeForm'

const DIFFICULTIES: Difficulty[] = ['EASY', 'MEDIUM', 'HARD']
const DIETS: { value: DietaryType; label: string }[] = [
  { value: 'VEGETARIAN', label: 'Vegetarian' },
  { value: 'EGGETARIAN', label: 'Contains egg' },
  { value: 'NON_VEGETARIAN', label: 'Non-vegetarian' },
  { value: 'VEGAN', label: 'Vegan' },
]
const CUISINES = ['north-indian', 'south-indian', 'punjabi', 'gujarati', 'bengali', 'maharashtrian', 'rajasthani', 'hyderabadi', 'kerala', 'street-food', 'indo-chinese']
const SCALING: ScalingMode[] = ['LINEAR', 'ADJUST_TO_TASTE', 'FIXED']
const HEAT: HeatLevel[] = ['LOW', 'MEDIUM', 'HIGH']
const SIZES: PieceSize[] = ['SMALL', 'MEDIUM', 'LARGE']

interface Props {
  form: RecipeForm
  errors: Record<string, string>
  onChange: (next: RecipeForm) => void
  categories: AdminCategory[]
  disabled: boolean
  /** An existing recipe keeps its slug (it is the public address); a new one derives it from the name until edited. */
  slugLocked: boolean
  /** Source and credit cannot be changed by editors once a recipe is published or contributed. */
  sourceLocked: boolean
  /** The source fields cannot be edited at all (an editor, once the source is locked). */
  sourceReadOnly: boolean
  isNew: boolean
}

/** All the fields of a recipe: English and Hindi side by side, ingredients with a searchable picker, ordered steps, source. */
export function RecipeFormFields({ form, errors, onChange, categories, disabled, slugLocked, sourceLocked, sourceReadOnly, isNew }: Props) {
  const set = <K extends keyof RecipeForm>(key: K, value: RecipeForm[K]) => onChange({ ...form, [key]: value })
  const err = (path: string) => errors[path]
  const setIngredient = (index: number, patch: Partial<RecipeForm['ingredients'][number]>) => set('ingredients', form.ingredients.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  const setStep = (index: number, patch: Partial<RecipeForm['steps'][number]>) => set('steps', form.steps.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  const moveStep = (index: number, delta: number) => {
    const target = index + delta
    if (target < 0 || target >= form.steps.length) return
    const steps = [...form.steps]
    const [moved] = steps.splice(index, 1)
    if (moved) steps.splice(target, 0, moved)
    set('steps', steps)
  }
  const licences = ALLOWED_LICENSES[form.sourceType]

  return (
    <fieldset disabled={disabled} className="space-y-6 border-0 p-0">
      <Card className="space-y-4">
        <h2 className="text-lg font-bold">Basics</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Input
            label="English name"
            value={form.nameEn}
            maxLength={160}
            error={err('translations.en.name')}
            onChange={(e) => onChange({ ...form, nameEn: e.target.value, ...(isNew && !slugLocked && form.slug === slugify(form.nameEn) ? { slug: slugify(e.target.value) } : {}) })}
          />
          <Input label="Slug (web address)" value={form.slug} maxLength={120} disabled={slugLocked} hint={slugLocked ? 'Fixed once the recipe exists, so links keep working.' : 'Lower-case letters, digits and hyphens.'} error={err('slug')} onChange={(e) => set('slug', e.target.value.toLowerCase())} />
          <Select label="Category" value={form.categoryId} error={err('categoryId')} onChange={(e) => set('categoryId', e.target.value)}>
            <option value="">Choose…</option>
            {categories
              .filter((c) => c.isActive || c.id === form.categoryId)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.translations.en?.name ?? c.slug}
                  {c.isActive ? '' : ' (inactive)'}
                </option>
              ))}
          </Select>
          <div>
            <Input label="Cuisine" list="cuisine-options" value={form.cuisine} maxLength={40} error={err('cuisine')} onChange={(e) => set('cuisine', e.target.value)} />
            <datalist id="cuisine-options">
              {CUISINES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <Select label="Difficulty" value={form.difficulty} onChange={(e) => set('difficulty', e.target.value as Difficulty)}>
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {d.charAt(0) + d.slice(1).toLowerCase()}
              </option>
            ))}
          </Select>
          <Select label="Diet" value={form.dietaryType} onChange={(e) => set('dietaryType', e.target.value as DietaryType)}>
            {DIETS.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
          <Input label="Preparation (min)" inputMode="numeric" value={form.preparationTime} error={err('preparationTime')} onChange={(e) => set('preparationTime', e.target.value)} />
          <Input label="Cooking (min)" inputMode="numeric" value={form.cookingTime} error={err('cookingTime')} onChange={(e) => set('cookingTime', e.target.value)} />
          <Input label="Base servings" inputMode="numeric" value={form.servings} hint="1–20" error={err('servings')} onChange={(e) => set('servings', e.target.value)} />
          <Input label="Max batch servings" inputMode="numeric" value={form.maxBatchServings} error={err('maxBatchServings')} onChange={(e) => set('maxBatchServings', e.target.value)} />
          <Input label="Calories per serving" inputMode="numeric" value={form.calories} error={err('caloriesPerServing')} onChange={(e) => set('calories', e.target.value)} />
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <h2 className="text-lg font-bold">English text</h2>
          <Textarea label="English description" value={form.descriptionEn} maxLength={1000} error={err('translations.en.description')} onChange={(e) => set('descriptionEn', e.target.value)} />
          <Textarea label="English tips" value={form.tipsEn} maxLength={2000} onChange={(e) => set('tipsEn', e.target.value)} />
          <Textarea label="English equipment (one per line)" className="min-h-20" value={form.equipmentEn} onChange={(e) => set('equipmentEn', e.target.value)} />
          <Textarea label="English scaling notes" className="min-h-20" value={form.scalingNotesEn} maxLength={1000} onChange={(e) => set('scalingNotesEn', e.target.value)} />
        </Card>
        <Card className="space-y-4">
          <h2 className="text-lg font-bold">Hindi text</h2>
          <p className="-mt-2 text-sm text-muted">Optional. Hindi is never filled in from English: if it is left empty, readers see the English text.</p>
          <Input label="Hindi name" value={form.nameHi} maxLength={160} error={err('translations.hi.name')} onChange={(e) => set('nameHi', e.target.value)} />
          <Textarea label="Hindi description" value={form.descriptionHi} maxLength={1000} error={err('translations.hi.description')} onChange={(e) => set('descriptionHi', e.target.value)} />
          <Textarea label="Hindi tips" value={form.tipsHi} maxLength={2000} onChange={(e) => set('tipsHi', e.target.value)} />
          <Textarea label="Hindi equipment (one per line)" className="min-h-20" value={form.equipmentHi} onChange={(e) => set('equipmentHi', e.target.value)} />
          <Textarea label="Hindi scaling notes" className="min-h-20" value={form.scalingNotesHi} maxLength={1000} onChange={(e) => set('scalingNotesHi', e.target.value)} />
        </Card>
      </div>

      <Card className="space-y-4">
        <h2 className="text-lg font-bold">Ingredients</h2>
        {err('ingredients') && (
          <p role="alert" className="text-[0.8125rem] text-danger">
            {err('ingredients')}
          </p>
        )}
        <ul className="space-y-4">
          {form.ingredients.map((row, index) => {
            const n = index + 1
            const textual = row.unit === 'TO_TASTE' || row.unit === 'AS_REQUIRED'
            return (
              <li key={row.key} className="space-y-3 rounded-tile border border-line p-3" aria-label={`Ingredient line ${n}`}>
                <div className="flex items-start gap-2">
                  <div className="flex-1">
                    <IngredientPicker
                      label={`Ingredient ${n}`}
                      name={row.ingredientName}
                      hasValue={row.ingredientId !== ''}
                      error={err(`ingredients.${index}.ingredientId`)}
                      onPick={(ingredient) =>
                        setIngredient(index, {
                          ingredientId: ingredient.id,
                          ingredientName: ingredient.translations.en?.name ?? ingredient.slug,
                          ...(row.ingredientId === '' ? { unit: ingredient.defaultUnit, scalingMode: ingredient.defaultScalingMode } : {}),
                        })
                      }
                    />
                  </div>
                  <IconButton className="mt-7" label={`Remove ingredient ${n}`} icon={<Trash2 />} onClick={() => set('ingredients', form.ingredients.length === 1 ? [blankIngredient()] : form.ingredients.filter((_, i) => i !== index))} />
                </div>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                  <Input label={`Amount ${n}`} inputMode="decimal" value={textual ? '' : row.quantity} disabled={textual} error={err(`ingredients.${index}.quantity`)} onChange={(e) => setIngredient(index, { quantity: e.target.value })} />
                  <Input label={`Up to ${n}`} inputMode="decimal" value={textual ? '' : row.quantityMax} disabled={textual} error={err(`ingredients.${index}.quantityMax`)} onChange={(e) => setIngredient(index, { quantityMax: e.target.value })} />
                  <Select label={`Unit ${n}`} value={row.unit} onChange={(e) => setIngredient(index, { unit: e.target.value as RecipeForm['ingredients'][number]['unit'], ...(e.target.value === 'TO_TASTE' || e.target.value === 'AS_REQUIRED' ? { quantity: '', quantityMax: '' } : {}) })}>
                    {UNITS.map((u) => (
                      <option key={u} value={u}>
                        {UNIT_LABEL[u]}
                      </option>
                    ))}
                  </Select>
                  <Select label={`Scaling ${n}`} value={row.scalingMode} onChange={(e) => setIngredient(index, { scalingMode: e.target.value as ScalingMode })}>
                    {SCALING.map((m) => (
                      <option key={m} value={m}>
                        {SCALING_LABEL[m]}
                      </option>
                    ))}
                  </Select>
                  {row.unit === 'PIECE' && (
                    <Select label={`Size ${n}`} value={row.pieceSize} onChange={(e) => setIngredient(index, { pieceSize: e.target.value as PieceSize | '' })}>
                      <option value="">Any</option>
                      {SIZES.map((s) => (
                        <option key={s} value={s}>
                          {s.toLowerCase()}
                        </option>
                      ))}
                    </Select>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
                  <Input label={`English note ${n}`} value={row.noteEn} error={err(`ingredients.${index}.preparationNote.en`)} onChange={(e) => setIngredient(index, { noteEn: e.target.value })} />
                  <Input label={`Hindi note ${n}`} value={row.noteHi} onChange={(e) => setIngredient(index, { noteHi: e.target.value })} />
                  <label className="flex h-11 items-center gap-2 text-sm">
                    <input type="checkbox" className="size-4 accent-[var(--color-primary)]" checked={row.optional} onChange={(e) => setIngredient(index, { optional: e.target.checked })} />
                    Optional
                  </label>
                </div>
              </li>
            )
          })}
        </ul>
        <Button variant="outline" size="sm" leadingIcon={<Plus className="size-4" />} onClick={() => set('ingredients', [...form.ingredients, blankIngredient()])}>
          Add ingredient
        </Button>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-bold">Method</h2>
        {err('steps') && (
          <p role="alert" className="text-[0.8125rem] text-danger">
            {err('steps')}
          </p>
        )}
        <ol className="space-y-4">
          {form.steps.map((step, index) => {
            const n = index + 1
            return (
              <li key={step.key} className="space-y-3 rounded-tile border border-line p-3" aria-label={`Step ${n}`}>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold">Step {n}</h3>
                  <div className="flex">
                    <IconButton label={`Move step ${n} up`} icon={<ArrowUp />} disabled={index === 0} onClick={() => moveStep(index, -1)} />
                    <IconButton label={`Move step ${n} down`} icon={<ArrowDown />} disabled={index === form.steps.length - 1} onClick={() => moveStep(index, 1)} />
                    <IconButton label={`Remove step ${n}`} icon={<Trash2 />} onClick={() => set('steps', form.steps.length === 1 ? [blankStep()] : form.steps.filter((_, i) => i !== index))} />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  <div className="space-y-3">
                    <Input label={`English title ${n}`} value={step.titleEn} maxLength={160} error={err(`steps.${index}.translations.en.title`)} onChange={(e) => setStep(index, { titleEn: e.target.value })} />
                    <Textarea label={`English instruction ${n}`} value={step.instructionEn} maxLength={3000} error={err(`steps.${index}.translations.en.instruction`)} onChange={(e) => setStep(index, { instructionEn: e.target.value })} />
                    <Input label={`English tip ${n}`} value={step.tipsEn} maxLength={1000} onChange={(e) => setStep(index, { tipsEn: e.target.value })} />
                  </div>
                  <div className="space-y-3">
                    <Input label={`Hindi title ${n}`} value={step.titleHi} maxLength={160} error={err(`steps.${index}.translations.hi.title`)} onChange={(e) => setStep(index, { titleHi: e.target.value })} />
                    <Textarea label={`Hindi instruction ${n}`} value={step.instructionHi} maxLength={3000} error={err(`steps.${index}.translations.hi.instruction`)} onChange={(e) => setStep(index, { instructionHi: e.target.value })} />
                    <Input label={`Hindi tip ${n}`} value={step.tipsHi} maxLength={1000} onChange={(e) => setStep(index, { tipsHi: e.target.value })} />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <Input label={`Timer ${n} (min)`} inputMode="decimal" value={step.durationMinutes} error={err(`steps.${index}.durationSeconds`)} onChange={(e) => setStep(index, { durationMinutes: e.target.value })} />
                  <Input label={`Temperature ${n} (°C)`} inputMode="numeric" value={step.temperatureC} error={err(`steps.${index}.temperatureC`)} onChange={(e) => setStep(index, { temperatureC: e.target.value })} />
                  <Select label={`Heat ${n}`} value={step.heatLevel} onChange={(e) => setStep(index, { heatLevel: e.target.value as HeatLevel | '' })}>
                    <option value="">Not set</option>
                    {HEAT.map((h) => (
                      <option key={h} value={h}>
                        {h.toLowerCase()}
                      </option>
                    ))}
                  </Select>
                </div>
              </li>
            )
          })}
        </ol>
        <Button variant="outline" size="sm" leadingIcon={<Plus className="size-4" />} onClick={() => set('steps', [...form.steps, blankStep()])}>
          Add step
        </Button>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-bold">Source and attribution</h2>
        {sourceLocked && <p className="rounded-tile bg-sand px-3 py-2 text-sm">The source and credit are locked because this recipe is published or came from a contribution. Only an administrator can change them, and must give a reason.</p>}
        <fieldset disabled={sourceReadOnly} className="space-y-4 border-0 p-0">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Select
              label="Source type"
              value={form.sourceType}
              onChange={(e) => {
                const type = e.target.value as RecipeForm['sourceType']
                onChange({ ...form, sourceType: type, license: ALLOWED_LICENSES[type].includes(form.license) ? form.license : (ALLOWED_LICENSES[type][0] ?? form.license) })
              }}
            >
              {SOURCE_TYPES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
            <Select label="Licence" value={form.license} error={err('source.license')} onChange={(e) => set('license', e.target.value as RecipeForm['license'])}>
              {licences.map((l) => (
                <option key={l} value={l}>
                  {LICENSE_LABEL[l]}
                </option>
              ))}
            </Select>
            <Input label="Source name" value={form.sourceName} maxLength={160} hint={form.sourceType === 'ORIGINAL' ? 'Not needed for SwaadPath’s own recipes (shown as “SwaadPath Kitchen”).' : undefined} error={err('source.name')} onChange={(e) => set('sourceName', e.target.value)} />
            <Input label="Source address (https)" value={form.sourceUrl} maxLength={2048} error={err('source.url')} onChange={(e) => set('sourceUrl', e.target.value)} />
            <Input label="Original author / public credit" value={form.originalAuthor} maxLength={160} error={err('source.originalAuthor')} onChange={(e) => set('originalAuthor', e.target.value)} />
            <Input label="Import date" type="date" value={form.importedAt} error={err('source.importedAt')} onChange={(e) => set('importedAt', e.target.value)} />
          </div>
          <Input label="Attribution text (shown publicly)" value={form.attributionText} maxLength={500} error={err('source.attributionText')} onChange={(e) => set('attributionText', e.target.value)} />
          <Textarea label="Licence notes (internal only, never public)" className="min-h-20" value={form.licenseNotes} maxLength={1000} error={err('source.licenseNotes')} onChange={(e) => set('licenseNotes', e.target.value)} />
        </fieldset>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-0.5 size-4 accent-[var(--color-primary)]" checked={form.aiAssisted} disabled={disabled} onChange={(e) => set('aiAssisted', e.target.checked)} />
          <span>
            Part of this recipe was drafted by an AI model
            <span className="block text-muted">Shown publicly and permanent: once set it cannot be cleared. A real kitchen test can still earn the badge.</span>
          </span>
        </label>
        {err('aiAssisted') && <p className="text-[0.8125rem] text-danger">{err('aiAssisted')}</p>}
        <p className="text-sm text-muted">Images are not edited here (no uploads in this version); existing images are kept as they are.</p>
      </Card>
    </fieldset>
  )
}
