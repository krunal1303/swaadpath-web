import { Heart } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useFavoriteSlugs, useToggleFavorite } from '@/features/library/api'
import { cn } from '@/lib/cn'

interface FavoriteButtonProps {
  slug: string
  className?: string
  tone?: 'glass' | 'surface'
}

/** Heart toggle. Guests are sent to sign in; signed-in users save/unsave instantly (optimistic). */
export function FavoriteButton({ slug, className, tone = 'glass' }: FavoriteButtonProps) {
  const { t } = useTranslation()
  const { data: favorites = [] } = useFavoriteSlugs()
  const { toggle } = useToggleFavorite()
  const active = favorites.includes(slug)

  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={active ? t('recipe.saved') : t('recipe.save')}
      onClick={(e) => {
        // Cards are links — keep the tap from navigating.
        e.preventDefault()
        e.stopPropagation()
        toggle(slug, active)
      }}
      className={cn(
        'flex size-10 items-center justify-center rounded-full transition-[transform,background-color] duration-200 active:scale-90 focus-visible:outline-none focus-visible:shadow-ring',
        tone === 'glass' ? 'bg-white/90 shadow-[0_4px_14px_-6px_rgb(0_0_0/0.35)] backdrop-blur-md hover:bg-white' : 'border border-line bg-surface hover:border-line-strong',
        className,
      )}
    >
      <Heart className={cn('size-[1.15rem] transition-colors', active ? 'fill-primary text-primary' : 'text-ink')} strokeWidth={2} />
    </button>
  )
}
