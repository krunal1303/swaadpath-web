import type { RouteObject } from 'react-router'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { ClientLayout } from '@/layouts/client/ClientLayout'
import type { ClientRouteHandle } from '@/layouts/client/navItems'
import { RouteError } from './RouteError'

/** Route-level code splitting: each page is its own chunk. */
type PageModule = { default: React.ComponentType }
const page = (load: () => Promise<PageModule>) => async () => ({ Component: (await load()).default })

/** A lazily loaded page that needs a signed-in user: guests are sent to sign in and brought back afterwards. */
const protectedPage = (load: () => Promise<PageModule>) => async () => {
  const Page = (await load()).default
  return {
    Component: () => (
      <RequireAuth>
        <Page />
      </RequireAuth>
    ),
  }
}

const devRoutes: RouteObject[] = import.meta.env.DEV ? [{ path: '/_design', lazy: page(() => import('./dev/DesignSystemPage')) }] : []

const clientRoutes: RouteObject = {
  element: <ClientLayout />,
  errorElement: <RouteError />,
  children: [
    { index: true, lazy: page(() => import('@/features/home/HomePage')) },
    { path: 'explore', lazy: page(() => import('@/features/explore/ExplorePage')) },
    {
      path: 'recipes/:slug',
      handle: { hideTabBar: true } satisfies ClientRouteHandle,
      lazy: page(() => import('@/features/recipes/pages/RecipeDetailPage')),
    },
    { path: 'ai', handle: { hideTabBar: true } satisfies ClientRouteHandle, lazy: page(() => import('./PlaceholderPage')) },
    { path: 'my-cooking', lazy: protectedPage(() => import('@/features/library/pages/MyCookingPage')) },
    { path: 'favorites', lazy: protectedPage(() => import('@/features/library/pages/FavoritesPage')) },
    { path: 'profile', lazy: page(() => import('@/features/profile/ProfilePage')) },
    { path: '*', loader: () => { throw new Response('Not found', { status: 404 }) } },
  ],
}

export const appRoutes: RouteObject[] = [
  ...devRoutes,
  clientRoutes,
  { path: '/recipes/:slug/cook', errorElement: <RouteError />, lazy: protectedPage(() => import('@/features/cooking/CookPage')) },
  { path: '/login', lazy: page(() => import('@/features/auth/pages/LoginPage')) },
  { path: '/register', lazy: page(() => import('@/features/auth/pages/RegisterPage')) },
  // Removed in M8 (password recovery is not part of the MVP).
  { path: '/forgot-password', lazy: page(() => import('./PlaceholderPage')) },
]
