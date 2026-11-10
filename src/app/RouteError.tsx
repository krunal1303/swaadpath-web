import { Home, SearchX } from 'lucide-react'
import { isRouteErrorResponse, useRouteError } from 'react-router'
import { useTranslation } from 'react-i18next'
import { LogoMark } from '@/components/brand/Logo'
import { ButtonLink, EmptyState, ErrorState } from '@/components/ui'

/** Router-level error boundary: 404s and unexpected render errors. */
export function RouteError() {
  const error = useRouteError()
  const { t } = useTranslation()
  const notFound = isRouteErrorResponse(error) && error.status === 404

  if (import.meta.env.DEV && !notFound) console.error(error)

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-4">
      <LogoMark className="mb-2 size-10" />
      {notFound ? (
        <EmptyState
          icon={<SearchX />}
          title={t('common.notFoundTitle')}
          description={t('common.notFoundBody')}
          action={
            <ButtonLink to="/" leadingIcon={<Home className="size-4" />}>
              {t('common.goHome')}
            </ButtonLink>
          }
        />
      ) : (
        <ErrorState onRetry={() => window.location.reload()} />
      )}
    </div>
  )
}
