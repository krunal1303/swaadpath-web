import { Heart } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { PageContainer, PageHeader } from '@/components/layout/PageContainer'
import { Button, ButtonLink, EmptyState, ErrorState } from '@/components/ui'
import { RecipeCard, RecipeCardSkeleton } from '@/features/recipes/components/RecipeCard'
import { useFavorites } from '../api'

export default function FavoritesPage() {
  const { t } = useTranslation()
  const favorites = useFavorites()
  const items = favorites.data?.pages.flatMap((page) => page.items) ?? []
  const total = favorites.data?.pages[0]?.total ?? 0

  return (
    <PageContainer className="pb-12 md:pb-20">
      <PageHeader title={t('favorites.title')} subtitle={t('favorites.subtitle')} />

      {favorites.isError ? (
        <ErrorState onRetry={() => void favorites.refetch()} />
      ) : favorites.isLoading ? (
        <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:gap-x-6 md:gap-y-10" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => (
            <RecipeCardSkeleton key={i} />
          ))}
        </div>
      ) : total === 0 ? (
        <EmptyState
          icon={<Heart />}
          title={t('favorites.emptyTitle')}
          description={t('favorites.emptyBody')}
          action={<ButtonLink to="/explore">{t('favorites.browse')}</ButtonLink>}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:gap-x-6 md:gap-y-10">
            {items.map((recipe) => (
              <RecipeCard key={recipe.slug} recipe={recipe} />
            ))}
          </div>
          {favorites.hasNextPage && (
            <div className="mt-10 flex justify-center">
              <Button variant="outline" onClick={() => void favorites.fetchNextPage()} loading={favorites.isFetchingNextPage}>
                {t('common.showMore')}
              </Button>
            </div>
          )}
        </>
      )}
    </PageContainer>
  )
}
