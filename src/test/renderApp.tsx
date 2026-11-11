import { render } from '@testing-library/react'
import type { QueryClient } from '@tanstack/react-query'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { AppProviders } from '@/app/providers'
import { createQueryClient } from '@/app/queryClient'
import { appRoutes } from '@/app/router'

/** Renders the real routes (lazy pages, guards, layouts) at `path`, in a memory router with a fresh query cache. */
export function renderApp(path = '/') {
  const client: QueryClient = createQueryClient()
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] })
  const view = render(
    <AppProviders client={client}>
      <RouterProvider router={router} />
    </AppProviders>,
  )
  return { ...view, client, router, location: () => `${router.state.location.pathname}${router.state.location.search}` }
}
