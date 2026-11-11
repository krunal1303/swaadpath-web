import { FolderTree, Inbox, Languages, LayoutDashboard, ScrollText, Soup, Users, Wheat, type LucideIcon } from 'lucide-react'
import { isApiError } from '@/services'
import type { Role } from '@/types/domain'

export interface NavEntry {
  to: string
  label: string
  icon: LucideIcon
  roles: readonly Role[]
  end?: boolean
}

/** Which entries each role sees. This only tidies the screen: the API refuses anything the role may not do. */
export const ADMIN_NAV: NavEntry[] = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, roles: ['EDITOR', 'ADMIN'], end: true },
  { to: '/admin/recipes', label: 'Recipes', icon: Soup, roles: ['EDITOR', 'ADMIN'] },
  { to: '/admin/categories', label: 'Categories', icon: FolderTree, roles: ['EDITOR', 'ADMIN'] },
  { to: '/admin/ingredients', label: 'Ingredients', icon: Wheat, roles: ['EDITOR', 'ADMIN'] },
  { to: '/admin/translations', label: 'Translations', icon: Languages, roles: ['EDITOR', 'ADMIN'] },
  { to: '/admin/contributions', label: 'Contributions', icon: Inbox, roles: ['EDITOR', 'ADMIN'] },
  { to: '/admin/users', label: 'Users', icon: Users, roles: ['ADMIN'] },
  { to: '/admin/audit', label: 'Audit history', icon: ScrollText, roles: ['EDITOR', 'ADMIN'] },
]


/** What to tell the person when a request fails. The server's own messages for 400/403/409 are written for people. */
export function problemOf(error: unknown): { message: string; fields: { path: string; message: string }[]; code: string | undefined; status: number } {
  if (!isApiError(error)) return { message: 'Something went wrong. Please try again.', fields: [], code: undefined, status: 0 }
  if (error.isNetwork) return { message: 'We couldn’t reach the server. Check your connection and try again.', fields: [], code: error.code, status: 0 }
  if (error.isUnauthorized) return { message: 'Your session has ended. Please sign in again.', fields: [], code: error.code, status: 401 }
  if (error.isForbidden) return { message: error.code === 'ATTRIBUTION_LOCKED' ? 'The source and credit of this recipe are locked. Only an administrator can change them, with a reason.' : 'You don’t have permission to do that.', fields: [], code: error.code, status: 403 }
  if (error.isRateLimited) return { message: 'Too many requests. Please wait a moment.', fields: [], code: error.code, status: 429 }
  if (error.status >= 500) return { message: 'Something went wrong on our side. Please try again.', fields: [], code: error.code, status: error.status }
  return { message: error.message, fields: error.fieldErrors, code: error.code, status: error.status }
}


export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso))
}
