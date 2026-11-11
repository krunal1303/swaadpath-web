import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { SectionHeader } from '@/components/layout/PageContainer'
import { Rail, RailItem } from '@/components/layout/Rail'
import { Skeleton } from '@/components/ui'
import { RecipeImage } from '@/features/recipes/components/RecipeImage'
import { useCategories } from '@/features/recipes/api'

export function CategoryRail() {
  const { t } = useTranslation()
  const { data, isLoading } = useCategories()
  const categories = data?.filter((category) => category.parentSlug === null && category.recipeCount > 0)

  return (
    <section>
      <SectionHeader title={t('home.categories')} />
      <Rail label={t('home.categories')} className="gap-3 md:gap-5">
        {isLoading || !categories
          ? Array.from({ length: 6 }, (_, i) => (
              <RailItem key={i} className="w-[4.75rem] md:w-24">
                <Skeleton className="aspect-square rounded-full" />
                <Skeleton className="mx-auto mt-2.5 h-3 w-12" />
              </RailItem>
            ))
          : categories.map((category) => (
              <RailItem key={category.slug} className="w-[4.75rem] md:w-24">
                <Link to={`/explore?category=${category.slug}`} className="group block text-center">
                  <span className="block overflow-hidden rounded-full bg-sand ring-1 ring-line ring-offset-2 ring-offset-canvas transition-shadow group-hover:ring-primary/50">
                    <RecipeImage image={category.image} width={240} loading="lazy" className="aspect-square w-full object-cover transition-transform duration-500 group-hover:scale-110" />
                  </span>
                  <span className="mt-2.5 line-clamp-2 block text-[0.8125rem] leading-tight font-semibold text-ink-soft">{category.name}</span>
                </Link>
              </RailItem>
            ))}
      </Rail>
    </section>
  )
}
