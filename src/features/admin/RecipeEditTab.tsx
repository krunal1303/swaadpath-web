import { Save } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, useToast } from '@/components/ui'
import { useSession } from '@/features/auth/api'
import type { AdminCategory, AdminRecipeDetail } from '@/types/domain'
import { useAdminIngredients, useCreateRecipe, useSaveRecipe } from './api'
import { ConfirmDialog, ErrorNote } from './components'
import { problemOf } from './helpers'
import { RecipeFormFields } from './RecipeFormFields'
import { blankForm, compact, problemMap, problemsOf, toContent, toForm, type RecipeForm } from './recipeForm'

/** Key-order independent comparison of the source block. */
const stable = (value: unknown): string => JSON.stringify(value, (_key, v: unknown) => (v !== null && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b))) : v))

interface Props {
  /** `null` while creating a new recipe. */
  detail: AdminRecipeDetail | null
  categories: AdminCategory[]
  hidden?: boolean
}

/**
 * Create or edit a recipe. Saving always writes the DRAFT (a new draft is branched from the live version if there is
 * none): the live recipe is never overwritten. The draft is checked locally with the API's own rules and again by the
 * API; problems are shown beside the fields.
 */
export function RecipeEditTab({ detail, categories, hidden = false }: Props) {
  const { user } = useSession()
  const navigate = useNavigate()
  const toast = useToast()
  const create = useCreateRecipe()
  const save = useSaveRecipe()
  const isAdmin = user?.role === 'ADMIN'
  const base = detail?.draft?.content ?? detail?.published?.content ?? null

  // Names for the ingredients already in the recipe, so the pickers show them.
  const ids = useMemo(() => [...new Set(base?.ingredients.map((line) => line.ingredientId) ?? [])], [base])
  const names = useAdminIngredients({ ids, pageSize: 100 }, ids.length > 0)
  const nameMap = useMemo(() => Object.fromEntries((names.data?.items ?? []).map((i) => [i.id, i.translations.en?.name ?? i.slug])), [names.data])
  const loadedNames = ids.length === 0 || names.data !== undefined

  const [form, setForm] = useState<RecipeForm>(() => (base ? toForm(base, {}) : blankForm()))
  const [filled, setFilled] = useState(false)
  // Once the ingredient names arrive, show them without disturbing anything the person has typed.
  if (loadedNames && !filled && base) {
    setFilled(true)
    setForm((current) => ({ ...current, ingredients: current.ingredients.map((row) => (row.ingredientName === '' && nameMap[row.ingredientId] ? { ...row, ingredientName: nameMap[row.ingredientId] as string } : row)) }))
  }

  const [errors, setErrors] = useState<Record<string, string>>({})
  const [banner, setBanner] = useState<unknown>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [reasonFor, setReasonFor] = useState(false)
  const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify(form))
  const dirty = JSON.stringify(form) !== savedSnapshot

  const inReview = detail?.draft?.state === 'IN_REVIEW'
  const locked = detail?.recipe.attributionLocked ?? false
  const pending = create.isPending || save.isPending

  async function doSave(reason?: string) {
    const cleaned = compact(form)
    setForm(cleaned)
    const problems = problemsOf(cleaned)
    if (problems.length > 0) {
      setErrors(problemMap(problems))
      setBanner(null)
      setMessage(`${problems.length} thing${problems.length === 1 ? '' : 's'} to fix before this can be saved.`)
      return
    }
    setErrors({})
    setMessage(null)
    setBanner(null)
    const content = toContent(cleaned)
    try {
      if (detail === null) {
        const created = await create.mutateAsync(content)
        toast.show('Draft created')
        void navigate(`/admin/recipes/${created.recipe.id}`, { replace: true })
        return
      }
      if (locked && isAdmin && base && stable(base.source) !== stable(content.source) && reason === undefined) {
        setReasonFor(true)
        return
      }
      const saved = await save.mutateAsync({ id: detail.recipe.id, content, ...(detail.draft ? { revision: detail.draft.revision } : {}), ...(reason === undefined ? {} : { attributionChangeReason: reason }) })
      setReasonFor(false)
      setSavedSnapshot(JSON.stringify(cleaned))
      setForm(toForm(saved.draft?.content ?? content, Object.fromEntries(cleaned.ingredients.map((r) => [r.ingredientId, r.ingredientName]))))
      toast.show('Draft saved')
    } catch (error) {
      const problem = problemOf(error)
      setReasonFor(false)
      setBanner(error)
      if (problem.fields.length > 0) setErrors(problemMap(problem.fields))
    }
  }

  return (
    <div hidden={hidden} className="space-y-5">
      {detail === null && <p className="text-sm text-muted">Start with the basics and the English text. Hindi is optional. The recipe is saved as a draft; it is not public until an administrator verifies and publishes it.</p>}
      {detail?.published && !detail.draft && <p className="rounded-tile bg-sand px-3 py-2 text-sm">You are editing the live recipe. Saving creates a new draft version; the live version stays public until a new one is published.</p>}
      {inReview && <p className="rounded-tile bg-info-soft px-3 py-2 text-sm text-info">This draft is in review and cannot be edited. {detail?.can.discardDraft ? 'Discard it or wait for the reviewer.' : 'Wait for the reviewer.'}</p>}

      <RecipeFormFields
        form={form}
        errors={errors}
        onChange={setForm}
        categories={categories}
        disabled={pending || inReview}
        slugLocked={detail !== null}
        sourceLocked={locked}
        sourceReadOnly={locked && !isAdmin}
        isNew={detail === null}
      />

      {message && (
        <p role="alert" className="rounded-tile border border-danger/40 bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
          {message}
        </p>
      )}
      <ErrorNote error={banner} />

      <div className="sticky bottom-0 z-20 -mx-4 flex flex-wrap items-center gap-3 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 md:-mx-8 md:px-8">
        <Button leadingIcon={<Save className="size-4" />} loading={pending} disabled={inReview || (detail !== null && !dirty && detail.draft !== null)} onClick={() => void doSave()}>
          {detail === null ? 'Create draft' : 'Save draft'}
        </Button>
        {dirty && <span className="text-sm text-muted">You have unsaved changes.</span>}
      </div>

      <ConfirmDialog
        open={reasonFor}
        title="Change the source or credit?"
        body="This recipe’s source and credit are locked. As an administrator you can change them, but the reason is recorded in the audit history."
        confirmLabel="Save with this reason"
        withReason={{ label: 'Reason for the change' }}
        pending={save.isPending}
        error={banner}
        onClose={() => setReasonFor(false)}
        onConfirm={(reason) => void doSave(reason)}
      />
    </div>
  )
}
