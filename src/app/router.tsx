import { Navigate, type RouteObject } from 'react-router'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { RequireRole } from '@/features/auth/RequireRole'
import { ClientLayout } from '@/layouts/client/ClientLayout'
import type { ClientRouteHandle } from '@/layouts/client/navItems'
import { ReviewDetailRedirect } from './ReviewRedirect'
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

/** A page inside the admin area for administrators only (the area itself already needs an editor or administrator). The API enforces it. */
const adminOnlyPage = (load: () => Promise<PageModule>) => async () => {
  const Page = (await load()).default
  return {
    Component: () => (
      <RequireRole roles={['ADMIN']}>
        <Page />
      </RequireRole>
    ),
  }
}

const adminRoutes: RouteObject = {
  path: '/admin',
  errorElement: <RouteError />,
  lazy: page(() => import('@/features/admin/AdminShell')),
  children: [
    { index: true, lazy: page(() => import('@/features/admin/pages/DashboardPage')) },
    { path: 'recipes', lazy: page(() => import('@/features/admin/pages/RecipesPage')) },
    { path: 'recipes/new', lazy: page(() => import('@/features/admin/pages/RecipePage')) },
    { path: 'recipes/:id', lazy: page(() => import('@/features/admin/pages/RecipePage')) },
    { path: 'categories', lazy: page(() => import('@/features/admin/pages/CategoriesPage')) },
    { path: 'ingredients', lazy: page(() => import('@/features/admin/pages/IngredientsPage')) },
    { path: 'translations', lazy: page(() => import('@/features/admin/pages/TranslationsPage')) },
    { path: 'contributions', lazy: page(() => import('@/features/review/ReviewQueuePage')) },
    { path: 'contributions/:id', lazy: page(() => import('@/features/review/ReviewDetailPage')) },
    { path: 'users', lazy: adminOnlyPage(() => import('@/features/admin/pages/UsersPage')) },
    { path: 'users/:id', lazy: adminOnlyPage(() => import('@/features/admin/pages/UserDetailPage')) },
    { path: 'audit', lazy: page(() => import('@/features/admin/pages/AuditPage')) },
    { path: '*', loader: () => { throw new Response('Not found', { status: 404 }) } },
  ],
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
    { path: 'contribute', lazy: page(() => import('@/features/contributions/pages/ContributeIntroPage')) },
    { path: 'contribute/my', lazy: protectedPage(() => import('@/features/contributions/pages/MyContributionsPage')) },
    { path: 'contribute/new', handle: { hideTabBar: true } satisfies ClientRouteHandle, lazy: protectedPage(() => import('@/features/contributions/pages/ContributionFormPage')) },
    { path: 'contribute/:id', handle: { hideTabBar: true } satisfies ClientRouteHandle, lazy: protectedPage(() => import('@/features/contributions/pages/ContributionFormPage')) },
    { path: 'review/contributions', element: <Navigate to="/admin/contributions" replace /> },
    { path: 'review/contributions/:id', element: <ReviewDetailRedirect /> },
    { path: '*', loader: () => { throw new Response('Not found', { status: 404 }) } },
  ],
}

export const appRoutes: RouteObject[] = [
  ...devRoutes,
  clientRoutes,
  adminRoutes,
  { path: '/recipes/:slug/cook', errorElement: <RouteError />, lazy: protectedPage(() => import('@/features/cooking/CookPage')) },
  { path: '/login', lazy: page(() => import('@/features/auth/pages/LoginPage')) },
  { path: '/register', lazy: page(() => import('@/features/auth/pages/RegisterPage')) },
  // Removed in M8 (password recovery is not part of the MVP).
  { path: '/forgot-password', lazy: page(() => import('./PlaceholderPage')) },
]
