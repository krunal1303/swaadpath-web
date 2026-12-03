import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Badge, Button, Card, EmptyState, ErrorState, IconButton, Input, Modal, Select, Skeleton, Table, TBody, TD, TH, THead, TR, useToast } from '@/components/ui'
import { useSession } from '@/features/auth/api'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import type { AdminIngredient, Allergen, CountUnit, IngredientCategory, IngredientNutrition, ScalingMode, Unit } from '@/types/domain'
import { useAdminIngredients, useIngredientMutations } from '../api'
import { AdminPage, ConfirmDialog, ErrorNote, Pager } from '../components'
import { SCALING_LABEL, UNITS, UNIT_LABEL, slugify } from '../recipeForm'

const CATEGORIES: IngredientCategory[] = ['VEGETABLE', 'FRUIT', 'SPICE', 'HERB', 'DAIRY', 'GRAIN', 'PULSE', 'PROTEIN', 'OIL', 'OTHER']
const ALLERGENS: Allergen[] = ['GLUTEN', 'MILK', 'EGGS', 'FISH', 'CRUSTACEANS', 'PEANUTS', 'TREE_NUTS', 'SOY', 'SESAME', 'MUSTARD', 'SULPHITES']
const SCALING: ScalingMode[] = ['LINEAR', 'ADJUST_TO_TASTE', 'FIXED']
const label = (value: string) => value.charAt(0) + value.slice(1).toLowerCase().replace('_', ' ')

const COUNT_UNITS: CountUnit[] = ['PIECE', 'CLOVE', 'INCH', 'SPRIG', 'BUNCH']
const COUNT_LABEL: Record<CountUnit, string> = { PIECE: 'One piece', CLOVE: 'One clove', INCH: 'One inch', SPRIG: 'One sprig', BUNCH: 'One bunch' }

interface FormState {
  slug: string
  nameEn: string
  nameHi: string
  defaultUnit: Unit
  defaultScalingMode: ScalingMode
  category: IngredientCategory
  allergens: Allergen[]
  isActive: boolean
  // Nutrition per 100 g, as typed. All four macros together, or all empty for "no nutrition data".
  calories: string
  protein: string
  carbs: string
  fat: string
  gramsPerMl: string
  gramsPerUnit: Record<CountUnit, string>
}
const emptyUnits = (): Record<CountUnit, string> => ({ PIECE: '', CLOVE: '', INCH: '', SPRIG: '', BUNCH: '' })
const blank = (): FormState => ({ slug: '', nameEn: '', nameHi: '', defaultUnit: 'G', defaultScalingMode: 'LINEAR', category: 'OTHER', allergens: [], isActive: true, calories: '', protein: '', carbs: '', fat: '', gramsPerMl: '', gramsPerUnit: emptyUnits() })
const fromIngredient = (i: AdminIngredient): FormState => ({
  slug: i.slug,
  nameEn: i.translations.en?.name ?? '',
  nameHi: i.translations.hi?.name ?? '',
  defaultUnit: i.defaultUnit,
  defaultScalingMode: i.defaultScalingMode,
  category: i.category,
  allergens: i.allergens,
  isActive: i.isActive,
  calories: i.nutrition ? String(i.nutrition.caloriesPer100g) : '',
  protein: i.nutrition ? String(i.nutrition.proteinPer100g) : '',
  carbs: i.nutrition ? String(i.nutrition.carbsPer100g) : '',
  fat: i.nutrition ? String(i.nutrition.fatPer100g) : '',
  gramsPerMl: i.nutrition?.gramsPerMl != null ? String(i.nutrition.gramsPerMl) : '',
  gramsPerUnit: { ...emptyUnits(), ...Object.fromEntries(Object.entries(i.nutrition?.gramsPerUnit ?? {}).map(([unit, grams]) => [unit, String(grams)])) },
})

type NutritionResult = { kind: 'none' } | { kind: 'invalid'; message: string } | { kind: 'ok'; value: IngredientNutrition }

/** Reads the nutrition fields. The API re-checks every rule; this only keeps an obviously wrong form from being sent. */
function readNutrition(form: FormState): NutritionResult {
  const macros = [form.calories, form.protein, form.carbs, form.fat]
  const filled = macros.filter((value) => value.trim() !== '').length
  const others = [form.gramsPerMl, ...COUNT_UNITS.map((unit) => form.gramsPerUnit[unit])].some((value) => value.trim() !== '')
  if (filled === 0) return others ? { kind: 'invalid', message: 'Enter calories, protein, carbs and fat per 100 g before adding weights.' } : { kind: 'none' }
  if (filled < 4) return { kind: 'invalid', message: 'Enter all four values (calories, protein, carbs, fat) or leave them all empty.' }
  const [caloriesPer100g, proteinPer100g, carbsPer100g, fatPer100g] = macros.map(Number) as [number, number, number, number]
  if (![caloriesPer100g, proteinPer100g, carbsPer100g, fatPer100g].every((n) => Number.isFinite(n) && n >= 0)) return { kind: 'invalid', message: 'Nutrition values must be numbers of zero or more.' }
  if (caloriesPer100g > 900 || proteinPer100g + carbsPer100g + fatPer100g > 100) return { kind: 'invalid', message: 'Check the values: at most 900 kcal, and protein + carbs + fat cannot exceed 100 g per 100 g.' }
  const density = form.gramsPerMl.trim() === '' ? null : Number(form.gramsPerMl)
  if (density !== null && !(density >= 0.05 && density <= 5)) return { kind: 'invalid', message: 'Grams per ml must be between 0.05 and 5.' }
  const gramsPerUnit: Partial<Record<CountUnit, number>> = {}
  for (const unit of COUNT_UNITS) {
    const raw = form.gramsPerUnit[unit].trim()
    if (raw === '') continue
    const grams = Number(raw)
    if (!(grams > 0 && grams <= 2000)) return { kind: 'invalid', message: `${COUNT_LABEL[unit]} must weigh more than 0 and at most 2000 g.` }
    gramsPerUnit[unit] = grams
  }
  return { kind: 'ok', value: { caloriesPer100g, proteinPer100g, carbsPer100g, fatPer100g, gramsPerMl: density, gramsPerUnit: Object.keys(gramsPerUnit).length > 0 ? gramsPerUnit : null } }
}

export default function IngredientsPage() {
  const { user } = useSession()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('q') ?? '')
  const q = useDebouncedValue(search.trim(), 300)
  const category = (CATEGORIES.find((c) => c === params.get('category')) ?? '') as IngredientCategory | ''
  const active = params.get('active') ?? ''
  const missing = params.get('missing') === 'hi' ? 'hi' : params.get('missing') === 'nutrition' ? 'nutrition' : ''
  const page = Math.max(1, Number(params.get('page')) || 1)
  const list = useAdminIngredients({ ...(q ? { q } : {}), ...(category ? { category } : {}), ...(active ? { active: active === 'true' } : {}), ...(missing ? { missing } : {}), page, pageSize: 25 })
  const { create, update, remove } = useIngredientMutations()
  const [editing, setEditing] = useState<AdminIngredient | 'new' | null>(null)
  const [deleting, setDeleting] = useState<AdminIngredient | null>(null)
  const [form, setForm] = useState<FormState>(blank())
  const isAdmin = user?.role === 'ADMIN'
  const pending = create.isPending || update.isPending
  const nutrition = readNutrition(form)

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
    if (nutrition.kind === 'invalid') return
    if (editing === 'new') create.mutate({ slug: form.slug.trim(), defaultUnit: form.defaultUnit, defaultScalingMode: form.defaultScalingMode, category: form.category, allergens: form.allergens, isActive: form.isActive, ...(nutrition.kind === 'ok' ? { nutrition: nutrition.value } : {}), translations }, { onSuccess })
    // Editing: values entered replace all nutrition values; emptying every field of an ingredient that had them clears them; otherwise nutrition is not sent (left unchanged).
    else if (editing) update.mutate({ id: editing.id, patch: { slug: form.slug.trim(), defaultUnit: form.defaultUnit, defaultScalingMode: form.defaultScalingMode, category: form.category, allergens: form.allergens, isActive: form.isActive, ...(nutrition.kind === 'ok' ? { nutrition: nutrition.value } : editing.nutrition !== null ? { nutrition: null } : {}), translations: { en: translations.en, hi: 'hi' in translations ? translations.hi : null } } }, { onSuccess })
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
                <TH>Nutrition</TH>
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
                    <Badge tone={i.nutrition ? 'success' : 'neutral'}>{i.nutrition ? 'Has data' : 'No data'}</Badge>
                  </TD>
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
        <div className="flex flex-col justify-end gap-1.5 pb-3 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" className="size-4 accent-[var(--color-primary)]" checked={missing === 'hi'} onChange={(e) => set({ missing: e.target.checked ? 'hi' : '' })} />
            Missing a Hindi name
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" className="size-4 accent-[var(--color-primary)]" checked={missing === 'nutrition'} onChange={(e) => set({ missing: e.target.checked ? 'nutrition' : '' })} />
            Missing nutrition data
          </label>
        </div>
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
            <Button loading={pending} disabled={form.slug.trim() === '' || form.nameEn.trim() === '' || nutrition.kind === 'invalid'} onClick={submit}>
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
          <fieldset>
            <legend className="mb-1 text-sm font-medium text-ink-soft">Nutrition per 100 g (optional)</legend>
            <p className="mb-2 text-xs text-muted">Used to estimate nutrition for every recipe that uses this ingredient. A recipe shows an estimate only when all its ingredients have data. Leave all four empty for no data.</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Input label="Calories (kcal)" type="number" inputMode="decimal" min={0} max={900} step="any" value={form.calories} onChange={(e) => setForm({ ...form, calories: e.target.value })} />
              <Input label="Protein (g)" type="number" inputMode="decimal" min={0} max={100} step="any" value={form.protein} onChange={(e) => setForm({ ...form, protein: e.target.value })} />
              <Input label="Carbs (g)" type="number" inputMode="decimal" min={0} max={100} step="any" value={form.carbs} onChange={(e) => setForm({ ...form, carbs: e.target.value })} />
              <Input label="Fat (g)" type="number" inputMode="decimal" min={0} max={100} step="any" value={form.fat} onChange={(e) => setForm({ ...form, fat: e.target.value })} />
            </div>
            <p className="mt-3 mb-2 text-xs text-muted">Weights let recipes that measure this ingredient by volume or count be converted to grams.</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Input label="Grams per ml (cups, spoons)" type="number" inputMode="decimal" min={0} step="any" value={form.gramsPerMl} onChange={(e) => setForm({ ...form, gramsPerMl: e.target.value })} />
              {COUNT_UNITS.map((unit) => (
                <Input key={unit} label={`${COUNT_LABEL[unit]} (g)`} type="number" inputMode="decimal" min={0} step="any" value={form.gramsPerUnit[unit]} onChange={(e) => setForm({ ...form, gramsPerUnit: { ...form.gramsPerUnit, [unit]: e.target.value } })} />
              ))}
            </div>
            {nutrition.kind === 'invalid' && (
              <p role="alert" className="mt-2 text-sm text-danger">
                {nutrition.message}
              </p>
            )}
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
