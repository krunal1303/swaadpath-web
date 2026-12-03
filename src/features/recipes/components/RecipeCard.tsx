import { Dumbbell } from 'lucide-react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Skeleton } from '@/components/ui'
import { useLocale } from '@/hooks/useLocale'
import { cn } from '@/lib/cn'
import type { RecipeSummary } from '@/types/domain'
import { cuisineLabel } from '../amounts'
import { formatMacro } from '../nutrition'
import { DietMark } from './DietMark'
import { FavoriteButton } from './FavoriteButton'
import { RecipeImage } from './RecipeImage'
import { RecipeMeta } from './RecipeMeta'

interface RecipeCardProps {
  recipe: RecipeSummary
  variant?: 'grid' | 'feature' | 'compact'
  className?: string
  /** Eager-load above-the-fold imagery. */
  priority?: boolean
  /** Gym & Fitness pages: show "32 g protein · 421 kcal" under the title when the recipe has a nutrition estimate. */
  showNutrition?: boolean
}

/** Protein and calories for one serving. Renders nothing without an estimate, so a card never shows a guess. */
function NutritionLine({ recipe, className }: { recipe: RecipeSummary; className?: string }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  if (!recipe.nutrition) return null
  const { proteinG, calories } = recipe.nutrition.perServing
  return (
    <p className={cn('flex flex-wrap items-center gap-x-1.5 text-[0.8125rem] font-semibold text-ink-soft', className)}>
      <Dumbbell className="size-3.5 text-primary" aria-hidden="true" />
      <span>{t('gym.cardProtein', { grams: formatMacro(proteinG, locale) })}</span>
      <span className="text-subtle" aria-hidden="true">
        ·
      </span>
      <span className="font-medium text-muted">{t('recipe.calories', { count: calories })}</span>
    </p>
  )
}

export function RecipeCard({ recipe, variant = 'grid', className, priority, showNutrition }: RecipeCardProps) {
  const { t } = useTranslation()
  const title = recipe.name
  const href = `/recipes/${recipe.slug}`
  const loading = priority ? 'eager' : 'lazy'
  const cuisine = cuisineLabel(t, recipe.cuisine)

  if (variant === 'feature') {
    return (
      <Link to={href} className={cn('group relative block overflow-hidden rounded-[1.5rem] bg-sand', className)}>
        <RecipeImage
          image={recipe.image}
          fallbackAlt={title}
          width={900}
          loading={loading}
          className="aspect-[4/5] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(0_0_0/0)_45%,rgb(20_14_10/0.82)_100%)]" aria-hidden="true" />
        <div className="absolute top-3.5 right-3.5 left-3.5 flex items-start justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 py-1 pr-2.5 pl-1.5 text-xs font-semibold text-ink backdrop-blur-md">
            <DietMark diet={recipe.dietaryType} className="size-3.5 border-[1.25px]" />
            {cuisine}
          </span>
          <FavoriteButton slug={recipe.slug} />
        </div>
        <div className="absolute inset-x-0 bottom-0 p-5">
          <h3 className="text-xl leading-tight font-bold text-white">{title}</h3>
          <RecipeMeta recipe={recipe} inverse className="mt-2" />
        </div>
      </Link>
    )
  }

  if (variant === 'compact') {
    return (
      <Link to={href} className={cn('group flex min-w-0 items-center gap-4 rounded-tile p-2 -m-2 transition-colors hover:bg-surface', className)}>
        <div className="relative size-20 shrink-0 overflow-hidden rounded-tile bg-sand">
          <RecipeImage image={recipe.image} width={300} loading={loading} className="size-full object-cover" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <DietMark diet={recipe.dietaryType} className="size-3.5" />
            <span className="truncate text-xs font-medium text-muted">{cuisine}</span>
          </div>
          <h3 className="mt-1 truncate text-[0.9375rem] font-bold">{title}</h3>
          <RecipeMeta recipe={recipe} className="mt-1" />
        </div>
      </Link>
    )
  }

  return (
    <Link to={href} className={cn('group block', className)}>
      <div className="relative overflow-hidden rounded-card bg-sand">
        <RecipeImage
          image={recipe.image}
          fallbackAlt={title}
          width={700}
          loading={loading}
          className="aspect-[4/3] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
        <FavoriteButton slug={recipe.slug} className="absolute top-3 right-3" />
      </div>
      <div className="px-0.5 pt-3">
        <div className="flex items-start gap-2">
          <DietMark diet={recipe.dietaryType} className="mt-[0.2rem]" />
          <h3 className="line-clamp-2 text-[1rem] leading-snug font-bold">{title}</h3>
        </div>
        <RecipeMeta recipe={recipe} compact className="mt-1.5" />
        {showNutrition && <NutritionLine recipe={recipe} className="mt-1" />}
      </div>
    </Link>
  )
}

export function RecipeCardSkeleton({ variant = 'grid', className }: Pick<RecipeCardProps, 'variant' | 'className'>) {
  if (variant === 'feature') return <Skeleton className={cn('aspect-[4/5] rounded-[1.5rem]', className)} />
  if (variant === 'compact')
    return (
      <div className={cn('flex items-center gap-4', className)}>
        <Skeleton className="size-20 rounded-tile" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      </div>
    )
  return (
    <div className={className}>
      <Skeleton className="aspect-[4/3] rounded-card" />
      <Skeleton className="mt-3 h-4 w-4/5" />
      <Skeleton className="mt-2 h-3 w-1/2" />
    </div>
  )
}
