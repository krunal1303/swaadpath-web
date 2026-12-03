import { Dumbbell } from 'lucide-react'
import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { PageContainer, PageHeader } from '@/components/layout/PageContainer'
import { Button, Chip, EmptyState, ErrorState } from '@/components/ui'
import { useCategories, useRecipes } from '@/features/recipes/api'
import { RecipeCard, RecipeCardSkeleton } from '@/features/recipes/components/RecipeCard'
import { GYM_SORTS, sortByNutrition, type GymSort } from '@/features/recipes/nutrition'
import { DIETS } from '@/features/explore/useExploreFilters'
import { cn } from '@/lib/cn'
import { GYM_CATEGORY } from './constants'

/** Gym recipes are few and fetched in one page (the API's maximum), so sorting by protein covers all of them. */
const PAGE_SIZE = 50

const slug = (value: string | null) => (value !== null && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value) && value.length <= 80 ? value : '')
const pick = <T extends string>(value: string | null, allowed: readonly T[]): T | '' => (value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : '')

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-3">
      <span className="hidden w-20 shrink-0 text-xs font-semibold tracking-wide text-muted uppercase sm:block">{label}</span>
      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">{children}</div>
    </div>
  )
}

/**
 * Gym & Fitness: the recipes under the `gym-fitness` category (pre-workout, post-workout, high-protein meals), filtered
 * by meal type and diet and sortable by estimated protein. Everything comes from the same catalogue API as Explore.
 */
export default function GymPage() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const categories = useCategories()

  const meal = slug(params.get('meal'))
  const diet = pick(params.get('diet'), DIETS)
  const sort = pick(params.get('sort'), GYM_SORTS) || 'recommended'

  const meals = useMemo(() => categories.data?.filter((category) => category.parentSlug === GYM_CATEGORY && category.recipeCount > 0) ?? [], [categories.data])
  const recipes = useRecipes({ category: meal || GYM_CATEGORY, diet: diet || undefined, sort: 'popular', pageSize: PAGE_SIZE })
  const items = useMemo(() => sortByNutrition(recipes.data?.items ?? [], sort), [recipes.data, sort])

  const update = useCallback(
    (patch: Record<string, string>) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          for (const [key, value] of Object.entries(patch)) {
            if (!value || (key === 'sort' && value === 'recommended')) next.delete(key)
            else next.set(key, value)
          }
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )
  const hasFilters = meal !== '' || diet !== '' || sort !== 'recommended'
  const sortLabel: Record<GymSort, string> = { recommended: t('gym.sortRecommended'), protein: t('gym.sortProtein'), calories: t('gym.sortCalories') }

  return (
    <PageContainer className="pb-12 md:pb-20">
      <PageHeader title={t('gym.title')} subtitle={t('gym.subtitle')} />

      <div className="space-y-3">
        <FilterRow label={t('gym.mealType')}>
          <Chip selected={meal === ''} onClick={() => update({ meal: '' })}>
            {t('explore.all')}
          </Chip>
          {meals.map((category) => (
            <Chip key={category.slug} selected={meal === category.slug} onClick={() => update({ meal: category.slug })}>
              {category.name}
            </Chip>
          ))}
        </FilterRow>
        <FilterRow label={t('gym.diet')}>
          <Chip selected={diet === ''} onClick={() => update({ diet: '' })}>
            {t('explore.all')}
          </Chip>
          {DIETS.map((value) => (
            <Chip key={value} selected={diet === value} onClick={() => update({ diet: value })}>
              {t(`diet.${value.toUpperCase().replace('-', '_')}` as 'diet.VEGAN')}
            </Chip>
          ))}
        </FilterRow>
        <FilterRow label={t('gym.sort')}>
          {GYM_SORTS.map((value) => (
            <Chip key={value} selected={sort === value} onClick={() => update({ sort: value })}>
              {sortLabel[value]}
            </Chip>
          ))}
        </FilterRow>
      </div>

      <section className="mt-6" aria-live="polite" aria-busy={recipes.isFetching}>
        <p className="mb-4 text-sm font-medium text-muted">{recipes.data ? t('explore.results', { count: recipes.data.total }) : t('common.loading')}</p>

        {recipes.isError ? (
          <ErrorState onRetry={() => void recipes.refetch()} />
        ) : recipes.data && recipes.data.total === 0 ? (
          <EmptyState
            icon={<Dumbbell />}
            title={t('gym.emptyTitle')}
            description={t('gym.emptyBody')}
            action={
              hasFilters ? (
                <Button variant="outline" onClick={() => setParams({}, { replace: true })}>
                  {t('explore.clear')}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className={cn('grid grid-cols-2 gap-x-4 gap-y-7 transition-opacity sm:grid-cols-3 md:gap-x-6 md:gap-y-10', recipes.isPlaceholderData && 'opacity-60')}>
            {recipes.data ? items.map((recipe, i) => <RecipeCard key={recipe.slug} recipe={recipe} priority={i < 4} showNutrition />) : Array.from({ length: 6 }, (_, i) => <RecipeCardSkeleton key={i} />)}
          </div>
        )}

        {recipes.data && recipes.data.total > 0 && <p className="mt-10 max-w-prose text-xs text-muted">{t('gym.note')}</p>}
      </section>
    </PageContainer>
  )
}
