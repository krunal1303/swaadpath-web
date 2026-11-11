export interface FieldError {
  path: string
  message: string
}

/** An error response from the API (the `{ success: false, code, message, errors }` envelope), or a network failure (status 0). */
export class ApiError extends Error {
  readonly status: number
  readonly code?: string
  readonly fieldErrors: FieldError[]
  readonly retryAfterSeconds?: number

  constructor(message: string, status: number, code?: string, fieldErrors: FieldError[] = [], retryAfterSeconds?: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
    this.retryAfterSeconds = retryAfterSeconds
  }

  get isNetwork() {
    return this.status === 0
  }
  get isValidation() {
    return this.status === 400 || this.status === 422
  }
  get isUnauthorized() {
    return this.status === 401
  }
  get isForbidden() {
    return this.status === 403
  }
  get isNotFound() {
    return this.status === 404
  }
  get isConflict() {
    return this.status === 409
  }
  get isRateLimited() {
    return this.status === 429
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}
