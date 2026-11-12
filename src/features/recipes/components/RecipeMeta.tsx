import { BadgeCheck, Clock3 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import type { RecipeSummary } from '@/types/domain'

/** Time · difficulty (· kitchen-tested) — the facts a beginner scans for first. */
interface RecipeMetaProps {
  recipe: RecipeSummary
  className?: string
  inverse?: boolean
  /** Narrow cards: drop difficulty below the `sm` breakpoint so the row never wraps. */
  compact?: boolean
}

export function RecipeMeta({ recipe, className, inverse, compact }: RecipeMetaProps) {
  const { t } = useTranslation()
  const dot = cn('size-0.5 rounded-full', inverse ? 'bg-white/60' : 'bg-subtle')
  return (
    <div className={cn('flex max-w-full items-center gap-2 overflow-hidden text-[0.8125rem] whitespace-nowrap', inverse ? 'text-white/85' : 'text-muted', className)}>
      <span className="inline-flex items-center gap-1">
        <Clock3 className="size-3.5" aria-hidden="true" />
        {t('common.minutes', { count: recipe.totalTime })}
      </span>
      <span className={cn(dot, compact && 'max-sm:hidden')} aria-hidden="true" />
      <span className={cn(compact && 'max-sm:hidden')}>{t(`difficulty.${recipe.difficulty}`)}</span>
      {recipe.qualityStatus === 'KITCHEN_TESTED' && (
        <>
          <span className={dot} aria-hidden="true" />
          <span className="inline-flex items-center gap-1" title={t('recipe.kitchenTested')}>
            <BadgeCheck className={cn('size-3.5', inverse ? 'text-white' : 'text-success')} aria-hidden="true" />
            <span className="max-sm:sr-only">{t('recipe.kitchenTested')}</span>
          </span>
        </>
      )}
    </div>
  )
}
