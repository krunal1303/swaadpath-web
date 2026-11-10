import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type AuthSession, type Credentials, type RegisterInput } from '@/services'
import type { Locale, User } from '@/types/domain'

export const sessionKey = ['session'] as const

/** The signed-in user, or null for guests. Real auth will plug in behind `api.auth`. */
export function useSession() {
  const query = useQuery({ queryKey: sessionKey, queryFn: () => api.auth.getCurrentUser(), staleTime: Infinity })
  return { user: query.data ?? null, isLoading: query.isLoading }
}

function useSetSession() {
  const queryClient = useQueryClient()
  return (session: AuthSession) => queryClient.setQueryData<User | null>(sessionKey, session.user)
}

export function useLogin() {
  const setSession = useSetSession()
  return useMutation({ mutationFn: (input: Credentials) => api.auth.login(input), onSuccess: setSession })
}

export function useRegister() {
  const setSession = useSetSession()
  return useMutation({ mutationFn: (input: RegisterInput) => api.auth.register(input), onSuccess: setSession })
}

export function useForgotPassword() {
  return useMutation({ mutationFn: (email: string) => api.auth.requestPasswordReset(email) })
}

export function useLogout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api.auth.logout(),
    onSuccess: () => queryClient.setQueryData(sessionKey, null),
  })
}

export function useUpdatePreferences() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { preferredLocale: Locale }) => api.auth.updatePreferences(input),
    onSuccess: (user) => queryClient.setQueryData(sessionKey, user),
  })
}
