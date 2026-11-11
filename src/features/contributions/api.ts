import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { privateKey, useSession } from '@/features/auth/api'
import { api, isApiError, type ReviewApi } from '@/services'
import type { AcceptInput, ContributionDetail, ContributionDraftInput, ContributionSubmitInput, ReviewDetail, ReviewStatusFilter } from '@/types/domain'

/**
 * Contribution data. Everything except the terms is private: it lives under `['me', …]` (dropped on sign-out) and is
 * only requested for a signed-in user. Nothing is cached in browser storage. Access is decided by the server on every
 * call; these hooks never assume a role.
 */
export const contributionKeys = {
  terms: ['contribution-terms'] as const,
  all: [...privateKey, 'contributions'] as const,
  list: (page: number) => [...privateKey, 'contributions', 'list', page] as const,
  detail: (id: string) => [...privateKey, 'contributions', 'detail', id] as const,
}

export const reviewKeys = {
  all: [...privateKey, 'review'] as const,
  list: (status: ReviewStatusFilter, page: number) => [...privateKey, 'review', 'list', status, page] as const,
  detail: (id: string) => [...privateKey, 'review', 'detail', id] as const,
  lookups: [...privateKey, 'review', 'lookups'] as const,
}

/** True when the server says contributions are switched off (503 CONTRIBUTIONS_DISABLED). */
export function isDisabledError(error: unknown): boolean {
  return isApiError(error) && error.code === 'CONTRIBUTIONS_DISABLED'
}

/** Public, always available: whether contributing is open, plus the (draft) terms. */
export function useContributionTerms() {
  return useQuery({ queryKey: contributionKeys.terms, queryFn: () => api.contributions.getTerms(), staleTime: 30_000, retry: false })
}

export function useMyContributions(page: number) {
  const { user } = useSession()
  return useQuery({
    queryKey: contributionKeys.list(page),
    queryFn: () => api.contributions.list({ page, pageSize: 20 }),
    enabled: Boolean(user),
    retry: false,
    placeholderData: keepPreviousData,
  })
}

/** `enabled` is false while contributions are switched off, so no request is made for a contribution that cannot be opened. */
export function useContribution(id: string | undefined, enabled = true) {
  const { user } = useSession()
  return useQuery({ queryKey: contributionKeys.detail(id ?? ''), queryFn: () => api.contributions.get(id as string), enabled: enabled && Boolean(user) && id !== undefined, retry: false })
}

/** Writes the fresh contribution into the cache and refreshes the lists. */
function useRememberContribution() {
  const queryClient = useQueryClient()
  return (contribution: ContributionDetail) => {
    queryClient.setQueryData(contributionKeys.detail(contribution.id), contribution)
    void queryClient.invalidateQueries({ queryKey: [...contributionKeys.all, 'list'] })
  }
}

export function useSaveContribution() {
  const remember = useRememberContribution()
  return useMutation({
    mutationKey: [...privateKey, 'save-contribution'],
    mutationFn: ({ id, revision, input }: { id?: string; revision?: number; input: ContributionDraftInput }) =>
      id === undefined || revision === undefined ? api.contributions.create(input) : api.contributions.update(id, { ...input, revision }),
    onSuccess: remember,
  })
}

export function useSubmitContribution() {
  const remember = useRememberContribution()
  return useMutation({
    mutationKey: [...privateKey, 'submit-contribution'],
    mutationFn: ({ id, input }: { id: string; input: ContributionSubmitInput }) => api.contributions.submit(id, input),
    onSuccess: remember,
  })
}

export function useWithdrawContribution() {
  const remember = useRememberContribution()
  return useMutation({ mutationKey: [...privateKey, 'withdraw-contribution'], mutationFn: (id: string) => api.contributions.withdraw(id), onSuccess: remember })
}

export function useDeleteContribution() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationKey: [...privateKey, 'delete-contribution'],
    mutationFn: (id: string) => api.contributions.remove(id),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: contributionKeys.detail(id) })
      void queryClient.invalidateQueries({ queryKey: [...contributionKeys.all, 'list'] })
    },
  })
}

// ───────────────────────────── editorial review ─────────────────────────────

export function useReviewQueue(status: ReviewStatusFilter, page: number) {
  const { user } = useSession()
  return useQuery({
    queryKey: reviewKeys.list(status, page),
    queryFn: () => api.review.list({ status, page, pageSize: 20 }),
    enabled: Boolean(user),
    retry: false,
    placeholderData: keepPreviousData,
  })
}

export function useReviewDetail(id: string | undefined) {
  const { user } = useSession()
  return useQuery({ queryKey: reviewKeys.detail(id ?? ''), queryFn: () => api.review.get(id as string), enabled: Boolean(user) && id !== undefined, retry: false })
}

export function useReviewLookups(enabled: boolean) {
  return useQuery({ queryKey: reviewKeys.lookups, queryFn: () => api.review.lookups(), enabled, retry: false, staleTime: 5 * 60_000 })
}

function useRememberReview() {
  const queryClient = useQueryClient()
  return (detail: ReviewDetail) => {
    queryClient.setQueryData(reviewKeys.detail(detail.id), detail)
    void queryClient.invalidateQueries({ queryKey: [...reviewKeys.all, 'list'] })
  }
}

type Notes = Parameters<ReviewApi['requestChanges']>

export function useRequestChanges() {
  const remember = useRememberReview()
  return useMutation({
    mutationKey: [...privateKey, 'review-request-changes'],
    mutationFn: ({ id, notes }: { id: Notes[0]; notes: Notes[1] }) => api.review.requestChanges(id, notes),
    onSuccess: remember,
  })
}

export function useRejectContribution() {
  const remember = useRememberReview()
  return useMutation({
    mutationKey: [...privateKey, 'review-reject'],
    mutationFn: ({ id, notes }: { id: string; notes: string }) => api.review.reject(id, notes),
    onSuccess: remember,
  })
}

export function useAcceptContribution() {
  const remember = useRememberReview()
  return useMutation({
    mutationKey: [...privateKey, 'review-accept'],
    mutationFn: ({ id, input }: { id: string; input: AcceptInput }) => api.review.accept(id, input),
    onSuccess: ({ contribution }) => remember(contribution),
  })
}
