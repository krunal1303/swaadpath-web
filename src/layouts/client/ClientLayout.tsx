import { Outlet, ScrollRestoration, useMatches } from 'react-router'
import { cn } from '@/lib/cn'
import { BottomTabBar } from './BottomTabBar'
import type { ClientRouteHandle } from './navItems'
import { TopNav } from './TopNav'

export function ClientLayout() {
  const matches = useMatches()
  const handle = matches.reduce<ClientRouteHandle>((acc, match) => ({ ...acc, ...(match.handle as ClientRouteHandle | undefined) }), {})

  return (
    <div className="min-h-dvh bg-canvas">
      {!handle.bare && <TopNav />}
      <main className={cn(!handle.hideTabBar && 'pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0')}>
        <Outlet />
      </main>
      {!handle.hideTabBar && !handle.bare && <BottomTabBar />}
      <ScrollRestoration />
    </div>
  )
}
