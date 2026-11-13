import { useTranslation } from 'react-i18next'
import { Outlet, ScrollRestoration, useMatches } from 'react-router'
import { MAIN_CONTENT_ID, SkipLink } from '@/components/ui/SkipLink'
import { cn } from '@/lib/cn'
import { BottomTabBar } from './BottomTabBar'
import type { ClientRouteHandle } from './navItems'
import { TopNav } from './TopNav'

export function ClientLayout() {
  const { t } = useTranslation()
  const matches = useMatches()
  const handle = matches.reduce<ClientRouteHandle>((acc, match) => ({ ...acc, ...(match.handle as ClientRouteHandle | undefined) }), {})

  return (
    <div className="min-h-dvh bg-canvas">
      <SkipLink label={t('nav.skipToContent')} />
      {!handle.bare && <TopNav />}
      <main id={MAIN_CONTENT_ID} tabIndex={-1} className={cn('outline-none', !handle.hideTabBar && 'pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0')}>
        <Outlet />
      </main>
      {!handle.hideTabBar && !handle.bare && <BottomTabBar />}
      <ScrollRestoration />
    </div>
  )
}
