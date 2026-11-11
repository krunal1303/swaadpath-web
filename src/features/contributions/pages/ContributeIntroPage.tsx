import { Lock, PencilLine } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { PageContainer, PageHeader } from '@/components/layout/PageContainer'
import { ButtonLink, Card, EmptyState, ErrorState, Skeleton } from '@/components/ui'
import { useSession } from '@/features/auth/api'
import { useContributionTerms } from '../api'

/** Where "Share a recipe" starts. While contributions are switched off this only says so: there is no form to reach. */
export default function ContributeIntroPage() {
  const { t } = useTranslation()
  const terms = useContributionTerms()
  const { user } = useSession()

  if (terms.isLoading) {
    return (
      <PageContainer className="space-y-4 py-10" aria-busy="true">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-40 w-full rounded-card" />
      </PageContainer>
    )
  }
  if (terms.isError || !terms.data) {
    return (
      <PageContainer className="py-16">
        <ErrorState onRetry={() => void terms.refetch()} />
      </PageContainer>
    )
  }
  if (!terms.data.enabled) {
    return (
      <PageContainer className="py-16">
        <EmptyState icon={<Lock />} title={t('contribute.unavailableTitle')} description={t('contribute.unavailableBody')} action={<ButtonLink to="/explore">{t('nav.explore')}</ButtonLink>} />
      </PageContainer>
    )
  }

  return (
    <PageContainer className="pb-12 md:pb-20">
      <PageHeader title={t('contribute.title')} subtitle={t('contribute.intro')} />
      <div className="max-w-2xl space-y-5">
        <div role="note" className="rounded-tile border border-warning/40 bg-warning-soft px-4 py-3 text-sm font-medium text-warning">
          {t('contribute.draftTerms')}
        </div>
        <Card>
          <ol className="list-decimal space-y-2.5 pl-5 text-[0.9375rem] leading-relaxed marker:font-bold marker:text-primary">
            <li>{t('contribute.how1')}</li>
            <li>{t('contribute.how2')}</li>
            <li>{t('contribute.how3')}</li>
            <li>{t('contribute.how4')}</li>
          </ol>
        </Card>
        <div className="flex flex-wrap gap-3">
          {user ? (
            <>
              <ButtonLink to="/contribute/new" leadingIcon={<PencilLine className="size-4" />}>
                {t('contribute.start')}
              </ButtonLink>
              <ButtonLink to="/contribute/my" variant="outline">
                {t('contribute.mine')}
              </ButtonLink>
            </>
          ) : (
            <ButtonLink to="/login?next=/contribute">{t('contribute.signIn')}</ButtonLink>
          )}
        </div>
      </div>
    </PageContainer>
  )
}
