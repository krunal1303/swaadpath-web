import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button, Card, IconButton, Input, Select, Textarea } from '@/components/ui'
import { useCategories, useCuisines } from '@/features/recipes/api'
import type { Locale } from '@/types/domain'
import { DIETS, DIFFICULTIES, LIMITS, ORIGINS, UNITS, emptyIngredient, type FormErrors, type FormState } from '../form'
import { cuisineName, unitLabel } from '../labels'
import { useTr } from '../tr'

interface Props {
  form: FormState
  errors: FormErrors
  onChange: (next: FormState) => void
  disabled?: boolean
}

/** The recipe form. Controlled: the page owns the state, validation and saving. Problems are shown next to the field. */
export function ContributionForm({ form, errors, onChange, disabled = false }: Props) {
  const { t } = useTranslation()
  const tr = useTr()
  const categories = useCategories()
  const cuisines = useCuisines()
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => onChange({ ...form, [key]: value })
  const err = (path: string) => (errors[path] === undefined ? undefined : tr(errors[path]))

  const setIngredient = (index: number, patch: Partial<FormState['ingredients'][number]>) =>
    set(
      'ingredients',
      form.ingredients.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    )
  const moveStep = (index: number, delta: number) => {
    const target = index + delta
    if (target < 0 || target >= form.steps.length) return
    const steps = [...form.steps]
    const [moved] = steps.splice(index, 1)
    if (moved) steps.splice(target, 0, moved)
    set('steps', steps)
  }

  return (
    <fieldset disabled={disabled} className="space-y-6 border-0 p-0">
      <Card className="space-y-4">
        <h2 className="text-lg font-bold">{t('contribute.sections.basics')}</h2>
        <Select label={t('contribute.fields.language')} value={form.language} onChange={(e) => set('language', e.target.value as Locale)}>
          <option value="en">English</option>
          <option value="hi">हिन्दी</option>
        </Select>
        <Input label={t('contribute.fields.title')} value={form.title} maxLength={LIMITS.title} error={err('title')} onChange={(e) => set('title', e.target.value)} />
        <Textarea label={t('contribute.fields.description')} hint={t('contribute.fields.descriptionHint')} value={form.description} maxLength={LIMITS.description} error={err('description')} onChange={(e) => set('description', e.target.value)} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Input label={t('contribute.fields.servings')} inputMode="numeric" value={form.servings} error={err('servings')} onChange={(e) => set('servings', e.target.value)} />
          <Input label={t('contribute.fields.prep')} inputMode="numeric" value={form.preparationTime} error={err('preparationTime')} onChange={(e) => set('preparationTime', e.target.value)} />
          <Input label={t('contribute.fields.cook')} inputMode="numeric" value={form.cookingTime} error={err('cookingTime')} onChange={(e) => set('cookingTime', e.target.value)} />
        </div>
        <p className="-mt-2 text-[0.8125rem] text-muted">{t('contribute.fields.servingsHint')}</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select label={t('contribute.fields.difficulty')} value={form.difficulty} error={err('difficulty')} onChange={(e) => set('difficulty', e.target.value as FormState['difficulty'])}>
            <option value="">{t('contribute.fields.choose')}</option>
            {DIFFICULTIES.map((value) => (
              <option key={value} value={value}>
                {tr(`difficulty.${value}`)}
              </option>
            ))}
          </Select>
          <Select label={t('contribute.fields.diet')} value={form.dietaryType} onChange={(e) => set('dietaryType', e.target.value as FormState['dietaryType'])}>
            <option value="">{t('contribute.fields.notSure')}</option>
            {DIETS.map((value) => (
              <option key={value} value={value}>
                {tr(`diet.${value}`)}
              </option>
            ))}
          </Select>
          <Select label={t('contribute.fields.category')} value={form.categorySlug} onChange={(e) => set('categorySlug', e.target.value)}>
            <option value="">{t('contribute.fields.notSure')}</option>
            {(categories.data ?? []).map((category) => (
              <option key={category.slug} value={category.slug}>
                {category.name}
              </option>
            ))}
          </Select>
          <Select label={t('contribute.fields.cuisine')} value={form.cuisine} onChange={(e) => set('cuisine', e.target.value)}>
            <option value="">{t('contribute.fields.notSure')}</option>
            {(cuisines.data ?? []).map((cuisine) => (
              <option key={cuisine.slug} value={cuisine.slug}>
                {cuisineName(tr, cuisine.slug)}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-bold">{t('contribute.sections.ingredients')}</h2>
        {errors.ingredients && (
          <p role="alert" className="text-[0.8125rem] text-danger">
            {err('ingredients')}
          </p>
        )}
        <ul className="space-y-4">
          {form.ingredients.map((row, index) => {
            const n = index + 1
            return (
              <li key={index} className="space-y-3 rounded-tile border border-line p-3" aria-label={`${t('contribute.sections.ingredients')} ${n}`}>
                <div className="flex items-start gap-2">
                  <Input
                    containerClassName="flex-1"
                    label={`${t('contribute.fields.ingredientName')} ${n}`}
                    value={row.name}
                    maxLength={LIMITS.ingredientName}
                    error={err(`ingredients.${index}.name`)}
                    onChange={(e) => setIngredient(index, { name: e.target.value })}
                  />
                  <IconButton className="mt-7" label={t('contribute.removeIngredient', { number: n })} icon={<Trash2 />} onClick={() => set('ingredients', form.ingredients.length === 1 ? [emptyIngredient()] : form.ingredients.filter((_, i) => i !== index))} />
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Input label={`${t('contribute.fields.quantity')} ${n}`} inputMode="decimal" placeholder="1/2" value={row.quantity} error={err(`ingredients.${index}.quantity`)} onChange={(e) => setIngredient(index, { quantity: e.target.value })} />
                  <Input label={`${t('contribute.fields.quantityMax')} ${n}`} inputMode="decimal" value={row.quantityMax} error={err(`ingredients.${index}.quantityMax`)} onChange={(e) => setIngredient(index, { quantityMax: e.target.value })} />
                  <Select label={`${t('contribute.fields.unit')} ${n}`} value={row.unit} error={err(`ingredients.${index}.unit`)} onChange={(e) => setIngredient(index, { unit: e.target.value as FormState['ingredients'][number]['unit'] })}>
                    <option value="">{t('contribute.fields.choose')}</option>
                    {UNITS.map((unit) => (
                      <option key={unit} value={unit}>
                        {unitLabel(tr, unit, 2)}
                      </option>
                    ))}
                  </Select>
                  <Input label={`${t('contribute.fields.note')} ${n}`} value={row.note} maxLength={LIMITS.note} error={err(`ingredients.${index}.note`)} onChange={(e) => setIngredient(index, { note: e.target.value })} />
                </div>
              </li>
            )
          })}
        </ul>
        <p className="text-[0.8125rem] text-muted">
          {t('contribute.fields.quantityHint')} · {t('contribute.fields.noteHint')}
        </p>
        {form.ingredients.length < LIMITS.ingredients && (
          <Button variant="outline" size="sm" leadingIcon={<Plus className="size-4" />} onClick={() => set('ingredients', [...form.ingredients, emptyIngredient()])}>
            {t('contribute.addIngredient')}
          </Button>
        )}
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-bold">{t('contribute.sections.steps')}</h2>
        {errors.steps && (
          <p role="alert" className="text-[0.8125rem] text-danger">
            {err('steps')}
          </p>
        )}
        <ol className="space-y-3">
          {form.steps.map((step, index) => {
            const n = index + 1
            return (
              <li key={index} className="flex items-start gap-2">
                <Textarea
                  className="min-h-20"
                  label={t('contribute.fields.stepInstruction', { number: n })}
                  value={step.instruction}
                  maxLength={LIMITS.instruction}
                  error={err(`steps.${index}.instruction`)}
                  onChange={(e) => set('steps', form.steps.map((s, i) => (i === index ? { instruction: e.target.value } : s)))}
                />
                <div className="mt-7 flex flex-col">
                  <IconButton label={t('contribute.moveUp', { number: n })} icon={<ArrowUp />} disabled={index === 0} onClick={() => moveStep(index, -1)} />
                  <IconButton label={t('contribute.moveDown', { number: n })} icon={<ArrowDown />} disabled={index === form.steps.length - 1} onClick={() => moveStep(index, 1)} />
                  <IconButton label={t('contribute.removeStep', { number: n })} icon={<Trash2 />} onClick={() => set('steps', form.steps.length === 1 ? [{ instruction: '' }] : form.steps.filter((_, i) => i !== index))} />
                </div>
              </li>
            )
          })}
        </ol>
        {form.steps.length < LIMITS.steps && (
          <Button variant="outline" size="sm" leadingIcon={<Plus className="size-4" />} onClick={() => set('steps', [...form.steps, { instruction: '' }])}>
            {t('contribute.addStep')}
          </Button>
        )}
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-bold">{t('contribute.sections.source')}</h2>
        <Select label={t('contribute.fields.origin')} value={form.provenanceOrigin} error={err('provenanceOrigin')} onChange={(e) => set('provenanceOrigin', e.target.value as FormState['provenanceOrigin'])}>
          <option value="">{t('contribute.fields.choose')}</option>
          {ORIGINS.map((origin) => (
            <option key={origin} value={origin}>
              {tr(`contribute.origin.${origin}`)}
            </option>
          ))}
        </Select>
        <Textarea label={t('contribute.fields.provenanceNote')} value={form.provenanceNote} maxLength={LIMITS.provenanceNote} error={err('provenanceNote')} onChange={(e) => set('provenanceNote', e.target.value)} />
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-bold">{t('contribute.sections.extras')}</h2>
        <Textarea label={t('contribute.fields.tips')} value={form.tips} maxLength={LIMITS.tips} error={err('tips')} onChange={(e) => set('tips', e.target.value)} />
        <Textarea label={t('contribute.fields.story')} hint={t('contribute.fields.storyHint')} value={form.story} maxLength={LIMITS.story} error={err('story')} onChange={(e) => set('story', e.target.value)} />
      </Card>
    </fieldset>
  )
}
