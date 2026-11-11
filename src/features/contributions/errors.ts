import { isApiError } from '@/services'
import { serverFieldErrors } from './form'
import type { Translate } from './tr'

export interface Problem {
  message: string
  /** Field path → the server's message, for 400s on the form. */
  fields: Record<string, string>
  /** The draft was changed elsewhere (409 DRAFT_CONFLICT). */
  conflict: boolean
  /** The feature is switched off (503 CONTRIBUTIONS_DISABLED). */
  disabled: boolean
}

/** Turns a failed contributor request into something a person can act on. Never shows raw server text except field notes. */
export function describeProblem(error: unknown, tr: Translate): Problem {
  const base: Problem = { message: tr('contribute.saveError'), fields: {}, conflict: false, disabled: false }
  if (!isApiError(error)) return base
  if (error.isNetwork) return base
  if (error.code === 'CONTRIBUTIONS_DISABLED') return { ...base, message: tr('contribute.unavailableBody'), disabled: true }
  if (error.code === 'DRAFT_CONFLICT') return { ...base, message: tr('contribute.conflict'), conflict: true }
  if (error.code === 'CONTRIBUTION_LIMIT_REACHED') return { ...base, message: tr('contribute.errors.limit') }
  if (error.code === 'WORKFLOW_INVALID_STATE') return { ...base, message: tr('contribute.errors.closed') }
  if (error.isRateLimited) return { ...base, message: tr('contribute.errors.rateLimited') }
  if (error.isValidation) {
    const fields = serverFieldErrors(error.fieldErrors)
    if ('termsVersion' in fields) return { ...base, message: tr('contribute.errors.terms'), fields }
    return { ...base, message: tr('contribute.fixErrors'), fields }
  }
  return base
}

/** Review actions: the same idea, with the review wording. */
export function describeReviewProblem(error: unknown, tr: Translate): { message: string; fields: Record<string, string>; conflict: boolean; forbidden: boolean } {
  const base = { message: tr('review.actionError'), fields: {} as Record<string, string>, conflict: false, forbidden: false }
  if (!isApiError(error) || error.isNetwork) return base
  if (error.isForbidden || error.isUnauthorized) return { ...base, message: tr('review.forbidden'), forbidden: true }
  if (error.isConflict) return { ...base, message: tr('review.conflict'), conflict: true }
  if (error.isValidation) {
    const fields: Record<string, string> = {}
    for (const issue of error.fieldErrors) fields[issue.path] ??= issue.message
    return { ...base, message: tr('review.validation'), fields }
  }
  return base
}
