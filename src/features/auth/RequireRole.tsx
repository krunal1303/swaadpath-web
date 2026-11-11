import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { PageContainer } from '@/components/layout/PageContainer'
import { ButtonLink, EmptyState } from '@/components/ui'
import type { Role } from '@/types/domain'
import { useSession } from './api'

/**
 * Shows `children` only to the listed roles; everyone else gets a plain "no access" screen.
 * This is a courtesy, not security: every review endpoint checks the role again on the server, and a person who edits
 * the page or calls the API directly still gets 401/403 there. Use it inside RequireAuth.
 */
export function RequireRole({ roles, children }: { roles: readonly Role[]; children: ReactNode }) {
  const { t } = useTranslation()
  const { user } = useSession()
  if (!user || !roles.includes(user.role)) {
    return (
      <PageContainer className="py-16">
        <EmptyState title={t('review.noAccessTitle')} description={t('review.noAccessBody')} action={<ButtonLink to="/">{t('common.goHome')}</ButtonLink>} />
      </PageContainer>
    )
  }
  return <>{children}</>
}
