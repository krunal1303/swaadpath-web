import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { PageContainer } from '@/components/layout/PageContainer'
import { ErrorState, Skeleton } from '@/components/ui'
import { useSession } from './api'

/**
 * Wraps pages that need an account. While the session is being checked nothing private is shown; a guest is sent to
 * sign in and returned here afterwards. The server decides who is signed in (HttpOnly cookie), never the client.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, isLoading, isError } = useSession()
  const location = useLocation()

  if (isLoading) {
    return (
      <PageContainer className="space-y-4 py-10" aria-busy="true">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-28 w-full rounded-card" />
      </PageContainer>
    )
  }
  if (isError) {
    return (
      <PageContainer className="py-16">
        <ErrorState onRetry={() => window.location.reload()} />
      </PageContainer>
    )
  }
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  return <>{children}</>
}
