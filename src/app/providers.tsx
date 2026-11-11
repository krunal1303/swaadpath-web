import { QueryClientProvider, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ToastProvider } from '@/components/ui'
import { clearPrivateData, listenForSessionChanges, sessionKey, useSession } from '@/features/auth/api'
import { createQueryClient } from './queryClient'
import '@/i18n'

/** Keeps the session honest: other tabs signing in/out, and a different user appearing, both reset private data. */
function AuthSync() {
  const queryClient = useQueryClient()
  const { user } = useSession()
  const lastUserId = useRef<string | null | undefined>(undefined)

  useEffect(
    () =>
      listenForSessionChanges(() => {
        clearPrivateData(queryClient)
        void queryClient.invalidateQueries({ queryKey: sessionKey })
      }),
    [queryClient],
  )

  useEffect(() => {
    const id = user?.id ?? null
    if (lastUserId.current && lastUserId.current !== id) clearPrivateData(queryClient) // only when a real user is replaced or signs out
    lastUserId.current = id
  }, [user?.id, queryClient])

  return null
}

export function AppProviders({ children, client }: { children: ReactNode; client?: QueryClient }) {
  const [created] = useState(createQueryClient)
  const queryClient = client ?? created
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthSync />
        {children}
      </ToastProvider>
    </QueryClientProvider>
  )
}
