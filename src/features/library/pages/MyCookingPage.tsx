import { ChefHat } from 'lucide-react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { PageContainer, PageHeader, SectionHeader } from '@/components/layout/PageContainer'
import { ButtonLink, EmptyState, ErrorState, Skeleton } from '@/components/ui'
import { formatShortDate } from '@/features/recipes/amounts'
import { RecipeImage } from '@/features/recipes/components/RecipeImage'
import { useLocale } from '@/hooks/useLocale'
import type { CookingSession } from '@/types/domain'
import { useCookingSessions } from '../api'
import { ContinueCookingCard } from '../components/ContinueCookingCard'

function CompletedRow({ session }: { session: CookingSession }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { recipe } = session
  return (
    <li className="flex items-center gap-4 rounded-card border border-line bg-surface p-3 pr-4">
      <Link to={`/recipes/${recipe.slug}`} className="flex min-w-0 flex-1 items-center gap-4">
        <RecipeImage image={recipe.image} width={240} className="size-16 shrink-0 rounded-tile object-cover" />
        <div className="min-w-0">
          <h3 className="truncate text-[0.9375rem] font-bold">{recipe.name}</h3>
          <p className="mt-0.5 text-xs text-muted">
            {session.completedAt ? t('myCooking.completedOn', { date: formatShortDate(session.completedAt, locale) }) : ''}
            {session.timesCompleted > 1 ? ` · ${t('myCooking.timesCooked', { count: session.timesCompleted })}` : ''}
          </p>
        </div>
      </Link>
      <ButtonLink to={`/recipes/${recipe.slug}/cook`} variant="outline" size="sm">
        {t('myCooking.cookAgain')}
      </ButtonLink>
    </li>
  )
}

export default function MyCookingPage() {
  const { t } = useTranslation()
  const inProgress = useCookingSessions('in_progress')
  const completed = useCookingSessions('completed')

  const isLoading = inProgress.isLoading || completed.isLoading
  const isError = inProgress.isError || completed.isError
  const active = inProgress.data?.items ?? []
  const done = completed.data?.items ?? []

  return (
    <PageContainer className="pb-12 md:pb-20">
      <PageHeader title={t('myCooking.title')} subtitle={t('myCooking.subtitle')} />

      {isError ? (
        <ErrorState
          onRetry={() => {
            void inProgress.refetch()
            void completed.refetch()
          }}
        />
      ) : isLoading ? (
        <div className="space-y-4" aria-busy="true">
          <Skeleton className="h-24 w-full rounded-card" />
          <Skeleton className="h-24 w-full rounded-card" />
        </div>
      ) : active.length === 0 && done.length === 0 ? (
        <EmptyState
          icon={<ChefHat />}
          title={t('myCooking.emptyTitle')}
          description={t('myCooking.emptyBody')}
          action={<ButtonLink to="/explore">{t('myCooking.findRecipe')}</ButtonLink>}
        />
      ) : (
        <div className="space-y-10">
          {active.length > 0 && (
            <section>
              <SectionHeader title={t('myCooking.inProgress')} />
              <div className="grid gap-4 md:grid-cols-2">
                {active.map((session) => (
                  <ContinueCookingCard key={session.recipe.slug} session={session} eyebrow={t('myCooking.inProgress')} />
                ))}
              </div>
            </section>
          )}
          {done.length > 0 && (
            <section>
              <SectionHeader title={t('myCooking.history')} />
              <ul className="grid gap-3 md:grid-cols-2">
                {done.map((session) => (
                  <CompletedRow key={session.recipe.slug} session={session} />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </PageContainer>
  )
}
