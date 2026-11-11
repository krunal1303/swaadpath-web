import { RequireAuth } from '@/features/auth/RequireAuth'
import { RequireRole } from '@/features/auth/RequireRole'
import { AdminLayout } from './components'

/**
 * The gate for the admin area: signed in, and an editor or administrator. The role check only chooses what to show;
 * every API call is checked again on the server (a cook who forces the URL, or edits this code, still gets 401/403).
 */
export default function AdminShell() {
  return (
    <RequireAuth>
      <RequireRole roles={['EDITOR', 'ADMIN']}>
        <AdminLayout />
      </RequireRole>
    </RequireAuth>
  )
}
