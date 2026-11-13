import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { z } from 'zod'
import { RouterProvider, createBrowserRouter } from 'react-router'
import { AppProviders } from '@/app/providers'
import { appRoutes } from '@/app/router'
import './index.css'

// Zod's optional just-in-time compiler probes `new Function`, which the production Content-Security-Policy (no 'unsafe-eval')
// forbids and reports as a violation. Our schemas are tiny forms, so the interpreter is fast enough. Must run before any schema is used.
z.config({ jitless: true })

const router = createBrowserRouter(appRoutes)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
)
