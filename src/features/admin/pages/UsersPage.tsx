import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { Badge, Button, ButtonLink, Card, EmptyState, ErrorState, Input, Select, Skeleton, Table, TBody, TD, TH, THead, TR, useToast } from '@/components/ui'
import { useSession } from '@/features/auth/api'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { isApiError } from '@/services'
import type { AdminUserRow, Role } from '@/types/domain'
import { useAdminUser, useAdminUsers, useUserMutations } from '../api'
import { AdminPage, ConfirmDialog, Pager } from '../components'
import { formatDate, formatDateTime } from '../helpers'

const ROLE_LABEL: Record<Role, string> = { USER: 'Cook', EDITOR: 'Editor', ADMIN: 'Administrator' }
const ROLE_TONE = { USER: 'neutral', EDITOR: 'info', ADMIN: 'primary' } as const

type Pending = { user: AdminUserRow; change: 'deactivate' | 'activate' | 'make-editor' | 'make-user' } | null

/** What can be done to this account. The API refuses everything else (yourself, other administrators, ADMIN as a target role). */
function allowed(target: { id: string; role: Role }, me: string | undefined) {
  return target.role !== 'ADMIN' && target.id !== me
}

const COPY: Record<NonNullable<Pending>['change'], { title: (name: string) => string; body: string; confirm: string; danger: boolean }> = {
  deactivate: { title: (n) => `Deactivate ${n}?`, body: 'They are signed out everywhere at once and cannot sign in until you activate the account again. Their recipes and favourites are kept.', confirm: 'Deactivate account', danger: true },
  activate: { title: (n) => `Activate ${n}?`, body: 'They will be able to sign in again.', confirm: 'Activate account', danger: false },
  'make-editor': { title: (n) => `Make ${n} an editor?`, body: 'Editors can draft, edit and submit recipes and review contributions. They cannot verify, publish or manage users. They are signed out so the new role applies at their next sign-in.', confirm: 'Make editor', danger: false },
  'make-user': { title: (n) => `Remove ${n}’s editor role?`, body: 'They go back to being an ordinary cook and are signed out so this applies at once.', confirm: 'Remove editor role', danger: true },
}

export default function UsersPage() {
  const { user: me } = useSession()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('q') ?? '')
  const q = useDebouncedValue(search.trim(), 300)
  const role = (['USER', 'EDITOR', 'ADMIN'] as const).find((r) => r === params.get('role'))
  const status = params.get('status') === 'active' ? 'active' : params.get('status') === 'inactive' ? 'inactive' : undefined
  const page = Math.max(1, Number(params.get('page')) || 1)
  const list = useAdminUsers({ ...(q ? { q } : {}), ...(role ? { role } : {}), ...(status ? { status } : {}), page, pageSize: 20 })
  const { setActive, setRole } = useUserMutations()
  const [pending, setPending] = useState<Pending>(null)

  const set = (next: Record<string, string>) => {
    const search = new URLSearchParams(params)
    for (const [key, value] of Object.entries(next)) if (value === '') search.delete(key)
    else search.set(key, value)
    if (!('page' in next)) search.delete('page')
    setParams(search, { replace: true })
  }
  const confirm = () => {
    if (!pending) return
    const done = (message: string) => ({
      onSuccess: () => {
        toast.show(message)
        setPending(null)
      },
    })
    const { user, change } = pending
    if (change === 'deactivate') setActive.mutate({ id: user.id, isActive: false }, done('Account deactivated'))
    else if (change === 'activate') setActive.mutate({ id: user.id, isActive: true }, done('Account activated'))
    else if (change === 'make-editor') setRole.mutate({ id: user.id, role: 'EDITOR' }, done('Role changed to editor'))
    else setRole.mutate({ id: user.id, role: 'USER' }, done('Editor role removed'))
  }

  let body
  if (list.isLoading) body = <Skeleton className="h-48 rounded-card" />
  else if (list.isError || !list.data) {
    body = isApiError(list.error) && list.error.isForbidden ? <EmptyState title="Administrators only" description="Managing users needs an administrator account." /> : <ErrorState onRetry={() => void list.refetch()} />
  } else if (list.data.items.length === 0) body = <EmptyState title="No users match" description="Try a different search or filter." />
  else {
    body = (
      <>
        <Card padded={false}>
          <Table>
            <THead>
              <tr>
                <TH>Person</TH>
                <TH>Role</TH>
                <TH>Status</TH>
                <TH>Joined</TH>
                <TH>Last sign-in</TH>
                <TH>
                  <span className="sr-only">Actions</span>
                </TH>
              </tr>
            </THead>
            <TBody>
              {list.data.items.map((u) => (
                <TR key={u.id}>
                  <TD>
                    <Link to={`/admin/users/${u.id}`} className="font-semibold text-ink hover:text-primary">
                      {u.name}
                    </Link>
                    <p className="text-xs text-muted">{u.email}</p>
                  </TD>
                  <TD>
                    <Badge tone={ROLE_TONE[u.role]}>{ROLE_LABEL[u.role]}</Badge>
                  </TD>
                  <TD>
                    <Badge tone={u.isActive ? 'success' : 'neutral'}>{u.isActive ? 'Active' : 'Deactivated'}</Badge>
                  </TD>
                  <TD>{formatDate(u.createdAt)}</TD>
                  <TD>{u.lastLoginAt ? formatDate(u.lastLoginAt) : 'Never'}</TD>
                  <TD>
                    {allowed(u, me?.id) ? (
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {u.role === 'USER' && (
                          <Button size="sm" variant="outline" onClick={() => setPending({ user: u, change: 'make-editor' })}>
                            Make editor
                          </Button>
                        )}
                        {u.role === 'EDITOR' && (
                          <Button size="sm" variant="outline" onClick={() => setPending({ user: u, change: 'make-user' })}>
                            Remove editor role
                          </Button>
                        )}
                        <Button size="sm" variant="outline" onClick={() => setPending({ user: u, change: u.isActive ? 'deactivate' : 'activate' })}>
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                      </div>
                    ) : (
                      <span className="block text-right text-xs text-muted">{u.id === me?.id ? 'This is you' : 'Protected account'}</span>
                    )}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
        <Pager page={page} totalPages={list.data.totalPages} onPage={(next) => set({ page: String(next) })} label="User pages" />
      </>
    )
  }

  const mutationError = setActive.error ?? setRole.error
  return (
    <AdminPage title="Users" subtitle={list.data ? `${list.data.total} account${list.data.total === 1 ? '' : 's'}` : 'Accounts and roles'}>
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Input label="Search" value={search} placeholder="Name or email" onChange={(e) => { setSearch(e.target.value); set({ q: e.target.value.trim() }) }} />
        <Select label="Role" value={role ?? ''} onChange={(e) => set({ role: e.target.value })}>
          <option value="">All roles</option>
          <option value="USER">Cooks</option>
          <option value="EDITOR">Editors</option>
          <option value="ADMIN">Administrators</option>
        </Select>
        <Select label="Status" value={status ?? ''} onChange={(e) => set({ status: e.target.value })}>
          <option value="">Active and deactivated</option>
          <option value="active">Active</option>
          <option value="inactive">Deactivated</option>
        </Select>
      </div>
      {body}
      <ConfirmDialog
        open={pending !== null}
        title={pending ? COPY[pending.change].title(pending.user.name) : ''}
        body={pending ? COPY[pending.change].body : ''}
        confirmLabel={pending ? COPY[pending.change].confirm : 'Confirm'}
        danger={pending ? COPY[pending.change].danger : false}
        pending={setActive.isPending || setRole.isPending}
        error={mutationError}
        onClose={() => {
          setPending(null)
          setActive.reset()
          setRole.reset()
        }}
        onConfirm={confirm}
      />
    </AdminPage>
  )
}

/** One account: facts, activity counts and what staff did to it. Never secrets. */
export function UserDetailPage() {
  const { id } = useParams()
  const detail = useAdminUser(id)
  if (detail.isLoading) return <AdminPage title="User"><Skeleton className="h-48 rounded-card" /></AdminPage>
  if (detail.isError || !detail.data) {
    return (
      <AdminPage title="User">
        {isApiError(detail.error) && detail.error.isNotFound ? <EmptyState title="User not found" action={<ButtonLink to="/admin/users">All users</ButtonLink>} /> : <ErrorState onRetry={() => void detail.refetch()} />}
      </AdminPage>
    )
  }
  const u = detail.data
  return (
    <AdminPage
      title={u.name}
      subtitle={u.email}
      actions={
        <ButtonLink to="/admin/users" variant="outline" size="sm" leadingIcon={<ArrowLeft className="size-4" />}>
          All users
        </ButtonLink>
      }
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-base font-bold">Account</h2>
          <dl className="space-y-2 text-sm">
            <Fact label="Role" value={ROLE_LABEL[u.role]} />
            <Fact label="Status" value={u.isActive ? 'Active' : 'Deactivated'} />
            <Fact label="Joined" value={formatDateTime(u.createdAt)} />
            <Fact label="Last sign-in" value={u.lastLoginAt ? formatDateTime(u.lastLoginAt) : 'Never'} />
            <Fact label="Language" value={u.preference?.language === 'HI' ? 'Hindi' : 'English'} />
          </dl>
        </Card>
        <Card>
          <h2 className="mb-3 text-base font-bold">Activity</h2>
          <dl className="space-y-2 text-sm">
            <Fact label="Saved recipes" value={String(u.counts.favorites)} />
            <Fact label="Cooking sessions" value={String(u.counts.cookingSessions)} />
            <Fact label="Signed-in devices" value={String(u.counts.activeSessions)} />
            <Fact label="Contributions" value={Object.keys(u.counts.contributions).length === 0 ? 'None submitted' : Object.entries(u.counts.contributions).map(([status, n]) => `${n} ${status.toLowerCase().replace('_', ' ')}`).join(', ')} />
          </dl>
        </Card>
      </div>
      <Card className="mt-5">
        <h2 className="mb-3 text-base font-bold">What staff did to this account</h2>
        {u.history.length === 0 ? (
          <p className="text-sm text-muted">Nothing yet.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {u.history.map((h) => (
              <li key={h.id}>
                <span className="font-semibold">{h.action.replace('user.', '').replace('_', ' ')}</span>
                {h.metadata.from !== undefined && h.metadata.to !== undefined ? ` (${String(h.metadata.from)} → ${String(h.metadata.to)})` : ''} · {h.actor ? `${h.actor.name} (${ROLE_LABEL[h.actor.role]})` : 'system'} · {formatDateTime(h.at)}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </AdminPage>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  )
}
