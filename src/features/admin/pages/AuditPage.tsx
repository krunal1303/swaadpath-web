import { Link, useSearchParams } from 'react-router'
import { Badge, Card, EmptyState, ErrorState, Input, Select, Skeleton, Table, TBody, TD, TH, THead, TR } from '@/components/ui'
import { useSession } from '@/features/auth/api'
import type { AuditEntry } from '@/types/domain'
import { useAudit } from '../api'
import { AdminPage, Pager } from '../components'
import { formatDateTime } from '../helpers'

const TYPES: { value: AuditEntry['entityType']; label: string; adminOnly?: boolean }[] = [
  { value: 'recipe', label: 'Recipes' },
  { value: 'contribution', label: 'Contributions' },
  { value: 'category', label: 'Categories' },
  { value: 'ingredient', label: 'Ingredients' },
  { value: 'user', label: 'Users', adminOnly: true },
]

const ACTIONS: { value: string; label: string; adminOnly?: boolean }[] = [
  { value: 'recipe.create', label: 'Recipe created' },
  { value: 'recipe.update', label: 'Recipe edited' },
  { value: 'recipe.submit', label: 'Submitted for review' },
  { value: 'recipe.verify', label: 'Verified' },
  { value: 'recipe.reject', label: 'Returned with notes' },
  { value: 'recipe.publish', label: 'Published' },
  { value: 'recipe.archive', label: 'Archived' },
  { value: 'recipe.unarchive', label: 'Restored' },
  { value: 'recipe.kitchen_test', label: 'Kitchen test recorded' },
  { value: 'recipe.attribution_change', label: 'Credit or source changed' },
  { value: 'contribution.accept', label: 'Contribution accepted' },
  { value: 'contribution.reject', label: 'Contribution rejected' },
  { value: 'contribution.request_changes', label: 'Changes requested' },
  { value: 'user.role_change', label: 'Role changed', adminOnly: true },
  { value: 'user.deactivate', label: 'Account deactivated', adminOnly: true },
  { value: 'user.activate', label: 'Account activated', adminOnly: true },
]

const humanise = (action: string) => {
  const known = ACTIONS.find((a) => a.value === action)
  return known ? known.label : action.replace('.', ' · ').replace(/_/g, ' ')
}

function Subject({ entry }: { entry: AuditEntry }) {
  const label = entry.entityLabel ?? entry.entityId.slice(0, 8)
  const to = entry.entityType === 'recipe' ? `/admin/recipes/${entry.entityId}` : entry.entityType === 'contribution' ? `/admin/contributions/${entry.entityId}` : entry.entityType === 'user' ? `/admin/users/${entry.entityId}` : entry.entityType === 'category' ? '/admin/categories' : '/admin/ingredients'
  return (
    <Link to={to} className="font-medium text-ink hover:text-primary">
      {label}
    </Link>
  )
}

/** The audit log, read-only. Sign-in activity is never listed, and secrets never appear in the details. */
export default function AuditPage() {
  const { user } = useSession()
  const isAdmin = user?.role === 'ADMIN'
  const [params, setParams] = useSearchParams()
  const entityType = TYPES.find((t) => t.value === params.get('entityType'))?.value
  const action = ACTIONS.find((a) => a.value === params.get('action'))?.value
  const from = params.get('from') ?? ''
  const to = params.get('to') ?? ''
  const entityId = params.get('entityId') ?? ''
  const page = Math.max(1, Number(params.get('page')) || 1)
  const list = useAudit({ ...(entityType ? { entityType } : {}), ...(action ? { action } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}), ...(/^[0-9a-f-]{36}$/.test(entityId) ? { entityId } : {}), page, pageSize: 25 })

  const set = (next: Record<string, string>) => {
    const search = new URLSearchParams(params)
    for (const [key, value] of Object.entries(next)) if (value === '') search.delete(key)
    else search.set(key, value)
    if (!('page' in next)) search.delete('page')
    setParams(search, { replace: true })
  }

  let body
  if (list.isLoading) body = <Skeleton className="h-48 rounded-card" />
  else if (list.isError || !list.data) body = <ErrorState onRetry={() => void list.refetch()} />
  else if (list.data.items.length === 0) body = <EmptyState title="No history matches" description="Try widening the filters." />
  else {
    body = (
      <>
        <Card padded={false}>
          <Table>
            <THead>
              <tr>
                <TH>When</TH>
                <TH>Who</TH>
                <TH>What</TH>
                <TH>About</TH>
                <TH>Details</TH>
              </tr>
            </THead>
            <TBody>
              {list.data.items.map((entry) => (
                <TR key={entry.id}>
                  <TD className="whitespace-nowrap">{formatDateTime(entry.at)}</TD>
                  <TD>
                    {entry.actor ? (
                      <>
                        {entry.actor.name}
                        <p className="text-xs text-muted">{entry.actor.role.toLowerCase()}</p>
                      </>
                    ) : (
                      <span className="text-muted">System</span>
                    )}
                  </TD>
                  <TD>
                    <Badge tone="neutral">{humanise(entry.action)}</Badge>
                  </TD>
                  <TD>
                    <Subject entry={entry} />
                    <p className="text-xs text-muted">{entry.entityType}</p>
                  </TD>
                  <TD className="max-w-sm text-xs break-words text-muted">
                    {Object.entries(entry.metadata)
                      .map(([key, value]) => `${key}: ${String(value)}`)
                      .join(' · ') || '—'}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
        <Pager page={page} totalPages={list.data.totalPages} onPage={(next) => set({ page: String(next) })} label="History pages" />
      </>
    )
  }

  return (
    <AdminPage title="Audit history" subtitle="A read-only record of what staff did, newest first.">
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Select label="About" value={entityType ?? ''} onChange={(e) => set({ entityType: e.target.value })}>
          <option value="">Everything</option>
          {TYPES.filter((t) => isAdmin || !t.adminOnly).map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </Select>
        <Select label="Action" value={action ?? ''} onChange={(e) => set({ action: e.target.value })}>
          <option value="">Any action</option>
          {ACTIONS.filter((a) => isAdmin || !a.adminOnly).map((a) => (
            <option key={a.value} value={a.value}>
              {a.label}
            </option>
          ))}
        </Select>
        <Input label="From" type="date" value={from} onChange={(e) => set({ from: e.target.value })} />
        <Input label="To" type="date" value={to} onChange={(e) => set({ to: e.target.value })} />
      </div>
      {body}
    </AdminPage>
  )
}
