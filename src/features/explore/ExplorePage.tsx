import { useEffect, useRef, useState } from 'react'
import { SearchX, SlidersHorizontal } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { PageContainer, PageHeader } from '@/components/layout/PageContainer'
import { Button, Chip, EmptyState, ErrorState, Modal, SearchField } from '@/components/ui'
import { useCategories, useInfiniteRecipes } from '@/features/recipes/api'
import { RecipeCard, RecipeCardSkeleton } from '@/features/recipes/components/RecipeCard'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { cn } from '@/lib/cn'
import { FilterPanel } from './components/FilterPanel'
import { useExploreFilters } from './useExploreFilters'

export default function ExplorePage() {
  const { t } = useTranslation()
  const { filters, update, clear, activeCount, query } = useExploreFilters()
  const [search, setSearch] = useState(filters.q)
  const debouncedSearch = useDebouncedValue(search, 250)
  const [sheetOpen, setSheetOpen] = useState(false)
  const categories = useCategories()
  const recipes = useInfiniteRecipes(query)

  // Push the debounced search into the URL — only when the typed value actually changes,
  // so clearing filters can't be overwritten by a stale debounced value.
  const lastPushed = useRef(debouncedSearch)
  useEffect(() => {
    if (debouncedSearch === lastPushed.current) return
    lastPushed.current = debouncedSearch
    update({ q: debouncedSearch })
  }, [debouncedSearch, update])

  const resetAll = () => {
    setSearch('')
    lastPushed.current = ''
    update({ q: '', category: '', cuisine: '', diet: '', difficulty: '', time: '', sort: 'popular' })
  }

  const items = recipes.data?.pages.flatMap((page) => page.items) ?? []
  const total = recipes.data?.pages[0]?.total ?? 0
  const hasFilters = activeCount > 0 || Boolean(filters.category) || Boolean(filters.q)
  const topLevel = categories.data?.filter((category) => category.parentSlug === null && category.recipeCount > 0)

  return (
    <PageContainer className="pb-12 md:pb-20">
      <PageHeader title={t('explore.title')} subtitle={t('explore.subtitle')} />

      {/* Search + category strip stays pinned while scrolling results. */}
      <div className="sticky top-0 z-30 -mx-4 bg-canvas px-4 pt-1 pb-3 backdrop-blur-xl sm:-mx-6 sm:px-6 md:top-[4.25rem] md:-mx-8 md:px-8 md:pt-3">
        <div className="flex gap-2.5">
          <SearchField
            value={search}
            onValueChange={setSearch}
            placeholder={t('explore.searchPlaceholder')}
            aria-label={t('common.search')}
            className="flex-1 md:max-w-md"
            enterKeyHint="search"
          />
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="relative flex h-11 shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:border-line-strong lg:hidden"
          >
            <SlidersHorizontal className="size-4" />
            <span className="max-sm:sr-only">{t('explore.filters')}</span>
            {activeCount > 0 && (
              <span className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-primary text-[0.6875rem] font-bold text-white">{activeCount}</span>
            )}
          </button>
        </div>
        <div className="scrollbar-none -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6 md:-mx-8 md:px-8 lg:mx-0 lg:flex-wrap lg:px-0">
          <Chip selected={!filters.category} onClick={() => update({ category: '' })}>
            {t('explore.all')}
          </Chip>
          {topLevel?.map((category) => (
            <Chip key={category.slug} selected={filters.category === category.slug} onClick={() => update({ category: category.slug })}>
              {category.name}
            </Chip>
          ))}
        </div>
      </div>

      <div className="mt-4 lg:grid lg:grid-cols-[15rem_1fr] lg:gap-10">
        <aside className="hidden lg:block">
          <div className="sticky top-[12rem]">
            <FilterPanel filters={filters} onChange={update} />
            {hasFilters && (
              <Button variant="ghost" size="sm" className="mt-2 -ml-3" onClick={resetAll}>
                {t('explore.clear')}
              </Button>
            )}
          </div>
        </aside>

        <section aria-live="polite" aria-busy={recipes.isFetching}>
          <p className="mb-4 text-sm font-medium text-muted">{recipes.data ? t('explore.results', { count: total }) : t('common.loading')}</p>

          {recipes.isError ? (
            <ErrorState onRetry={() => void recipes.refetch()} />
          ) : recipes.data && total === 0 ? (
            <EmptyState
              icon={<SearchX />}
              title={t('explore.emptyTitle')}
              description={t('explore.emptyBody')}
              action={
                <Button variant="outline" onClick={resetAll}>
                  {t('explore.clear')}
                </Button>
              }
            />
          ) : (
            <>
              <div
                className={cn(
                  'grid grid-cols-2 gap-x-4 gap-y-7 transition-opacity sm:grid-cols-3 md:gap-x-6 md:gap-y-10',
                  recipes.isPlaceholderData && 'opacity-60',
                )}
              >
                {recipes.data
                  ? items.map((recipe, i) => <RecipeCard key={recipe.slug} recipe={recipe} priority={i < 4} />)
                  : Array.from({ length: 6 }, (_, i) => <RecipeCardSkeleton key={i} />)}
              </div>
              {recipes.hasNextPage && (
                <div className="mt-10 flex justify-center">
                  <Button variant="outline" onClick={() => void recipes.fetchNextPage()} loading={recipes.isFetchingNextPage}>
                    {t('common.showMore')}
                  </Button>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      <Modal
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={t('explore.filters')}
        closeLabel={t('common.close')}
        footer={
          <>
            <Button variant="ghost" onClick={clear} disabled={activeCount === 0}>
              {t('explore.clear')}
            </Button>
            <Button block onClick={() => setSheetOpen(false)}>
              {t('explore.apply', { count: total })}
            </Button>
          </>
        }
      >
        <FilterPanel filters={filters} onChange={update} />
      </Modal>
    </PageContainer>
  )
}
