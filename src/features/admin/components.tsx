import { useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { Logo } from '@/components/brand/Logo'
import { Badge, Button, Modal, Textarea, type BadgeTone } from '@/components/ui'
import { MAIN_CONTENT_ID, SkipLink } from '@/components/ui/SkipLink'
import { useSession } from '@/features/auth/api'
import { cn } from '@/lib/cn'
import type { QualityStatus, RecipeStatus, RecipeVersionState } from '@/types/domain'
import { ADMIN_NAV, problemOf } from './helpers'

// ───────────────────────────── layout and navigation ─────────────────────────────

/** The admin area: a sidebar on desktop, a scrolling bar on small screens. Separate from the cook-facing layout. */
export function AdminLayout() {
  const { user } = useSession()
  const location = useLocation()
  const entries = ADMIN_NAV.filter((entry) => user !== null && entry.roles.includes(user.role))
  return (
    <div className="min-h-dvh bg-canvas md:flex">
      <SkipLink label="Skip to main content" />
      <aside className="border-b border-line bg-surface md:sticky md:top-0 md:h-dvh md:w-60 md:shrink-0 md:overflow-y-auto md:border-r md:border-b-0">
        <div className="flex items-center justify-between gap-3 px-4 py-3 md:block md:px-5 md:pt-6">
          <Logo to="/admin" />
          <span className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-bold text-primary-dark md:mt-3 md:inline-block">{user?.role === 'ADMIN' ? 'Administrator' : 'Editor'}</span>
        </div>
        <nav aria-label="Admin" className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:px-3 md:pb-4">
          {entries.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end ?? false}
              className={({ isActive }) => cn('flex shrink-0 items-center gap-2.5 rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap md:rounded-xl', isActive ? 'bg-primary-soft text-primary-dark' : 'text-ink-soft hover:bg-sand')}
            >
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="hidden border-t border-line px-5 py-4 text-sm md:block">
          <p className="truncate font-semibold">{user?.name}</p>
          <Link to="/" className="mt-1 inline-flex min-h-9 items-center text-primary hover:text-primary-dark">
            Back to SwaadPath
          </Link>
        </div>
      </aside>
      <main id={MAIN_CONTENT_ID} tabIndex={-1} key={location.pathname.split('/').slice(0, 3).join('/')} className="min-w-0 flex-1 outline-none">
        <Outlet />
      </main>
    </div>
  )
}

export function AdminPage({ title, subtitle, actions, children }: { title: string; subtitle?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-16 sm:px-6 md:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4 pt-6 pb-5 md:pt-9 md:pb-6">
        <div className="min-w-0">
          <h1 className="text-[1.625rem] leading-tight font-extrabold break-words md:text-[2rem]">{title}</h1>
          {subtitle && <p className="mt-1 text-[0.9375rem] text-muted">{subtitle}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </header>
      {children}
    </div>
  )
}


// ───────────────────────────── status badges ─────────────────────────────

const VERSION_TONE: Record<RecipeVersionState, BadgeTone> = { DRAFT: 'neutral', IN_REVIEW: 'info', VERIFIED: 'success', REJECTED: 'danger', PUBLISHED: 'success', SUPERSEDED: 'neutral', DISCARDED: 'neutral' }
const VERSION_LABEL: Record<RecipeVersionState, string> = { DRAFT: 'Draft', IN_REVIEW: 'In review', VERIFIED: 'Verified', REJECTED: 'Returned', PUBLISHED: 'Live', SUPERSEDED: 'Superseded', DISCARDED: 'Discarded' }

export function DraftBadge({ state }: { state: RecipeVersionState }) {
  return (
    <Badge tone={VERSION_TONE[state]} data-draft-state={state}>
      {VERSION_LABEL[state]}
    </Badge>
  )
}

export function StatusBadge({ status }: { status: RecipeStatus }) {
  const tone: BadgeTone = status === 'PUBLISHED' ? 'success' : status === 'ARCHIVED' ? 'warning' : 'neutral'
  const label = status === 'PUBLISHED' ? 'Published' : status === 'ARCHIVED' ? 'Archived' : 'Not published'
  return (
    <Badge tone={tone} data-recipe-status={status}>
      {label}
    </Badge>
  )
}

export function QualityBadge({ quality }: { quality: QualityStatus }) {
  const label = quality === 'KITCHEN_TESTED' ? 'Kitchen tested' : quality === 'SOURCE_REVIEWED' ? 'Source reviewed' : 'Unreviewed'
  return (
    <Badge tone={quality === 'KITCHEN_TESTED' ? 'success' : quality === 'SOURCE_REVIEWED' ? 'info' : 'neutral'} data-quality={quality}>
      {label}
    </Badge>
  )
}

// ───────────────────────────── shared bits ─────────────────────────────

export function Pager({ page, totalPages, onPage, label = 'Pages' }: { page: number; totalPages: number; onPage: (page: number) => void; label?: string }) {
  if (totalPages <= 1) return null
  return (
    <nav className="mt-5 flex items-center justify-between" aria-label={label}>
      <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </Button>
      <span className="text-sm text-muted">
        Page {page} of {totalPages}
      </span>
      <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
        Next
      </Button>
    </nav>
  )
}

export function ErrorNote({ error }: { error: unknown }) {
  if (error === null || error === undefined || error === false) return null
  const problem = problemOf(error)
  return (
    <div role="alert" className="rounded-tile border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-danger">
      <p className="font-semibold">{problem.message}</p>
      {problem.fields.length > 0 && (
        <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
          {problem.fields.slice(0, 12).map((field, index) => (
            <li key={`${field.path}-${index}`}>
              <span className="font-mono text-xs">{field.path}</span>: {field.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** A destructive or irreversible action always goes through this step. */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  danger = false,
  pending = false,
  error,
  withReason,
  onClose,
  onConfirm,
}: {
  open: boolean
  title: string
  body: ReactNode
  confirmLabel: string
  danger?: boolean
  pending?: boolean
  error?: unknown
  /** When set, a written reason (at least 5 characters) is required and passed to `onConfirm`. */
  withReason?: { label: string }
  onClose: () => void
  onConfirm: (reason: string) => void
}) {
  const [reason, setReason] = useState('')
  const needsReason = withReason !== undefined && reason.trim().length < 5
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} loading={pending} disabled={needsReason} onClick={() => onConfirm(reason.trim())}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-[0.9375rem] leading-relaxed">
        <div>{body}</div>
        {withReason && <Textarea label={withReason.label} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />}
        <ErrorNote error={error} />
      </div>
    </Modal>
  )
}
