import { ArrowLeft, Check, MessageSquareWarning, XCircle } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { PageContainer } from '@/components/layout/PageContainer'
import { Button, Card, EmptyState, ErrorState, Modal, Skeleton, Textarea, useToast } from '@/components/ui'
import { useSession } from '@/features/auth/api'
import { reviewKeys, useAcceptContribution, useRejectContribution, useRequestChanges, useReviewDetail, useReviewLookups } from '@/features/contributions/api'
import { ContentView, HistoryList, StatusBadge } from '@/features/contributions/components/parts'
import { describeReviewProblem } from '@/features/contributions/errors'
import { useTr } from '@/features/contributions/tr'
import { formatShortDate } from '@/features/recipes/amounts'
import { useLocale } from '@/hooks/useLocale'
import { isApiError } from '@/services'
import { useQueryClient } from '@tanstack/react-query'
import { AcceptDialog } from './AcceptDialog'

type Dialog = 'request' | 'reject' | 'accept' | null

/**
 * Review one contribution. Which buttons appear follows the role and status, but that is only a convenience: the server
 * re-checks both on every action (an editor who forces a reject request still gets 403).
 */
export default function ReviewDetailPage() {
  const { t } = useTranslation()
  const tr = useTr()
  const { locale } = useLocale()
  const { id } = useParams()
  const { user } = useSession()
  const toast = useToast()
  const queryClient = useQueryClient()
  const detail = useReviewDetail(id)
  const [dialog, setDialog] = useState<Dialog>(null)
  const lookups = useReviewLookups(dialog === 'accept')
  const requestChanges = useRequestChanges()
  const reject = useRejectContribution()
  const accept = useAcceptContribution()
  const [notes, setNotes] = useState('')
  const [problem, setProblem] = useState<{ message: string; fields: Record<string, string> } | null>(null)
  const [acceptedNote, setAcceptedNote] = useState(false)

  if (detail.isLoading) {
    return (
      <PageContainer className="space-y-4 py-10" aria-busy="true">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-64 w-full rounded-card" />
      </PageContainer>
    )
  }
  if (detail.isError || !detail.data) {
    if (isApiError(detail.error) && detail.error.isForbidden) {
      return (
        <PageContainer className="py-16">
          <EmptyState title={t('review.noAccessTitle')} description={t('review.noAccessBody')} />
        </PageContainer>
      )
    }
    if (isApiError(detail.error) && detail.error.isNotFound) {
      return (
        <PageContainer className="py-16">
          <EmptyState title={t('review.notFoundTitle')} description={t('review.notFoundBody')} action={<Link className="font-semibold text-primary" to="/admin/contributions">{t('review.back')}</Link>} />
        </PageContainer>
      )
    }
    return (
      <PageContainer className="py-16">
        <ErrorState description={t('review.detailError')} onRetry={() => void detail.refetch()} />
      </PageContainer>
    )
  }

  const c = detail.data
  const isAdmin = user?.role === 'ADMIN'
  const canRequest = c.status === 'SUBMITTED'
  const canAccept = c.status === 'SUBMITTED'
  const canReject = isAdmin && (c.status === 'SUBMITTED' || c.status === 'CHANGES_REQUESTED')
  const history = c.history.map((event, index) => ({
    key: `${event.event}-${index}`,
    label: `${tr(`review.event.${event.event}`)}${event.actor ? ` · ${event.actor.name} (${tr(`review.roles.${event.actor.role}`)})` : ''}`,
    at: event.at,
    notes: event.notes,
  }))

  const open = (next: Dialog) => {
    setNotes('')
    setProblem(null)
    setDialog(next)
  }
  /** After a failure: show the reason, and if someone else got there first, refresh what the page shows. */
  const failed = (error: unknown) => {
    const described = describeReviewProblem(error, tr)
    setProblem({ message: described.message, fields: described.fields })
    if (described.conflict) void queryClient.invalidateQueries({ queryKey: reviewKeys.detail(c.id) })
  }

  const onRequest = () =>
    requestChanges.mutate(
      { id: c.id, notes: notes.trim() },
      {
        onSuccess: () => {
          setDialog(null)
          toast.show(t('review.changesSent'))
        },
        onError: failed,
      },
    )
  const onReject = () =>
    reject.mutate(
      { id: c.id, notes: notes.trim() },
      {
        onSuccess: () => {
          setDialog(null)
          toast.show(t('review.rejected'))
        },
        onError: failed,
      },
    )

  const notesTooShort = notes.trim().length < 5

  return (
    <PageContainer className="pb-12 md:pb-20">
      <Link to="/admin/contributions" className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft className="size-4" />
        {t('review.back')}
      </Link>
      <header className="flex flex-wrap items-center gap-3 pt-3 pb-5">
        <h1 className="text-[1.75rem] leading-tight font-extrabold break-words md:text-[2.25rem]">{c.title}</h1>
        <StatusBadge status={c.status} />
      </header>

      <div className="max-w-3xl space-y-5">
        <Card className="space-y-1.5 text-[0.9375rem]">
          <p>
            <span className="text-muted">{t('review.contributor')}: </span>
            <span className="font-semibold">{c.contributor.name}</span>
          </p>
          <p className="text-sm text-muted">{t('review.contributorStats', c.contributorStats)}</p>
          <p>
            <span className="text-muted">{t('review.creditName')}: </span>
            <span className="font-semibold">{c.creditName ?? t('review.noCredit')}</span>
          </p>
          <p className="text-sm text-muted">{c.termsVersion !== null && c.termsAcceptedAt ? t('review.termsAccepted', { version: c.termsVersion, date: formatShortDate(c.termsAcceptedAt, locale) }) : t('review.noTerms')}</p>
        </Card>

        {c.recipe && (
          <Card role="status" className="border-success/40 bg-success-soft/40 text-[0.9375rem]">
            {acceptedNote ? t('review.accepted') : tr(`contribute.recipeState.${c.recipe.state}`)} {t('review.acceptedNote')}{' '}
            <Link className="font-semibold text-primary hover:text-primary-dark" to={`/admin/recipes/${c.recipe.id}`}>
              {t('review.openRecipe')}
            </Link>
          </Card>
        )}

        {(canRequest || canAccept || canReject) && (
          <Card>
            <h2 className="mb-3 text-base font-bold">{t('review.actions')}</h2>
            <div className="flex flex-wrap gap-3">
              {canAccept && (
                <Button leadingIcon={<Check className="size-4" />} onClick={() => open('accept')}>
                  {t('review.accept')}
                </Button>
              )}
              {canRequest && (
                <Button variant="outline" leadingIcon={<MessageSquareWarning className="size-4" />} onClick={() => open('request')}>
                  {t('review.requestChanges')}
                </Button>
              )}
              {canReject && (
                <Button variant="danger" leadingIcon={<XCircle className="size-4" />} onClick={() => open('reject')}>
                  {t('review.reject')}
                </Button>
              )}
            </div>
          </Card>
        )}

        {history.length > 0 && (
          <Card>
            <h2 className="mb-3 text-base font-bold">{t('review.history')}</h2>
            <HistoryList events={history} />
          </Card>
        )}

        <Card>
          <ContentView content={c.content} />
        </Card>
      </div>

      <NotesDialog
        open={dialog === 'request'}
        title={t('review.requestTitle')}
        body={t('review.requestBody')}
        label={t('review.notes')}
        hint={t('review.notesHint')}
        confirmLabel={t('review.send')}
        notes={notes}
        onNotes={setNotes}
        disabled={notesTooShort}
        pending={requestChanges.isPending}
        error={problem?.message}
        onClose={() => setDialog(null)}
        onConfirm={onRequest}
      />
      <NotesDialog
        open={dialog === 'reject'}
        title={t('review.rejectTitle')}
        body={t('review.rejectBody')}
        label={t('review.reasonLabel')}
        hint={t('review.notesHint')}
        confirmLabel={t('review.reject')}
        danger
        notes={notes}
        onNotes={setNotes}
        disabled={notesTooShort}
        pending={reject.isPending}
        error={problem?.message}
        onClose={() => setDialog(null)}
        onConfirm={onReject}
      />
      {dialog === 'accept' && (
        <AcceptDialog
          open
          onClose={() => setDialog(null)}
          contribution={c}
          lookups={lookups.data}
          pending={accept.isPending}
          error={problem?.message ?? (lookups.isError ? t('review.actionError') : undefined)}
          fieldErrors={problem?.fields ?? {}}
          onConfirm={(input) =>
            accept.mutate(
              { id: c.id, input },
              {
                onSuccess: () => {
                  setDialog(null)
                  setAcceptedNote(true)
                  toast.show(t('review.accepted'))
                },
                onError: failed,
              },
            )
          }
        />
      )}
    </PageContainer>
  )
}

function NotesDialog(props: {
  open: boolean
  title: string
  body: string
  label: string
  hint: string
  confirmLabel: string
  danger?: boolean
  notes: string
  onNotes: (value: string) => void
  disabled: boolean
  pending: boolean
  error: string | undefined
  onClose: () => void
  onConfirm: () => void
}) {
  const { t } = useTranslation()
  return (
    <Modal
      open={props.open}
      onClose={props.onClose}
      title={props.title}
      description={props.body}
      closeLabel={t('common.close')}
      footer={
        <>
          <Button variant="outline" onClick={props.onClose} disabled={props.pending}>
            {t('common.cancel')}
          </Button>
          <Button variant={props.danger ? 'danger' : 'primary'} loading={props.pending} disabled={props.disabled} onClick={props.onConfirm}>
            {props.confirmLabel}
          </Button>
        </>
      }
    >
      <Textarea label={props.label} hint={props.hint} value={props.notes} maxLength={2000} onChange={(e) => props.onNotes(e.target.value)} />
      {props.error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {props.error}
        </p>
      )}
    </Modal>
  )
}
