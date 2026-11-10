import { useState } from 'react'
import { ArrowLeft, ChefHat, Share2, Sparkles, Star, UtensilsCrossed } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { PageContainer } from '@/components/layout/PageContainer'
import { Avatar, Badge, ButtonLink, EmptyState, ErrorState, IconButton, SegmentedControl, Skeleton, useToast } from '@/components/ui'
import { useCookingHistory } from '@/features/library/useCookingHistory'
import { useLocale } from '@/hooks/useLocale'
import { formatNumber } from '@/lib/format'
import { isApiError } from '@/services'
import type { Recipe } from '@/types/domain'
import { useRecipe } from '../api'
import { DietMark } from '../components/DietMark'
import { FavoriteButton } from '../components/FavoriteButton'
import { IngredientList } from '../components/detail/IngredientList'
import { MethodSteps } from '../components/detail/MethodSteps'
import { RecipeFacts } from '../components/detail/RecipeFacts'

function useShare() {
  const toast = useToast()
  const { t } = useTranslation()
  return async (title: string) => {
    const url = window.location.href
    if (navigator.share) {
      await navigator.share({ title, url }).catch(() => undefined)
      return
    }
    await navigator.clipboard?.writeText(url)
    toast.show(t('recipe.linkCopied'))
  }
}

export default function RecipeDetailPage() {
  const { slug } = useParams()
  const { t } = useTranslation()
  const recipe = useRecipe(slug)

  if (recipe.isLoading) return <RecipeDetailSkeleton />
  if (recipe.isError) {
    const notFound = isApiError(recipe.error) && recipe.error.isNotFound
    return (
      <PageContainer className="py-16">
        {notFound ? (
          <EmptyState
            icon={<UtensilsCrossed />}
            title={t('recipe.notFoundTitle')}
            description={t('recipe.notFoundBody')}
            action={<ButtonLink to="/explore">{t('favorites.browse')}</ButtonLink>}
          />
        ) : (
          <ErrorState onRetry={() => recipe.refetch()} />
        )}
      </PageContainer>
    )
  }
  if (!recipe.data) return null
  // Keyed so servings / checklist state resets when navigating between recipes.
  return <RecipeDetail key={recipe.data.id} recipe={recipe.data} />
}

function RecipeDetail({ recipe }: { recipe: Recipe }) {
  const { t } = useTranslation()
  const { l, locale } = useLocale()
  const navigate = useNavigate()
  const share = useShare()
  const [servings, setServings] = useState(recipe.servings)
  const [tab, setTab] = useState<'ingredients' | 'method'>('ingredients')
  const { inProgress } = useCookingHistory()
  const session = inProgress.find((item) => item.recipe.id === recipe.id)?.session

  const title = l(recipe.title)
  const cookHref = `/recipes/${recipe.slug}/cook${session ? `?step=${session.currentStep + 1}` : ''}`
  const cookLabel = session ? t('recipe.resumeCooking', { step: session.currentStep + 1 }) : t('recipe.startCooking')
  const goBack = () => (window.history.length > 1 ? navigate(-1) : navigate('/explore'))

  return (
    <article className="pb-28 lg:pb-24">
      <PageContainer className="max-lg:px-0 lg:pt-8">
        <Link to="/explore" className="mb-5 hidden items-center gap-1.5 text-sm font-medium text-muted hover:text-ink lg:inline-flex">
          <ArrowLeft className="size-4" />
          {t('nav.explore')}
        </Link>

        <div className="lg:grid lg:grid-cols-[1.15fr_1fr] lg:items-center lg:gap-14">
          {/* Hero image */}
          <div className="relative">
            <img src={recipe.image} alt={title} className="aspect-[4/3.6] w-full object-cover sm:aspect-[16/10] lg:aspect-[4/3.4] lg:rounded-[2rem]" />
            <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))] lg:hidden">
              <IconButton label={t('common.back')} icon={<ArrowLeft />} tone="glass" onClick={goBack} />
              <div className="flex gap-2">
                <IconButton label={t('recipe.share')} icon={<Share2 />} tone="glass" onClick={() => void share(title)} />
                <FavoriteButton recipeId={recipe.id} />
              </div>
            </div>
          </div>

          {/* Summary — overlaps the photo as a sheet on mobile */}
          <div className="relative -mt-7 rounded-t-[1.75rem] bg-canvas px-4 pt-6 sm:px-6 lg:mt-0 lg:rounded-none lg:px-0 lg:pt-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="neutral" className="gap-1.5 bg-surface ring-1 ring-line">
                <DietMark diet={recipe.diet} className="size-3.5" />
                {t(`diet.${recipe.diet}`)}
              </Badge>
              <Badge tone="primary">{l(recipe.region)}</Badge>
              <Badge tone={recipe.difficulty === 'easy' ? 'success' : recipe.difficulty === 'medium' ? 'warning' : 'danger'}>{t(`difficulty.${recipe.difficulty}`)}</Badge>
            </div>

            <h1 className="mt-3 text-[1.875rem] leading-[1.12] font-extrabold tracking-[-0.03em] md:text-[2.75rem]">{title}</h1>
            <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-soft md:text-base">{l(recipe.description)}</p>

            <div className="mt-4 flex items-center gap-3 text-sm">
              <Avatar name={recipe.author.name} src={recipe.author.avatar} className="size-8 text-xs" />
              <span className="font-medium text-ink-soft">{t('recipe.by', { name: recipe.author.name })}</span>
              <span className="size-1 rounded-full bg-subtle" aria-hidden="true" />
              <span className="inline-flex items-center gap-1 font-semibold text-ink">
                <Star className="size-4 fill-[#E2A23B] text-[#E2A23B]" />
                {recipe.rating.toFixed(1)}
                <span className="font-normal text-muted">({formatNumber(recipe.ratingCount, locale)})</span>
              </span>
            </div>

            <RecipeFacts recipe={recipe} servings={servings} className="mt-6" />

            <div className="mt-6 hidden items-center gap-3 lg:flex">
              <ButtonLink to={cookHref} size="lg" leadingIcon={<ChefHat className="size-5" />}>
                {cookLabel}
              </ButtonLink>
              <FavoriteButton recipeId={recipe.id} tone="surface" className="size-13" />
              <IconButton label={t('recipe.share')} icon={<Share2 />} tone="surface" size="lg" onClick={() => void share(title)} />
            </div>
          </div>
        </div>
      </PageContainer>

      <PageContainer className="mt-8 lg:mt-16">
        <SegmentedControl
          label={t('recipe.method')}
          value={tab}
          onChange={setTab}
          options={[
            { value: 'ingredients', label: t('recipe.ingredients') },
            { value: 'method', label: t('recipe.method') },
          ]}
          className="mb-6 flex w-full lg:hidden"
        />

        <div className="lg:grid lg:grid-cols-[minmax(20rem,24rem)_1fr] lg:items-start lg:gap-14">
          <aside className={tab === 'ingredients' ? 'block' : 'hidden lg:block'}>
            <div className="lg:sticky lg:top-24 lg:rounded-card lg:border lg:border-line lg:bg-surface lg:p-6">
              <IngredientList ingredients={recipe.ingredients} baseServings={recipe.servings} servings={servings} onServingsChange={setServings} />
              {recipe.equipment.length > 0 && (
                <div className="mt-6 border-t border-line pt-5">
                  <h3 className="mb-3 text-sm font-bold">{t('recipe.equipment')}</h3>
                  <div className="flex flex-wrap gap-2">
                    {recipe.equipment.map((item) => (
                      <span key={item.en} className="rounded-full bg-sand px-3 py-1.5 text-[0.8125rem] font-medium text-ink-soft">
                        {l(item)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>

          <section className={tab === 'method' ? 'block' : 'hidden lg:block'}>
            <MethodSteps steps={recipe.steps} />
            <Link
              to={`/ai?recipe=${recipe.slug}`}
              className="mt-10 flex items-center gap-4 rounded-card border border-line bg-surface p-4 transition-shadow hover:shadow-card"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                <Sparkles className="size-5" />
              </span>
              <span className="flex-1">
                <span className="block text-[0.9375rem] font-bold">{t('recipe.askAi')}</span>
                <span className="block text-sm text-muted">{t('home.assistantBody')}</span>
              </span>
            </Link>
          </section>
        </div>
      </PageContainer>

      {/* Mobile sticky call to action */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line/80 bg-surface/94 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-xl gap-3">
          <ButtonLink to={`/ai?recipe=${recipe.slug}`} variant="outline" size="lg" className="w-13 px-0" aria-label={t('recipe.askAi')}>
            <Sparkles className="size-5 text-primary" />
          </ButtonLink>
          <ButtonLink to={cookHref} size="lg" className="flex-1" leadingIcon={<ChefHat className="size-5" />}>
            {cookLabel}
          </ButtonLink>
        </div>
      </div>
    </article>
  )
}

function RecipeDetailSkeleton() {
  return (
    <PageContainer className="max-lg:px-0 lg:pt-14">
      <div className="lg:grid lg:grid-cols-[1.15fr_1fr] lg:gap-14">
        <Skeleton className="aspect-[4/3.6] rounded-none lg:aspect-[4/3.4] lg:rounded-[2rem]" />
        <div className="space-y-4 px-4 pt-6 lg:px-0">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-20 w-full rounded-card" />
        </div>
      </div>
    </PageContainer>
  )
}
