import type { TFunction } from 'i18next'
import { isApiError } from '@/services'

/** The message to show for a failed sign-in or registration. Never reveals more than the API itself does. */
export function authErrorMessage(error: unknown, t: TFunction): string {
  if (!isApiError(error)) return t('auth.errors.generic')
  if (error.isNetwork) return t('auth.errors.network')
  switch (error.code) {
    case 'INVALID_CREDENTIALS':
      return t('auth.errors.invalidCredentials')
    case 'EMAIL_TAKEN':
      return t('auth.errors.emailTaken')
    case 'ACCOUNT_DISABLED':
      return t('auth.errors.accountDisabled')
    case 'RATE_LIMITED':
      return t('auth.errors.throttled')
    default:
      return error.isRateLimited ? t('auth.errors.throttled') : t('auth.errors.generic')
  }
}

/** The server rejected the password itself (too common, same as the email…): show it next to the field. */
export function passwordProblem(error: unknown, t: TFunction): string | undefined {
  if (!isApiError(error) || !error.isValidation) return undefined
  const issue = error.fieldErrors.find((field) => field.path === 'password')
  if (!issue) return undefined
  return /common/i.test(issue.message) ? t('auth.errors.passwordCommon') : issue.message
}
