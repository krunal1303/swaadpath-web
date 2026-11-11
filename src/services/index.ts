/**
 * Single entry point for data access. Feature hooks import `api` from here. There is one implementation: the real
 * backend over same-origin `/api/v1`.
 */
import type { Services } from './api/contracts'
import { httpServices } from './http/httpServices'

export const api: Services = httpServices

export type * from './api/contracts'
export { ApiError, isApiError } from './api/errors'
