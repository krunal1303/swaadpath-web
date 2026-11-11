import { ChefHat } from 'lucide-react'
import { cn } from '@/lib/cn'
import { resizeImage } from '@/lib/image'
import type { ApiImage } from '@/types/domain'

interface RecipeImageProps {
  image: ApiImage | null
  /** Accessible text when the API sent none. Empty for decorative uses. */
  fallbackAlt?: string
  width?: number
  className?: string
  loading?: 'eager' | 'lazy'
}

/** A recipe or category photo, or a neutral placeholder when the recipe has none. */
export function RecipeImage({ image, fallbackAlt = '', width, className, loading }: RecipeImageProps) {
  if (!image) {
    return (
      <div className={cn('flex items-center justify-center bg-sand text-subtle', className)} role={fallbackAlt ? 'img' : undefined} aria-label={fallbackAlt || undefined}>
        <ChefHat className="size-8" aria-hidden="true" />
      </div>
    )
  }
  return <img src={width ? resizeImage(image.url, width) : image.url} alt={image.alt ?? fallbackAlt} loading={loading} className={cn('bg-sand', className)} />
}
