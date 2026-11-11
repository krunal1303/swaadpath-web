import { ArrowLeft } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Badge, ButtonLink, EmptyState, ErrorState, Skeleton } from '@/components/ui'
import { isApiError } from '@/services'
import { cn } from '@/lib/cn'
import { useAdminCategories, useAdminRecipe } from '../api'
import { AdminPage, DraftBadge, QualityBadge, StatusBadge } from '../components'
import { RecipeEditTab } from '../RecipeEditTab'
import { RecipeOverview } from '../RecipeOverview'
import { ChangesTab, KitchenTestsTab, VersionsTab } from '../RecipeTabs'

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'edit', label: 'Edit' },
  { id: 'changes', label: 'Changes' },
  { id: 'versions', label: 'Versions' },
  { id: 'tests', label: 'Kitchen tests' },
] as const
type TabId = (typeof TABS)[number]['id']

/** `/admin/recipes/new` and `/admin/recipes/:id`. */
export default function RecipePage() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const detail = useAdminRecipe(id)
  const categories = useAdminCategories()
  const tab: TabId = TABS.find((t) => t.id === params.get('tab'))?.id ?? 'overview'

  if (id === undefined) {
    return (
      <AdminPage
        title="New recipe"
        actions={
          <ButtonLink to="/admin/recipes" variant="outline" size="sm" leadingIcon={<ArrowLeft className="size-4" />}>
            All recipes
          </ButtonLink>
        }
      >
        {categories.isLoading ? <Skeleton className="h-64 rounded-card" /> : <RecipeEditTab detail={null} categories={categories.data ?? []} />}
      </AdminPage>
    )
  }

  if (detail.isLoading) {
    return (
      <AdminPage title="Recipe">
        <div className="space-y-3" aria-busy="true">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-64 rounded-card" />
        </div>
      </AdminPage>
    )
  }
  if (detail.isError || !detail.data) {
    const notFound = isApiError(detail.error) && detail.error.isNotFound
    const forbidden = isApiError(detail.error) && detail.error.isForbidden
    return (
      <AdminPage title="Recipe">
        {notFound ? (
          <EmptyState title="Recipe not found" description="It may have been deleted." action={<ButtonLink to="/admin/recipes">All recipes</ButtonLink>} />
        ) : forbidden ? (
          <EmptyState title="No access" description="Your account can’t open this recipe." />
        ) : (
          <ErrorState onRetry={() => void detail.refetch()} />
        )}
      </AdminPage>
    )
  }

  const d = detail.data
  const title = d.draft?.content.translations.en.name ?? d.published?.content.translations.en.name ?? d.recipe.slug
  const select = (next: TabId) => {
    const search = new URLSearchParams(params)
    search.set('tab', next)
    setParams(search, { replace: true })
  }
  return (
    <AdminPage
      title={title}
      subtitle={`/${d.recipe.slug}`}
      actions={
        <ButtonLink to="/admin/recipes" variant="outline" size="sm" leadingIcon={<ArrowLeft className="size-4" />}>
          All recipes
        </ButtonLink>
      }
    >
      <div className="-mt-2 mb-5 flex flex-wrap items-center gap-2">
        <StatusBadge status={d.recipe.status} />
        {d.draft && <DraftBadge state={d.draft.state} />}
        <QualityBadge quality={d.recipe.qualityStatus} />
        {d.recipe.contributor && <Badge tone="primary">Community</Badge>}
        {d.recipe.isFeatured && <Badge tone="warning">Featured</Badge>}
        {d.recipe.status === 'PUBLISHED' && (
          <Link to={`/recipes/${d.recipe.slug}`} className="text-sm font-semibold text-primary hover:text-primary-dark">
            View on site
          </Link>
        )}
      </div>

      <div role="tablist" aria-label="Recipe sections" className="mb-5 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            onClick={() => select(t.id)}
            className={cn('-mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm font-semibold focus-visible:outline-none focus-visible:shadow-ring', tab === t.id ? 'border-primary text-primary-dark' : 'border-transparent text-muted hover:text-ink')}
          >
            {t.label}
            {t.id === 'changes' && d.draft && d.published ? <span className="ml-1.5 rounded-full bg-sand px-1.5 text-xs">•</span> : null}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div role="tabpanel" id="panel-overview" aria-labelledby="tab-overview">
          <RecipeOverview detail={d} />
        </div>
      )}
      {/* The editor stays mounted so unsaved edits survive a look at another tab. */}
      <div role="tabpanel" id="panel-edit" aria-labelledby="tab-edit" hidden={tab !== 'edit'}>
        {categories.isLoading ? <Skeleton className="h-64 rounded-card" /> : <RecipeEditTab key={`${d.recipe.id}:${d.draft?.version ?? 'live'}:${d.draft?.revision ?? 0}`} detail={d} categories={categories.data ?? []} hidden={tab !== 'edit'} />}
      </div>
      {tab === 'changes' && (
        <div role="tabpanel" id="panel-changes" aria-labelledby="tab-changes">
          <ChangesTab detail={d} />
        </div>
      )}
      {tab === 'versions' && (
        <div role="tabpanel" id="panel-versions" aria-labelledby="tab-versions">
          <VersionsTab detail={d} />
        </div>
      )}
      {tab === 'tests' && (
        <div role="tabpanel" id="panel-tests" aria-labelledby="tab-tests">
          <KitchenTestsTab detail={d} />
        </div>
      )}
    </AdminPage>
  )
}
