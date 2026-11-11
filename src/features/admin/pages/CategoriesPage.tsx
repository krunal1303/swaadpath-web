import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Badge, Button, Card, EmptyState, ErrorState, IconButton, Input, Modal, Select, Skeleton, Table, TBody, TD, TH, THead, Textarea, TR, useToast } from '@/components/ui'
import { useSession } from '@/features/auth/api'
import type { AdminCategory } from '@/types/domain'
import { useAdminCategories, useCategoryMutations } from '../api'
import { AdminPage, ConfirmDialog, ErrorNote } from '../components'
import { slugify } from '../recipeForm'

interface FormState {
  slug: string
  nameEn: string
  descriptionEn: string
  nameHi: string
  descriptionHi: string
  parentId: string
  sortOrder: string
  isActive: boolean
}

const blank = (): FormState => ({ slug: '', nameEn: '', descriptionEn: '', nameHi: '', descriptionHi: '', parentId: '', sortOrder: '0', isActive: true })
const fromCategory = (c: AdminCategory): FormState => ({ slug: c.slug, nameEn: c.translations.en?.name ?? '', descriptionEn: c.translations.en?.description ?? '', nameHi: c.translations.hi?.name ?? '', descriptionHi: c.translations.hi?.description ?? '', parentId: c.parentId ?? '', sortOrder: String(c.sortOrder), isActive: c.isActive })

export default function CategoriesPage() {
  const { user } = useSession()
  const toast = useToast()
  const categories = useAdminCategories()
  const { create, update, remove } = useCategoryMutations()
  const [editing, setEditing] = useState<AdminCategory | 'new' | null>(null)
  const [deleting, setDeleting] = useState<AdminCategory | null>(null)
  const [form, setForm] = useState<FormState>(blank())
  const isAdmin = user?.role === 'ADMIN'

  const open = (target: AdminCategory | 'new') => {
    create.reset()
    update.reset()
    setForm(target === 'new' ? blank() : fromCategory(target))
    setEditing(target)
  }
  const sortOrder = Number(form.sortOrder)
  const ready = form.slug.trim() !== '' && form.nameEn.trim() !== '' && Number.isInteger(sortOrder) && sortOrder >= 0
  const pending = create.isPending || update.isPending
  const slugOf = (id: string) => categories.data?.find((c) => c.id === id)?.slug ?? ''

  function submit() {
    const en = { name: form.nameEn, ...(form.descriptionEn.trim() ? { description: form.descriptionEn } : {}) }
    const hi = form.nameHi.trim() ? { name: form.nameHi, ...(form.descriptionHi.trim() ? { description: form.descriptionHi } : {}) } : undefined
    const onSuccess = () => {
      toast.show(editing === 'new' ? 'Category created' : 'Category saved')
      setEditing(null)
    }
    if (editing === 'new') {
      create.mutate({ slug: form.slug.trim(), parentId: form.parentId || null, isActive: form.isActive, sortOrder, translations: { en, ...(hi ? { hi } : {}) } }, { onSuccess })
    } else if (editing) {
      update.mutate({ id: editing.id, patch: { slug: form.slug.trim(), parentId: form.parentId || null, isActive: form.isActive, sortOrder, translations: { en, hi: hi ?? null } } }, { onSuccess })
    }
  }

  let body
  if (categories.isLoading) body = <Skeleton className="h-48 rounded-card" />
  else if (categories.isError || !categories.data) body = <ErrorState onRetry={() => void categories.refetch()} />
  else if (categories.data.length === 0) body = <EmptyState title="No categories yet" description="Recipes need a category. Add the first one." action={<Button onClick={() => open('new')}>New category</Button>} />
  else {
    body = (
      <Card padded={false}>
        <Table>
          <THead>
            <tr>
              <TH>Name</TH>
              <TH>Slug</TH>
              <TH>Parent</TH>
              <TH>Status</TH>
              <TH>Recipes</TH>
              <TH>
                <span className="sr-only">Actions</span>
              </TH>
            </tr>
          </THead>
          <TBody>
            {categories.data.map((c) => (
              <TR key={c.id}>
                <TD>
                  <span className="font-semibold text-ink">{c.translations.en?.name ?? c.slug}</span>
                  <p className="text-xs text-muted">{c.translations.hi ? c.translations.hi.name : 'No Hindi name yet'}</p>
                </TD>
                <TD className="font-mono text-xs">{c.slug}</TD>
                <TD>{c.parentId ? slugOf(c.parentId) : '—'}</TD>
                <TD>
                  <Badge tone={c.isActive ? 'success' : 'neutral'}>{c.isActive ? 'Active' : 'Inactive'}</Badge>
                </TD>
                <TD>{c.recipeCount}</TD>
                <TD>
                  <div className="flex justify-end gap-1">
                    <IconButton label={`Edit ${c.translations.en?.name ?? c.slug}`} icon={<Pencil />} onClick={() => open(c)} />
                    {isAdmin && <IconButton label={`Delete ${c.translations.en?.name ?? c.slug}`} icon={<Trash2 />} onClick={() => { remove.reset(); setDeleting(c) }} />}
                  </div>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>
    )
  }

  return (
    <AdminPage
      title="Categories"
      subtitle="Recipe categories in English and Hindi"
      actions={
        <Button leadingIcon={<Plus className="size-4" />} onClick={() => open('new')}>
          New category
        </Button>
      }
    >
      {body}

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'New category' : 'Edit category'}
        footer={
          <>
            <Button variant="outline" onClick={() => setEditing(null)} disabled={pending}>
              Cancel
            </Button>
            <Button loading={pending} disabled={!ready} onClick={submit}>
              Save category
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="English name" value={form.nameEn} maxLength={80} onChange={(e) => setForm({ ...form, nameEn: e.target.value, ...(editing === 'new' && form.slug === slugify(form.nameEn) ? { slug: slugify(e.target.value) } : {}) })} />
          <Input label="Slug" value={form.slug} maxLength={80} hint="Lower-case letters, digits and hyphens. Fixed once recipes use it." onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase() })} />
          <Textarea label="English description" className="min-h-16" value={form.descriptionEn} maxLength={500} onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })} />
          <Input label="Hindi name" value={form.nameHi} maxLength={80} hint="Optional. Clear it to remove the Hindi name." onChange={(e) => setForm({ ...form, nameHi: e.target.value })} />
          <Textarea label="Hindi description" className="min-h-16" value={form.descriptionHi} maxLength={500} onChange={(e) => setForm({ ...form, descriptionHi: e.target.value })} />
          <Select label="Parent category" value={form.parentId} onChange={(e) => setForm({ ...form, parentId: e.target.value })}>
            <option value="">None (top level)</option>
            {(categories.data ?? [])
              .filter((c) => editing === 'new' || (editing !== null && c.id !== editing.id))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.translations.en?.name ?? c.slug}
                </option>
              ))}
          </Select>
          <Input label="Sort order" inputMode="numeric" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-[var(--color-primary)]" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
            Active (offered to recipes and visitors)
          </label>
          <ErrorNote error={create.error ?? update.error} />
        </div>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete “${deleting?.translations.en?.name ?? deleting?.slug ?? ''}”?`}
        body="This removes the category for good. It can only be deleted while no recipe and no sub-category uses it; otherwise nothing is deleted."
        confirmLabel="Delete category"
        danger
        pending={remove.isPending}
        error={remove.error}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.show('Category deleted')
              setDeleting(null)
            },
          })
        }
      />
    </AdminPage>
  )
}
