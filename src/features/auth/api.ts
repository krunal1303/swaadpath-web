import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { api, type Credentials, type RegisterInput } from '@/services'
import { isApiError } from '@/services'
import type { User } from '@/types/domain'

/** The signed-in user (or null). The server's HttpOnly session cookie is the only source of truth. */
export const sessionKey = ['session'] as const
/** Every query that holds private, signed-in data starts with this key, so it can be dropped in one call. */
export const privateKey = ['me'] as const

const CHANNEL = 'swaadpath-auth'

/** Tells other open tabs that the session changed (they re-check with the server). */
export function notifyOtherTabs() {
  if (typeof BroadcastChannel === 'undefined') return
  const channel = new BroadcastChannel(CHANNEL)
  channel.postMessage('session-changed')
  channel.close()
}

export function listenForSessionChanges(onChange: () => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => undefined
  const channel = new BroadcastChannel(CHANNEL)
  channel.addEventListener('message', onChange)
  return () => {
    channel.removeEventListener('message', onChange)
    channel.close()
  }
}

/** Forgets everything that belonged to the previous user, so a signed-out screen can never show stale data. */
export function clearPrivateData(queryClient: QueryClient) {
  queryClient.removeQueries({ queryKey: privateKey })
}

export function useSession() {
  const query = useQuery({
    queryKey: sessionKey,
    queryFn: () => api.auth.getCurrentUser(),
    staleTime: 5 * 60_000,
    // Coming back to the tab re-checks the cookie, so a sign-out in another tab is noticed.
    refetchOnWindowFocus: 'always',
    retry: false,
  })
  return { user: query.data ?? null, isLoading: query.isLoading, isError: query.isError }
}

function useSetUser() {
  const queryClient = useQueryClient()
  return (user: User | null) => {
    queryClient.setQueryData(sessionKey, user)
    clearPrivateData(queryClient)
    notifyOtherTabs()
  }
}

export function useLogin() {
  const setUser = useSetUser()
  return useMutation({ mutationFn: (input: Credentials) => api.auth.login(input), onSuccess: setUser })
}

export function useRegister() {
  const setUser = useSetUser()
  return useMutation({ mutationFn: (input: RegisterInput) => api.auth.register(input), onSuccess: setUser })
}

export function useLogout() {
  const setUser = useSetUser()
  return useMutation({
    mutationFn: () => api.auth.logout(),
    onSuccess: () => setUser(null),
    // Already signed out on the server (expired session): the client should reflect that too.
    onError: (error) => {
      if (isApiError(error) && error.isUnauthorized) setUser(null)
    },
  })
}
