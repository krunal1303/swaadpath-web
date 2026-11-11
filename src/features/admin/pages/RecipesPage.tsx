import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Badge, ButtonLink, Card, EmptyState, ErrorState, Input, Select, Skeleton, Table, TBody, TD, TH, THead, TR } from '@/components/ui'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import type { AdminRecipeState } from '@/types/domain'
import { useAdminCategories, useAdminRecipes } from '../api'
import { AdminPage, DraftBadge, Pager, QualityBadge, StatusBadge } from '../components'
import { formatDate } from '../helpers'

const STATES: { value: AdminRecipeState | ''; label: string }[] = [
  { value: '', label: 'All recipes' },
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Draft in progress' },
  { value: 'in_review', label: 'Awaiting review' },
  { value: 'verified', label: 'Awaiting publication' },
  { value: 'rejected', label: 'Returned with notes' },
  { value: 'never_published', label: 'Never published' },
  { value: 'archived', label: 'Archived' },
]
const SORTS = [
  { value: 'updated', label: 'Recently changed' },
  { value: 'title', label: 'Name (A–Z)' },
  { value: 'created', label: 'Newest' },
] as const

export default function RecipesPage() {
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('q') ?? '')
  const q = useDebouncedValue(search.trim(), 300)
  const state = STATES.find((s) => s.value === params.get('state'))?.value ?? ''
  const category = params.get('category') ?? ''
  const community = params.get('community') ?? ''
  const sort = SORTS.find((s) => s.value === params.get('sort'))?.value ?? 'updated'
  const page = Math.max(1, Number(params.get('page')) || 1)
  const categories = useAdminCategories()
  const list = useAdminRecipes({ ...(q.length > 0 ? { q } : {}), ...(state ? { state } : {}), ...(category ? { category } : {}), ...(community ? { community: community === 'true' } : {}), sort, page, pageSize: 20 })

  const set = (next: Record<string, string>) => {
    const search = new URLSearchParams(params)
    for (const [key, value] of Object.entries(next)) if (value === '') search.delete(key)
    else search.set(key, value)
    if (!('page' in next)) search.delete('page')
    setParams(search, { replace: true })
  }

  let body
  if (list.isLoading) {
    body = (
      <div className="space-y-2" aria-busy="true">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-12 rounded-tile" />
        ))}
      </div>
    )
  } else if (list.isError || !list.data) {
    body = <ErrorState onRetry={() => void list.refetch()} />
  } else if (list.data.items.length === 0) {
    body = <EmptyState title="No recipes match" description="Try a different search or filter, or start a new recipe." action={<ButtonLink to="/admin/recipes/new">New recipe</ButtonLink>} />
  } else {
    body = (
      <>
        <Card padded={false}>
          <Table>
            <THead>
              <tr>
                <TH>Recipe</TH>
                <TH>Status</TH>
                <TH>Quality</TH>
                <TH>Category</TH>
                <TH>Changed</TH>
              </tr>
            </THead>
            <TBody>
              {list.data.items.map((recipe) => (
                <TR key={recipe.id}>
                  <TD>
                    <Link to={`/admin/recipes/${recipe.id}`} className="font-semibold text-ink hover:text-primary">
                      {recipe.title}
                    </Link>
                    <p className="text-xs text-muted">{recipe.slug}</p>
                  </TD>
                  <TD>
                    <div className="flex flex-wrap gap-1.5">
                      <StatusBadge status={recipe.status} />
                      {recipe.draft && <DraftBadge state={recipe.draft.state} />}
                      {recipe.isCommunity && <Badge tone="primary">Community</Badge>}
                      {recipe.isFeatured && <Badge tone="warning">Featured</Badge>}
                    </div>
                  </TD>
                  <TD>
                    <QualityBadge quality={recipe.qualityStatus} />
                  </TD>
                  <TD>
                    {recipe.category}
                    <p className="text-xs text-muted">{recipe.cuisine}</p>
                  </TD>
                  <TD>{formatDate(recipe.updatedAt)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
        <Pager page={page} totalPages={list.data.totalPages} onPage={(next) => set({ page: String(next) })} label="Recipe pages" />
      </>
    )
  }

  return (
    <AdminPage
      title="Recipes"
      subtitle={list.data ? `${list.data.total} recipe${list.data.total === 1 ? '' : 's'}` : undefined}
      actions={
        <ButtonLink to="/admin/recipes/new" leadingIcon={<Plus className="size-4" />}>
          New recipe
        </ButtonLink>
      }
    >
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Input
          label="Search"
          value={search}
          placeholder="Name or slug"
          onChange={(e) => {
            setSearch(e.target.value)
            set({ q: e.target.value.trim() })
          }}
        />
        <Select label="Status" value={state} onChange={(e) => set({ state: e.target.value })}>
          {STATES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </Select>
        <Select label="Category" value={category} onChange={(e) => set({ category: e.target.value })}>
          <option value="">All categories</option>
          {(categories.data ?? []).map((c) => (
            <option key={c.id} value={c.slug}>
              {c.translations.en?.name ?? c.slug}
            </option>
          ))}
        </Select>
        <Select label="Source" value={community} onChange={(e) => set({ community: e.target.value })}>
          <option value="">All sources</option>
          <option value="true">Community recipes</option>
          <option value="false">SwaadPath recipes</option>
        </Select>
        <Select label="Sort" value={sort} onChange={(e) => set({ sort: e.target.value })}>
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </Select>
      </div>
      {body}
    </AdminPage>
  )
}
