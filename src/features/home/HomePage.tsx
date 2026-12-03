import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { PageContainer, SectionHeader } from '@/components/layout/PageContainer'
import { Rail, RailItem } from '@/components/layout/Rail'
import { ErrorState } from '@/components/ui'
import { ContinueCookingCard } from '@/features/library/components/ContinueCookingCard'
import { useCookingSessions } from '@/features/library/api'
import { useRecipes } from '@/features/recipes/api'
import { GYM_CATEGORY } from '@/features/gym/constants'
import { RecipeCard, RecipeCardSkeleton } from '@/features/recipes/components/RecipeCard'
import { CategoryRail } from './components/CategoryRail'
import { HomeHero } from './components/HomeHero'

function SeeAll({ to }: { to: string }) {
  const { t } = useTranslation()
  return (
    <Link to={to} className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-primary hover:text-primary-dark">
      {t('common.seeAll')}
      <ArrowRight className="size-4" />
    </Link>
  )
}

export default function HomePage() {
  const { t } = useTranslation()
  const featured = useRecipes({ featured: true, sort: 'newest', pageSize: 6 })
  const popular = useRecipes({ sort: 'popular', difficulty: 'easy', pageSize: 8 })
  const quick = useRecipes({ sort: 'quickest', maxTime: 20, pageSize: 4 })
  // Gym & Fitness: shown only when the catalogue has gym recipes, so a catalogue without them looks exactly as before.
  const gym = useRecipes({ category: GYM_CATEGORY, sort: 'newest', pageSize: 4 })
  const inProgress = useCookingSessions('in_progress')
  const resume = inProgress.data?.items[0]

  return (
    <PageContainer className="space-y-10 pb-10 md:space-y-16 md:pb-20">
      <HomeHero>{resume && <ContinueCookingCard session={resume} />}</HomeHero>

      <CategoryRail />

      <section>
        <SectionHeader title={t('home.featured')} action={<SeeAll to="/explore?sort=newest" />} />
        {featured.isError ? (
          <ErrorState onRetry={() => void featured.refetch()} />
        ) : (
          <Rail label={t('home.featured')} className="md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0">
            {(featured.data?.items.slice(0, 3) ?? Array.from({ length: 3 }, () => null)).map((recipe, i) => (
              <RailItem key={recipe?.slug ?? i} className="w-[78%] sm:w-[46%] md:w-auto">
                {recipe ? <RecipeCard recipe={recipe} variant="feature" priority={i === 0} /> : <RecipeCardSkeleton variant="feature" />}
              </RailItem>
            ))}
          </Rail>
        )}
      </section>

      <section>
        <SectionHeader title={t('home.popular')} action={<SeeAll to="/explore?difficulty=easy" />} />
        {popular.isError ? (
          <ErrorState onRetry={() => void popular.refetch()} />
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-4 md:gap-x-6 md:gap-y-10">
            {popular.data
              ? popular.data.items.slice(0, 4).map((recipe) => <RecipeCard key={recipe.slug} recipe={recipe} />)
              : Array.from({ length: 4 }, (_, i) => <RecipeCardSkeleton key={i} />)}
          </div>
        )}
      </section>

      {gym.data && gym.data.items.length > 0 && (
        <section>
          <SectionHeader title={t('gym.homeTitle')} action={<SeeAll to="/gym" />} />
          <p className="-mt-2 mb-4 text-sm text-muted">{t('home.gymBody')}</p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-4 md:gap-x-6 md:gap-y-10">
            {gym.data.items.slice(0, 4).map((recipe) => (
              <RecipeCard key={recipe.slug} recipe={recipe} showNutrition />
            ))}
          </div>
        </section>
      )}

      <section>
        <SectionHeader title={t('home.quickTitle')} action={<SeeAll to="/explore?time=20&sort=quickest" />} />
        <div className="grid gap-5 md:grid-cols-2 md:gap-x-10">
          {quick.data
            ? quick.data.items.map((recipe) => <RecipeCard key={recipe.slug} recipe={recipe} variant="compact" />)
            : Array.from({ length: 4 }, (_, i) => <RecipeCardSkeleton key={i} variant="compact" />)}
        </div>
      </section>
    </PageContainer>
  )
}
