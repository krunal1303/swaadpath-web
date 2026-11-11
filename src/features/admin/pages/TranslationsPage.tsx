import { Check, X } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { Badge, Card, Chip, EmptyState, ErrorState, Input, Skeleton, Table, TBody, TD, TH, THead, TR } from '@/components/ui'
import { useState } from 'react'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import type { CatalogueTranslationRow, RecipeTranslationRow, TranslationEntity } from '@/types/domain'
import { useTranslationStatus } from '../api'
import { AdminPage, Pager } from '../components'

const ENTITIES: { id: TranslationEntity; label: string }[] = [
  { id: 'recipe', label: 'Recipes' },
  { id: 'category', label: 'Categories' },
  { id: 'ingredient', label: 'Ingredients' },
]

function Mark({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className={ok ? 'text-success' : 'text-danger'} role="img" aria-label={`${label}: ${ok ? 'present' : 'missing'}`}>
      {ok ? <Check className="size-4" /> : <X className="size-4" />}
    </span>
  )
}

/**
 * Where Hindi is missing. Hindi is never filled in automatically (no machine translation): readers simply see English
 * until someone writes the Hindi text. Recipe text is edited in the recipe editor; category and ingredient names in theirs.
 */
export default function TranslationsPage() {
  const [params, setParams] = useSearchParams()
  const entity = ENTITIES.find((e) => e.id === params.get('entity'))?.id ?? 'recipe'
  const missing = params.get('missing') !== 'all'
  const [search, setSearch] = useState(params.get('q') ?? '')
  const q = useDebouncedValue(search.trim(), 300)
  const page = Math.max(1, Number(params.get('page')) || 1)
  const list = useTranslationStatus({ entity, ...(missing ? { missing: 'hi' as const } : {}), ...(q ? { q } : {}), page, pageSize: 20 })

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
  else if (list.data.items.length === 0) body = <EmptyState title={missing ? 'Nothing is missing' : 'Nothing to show'} description={missing ? 'Every item here has its Hindi text.' : 'No items match.'} />
  else {
    body = (
      <>
        <Card padded={false}>
          <Table>
            <THead>
              <tr>
                <TH>{entity === 'recipe' ? 'Recipe' : entity === 'category' ? 'Category' : 'Ingredient'}</TH>
                {entity === 'recipe' ? (
                  <>
                    <TH>Hindi name</TH>
                    <TH>Hindi description</TH>
                    <TH>Hindi steps</TH>
                  </>
                ) : (
                  <>
                    <TH>English</TH>
                    <TH>Hindi</TH>
                  </>
                )}
                <TH>
                  <span className="sr-only">Edit</span>
                </TH>
              </tr>
            </THead>
            <TBody>
              {entity === 'recipe'
                ? (list.data.items as RecipeTranslationRow[]).map((row) => (
                    <TR key={row.id}>
                      <TD>
                        <span className="font-semibold text-ink">{row.title}</span>
                        <p className="text-xs text-muted">
                          {row.slug} · from the {row.source === 'draft' ? 'open draft' : 'live version'}
                        </p>
                      </TD>
                      <TD>
                        <Mark ok={row.hindi.name} label="Hindi name" />
                      </TD>
                      <TD>
                        <Mark ok={row.hindi.description} label="Hindi description" />
                      </TD>
                      <TD>
                        <Badge tone={row.hindi.stepsTranslated === row.steps ? 'success' : 'warning'}>
                          {row.hindi.stepsTranslated} of {row.steps}
                        </Badge>
                      </TD>
                      <TD>
                        <Link className="font-semibold text-primary hover:text-primary-dark" to={`/admin/recipes/${row.id}?tab=edit`}>
                          Edit {row.slug}
                        </Link>
                      </TD>
                    </TR>
                  ))
                : (list.data.items as CatalogueTranslationRow[]).map((row) => (
                    <TR key={row.id}>
                      <TD className="font-mono text-xs">{row.slug}</TD>
                      <TD>{row.en?.name ?? '—'}</TD>
                      <TD>{row.hi ? row.hi.name : <Badge tone="warning">Missing</Badge>}</TD>
                      <TD>
                        <Link className="font-semibold text-primary hover:text-primary-dark" to={entity === 'category' ? '/admin/categories' : `/admin/ingredients?q=${encodeURIComponent(row.slug)}`}>
                          Edit {row.slug}
                        </Link>
                      </TD>
                    </TR>
                  ))}
            </TBody>
          </Table>
        </Card>
        <Pager page={page} totalPages={list.data.totalPages} onPage={(next) => set({ page: String(next) })} label="Translation pages" />
      </>
    )
  }

  return (
    <AdminPage title="Translations" subtitle="English and Hindi coverage. Hindi is never machine-filled; readers see English until Hindi is written.">
      <div className="mb-5 flex flex-wrap items-end gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="What to review">
          {ENTITIES.map((e) => (
            <Chip key={e.id} selected={entity === e.id} aria-pressed={entity === e.id} onClick={() => set({ entity: e.id, q: '' })}>
              {e.label}
            </Chip>
          ))}
        </div>
        <Input containerClassName="w-64" label="Search" value={search} placeholder="Name or slug" onChange={(e) => { setSearch(e.target.value); set({ q: e.target.value.trim() }) }} />
        <label className="flex items-center gap-2 pb-3 text-sm">
          <input type="checkbox" className="size-4 accent-[var(--color-primary)]" checked={missing} onChange={(e) => set({ missing: e.target.checked ? '' : 'all' })} />
          Only items missing Hindi
        </label>
      </div>
      {body}
    </AdminPage>
  )
}
