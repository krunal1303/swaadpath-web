import { createBrowserRouter, type RouteObject } from 'react-router'
import { ClientLayout } from '@/layouts/client/ClientLayout'
import type { ClientRouteHandle } from '@/layouts/client/navItems'
import { RouteError } from './RouteError'

/** Route-level code splitting: each page is its own chunk. */
type PageModule = { default: React.ComponentType }
const page = (load: () => Promise<PageModule>) => async () => ({ Component: (await load()).default })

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
    { path: 'my-cooking', lazy: page(() => import('./PlaceholderPage')) },
    { path: 'favorites', lazy: page(() => import('./PlaceholderPage')) },
    { path: 'profile', lazy: page(() => import('./PlaceholderPage')) },
    { path: '*', loader: () => { throw new Response('Not found', { status: 404 }) } },
  ],
}

export const router = createBrowserRouter([
  ...devRoutes,
  clientRoutes,
  { path: '/recipes/:slug/cook', errorElement: <RouteError />, lazy: page(() => import('./PlaceholderPage')) },
  { path: '/login', lazy: page(() => import('./PlaceholderPage')) },
  { path: '/register', lazy: page(() => import('./PlaceholderPage')) },
  { path: '/forgot-password', lazy: page(() => import('./PlaceholderPage')) },
])
