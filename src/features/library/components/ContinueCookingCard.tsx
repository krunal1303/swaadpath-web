import { Play } from 'lucide-react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/hooks/useLocale'
import { cn } from '@/lib/cn'
import { resizeImage } from '@/lib/image'
import type { CookingSession, RecipeSummary } from '@/types/domain'

interface ContinueCookingCardProps {
  session: CookingSession
  recipe: RecipeSummary
  className?: string
}

export function ContinueCookingCard({ session, recipe, className }: ContinueCookingCardProps) {
  const { t } = useTranslation()
  const { l } = useLocale()
  const progress = Math.round((session.currentStep / session.totalSteps) * 100)

  return (
    <Link
      to={`/recipes/${recipe.slug}/cook?step=${session.currentStep + 1}`}
      className={cn('group flex items-center gap-4 rounded-card border border-line bg-surface p-3 pr-4 transition-shadow hover:shadow-card', className)}
    >
      <img src={resizeImage(recipe.image, 240)} alt="" className="size-[4.5rem] shrink-0 rounded-tile object-cover" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold tracking-wide text-primary uppercase">{t('home.continueCooking')}</p>
        <h3 className="mt-0.5 truncate text-[0.9375rem] font-bold">{l(recipe.title)}</h3>
        <div className="mt-2 flex items-center gap-2.5">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-sand" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${progress}%` }} />
          </div>
          <span className="shrink-0 text-xs font-medium text-muted tabular-nums">
            {t('home.stepOf', { current: session.currentStep, total: session.totalSteps })}
          </span>
        </div>
      </div>
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-white transition-transform group-hover:scale-105" aria-label={t('home.resume')}>
        <Play className="ml-0.5 size-4 fill-current" />
      </span>
    </Link>
  )
}
