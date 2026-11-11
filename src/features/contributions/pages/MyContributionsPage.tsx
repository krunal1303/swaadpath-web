import { Lock, PencilLine } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { PageContainer, PageHeader } from '@/components/layout/PageContainer'
import { Button, ButtonLink, Card, EmptyState, ErrorState, Skeleton } from '@/components/ui'
import { formatShortDate } from '@/features/recipes/amounts'
import { useLocale } from '@/hooks/useLocale'
import type { ContributionSummary } from '@/types/domain'
import { isDisabledError, useMyContributions } from '../api'
import { StatusBadge } from '../components/parts'

function Row({ item }: { item: ContributionSummary }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  return (
    <li>
      <Card interactive className="relative space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <Link to={`/contribute/${item.id}`} className="min-w-0 text-base font-bold hover:text-primary after:absolute after:inset-0">
            <span className="break-words">{item.title}</span>
          </Link>
          <StatusBadge status={item.status} />
        </div>
        <p className="text-xs text-muted">{t('contribute.updated', { date: formatShortDate(item.updatedAt, locale) })}</p>
        {item.reviewNotes && (
          <p className="rounded-tile bg-sand px-3 py-2 text-sm leading-relaxed whitespace-pre-line">
            <span className="font-semibold">{t('contribute.feedbackFromEditors')}: </span>
            {item.reviewNotes}
          </p>
        )}
        {item.recipe?.state === 'PUBLISHED' && (
          <Link to={`/recipes/${item.recipe.slug}`} className="relative z-10 text-sm font-semibold text-primary hover:text-primary-dark">
            {t('contribute.viewRecipe')}
          </Link>
        )}
      </Card>
    </li>
  )
}

export default function MyContributionsPage() {
  const { t } = useTranslation()
  const [page, setPage] = useState(1)
  const list = useMyContributions(page)

  if (list.isLoading) {
    return (
      <PageContainer className="space-y-3 py-10" aria-busy="true">
        <Skeleton className="h-9 w-56" />
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-24 w-full rounded-card" />
        ))}
      </PageContainer>
    )
  }
  if (isDisabledError(list.error)) {
    return (
      <PageContainer className="py-16">
        <EmptyState icon={<Lock />} title={t('contribute.unavailableTitle')} description={t('contribute.unavailableBody')} action={<ButtonLink to="/explore">{t('nav.explore')}</ButtonLink>} />
      </PageContainer>
    )
  }
  if (list.isError || !list.data) {
    return (
      <PageContainer className="py-16">
        <ErrorState onRetry={() => void list.refetch()} />
      </PageContainer>
    )
  }

  const { items, totalPages } = list.data
  return (
    <PageContainer className="pb-12 md:pb-20">
      <PageHeader
        title={t('contribute.mineTitle')}
        actions={
          <ButtonLink to="/contribute/new" size="sm" leadingIcon={<PencilLine className="size-4" />}>
            {t('contribute.start')}
          </ButtonLink>
        }
      />
      {items.length === 0 ? (
        <EmptyState icon={<PencilLine />} title={t('contribute.mineEmptyTitle')} description={t('contribute.mineEmptyBody')} action={<ButtonLink to="/contribute/new">{t('contribute.start')}</ButtonLink>} />
      ) : (
        <ul className="max-w-2xl space-y-3">
          {items.map((item) => (
            <Row key={item.id} item={item} />
          ))}
        </ul>
      )}
      {totalPages > 1 && (
        <nav className="mt-6 flex max-w-2xl items-center justify-between" aria-label={t('contribute.mineTitle')}>
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            {t('contribute.previous')}
          </Button>
          <span className="text-sm text-muted">{t('contribute.pageOf', { page, total: totalPages })}</span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
            {t('contribute.next')}
          </Button>
        </nav>
      )}
    </PageContainer>
  )
}
