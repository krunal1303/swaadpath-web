import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { clearPrivateData, privateKey, sessionKey } from '@/features/auth/api'
import { isApiError } from '@/services'

export function createQueryClient() {
  // A 401 on private data means the session ended (expired, revoked, signed out elsewhere): drop the user and every
  // private query so the UI falls back to the signed-out state instead of showing stale data.
  const onUnauthorized = (error: unknown, key: readonly unknown[] | undefined) => {
    if (isApiError(error) && error.isUnauthorized && key?.[0] === privateKey[0]) {
      client.setQueryData(sessionKey, null)
      clearPrivateData(client)
    }
  }
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError: (error, query) => onUnauthorized(error, query.queryKey) }),
    mutationCache: new MutationCache({ onError: (error, _variables, _context, mutation) => onUnauthorized(error, mutation.options.mutationKey) }),
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        refetchOnWindowFocus: false,
        // Don't retry "not found" or auth errors — retrying won't help.
        retry: (failureCount, error) => !(isApiError(error) && error.status < 500 && error.status !== 0) && failureCount < 2,
      },
    },
  })
  return client
}
