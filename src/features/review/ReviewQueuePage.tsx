import { Inbox } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { PageContainer, PageHeader } from '@/components/layout/PageContainer'
import { Button, Card, Chip, EmptyState, ErrorState, Skeleton } from '@/components/ui'
import { StatusBadge } from '@/features/contributions/components/parts'
import { useReviewQueue } from '@/features/contributions/api'
import { useTr } from '@/features/contributions/tr'
import { formatShortDate } from '@/features/recipes/amounts'
import { useLocale } from '@/hooks/useLocale'
import { isApiError } from '@/services'
import type { ReviewStatusFilter } from '@/types/domain'

const REVIEW_FILTERS: ReviewStatusFilter[] = ['submitted', 'changes_requested', 'accepted', 'rejected', 'withdrawn', 'all']

function parseFilter(value: string | null): ReviewStatusFilter {
  return REVIEW_FILTERS.find((filter) => filter === value) ?? 'submitted'
}

/** The editorial queue (EDITOR and ADMIN). The server decides who may read it; a 403 here shows the "no access" state. */
export default function ReviewQueuePage() {
  const { t } = useTranslation()
  const tr = useTr()
  const { locale } = useLocale()
  const [params, setParams] = useSearchParams()
  const status = parseFilter(params.get('status'))
  const page = Math.max(1, Number(params.get('page')) || 1)
  const queue = useReviewQueue(status, page)

  const go = (next: { status?: ReviewStatusFilter; page?: number }) => {
    const search = new URLSearchParams(params)
    if (next.status) search.set('status', next.status)
    if (next.page !== undefined) search.set('page', String(next.page))
    setParams(search, { replace: true })
  }

  let body
  if (queue.isLoading) {
    body = (
      <div className="space-y-3" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-24 w-full rounded-card" />
        ))}
      </div>
    )
  } else if (queue.isError || !queue.data) {
    body =
      isApiError(queue.error) && queue.error.isForbidden ? (
        <EmptyState title={t('review.noAccessTitle')} description={t('review.noAccessBody')} />
      ) : (
        <ErrorState description={t('review.loadError')} onRetry={() => void queue.refetch()} />
      )
  } else if (queue.data.items.length === 0) {
    body = <EmptyState icon={<Inbox />} title={t('review.emptyTitle')} description={t('review.emptyBody')} />
  } else {
    body = (
      <ul className="space-y-3">
        {queue.data.items.map((item) => (
          <li key={item.id}>
            <Card interactive className="relative space-y-1.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <Link to={`/review/contributions/${item.id}`} className="min-w-0 text-base font-bold hover:text-primary after:absolute after:inset-0">
                  <span className="break-words">{item.title}</span>
                </Link>
                <StatusBadge status={item.status} />
              </div>
              <p className="text-sm text-muted">
                {t('review.by', { name: item.contributor.name })} · {item.creditName ? t('review.credit', { name: item.creditName }) : t('review.noCredit')}
              </p>
              <p className="text-xs text-muted">
                {item.submittedAt ? t('review.submittedOn', { date: formatShortDate(item.submittedAt, locale) }) : ''} · {item.language === 'hi' ? 'हिन्दी' : 'English'}
              </p>
            </Card>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <PageContainer className="pb-12 md:pb-20">
      <PageHeader title={t('review.title')} subtitle={t('review.subtitle')} />
      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label={t('review.title')}>
        {REVIEW_FILTERS.map((filter) => (
          <Chip key={filter} selected={filter === status} aria-pressed={filter === status} onClick={() => go({ status: filter, page: 1 })}>
            {tr(`review.filters.${filter}`)}
          </Chip>
        ))}
      </div>
      <div className="max-w-3xl">{body}</div>
      {queue.data && queue.data.totalPages > 1 && (
        <nav className="mt-6 flex max-w-3xl items-center justify-between" aria-label={t('review.title')}>
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => go({ page: page - 1 })}>
            {t('contribute.previous')}
          </Button>
          <span className="text-sm text-muted">{t('contribute.pageOf', { page, total: queue.data.totalPages })}</span>
          <Button variant="outline" size="sm" disabled={page >= queue.data.totalPages} onClick={() => go({ page: page + 1 })}>
            {t('contribute.next')}
          </Button>
        </nav>
      )}
    </PageContainer>
  )
}
