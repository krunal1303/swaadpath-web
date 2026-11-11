import { ArrowLeft, Lock, Send } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { PageContainer } from '@/components/layout/PageContainer'
import { Button, ButtonLink, Card, EmptyState, ErrorState, Modal, Skeleton, useToast } from '@/components/ui'
import { formatShortDate } from '@/features/recipes/amounts'
import { useLocale } from '@/hooks/useLocale'
import { isApiError } from '@/services'
import type { ContributionDetail, ContributionTerms } from '@/types/domain'
import { isDisabledError, useContribution, useContributionTerms, useDeleteContribution, useSaveContribution, useSubmitContribution, useWithdrawContribution } from '../api'
import { ContentView, HistoryList, StatusBadge } from '../components/parts'
import { ContributionForm } from '../components/ContributionForm'
import { SubmitDialog } from '../components/SubmitDialog'
import { describeProblem } from '../errors'
import { emptyForm, firstErrorPath, fromContent, isEditable, toContent, validate, type FormErrors, type FormState } from '../form'
import { useTr, type Translate } from '../tr'

/** The message for a failed withdraw/delete: the specific reason when we have one, otherwise a generic retry. */
function actionMessage(error: unknown, tr: Translate, fallback: string): string {
  const problem = describeProblem(error, tr)
  return problem.message === tr('contribute.saveError') ? fallback : problem.message
}

function Unavailable() {
  const { t } = useTranslation()
  return (
    <PageContainer className="py-16">
      <EmptyState icon={<Lock />} title={t('contribute.unavailableTitle')} description={t('contribute.unavailableBody')} action={<ButtonLink to="/explore">{t('nav.explore')}</ButtonLink>} />
    </PageContainer>
  )
}

function Skeletons() {
  return (
    <PageContainer className="space-y-4 py-10" aria-busy="true">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-64 w-full rounded-card" />
    </PageContainer>
  )
}

/** `/contribute/new` and `/contribute/:id`. The server decides what can be edited; this page only reflects it. */
export default function ContributionFormPage() {
  const { t } = useTranslation()
  const { id } = useParams()
  const terms = useContributionTerms()
  const detail = useContribution(id, terms.data?.enabled === true)
  // Set by the editor right after a successful submission, so the confirmation survives the change of route.
  const justSubmitted = (useLocation().state as { justSubmitted?: boolean } | null)?.justSubmitted === true

  if (terms.isLoading) return <Skeletons />
  if (terms.isError || !terms.data) {
    return (
      <PageContainer className="py-16">
        <ErrorState onRetry={() => void terms.refetch()} />
      </PageContainer>
    )
  }
  // Switched off: no form, no submission entry point, and no request for the contribution.
  if (!terms.data.enabled) return <Unavailable />

  if (id !== undefined) {
    if (detail.isPending && !detail.isError) return <Skeletons />
    if (isDisabledError(detail.error)) return <Unavailable />
    if (detail.isError || !detail.data) {
      if (isApiError(detail.error) && detail.error.isNotFound) {
        return (
          <PageContainer className="py-16">
            <EmptyState title={t('contribute.notFoundTitle')} description={t('contribute.notFoundBody')} action={<ButtonLink to="/contribute/my">{t('contribute.back')}</ButtonLink>} />
          </PageContainer>
        )
      }
      return (
        <PageContainer className="py-16">
          <ErrorState description={t('contribute.loadError')} onRetry={() => void detail.refetch()} />
        </PageContainer>
      )
    }
    if (!isEditable(detail.data.status)) return <ReadOnly contribution={detail.data} justSubmitted={justSubmitted} />
    return <Editor key={detail.data.id} initial={detail.data} terms={terms.data} />
  }
  return <Editor key="new" initial={null} terms={terms.data} />
}

// ───────────────────────────── editing ─────────────────────────────

function Editor({ initial, terms }: { initial: ContributionDetail | null; terms: ContributionTerms }) {
  const { t } = useTranslation()
  const tr = useTr()
  const { locale } = useLocale()
  const navigate = useNavigate()
  const toast = useToast()
  const save = useSaveContribution()
  const submit = useSubmitContribution()
  const remove = useDeleteContribution()
  const withdraw = useWithdrawContribution()

  const [saved, setSaved] = useState<ContributionDetail | null>(initial)
  const [form, setForm] = useState<FormState>(() => (initial ? fromContent(initial.content, initial.language) : emptyForm(locale)))
  const [errors, setErrors] = useState<FormErrors>({})
  const [banner, setBanner] = useState<string | null>(null)
  const [conflict, setConflict] = useState(false)
  const [dialog, setDialog] = useState<'submit' | 'delete' | 'withdraw' | null>(null)
  const [dialogError, setDialogError] = useState<string | undefined>()
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial ? fromContent(initial.content, initial.language) : emptyForm(locale)))
  const dirty = JSON.stringify(form) !== baseline

  const showProblems = (next: FormErrors) => {
    setErrors(next)
    const first = firstErrorPath(next)
    if (first) queueMicrotask(() => document.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
  }

  /** Saves the draft; resolves with the saved contribution, or null after showing what went wrong. */
  async function persist(): Promise<ContributionDetail | null> {
    const problems = validate(form, 'save')
    if (Object.keys(problems).length > 0) {
      showProblems(problems)
      setBanner(t('contribute.fixErrors'))
      return null
    }
    try {
      const result = await save.mutateAsync({ ...(saved ? { id: saved.id, revision: saved.revision } : {}), input: { language: form.language, content: toContent(form) } })
      setSaved(result)
      setBaseline(JSON.stringify(form))
      setErrors({})
      setBanner(null)
      return result
    } catch (error) {
      const problem = describeProblem(error, tr)
      setConflict(problem.conflict)
      setBanner(problem.message)
      if (Object.keys(problem.fields).length > 0) setErrors(problem.fields)
      return null
    }
  }

  async function onSave() {
    const result = await persist()
    if (!result) return
    toast.show(t('contribute.saved'))
    if (!initial) void navigate(`/contribute/${result.id}`, { replace: true })
  }

  function onSubmitClick() {
    const problems = validate(form, 'submit')
    if (Object.keys(problems).length > 0) {
      showProblems(problems)
      setBanner(t('contribute.fixErrors'))
      return
    }
    setDialogError(undefined)
    setDialog('submit')
  }

  async function onConfirmSubmit(input: { creditName: string; termsVersion: number; confirmations: Parameters<typeof submit.mutateAsync>[0]['input']['confirmations'] }) {
    setDialogError(undefined)
    const current = dirty || !saved ? await persist() : saved
    if (!current) {
      setDialog(null)
      return
    }
    try {
      await submit.mutateAsync({ id: current.id, input: { revision: current.revision, ...input } })
      setDialog(null)
      toast.show(t('contribute.submit.done'))
      void navigate(`/contribute/${current.id}`, { replace: true, state: { justSubmitted: true } })
    } catch (error) {
      const problem = describeProblem(error, tr)
      if (problem.conflict) setConflict(true)
      // Missing pieces are fixed on the form, so close the dialog and point at them.
      if (isApiError(error) && error.isValidation && Object.keys(problem.fields).some((path) => path !== 'termsVersion' && path !== 'creditName' && path !== 'confirmations')) {
        setDialog(null)
        showProblems(Object.fromEntries(Object.entries(problem.fields).filter(([path]) => path !== 'termsVersion')))
        setBanner(t('contribute.submit.missing'))
        return
      }
      setDialogError(problem.message)
    }
  }

  async function onConfirmDelete() {
    if (!saved) return
    try {
      await remove.mutateAsync(saved.id)
      toast.show(t('contribute.deleted'))
      void navigate('/contribute/my', { replace: true })
    } catch (error) {
      setDialogError(actionMessage(error, tr, t('contribute.actionError')))
    }
  }

  async function onConfirmWithdraw() {
    if (!saved) return
    try {
      await withdraw.mutateAsync(saved.id)
      toast.show(t('contribute.withdrawn'))
      void navigate('/contribute/my', { replace: true })
    } catch (error) {
      setDialogError(actionMessage(error, tr, t('contribute.actionError')))
    }
  }

  const status = saved?.status ?? 'DRAFT'
  const history = (saved?.history ?? []).map((event, index) => ({ key: `${event.event}-${index}`, label: tr(`contribute.event.${event.event}`), at: event.at, notes: event.notes }))

  return (
    <PageContainer className="pb-32 md:pb-20">
      <Link to="/contribute/my" className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft className="size-4" />
        {t('contribute.back')}
      </Link>
      <header className="flex flex-wrap items-center gap-3 pt-3 pb-5">
        <h1 className="text-[1.75rem] leading-tight font-extrabold md:text-[2.25rem]">{saved ? t('contribute.editTitle') : t('contribute.newTitle')}</h1>
        <StatusBadge status={status} />
      </header>

      <div className="max-w-3xl space-y-5">
        <div role="note" className="rounded-tile border border-warning/40 bg-warning-soft px-4 py-3 text-sm font-medium text-warning">
          {t('contribute.draftTerms')}
        </div>

        {saved?.status === 'CHANGES_REQUESTED' && (
          <Card className="border-warning/50 bg-warning-soft/40">
            <h2 className="text-base font-bold">{t('contribute.feedbackFromEditors')}</h2>
            <p className="mt-1.5 text-[0.9375rem] leading-relaxed whitespace-pre-line">{saved.reviewNotes}</p>
            <p className="mt-2 text-sm text-muted">{t('contribute.statusHint.CHANGES_REQUESTED')}</p>
          </Card>
        )}
        {history.length > 0 && (
          <Card>
            <h2 className="mb-3 text-base font-bold">{t('contribute.history')}</h2>
            <HistoryList events={history} />
          </Card>
        )}

        {banner && (
          <div role="alert" className="rounded-tile border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-danger">
            {banner}{' '}
            {conflict && (
              <button type="button" className="font-semibold underline" onClick={() => window.location.reload()}>
                {t('contribute.reload')}
              </button>
            )}
          </div>
        )}

        <ContributionForm form={form} errors={errors} onChange={setForm} disabled={save.isPending || submit.isPending} />

        <div className="fixed inset-x-0 bottom-0 z-20 flex flex-wrap items-center gap-3 border-t border-line bg-surface/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:static md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
          <Button variant="outline" loading={save.isPending} onClick={() => void onSave()}>
            {save.isPending ? t('contribute.saving') : t('contribute.saveDraft')}
          </Button>
          <Button leadingIcon={<Send className="size-4" />} disabled={save.isPending || submit.isPending} onClick={onSubmitClick}>
            {t('contribute.submitForReview')}
          </Button>
          {saved?.status === 'DRAFT' && (
            <Button variant="ghost" onClick={() => { setDialogError(undefined); setDialog('delete') }}>
              {t('contribute.deleteDraft')}
            </Button>
          )}
          {saved?.status === 'CHANGES_REQUESTED' && (
            <Button variant="ghost" onClick={() => { setDialogError(undefined); setDialog('withdraw') }}>
              {t('contribute.withdraw')}
            </Button>
          )}
          {dirty && <span className="text-sm text-muted">{t('contribute.unsaved')}</span>}
        </div>
      </div>

      <SubmitDialog open={dialog === 'submit'} onClose={() => setDialog(null)} terms={terms} initialCreditName={saved?.creditName ?? ''} pending={save.isPending || submit.isPending} error={dialogError} onConfirm={(input) => void onConfirmSubmit(input)} />
      <Confirm open={dialog === 'delete'} title={t('contribute.deleteTitle')} body={t('contribute.deleteBody')} confirmLabel={t('contribute.deleteDraft')} pending={remove.isPending} error={dialogError} onClose={() => setDialog(null)} onConfirm={() => void onConfirmDelete()} />
      <Confirm open={dialog === 'withdraw'} title={t('contribute.withdrawTitle')} body={t('contribute.withdrawBody')} confirmLabel={t('contribute.withdraw')} pending={withdraw.isPending} error={dialogError} onClose={() => setDialog(null)} onConfirm={() => void onConfirmWithdraw()} />
      <span className="sr-only" aria-live="polite">
        {saved ? formatShortDate(saved.updatedAt, locale) : ''}
      </span>
    </PageContainer>
  )
}

function Confirm({ open, title, body, confirmLabel, pending, error, onClose, onConfirm }: { open: boolean; title: string; body: string; confirmLabel: string; pending: boolean; error: string | undefined; onClose: () => void; onConfirm: () => void }) {
  const { t } = useTranslation()
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      closeLabel={t('common.close')}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" loading={pending} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-[0.9375rem] leading-relaxed">{body}</p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
    </Modal>
  )
}

// ───────────────────────────── read-only ─────────────────────────────

function ReadOnly({ contribution, justSubmitted }: { contribution: ContributionDetail; justSubmitted: boolean }) {
  const { t } = useTranslation()
  const tr = useTr()
  const toast = useToast()
  const withdraw = useWithdrawContribution()
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | undefined>()
  const history = contribution.history.map((event, index) => ({ key: `${event.event}-${index}`, label: tr(`contribute.event.${event.event}`), at: event.at, notes: event.notes }))
  const canWithdraw = contribution.status === 'SUBMITTED'

  async function onWithdraw() {
    try {
      await withdraw.mutateAsync(contribution.id)
      setConfirming(false)
      toast.show(t('contribute.withdrawn'))
    } catch (problem) {
      setError(actionMessage(problem, tr, t('contribute.actionError')))
    }
  }

  return (
    <PageContainer className="pb-12 md:pb-20">
      <Link to="/contribute/my" className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft className="size-4" />
        {t('contribute.back')}
      </Link>
      <header className="flex flex-wrap items-center gap-3 pt-3 pb-5">
        <h1 className="text-[1.75rem] leading-tight font-extrabold md:text-[2.25rem]">{contribution.title}</h1>
        <StatusBadge status={contribution.status} />
      </header>

      <div className="max-w-3xl space-y-5">
        {justSubmitted && contribution.status === 'SUBMITTED' && (
          <Card role="status" className="border-success/40 bg-success-soft/50">
            <h2 className="text-base font-bold">{t('contribute.submit.doneTitle')}</h2>
            <p className="mt-1 text-[0.9375rem]">{t('contribute.submit.doneBody')}</p>
            <ButtonLink to="/contribute/my" size="sm" variant="outline" className="mt-3">
              {t('contribute.mine')}
            </ButtonLink>
          </Card>
        )}

        <Card>
          <p className="text-[0.9375rem] leading-relaxed">{tr(`contribute.statusHint.${contribution.status}`)}</p>
          {contribution.recipe && <p className="mt-2 text-sm font-medium">{tr(`contribute.recipeState.${contribution.recipe.state}`)}</p>}
          {contribution.recipe?.state === 'PUBLISHED' && (
            <ButtonLink to={`/recipes/${contribution.recipe.slug}`} size="sm" className="mt-3">
              {t('contribute.viewRecipe')}
            </ButtonLink>
          )}
          {contribution.reviewNotes && (
            <div className="mt-3 rounded-tile bg-sand px-3 py-2.5">
              <p className="text-sm font-semibold">{t('contribute.feedbackFromEditors')}</p>
              <p className="mt-1 text-[0.9375rem] leading-relaxed whitespace-pre-line">{contribution.reviewNotes}</p>
            </div>
          )}
          {canWithdraw && (
            <Button variant="outline" size="sm" className="mt-4" onClick={() => { setError(undefined); setConfirming(true) }}>
              {t('contribute.withdraw')}
            </Button>
          )}
        </Card>

        {history.length > 0 && (
          <Card>
            <h2 className="mb-3 text-base font-bold">{t('contribute.history')}</h2>
            <HistoryList events={history} />
          </Card>
        )}

        <Card>
          <ContentView content={contribution.content} />
        </Card>
      </div>

      <Confirm open={confirming} title={t('contribute.withdrawTitle')} body={t('contribute.withdrawBody')} confirmLabel={t('contribute.withdraw')} pending={withdraw.isPending} error={error} onClose={() => setConfirming(false)} onConfirm={() => void onWithdraw()} />
    </PageContainer>
  )
}
