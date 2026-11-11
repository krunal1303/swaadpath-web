import { Archive, ArchiveRestore, Check, Send, Star, Trash2, Undo2, Upload, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Badge, Button, Card, Modal, Textarea, useToast } from '@/components/ui'
import type { AdminRecipeDetail, ReviewChecklist } from '@/types/domain'
import { useDeleteRecipe, useRecipeAction } from './api'
import { ConfirmDialog, ErrorNote } from './components'
import { formatDateTime } from './helpers'
import { LICENSE_LABEL, SOURCE_TYPES } from './recipeForm'

const CHECKLIST: { key: keyof ReviewChecklist; label: string; hint?: string }[] = [
  { key: 'sourceReviewed', label: 'Source reviewed', hint: 'The source, licence and attribution are fine. Needed for “Source reviewed”.' },
  { key: 'licenceAllowsReuse', label: 'Licence allows reuse' },
  { key: 'attributionComplete', label: 'Attribution complete' },
  { key: 'quantitiesChecked', label: 'Quantities checked' },
  { key: 'scalingModesChecked', label: 'Scaling modes checked' },
  { key: 'hindiReviewed', label: 'Hindi reviewed' },
  { key: 'cookingMeaningUnchanged', label: 'Cooking meaning unchanged', hint: 'Only wording changed since the last published version. Needed to keep a Kitchen Tested badge.' },
]

type DialogName = 'verify' | 'return' | 'publish' | 'discard' | 'archive' | 'delete' | null

/** The workflow panel and the facts about a recipe. The buttons follow `can` from the API, which checks the role again on every call. */
export function RecipeOverview({ detail }: { detail: AdminRecipeDetail }) {
  const { recipe, draft, published, can } = detail
  const toast = useToast()
  const navigate = useNavigate()
  const act = useRecipeAction()
  const remove = useDeleteRecipe()
  const [dialog, setDialog] = useState<DialogName>(null)
  const [notes, setNotes] = useState('')
  const [checklist, setChecklist] = useState<ReviewChecklist>({})

  const close = () => {
    setDialog(null)
    act.reset()
    remove.reset()
  }
  const run = (action: Parameters<typeof act.mutate>[0], done: string) =>
    act.mutate(action, {
      onSuccess: () => {
        close()
        toast.show(done)
      },
    })
  const sourceLabel = SOURCE_TYPES.find((s) => s.value === recipe.source.type)?.label ?? 'Not set'

  return (
    <div className="space-y-5">
      {draft?.state === 'REJECTED' && draft.reviewNotes && (
        <Card role="status" className="border-danger/40 bg-danger-soft/50">
          <h2 className="text-base font-bold">Returned with notes</h2>
          <p className="mt-1 text-[0.9375rem] whitespace-pre-line">{draft.reviewNotes}</p>
          <p className="mt-1 text-xs text-muted">
            {draft.reviewedBy ? `${draft.reviewedBy} · ` : ''}
            {formatDateTime(draft.reviewedAt)}
          </p>
        </Card>
      )}

      <Card>
        <h2 className="mb-3 text-base font-bold">Workflow</h2>
        <ol className="mb-4 flex flex-wrap gap-2 text-xs font-semibold" aria-label="Pipeline">
          {['Draft', 'In review', 'Verified', 'Published'].map((stage, index) => {
            const at = draft ? { DRAFT: 0, REJECTED: 0, IN_REVIEW: 1, VERIFIED: 2 }[draft.state as 'DRAFT'] ?? 0 : recipe.status === 'PUBLISHED' ? 3 : -1
            return (
              <li key={stage} className={`rounded-full px-3 py-1 ${index === at ? 'bg-primary text-white' : index < at ? 'bg-success-soft text-success' : 'bg-sand text-muted'}`}>
                {stage}
              </li>
            )
          })}
        </ol>
        <p className="mb-4 text-sm text-muted">Editors prepare and submit. Only administrators verify and publish, and a published version replaces the live one in a single step.</p>
        <div className="flex flex-wrap gap-2">
          {can.submit && draft && (
            <Button leadingIcon={<Send className="size-4" />} loading={act.isPending && act.variables?.type === 'submit'} onClick={() => run({ type: 'submit', id: recipe.id, revision: draft.revision }, 'Submitted for review')}>
              Submit for review
            </Button>
          )}
          {can.verify && (
            <Button leadingIcon={<Check className="size-4" />} onClick={() => setDialog('verify')}>
              Verify
            </Button>
          )}
          {can.reject && (
            <Button variant="outline" leadingIcon={<Undo2 className="size-4" />} onClick={() => { setNotes(''); setDialog('return') }}>
              Return with notes
            </Button>
          )}
          {can.publish && (
            <Button leadingIcon={<Upload className="size-4" />} onClick={() => setDialog('publish')}>
              Publish
            </Button>
          )}
          {can.discardDraft && (
            <Button variant="ghost" leadingIcon={<X className="size-4" />} onClick={() => setDialog('discard')}>
              Discard draft
            </Button>
          )}
          {can.archive && (
            <Button variant="outline" leadingIcon={<Archive className="size-4" />} onClick={() => setDialog('archive')}>
              Archive
            </Button>
          )}
          {can.unarchive && (
            <Button variant="outline" leadingIcon={<ArchiveRestore className="size-4" />} loading={act.isPending && act.variables?.type === 'unarchive'} onClick={() => run({ type: 'unarchive', id: recipe.id }, 'Recipe restored')}>
              Restore
            </Button>
          )}
          {can.feature && recipe.status === 'PUBLISHED' && (
            <Button variant="outline" leadingIcon={<Star className="size-4" />} loading={act.isPending && act.variables?.type === 'feature'} onClick={() => run({ type: 'feature', id: recipe.id, isFeatured: !recipe.isFeatured }, recipe.isFeatured ? 'No longer featured' : 'Featured')}>
              {recipe.isFeatured ? 'Remove from featured' : 'Feature'}
            </Button>
          )}
          {can.delete && (
            <Button variant="danger" leadingIcon={<Trash2 className="size-4" />} onClick={() => setDialog('delete')}>
              Delete
            </Button>
          )}
        </div>
        {!can.submit && !can.verify && !can.publish && !can.archive && !can.unarchive && !can.discardDraft && !can.delete && !can.reject && <p className="text-sm text-muted">There is nothing to do on this recipe with your role right now.</p>}
        {act.isError && dialog === null && (
          <div className="mt-3">
            <ErrorNote error={act.error} />
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-base font-bold">Versions</h2>
          <dl className="space-y-2 text-sm">
            <Row label="Live version" value={published ? `Version ${published.version}, published ${formatDateTime(published.publishedAt)}${published.publishedBy ? ` by ${published.publishedBy}` : ''}` : 'None yet'} />
            <Row label="Open draft" value={draft ? `Version ${draft.version} (${draft.state.toLowerCase().replace('_', ' ')}), revision ${draft.revision}, updated ${formatDateTime(draft.updatedAt)}${draft.updatedBy ? ` by ${draft.updatedBy}` : ''}` : 'None'} />
            {draft?.submittedBy && <Row label="Submitted by" value={`${draft.submittedBy}, ${formatDateTime(draft.submittedAt)}`} />}
            {draft?.reviewedBy && <Row label="Reviewed by" value={`${draft.reviewedBy}, ${formatDateTime(draft.reviewedAt)}`} />}
            {recipe.verifiedBy && <Row label="Live version verified by" value={`${recipe.verifiedBy}, ${formatDateTime(recipe.verifiedAt)}`} />}
            <Row label="Created by" value={`${recipe.createdBy}, ${formatDateTime(recipe.createdAt)}`} />
          </dl>
        </Card>

        <Card>
          <h2 className="mb-3 text-base font-bold">Source and attribution</h2>
          <dl className="space-y-2 text-sm">
            <Row label="Source type" value={sourceLabel} />
            <Row label="Licence" value={recipe.source.license ? LICENSE_LABEL[recipe.source.license] : 'Not set'} />
            <Row label="Source" value={recipe.source.name ?? '—'} />
            <Row label="Public credit" value={recipe.source.originalAuthor ?? (recipe.source.type === 'ORIGINAL' ? 'SwaadPath Kitchen' : '—')} />
            {recipe.source.attributionText && <Row label="Attribution text" value={recipe.source.attributionText} />}
            {recipe.source.licenseNotes && <Row label="Licence notes (internal)" value={recipe.source.licenseNotes} />}
            <Row label="AI-assisted" value={recipe.aiAssisted ? 'Yes (permanent)' : 'No'} />
            {recipe.attributionLocked && <Row label="Editing" value="Source and credit are locked; changes need an administrator and a reason." />}
          </dl>
          {recipe.contributor && (
            <div className="mt-4 rounded-tile bg-sand px-3 py-2.5 text-sm">
              <Badge tone="primary">Community recipe</Badge>
              <p className="mt-1.5">
                Contributed by account <strong>{recipe.contributor.name}</strong> (staff view; the public sees only the credit name).
              </p>
              {recipe.contributionId && (
                <Link to={`/admin/contributions/${recipe.contributionId}`} className="mt-1 inline-block font-semibold text-primary hover:text-primary-dark">
                  Open the contribution
                </Link>
              )}
            </div>
          )}
        </Card>
      </div>

      {draft?.reviewChecklist && Object.values(draft.reviewChecklist).some(Boolean) && (
        <Card>
          <h2 className="mb-2 text-base font-bold">Review checklist</h2>
          <ul className="flex flex-wrap gap-2 text-sm">
            {CHECKLIST.filter((item) => draft.reviewChecklist?.[item.key]).map((item) => (
              <li key={item.key}>
                <Badge tone="success">{item.label}</Badge>
              </li>
            ))}
          </ul>
          {draft.reviewNotes && draft.state !== 'REJECTED' && <p className="mt-3 text-sm whitespace-pre-line">{draft.reviewNotes}</p>}
        </Card>
      )}

      {/* verify */}
      <Modal
        open={dialog === 'verify'}
        onClose={close}
        title="Verify this draft"
        description="Confirm what you checked. Verified drafts can then be published."
        footer={
          <>
            <Button variant="outline" onClick={close} disabled={act.isPending}>
              Cancel
            </Button>
            <Button loading={act.isPending} onClick={() => draft && run({ type: 'verify', id: recipe.id, revision: draft.revision, ...(notes.trim() ? { notes: notes.trim() } : {}), checklist }, 'Draft verified')}>
              Verify draft
            </Button>
          </>
        }
      >
        <fieldset className="space-y-2.5">
          <legend className="sr-only">Review checklist</legend>
          {CHECKLIST.map((item) => (
            <label key={item.key} className="flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-0.5 size-4 accent-[var(--color-primary)]" checked={checklist[item.key] === true} onChange={(e) => setChecklist({ ...checklist, [item.key]: e.target.checked })} />
              <span>
                {item.label}
                {item.hint && <span className="block text-xs text-muted">{item.hint}</span>}
              </span>
            </label>
          ))}
        </fieldset>
        <div className="mt-4">
          <Textarea label="Notes (optional)" value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <div className="mt-3">
          <ErrorNote error={act.error} />
        </div>
      </Modal>

      {/* return with notes */}
      <ConfirmDialog
        open={dialog === 'return'}
        title="Return this draft with notes"
        body="The editor sees your notes and can edit the draft again. The live version is not affected."
        confirmLabel="Return draft"
        danger
        withReason={{ label: 'Notes for the editor' }}
        pending={act.isPending}
        error={act.error}
        onClose={close}
        onConfirm={(reason) => draft && run({ type: 'reject', id: recipe.id, revision: draft.revision, notes: reason }, 'Draft returned')}
      />

      <ConfirmDialog
        open={dialog === 'publish'}
        title={published ? 'Publish this version?' : 'Publish this recipe?'}
        body={published ? 'The new version becomes the live recipe at once and the current live version is kept in the history.' : 'The recipe becomes visible to everyone.'}
        confirmLabel="Publish"
        pending={act.isPending}
        error={act.error}
        onClose={close}
        onConfirm={() => run({ type: 'publish', id: recipe.id }, 'Recipe published')}
      />
      <ConfirmDialog
        open={dialog === 'discard'}
        title="Discard this draft?"
        body="The draft is abandoned. The live version stays as it is."
        confirmLabel="Discard draft"
        danger
        pending={act.isPending}
        error={act.error}
        onClose={close}
        onConfirm={() => run({ type: 'discard', id: recipe.id }, 'Draft discarded')}
      />
      <ConfirmDialog
        open={dialog === 'archive'}
        title="Archive this recipe?"
        body="It disappears from SwaadPath straight away (favourites and progress are kept). You can restore it later."
        confirmLabel="Archive"
        danger
        pending={act.isPending}
        error={act.error}
        onClose={close}
        onConfirm={() => run({ type: 'archive', id: recipe.id }, 'Recipe archived')}
      />
      <ConfirmDialog
        open={dialog === 'delete'}
        title="Delete this recipe?"
        body="This recipe has never been published. It and all of its drafts will be deleted for good. This cannot be undone."
        confirmLabel="Delete for good"
        danger
        pending={remove.isPending}
        error={remove.error}
        onClose={close}
        onConfirm={() =>
          remove.mutate(recipe.id, {
            onSuccess: () => {
              toast.show('Recipe deleted')
              void navigate('/admin/recipes', { replace: true })
            },
          })
        }
      />
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium break-words">{value}</dd>
    </div>
  )
}
