import { useState } from 'react'
import { Check, Minus, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import type { RecipeDetail } from '@/types/domain'
import { ingredientAmount } from '../../amounts'
import { MAX_SERVINGS, MIN_SERVINGS } from '../../scaling'

export function ServingsStepper({ servings, onChange }: { servings: number; onChange: (value: number) => void }) {
  const { t } = useTranslation()
  const button = 'flex size-8 items-center justify-center rounded-full text-ink transition-colors hover:bg-sand disabled:opacity-30'
  return (
    <div className="flex items-center gap-1 rounded-full border border-line bg-surface p-0.5" role="group" aria-label={t('recipe.adjustServings')}>
      <button type="button" className={button} onClick={() => onChange(servings - 1)} disabled={servings <= MIN_SERVINGS} aria-label={t('recipe.fewerServings')}>
        <Minus className="size-4" />
      </button>
      <span className="min-w-[4.5rem] text-center text-sm font-semibold tabular-nums" aria-live="polite">
        {t('common.servings', { count: servings })}
      </span>
      <button type="button" className={button} onClick={() => onChange(servings + 1)} disabled={servings >= MAX_SERVINGS} aria-label={t('recipe.moreServings')}>
        <Plus className="size-4" />
      </button>
    </div>
  )
}

interface IngredientListProps {
  recipe: Pick<RecipeDetail, 'ingredients' | 'servings' | 'scaling'>
  servings: number
  onServingsChange: (value: number) => void
  /** Hide the checkboxes (used inside cooking mode). */
  readOnly?: boolean
}

/** Ingredients with amounts recalculated for the chosen servings (D19): scaled in the browser, base amounts never change. */
export function IngredientList({ recipe, servings, onServingsChange, readOnly }: IngredientListProps) {
  const { t } = useTranslation()
  const [checked, setChecked] = useState<Set<string>>(() => new Set())
  const off = servings !== recipe.servings

  const toggle = (id: string) =>
    setChecked((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const batches = recipe.scaling.maxBatchServings !== null && servings > recipe.scaling.maxBatchServings ? Math.ceil(servings / recipe.scaling.maxBatchServings) : 0

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{t('recipe.ingredients')}</h2>
        <ServingsStepper servings={servings} onChange={onServingsChange} />
      </div>
      {!readOnly && <p className="mb-3 text-[0.8125rem] text-muted">{t('recipe.checkHint')}</p>}
      <ul className="divide-y divide-line">
        {recipe.ingredients.map((item, index) => {
          const id = `${item.ingredient.slug}-${index}`
          const isChecked = checked.has(id)
          const { text, hint } = ingredientAmount(item, recipe.servings, servings, t)
          const body = (
            <>
              <span className={cn('min-w-0 flex-1 transition-opacity', isChecked && 'opacity-45')}>
                <span className={cn('block text-[0.9375rem] font-medium text-ink', isChecked && 'line-through decoration-ink/40')}>
                  {item.ingredient.name}
                  {item.isOptional && <span className="ml-1.5 text-xs font-normal text-muted">({t('recipe.optional')})</span>}
                </span>
                {item.preparationNote && <span className="block text-[0.8125rem] text-muted">{item.preparationNote}</span>}
                {hint && <span className="block text-[0.8125rem] text-muted">{t('recipe.adjustHint')}</span>}
              </span>
              <span className={cn('shrink-0 text-right text-[0.9375rem] font-semibold text-ink-soft tabular-nums', isChecked && 'opacity-45')}>{text}</span>
            </>
          )
          return (
            <li key={id}>
              {readOnly ? (
                <div className="flex w-full items-center gap-3.5 py-3">{body}</div>
              ) : (
                <button type="button" role="checkbox" aria-checked={isChecked} onClick={() => toggle(id)} className="flex w-full items-center gap-3.5 py-3 text-left">
                  <span
                    className={cn(
                      'flex size-[1.375rem] shrink-0 items-center justify-center rounded-md border-[1.5px] transition-colors duration-200',
                      isChecked ? 'border-success bg-success text-white' : 'border-line-strong bg-surface',
                    )}
                  >
                    {isChecked && <Check className="size-3.5" strokeWidth={3} />}
                  </span>
                  {body}
                </button>
              )}
            </li>
          )
        })}
      </ul>

      {/* Times, cookware and step text are never scaled; say so when the amounts differ from the recipe. */}
      {off && (
        <p className="mt-4 rounded-xl bg-warning-soft/70 px-3.5 py-2.5 text-[0.8125rem] leading-relaxed text-[#6d4a12]" role="note">
          {t('recipe.timesNotice', { count: recipe.servings })}
        </p>
      )}
      {batches > 0 && (
        <p className="mt-2 rounded-xl bg-warning-soft/70 px-3.5 py-2.5 text-[0.8125rem] leading-relaxed text-[#6d4a12]" role="note">
          {t('recipe.batchNotice', { count: servings, batches })}
          {recipe.scaling.notes ? ` ${recipe.scaling.notes}` : ''}
        </p>
      )}
    </div>
  )
}
