import { Clock3, CookingPot, Flame, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import type { Recipe } from '@/types/domain'

export function RecipeFacts({ recipe, servings, className }: { recipe: Recipe; servings: number; className?: string }) {
  const { t } = useTranslation()
  const facts = [
    { icon: Clock3, label: t('recipe.prep'), value: t('common.minutes', { count: recipe.prepMinutes }) },
    { icon: CookingPot, label: t('recipe.cook'), value: t('common.minutes', { count: recipe.cookMinutes }) },
    { icon: Users, label: t('recipe.servings'), value: String(servings) },
    { icon: Flame, label: t('recipe.perServing'), value: t('recipe.calories', { count: recipe.calories }) },
  ]
  return (
    <dl className={cn('grid grid-cols-4 divide-x divide-line rounded-card border border-line bg-surface py-3.5', className)}>
      {facts.map(({ icon: Icon, label, value }) => (
        <div key={label} className="flex flex-col items-center gap-1 px-1 text-center">
          <Icon className="size-[1.15rem] text-primary" aria-hidden="true" />
          <dt className="order-last text-[0.6875rem] font-medium tracking-wide text-muted uppercase">{label}</dt>
          <dd className="mt-0.5 text-sm font-bold whitespace-nowrap text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
