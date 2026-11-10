import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import type { Diet } from '@/types/domain'

/** The familiar Indian packaging symbol: green dot for veg, brown triangle for non-veg. */
export function DietMark({ diet, className }: { diet: Diet; className?: string }) {
  const { t } = useTranslation()
  const veg = diet === 'veg'
  return (
    <span
      role="img"
      aria-label={t(`diet.${diet}`)}
      title={t(`diet.${diet}`)}
      className={cn('inline-flex size-4 shrink-0 items-center justify-center rounded-[3px] border-[1.5px] bg-white', veg ? 'border-veg' : 'border-nonveg', className)}
    >
      {veg ? (
        <span className="size-2 rounded-full bg-veg" />
      ) : (
        <span className="size-0 border-x-[4.5px] border-b-[8px] border-x-transparent border-b-nonveg" />
      )}
    </span>
  )
}
