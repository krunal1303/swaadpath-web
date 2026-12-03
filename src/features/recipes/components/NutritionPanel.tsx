import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui'
import { useLocale } from '@/hooks/useLocale'
import { cn } from '@/lib/cn'
import type { RecipeNutrition } from '@/types/domain'
import { formatMacro } from '../nutrition'

/** Where the energy comes from. Labelled (never colour-only): the legend repeats every share as text. */
function MacroBar({ split }: { split: RecipeNutrition['macroSplit'] }) {
  const { t } = useTranslation()
  const parts = [
    { key: 'protein', label: t('nutrition.protein'), percent: split.proteinPercent, color: 'bg-primary' },
    { key: 'carbs', label: t('nutrition.carbs'), percent: split.carbsPercent, color: 'bg-warning' },
    { key: 'fat', label: t('nutrition.fat'), percent: split.fatPercent, color: 'bg-info' },
  ]
  return (
    <div>
      <div
        role="img"
        aria-label={t('nutrition.split', { protein: split.proteinPercent, carbs: split.carbsPercent, fat: split.fatPercent })}
        className="flex h-2.5 w-full overflow-hidden rounded-full bg-sand"
      >
        {parts.map((part) => (
          <span key={part.key} className={cn('h-full', part.color)} style={{ width: `${part.percent}%` }} />
        ))}
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[0.8125rem] text-ink-soft" aria-hidden="true">
        {parts.map((part) => (
          <li key={part.key} className="inline-flex items-center gap-1.5">
            <span className={cn('size-2 rounded-full', part.color)} />
            {part.label} {part.percent}%
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Nutrition for one serving and per 100 g, estimated from the ingredients. Shown only when the API has an estimate. */
export function NutritionPanel({ nutrition, className }: { nutrition: RecipeNutrition; className?: string }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { perServing, per100g } = nutrition
  const grams = (value: number) => t('nutrition.grams', { value: formatMacro(value, locale) })
  const kcal = (value: number) => t('nutrition.kcal', { value: formatMacro(value, locale) })
  const tiles = [
    { label: t('nutrition.calories'), value: kcal(perServing.calories) },
    { label: t('nutrition.protein'), value: grams(perServing.proteinG), strong: true },
    { label: t('nutrition.carbs'), value: grams(perServing.carbsG) },
    { label: t('nutrition.fat'), value: grams(perServing.fatG) },
  ]
  return (
    <section aria-labelledby="nutrition-heading" className={cn('rounded-card border border-line bg-surface p-4 md:p-5', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="nutrition-heading" className="text-base font-bold">
          {t('nutrition.title')} <span className="font-medium text-muted">· {t('nutrition.perServing')}</span>
        </h2>
        {nutrition.highProtein && <Badge tone="success">{t('nutrition.highProtein')}</Badge>}
      </div>

      <dl className="mt-3 grid grid-cols-4 divide-x divide-line">
        {tiles.map((tile) => (
          <div key={tile.label} className="flex flex-col items-center px-1 text-center">
            <dd className={cn('text-sm font-bold whitespace-nowrap', tile.strong ? 'text-primary-dark' : 'text-ink')}>{tile.value}</dd>
            <dt className="order-last mt-0.5 text-[0.6875rem] font-medium tracking-wide text-muted uppercase">{tile.label}</dt>
          </div>
        ))}
      </dl>

      <div className="mt-4">
        <MacroBar split={nutrition.macroSplit} />
      </div>

      <p className="mt-4 text-[0.8125rem] text-ink-soft">
        <span className="font-semibold">{t('nutrition.per100g')}:</span> {kcal(per100g.calories)} · {t('nutrition.protein')} {grams(per100g.proteinG)} · {t('nutrition.carbs')} {grams(per100g.carbsG)} · {t('nutrition.fat')}{' '}
        {grams(per100g.fatG)}
      </p>
      <p className="mt-1 text-xs text-muted">
        {t('nutrition.servingWeight', { grams: formatMacro(perServing.weightG, locale) })}. {t('nutrition.estimate')}
      </p>
    </section>
  )
}
