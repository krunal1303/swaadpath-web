/**
 * Single entry point for data access. Feature hooks import `api` from here.
 * Switch between mock and real backend with VITE_API_MODE ("mock" | "http").
 */
import { env } from '@/lib/env'
import type { Services } from './api/contracts'
import { httpServices } from './http/httpServices'
import { mockAdminApi } from './mock/mockAdmin'
import { mockAssistantApi } from './mock/mockAssistant'
import { mockAuthApi } from './mock/mockAuth'
import { mockLibraryApi } from './mock/mockLibrary'
import { mockRecipesApi } from './mock/mockRecipes'

const mockServices: Services = {
  recipes: mockRecipesApi,
  library: mockLibraryApi,
  auth: mockAuthApi,
  assistant: mockAssistantApi,
  admin: mockAdminApi,
}

export const api: Services = env.apiMode === 'http' ? httpServices : mockServices

export type * from './api/contracts'
export { ApiError, isApiError } from './api/errors'
