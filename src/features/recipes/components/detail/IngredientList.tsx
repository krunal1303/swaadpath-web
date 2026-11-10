import { useState } from 'react'
import { Check, Minus, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/hooks/useLocale'
import { cn } from '@/lib/cn'
import { formatQuantity } from '@/lib/format'
import type { IngredientItem } from '@/types/domain'
import { useUnitLabel } from '../../useUnitLabel'

interface IngredientListProps {
  ingredients: IngredientItem[]
  baseServings: number
  servings: number
  onServingsChange: (value: number) => void
}

export function ServingsStepper({ servings, onChange }: { servings: number; onChange: (value: number) => void }) {
  const { t } = useTranslation()
  const button = 'flex size-8 items-center justify-center rounded-full text-ink transition-colors hover:bg-sand disabled:opacity-30'
  return (
    <div className="flex items-center gap-1 rounded-full border border-line bg-surface p-0.5" role="group" aria-label={t('recipe.adjustServings')}>
      <button type="button" className={button} onClick={() => onChange(servings - 1)} disabled={servings <= 1} aria-label="−">
        <Minus className="size-4" />
      </button>
      <span className="min-w-[4.5rem] text-center text-sm font-semibold tabular-nums" aria-live="polite">
        {t('common.servings', { count: servings })}
      </span>
      <button type="button" className={button} onClick={() => onChange(servings + 1)} disabled={servings >= 12} aria-label="+">
        <Plus className="size-4" />
      </button>
    </div>
  )
}

export function IngredientList({ ingredients, baseServings, servings, onServingsChange }: IngredientListProps) {
  const { t } = useTranslation()
  const { l } = useLocale()
  const unitLabel = useUnitLabel()
  const [checked, setChecked] = useState<Set<string>>(() => new Set())
  const scale = servings / baseServings

  const toggle = (id: string) =>
    setChecked((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{t('recipe.ingredients')}</h2>
        <ServingsStepper servings={servings} onChange={onServingsChange} />
      </div>
      <p className="mb-3 text-[0.8125rem] text-muted">{t('recipe.checkHint')}</p>
      <ul className="divide-y divide-line">
        {ingredients.map((item) => {
          const isChecked = checked.has(item.id)
          const amount = item.quantity === null ? t('common.toTaste') : `${formatQuantity(item.quantity * scale)} ${unitLabel(item.unit)}`.trim()
          return (
            <li key={item.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={isChecked}
                onClick={() => toggle(item.id)}
                className="flex w-full items-center gap-3.5 py-3 text-left"
              >
                <span
                  className={cn(
                    'flex size-[1.375rem] shrink-0 items-center justify-center rounded-md border-[1.5px] transition-colors duration-200',
                    isChecked ? 'border-success bg-success text-white' : 'border-line-strong bg-surface',
                  )}
                >
                  {isChecked && <Check className="size-3.5" strokeWidth={3} />}
                </span>
                <span className={cn('min-w-0 flex-1 transition-opacity', isChecked && 'opacity-45')}>
                  <span className={cn('block text-[0.9375rem] font-medium text-ink', isChecked && 'line-through decoration-ink/40')}>{l(item.name)}</span>
                  {item.note && <span className="block text-[0.8125rem] text-muted">{l(item.note)}</span>}
                </span>
                <span className={cn('shrink-0 text-right text-[0.9375rem] font-semibold text-ink-soft tabular-nums', isChecked && 'opacity-45')}>{amount}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
