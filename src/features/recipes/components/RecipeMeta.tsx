import { Clock3, Star } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import type { RecipeSummary } from '@/types/domain'
import { totalMinutes } from '../utils'

/** Time · difficulty · rating — the three facts a beginner scans for first. */
interface RecipeMetaProps {
  recipe: RecipeSummary
  className?: string
  inverse?: boolean
  /** Narrow cards: drop difficulty below the `sm` breakpoint so the row never wraps. */
  compact?: boolean
}

export function RecipeMeta({ recipe, className, inverse, compact }: RecipeMetaProps) {
  const { t } = useTranslation()
  return (
    <div className={cn('flex items-center gap-2 text-[0.8125rem] whitespace-nowrap', inverse ? 'text-white/85' : 'text-muted', className)}>
      <span className="inline-flex items-center gap-1">
        <Clock3 className="size-3.5" aria-hidden="true" />
        {t('common.minutes', { count: totalMinutes(recipe) })}
      </span>
      <span className={cn('size-0.5 rounded-full', inverse ? 'bg-white/60' : 'bg-subtle', compact && 'max-sm:hidden')} aria-hidden="true" />
      <span className={cn(compact && 'max-sm:hidden')}>{t(`difficulty.${recipe.difficulty}`)}</span>
      <span className={cn('size-0.5 rounded-full', inverse ? 'bg-white/60' : 'bg-subtle')} aria-hidden="true" />
      <span className="inline-flex items-center gap-1">
        <Star className={cn('size-3.5', inverse ? 'fill-white text-white' : 'fill-[#E2A23B] text-[#E2A23B]')} aria-hidden="true" />
        {recipe.rating.toFixed(1)}
      </span>
    </div>
  )
}
