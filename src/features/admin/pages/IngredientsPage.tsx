import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Badge, Button, Card, EmptyState, ErrorState, IconButton, Input, Modal, Select, Skeleton, Table, TBody, TD, TH, THead, TR, useToast } from '@/components/ui'
import { useSession } from '@/features/auth/api'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import type { AdminIngredient, Allergen, IngredientCategory, ScalingMode, Unit } from '@/types/domain'
import { useAdminIngredients, useIngredientMutations } from '../api'
import { AdminPage, ConfirmDialog, ErrorNote, Pager } from '../components'
import { SCALING_LABEL, UNITS, UNIT_LABEL, slugify } from '../recipeForm'

const CATEGORIES: IngredientCategory[] = ['VEGETABLE', 'FRUIT', 'SPICE', 'HERB', 'DAIRY', 'GRAIN', 'PULSE', 'PROTEIN', 'OIL', 'OTHER']
const ALLERGENS: Allergen[] = ['GLUTEN', 'MILK', 'EGGS', 'FISH', 'CRUSTACEANS', 'PEANUTS', 'TREE_NUTS', 'SOY', 'SESAME', 'MUSTARD', 'SULPHITES']
const SCALING: ScalingMode[] = ['LINEAR', 'ADJUST_TO_TASTE', 'FIXED']
const label = (value: string) => value.charAt(0) + value.slice(1).toLowerCase().replace('_', ' ')

interface FormState {
  slug: string
  nameEn: string
  nameHi: string
  defaultUnit: Unit
  defaultScalingMode: ScalingMode
  category: IngredientCategory
  allergens: Allergen[]
  isActive: boolean
}
const blank = (): FormState => ({ slug: '', nameEn: '', nameHi: '', defaultUnit: 'G', defaultScalingMode: 'LINEAR', category: 'OTHER', allergens: [], isActive: true })
const fromIngredient = (i: AdminIngredient): FormState => ({ slug: i.slug, nameEn: i.translations.en?.name ?? '', nameHi: i.translations.hi?.name ?? '', defaultUnit: i.defaultUnit, defaultScalingMode: i.defaultScalingMode, category: i.category, allergens: i.allergens, isActive: i.isActive })

export default function IngredientsPage() {
  const { user } = useSession()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('q') ?? '')
  const q = useDebouncedValue(search.trim(), 300)
  const category = (CATEGORIES.find((c) => c === params.get('category')) ?? '') as IngredientCategory | ''
  const active = params.get('active') ?? ''
  const missing = params.get('missing') === 'hi'
  const page = Math.max(1, Number(params.get('page')) || 1)
  const list = useAdminIngredients({ ...(q ? { q } : {}), ...(category ? { category } : {}), ...(active ? { active: active === 'true' } : {}), ...(missing ? { missing: 'hi' as const } : {}), page, pageSize: 25 })
  const { create, update, remove } = useIngredientMutations()
  const [editing, setEditing] = useState<AdminIngredient | 'new' | null>(null)
  const [deleting, setDeleting] = useState<AdminIngredient | null>(null)
  const [form, setForm] = useState<FormState>(blank())
  const isAdmin = user?.role === 'ADMIN'
  const pending = create.isPending || update.isPending

  const set = (next: Record<string, string>) => {
    const search = new URLSearchParams(params)
    for (const [key, value] of Object.entries(next)) if (value === '') search.delete(key)
    else search.set(key, value)
    if (!('page' in next)) search.delete('page')
    setParams(search, { replace: true })
  }
  const open = (target: AdminIngredient | 'new') => {
    create.reset()
    update.reset()
    setForm(target === 'new' ? blank() : fromIngredient(target))
    setEditing(target)
  }
  function submit() {
    const translations = { en: { name: form.nameEn }, ...(form.nameHi.trim() ? { hi: { name: form.nameHi } } : {}) }
    const onSuccess = () => {
      toast.show(editing === 'new' ? 'Ingredient created' : 'Ingredient saved')
      setEditing(null)
    }
    if (editing === 'new') create.mutate({ slug: form.slug.trim(), defaultUnit: form.defaultUnit, defaultScalingMode: form.defaultScalingMode, category: form.category, allergens: form.allergens, isActive: form.isActive, translations }, { onSuccess })
    else if (editing) update.mutate({ id: editing.id, patch: { slug: form.slug.trim(), defaultUnit: form.defaultUnit, defaultScalingMode: form.defaultScalingMode, category: form.category, allergens: form.allergens, isActive: form.isActive, translations: { en: translations.en, hi: 'hi' in translations ? translations.hi : null } } }, { onSuccess })
  }

  let body
  if (list.isLoading) body = <Skeleton className="h-48 rounded-card" />
  else if (list.isError || !list.data) body = <ErrorState onRetry={() => void list.refetch()} />
  else if (list.data.items.length === 0) body = <EmptyState title="No ingredients match" description="Try a different search, or add the ingredient." action={<Button onClick={() => open('new')}>New ingredient</Button>} />
  else {
    body = (
      <>
        <Card padded={false}>
          <Table>
            <THead>
              <tr>
                <TH>Ingredient</TH>
                <TH>Category</TH>
                <TH>Default unit</TH>
                <TH>Status</TH>
                <TH>Used in</TH>
                <TH>
                  <span className="sr-only">Actions</span>
                </TH>
              </tr>
            </THead>
            <TBody>
              {list.data.items.map((i) => (
                <TR key={i.id}>
                  <TD>
                    <span className="font-semibold text-ink">{i.translations.en?.name ?? i.slug}</span>
                    <p className="text-xs text-muted">
                      {i.slug} · {i.translations.hi ? i.translations.hi.name : 'no Hindi name'}
                    </p>
                  </TD>
                  <TD>{label(i.category)}</TD>
                  <TD>{UNIT_LABEL[i.defaultUnit]}</TD>
                  <TD>
                    <Badge tone={i.isActive ? 'success' : 'neutral'}>{i.isActive ? 'Active' : 'Inactive'}</Badge>
                  </TD>
                  <TD>{i.usedByRecipes} recipes</TD>
                  <TD>
                    <div className="flex justify-end gap-1">
                      <IconButton label={`Edit ${i.translations.en?.name ?? i.slug}`} icon={<Pencil />} onClick={() => open(i)} />
                      {isAdmin && <IconButton label={`Delete ${i.translations.en?.name ?? i.slug}`} icon={<Trash2 />} onClick={() => { remove.reset(); setDeleting(i) }} />}
                    </div>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
        <Pager page={page} totalPages={list.data.totalPages} onPage={(next) => set({ page: String(next) })} label="Ingredient pages" />
      </>
    )
  }

  return (
    <AdminPage
      title="Ingredients"
      subtitle={list.data ? `${list.data.total} ingredient${list.data.total === 1 ? '' : 's'}` : undefined}
      actions={
        <Button leadingIcon={<Plus className="size-4" />} onClick={() => open('new')}>
          New ingredient
        </Button>
      }
    >
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input label="Search" value={search} placeholder="Name or slug" onChange={(e) => { setSearch(e.target.value); set({ q: e.target.value.trim() }) }} />
        <Select label="Category" value={category} onChange={(e) => set({ category: e.target.value })}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {label(c)}
            </option>
          ))}
        </Select>
        <Select label="Status" value={active} onChange={(e) => set({ active: e.target.value })}>
          <option value="">Active and inactive</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </Select>
        <label className="flex items-end gap-2 pb-3 text-sm">
          <input type="checkbox" className="size-4 accent-[var(--color-primary)]" checked={missing} onChange={(e) => set({ missing: e.target.checked ? 'hi' : '' })} />
          Missing a Hindi name
        </label>
      </div>
      {body}

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'New ingredient' : 'Edit ingredient'}
        footer={
          <>
            <Button variant="outline" onClick={() => setEditing(null)} disabled={pending}>
              Cancel
            </Button>
            <Button loading={pending} disabled={form.slug.trim() === '' || form.nameEn.trim() === ''} onClick={submit}>
              Save ingredient
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="English name" value={form.nameEn} maxLength={80} hint="Names are compared ignoring case and spacing, so duplicates can’t be created." onChange={(e) => setForm({ ...form, nameEn: e.target.value, ...(editing === 'new' && form.slug === slugify(form.nameEn) ? { slug: slugify(e.target.value) } : {}) })} />
          <Input label="Hindi name" value={form.nameHi} maxLength={80} hint="Optional. Clear it to remove the Hindi name." onChange={(e) => setForm({ ...form, nameHi: e.target.value })} />
          <Input label="Slug" value={form.slug} maxLength={80} onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase() })} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Select label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as IngredientCategory })}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {label(c)}
                </option>
              ))}
            </Select>
            <Select label="Default unit" value={form.defaultUnit} onChange={(e) => setForm({ ...form, defaultUnit: e.target.value as Unit })}>
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {UNIT_LABEL[u]}
                </option>
              ))}
            </Select>
            <Select label="Default scaling" value={form.defaultScalingMode} onChange={(e) => setForm({ ...form, defaultScalingMode: e.target.value as ScalingMode })}>
              {SCALING.map((m) => (
                <option key={m} value={m}>
                  {SCALING_LABEL[m]}
                </option>
              ))}
            </Select>
          </div>
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium text-ink-soft">Allergens</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {ALLERGENS.map((a) => (
                <label key={a} className="flex items-center gap-1.5 text-sm">
                  <input type="checkbox" className="size-4 accent-[var(--color-primary)]" checked={form.allergens.includes(a)} onChange={(e) => setForm({ ...form, allergens: e.target.checked ? [...form.allergens, a] : form.allergens.filter((x) => x !== a) })} />
                  {label(a)}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-[var(--color-primary)]" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
            Active (can be picked for new recipes). Deactivate instead of deleting an ingredient that recipes use.
          </label>
          <ErrorNote error={create.error ?? update.error} />
        </div>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete “${deleting?.translations.en?.name ?? deleting?.slug ?? ''}”?`}
        body="This removes the ingredient for good. It can only be deleted while no recipe or draft uses it; otherwise deactivate it instead."
        confirmLabel="Delete ingredient"
        danger
        pending={remove.isPending}
        error={remove.error}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.show('Ingredient deleted')
              setDeleting(null)
            },
          })
        }
      />
    </AdminPage>
  )
}
