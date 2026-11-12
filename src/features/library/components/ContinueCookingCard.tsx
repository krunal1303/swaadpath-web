import { Play } from 'lucide-react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { RecipeImage } from '@/features/recipes/components/RecipeImage'
import { cn } from '@/lib/cn'
import type { CookingSession } from '@/types/domain'

interface ContinueCookingCardProps {
  session: CookingSession
  className?: string
  /** Heading above the title (defaults to "Continue cooking"). */
  eyebrow?: string
}

/** An in-progress recipe with its step progress and a resume button. */
export function ContinueCookingCard({ session, className, eyebrow }: ContinueCookingCardProps) {
  const { t } = useTranslation()
  const { recipe } = session
  // The cook is ON currentStep, so the steps before it are done.
  const progress = Math.round(((session.currentStep - 1) / Math.max(1, session.totalSteps)) * 100)

  return (
    <Link
      to={`/recipes/${recipe.slug}/cook`}
      className={cn('group flex min-w-0 items-center gap-4 rounded-card border border-line bg-surface p-3 pr-4 transition-shadow hover:shadow-card', className)}
    >
      <RecipeImage image={recipe.image} width={240} className="size-[4.5rem] shrink-0 rounded-tile object-cover" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold tracking-wide text-primary uppercase">{eyebrow ?? t('home.continueCooking')}</p>
        <h3 className="mt-0.5 truncate text-[0.9375rem] font-bold">{recipe.name}</h3>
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
