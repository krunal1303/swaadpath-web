import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, CookingPot, Lightbulb, Timer, X } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Button, ButtonLink, EmptyState, ErrorState, IconButton, Skeleton, useToast } from '@/components/ui'
import { useCompleteCooking, useStartCooking, useUpdateCooking } from '@/features/library/api'
import { useRecipe } from '@/features/recipes/api'
import { IngredientList } from '@/features/recipes/components/detail/IngredientList'
import { MAX_SERVINGS, MIN_SERVINGS } from '@/features/recipes/scaling'
import { cn } from '@/lib/cn'
import { isApiError } from '@/services'
import type { RecipeDetail } from '@/types/domain'

/**
 * Step-by-step cooking. Opening it starts the recipe (or resumes where the user left off); every step change and the
 * chosen servings are saved to the server, so the progress is the same on every device.
 */
export default function CookPage() {
  const { slug } = useParams()
  const { t } = useTranslation()
  const recipe = useRecipe(slug)

  if (recipe.isLoading) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-8" aria-busy="true">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-48 w-full rounded-card" />
      </div>
    )
  }
  if (recipe.isError || !recipe.data) {
    const notFound = isApiError(recipe.error) && recipe.error.isNotFound
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        {notFound ? (
          <EmptyState title={t('recipe.notFoundTitle')} description={t('recipe.notFoundBody')} action={<ButtonLink to="/explore">{t('favorites.browse')}</ButtonLink>} />
        ) : (
          <ErrorState onRetry={() => void recipe.refetch()} />
        )}
      </div>
    )
  }
  return <Cooking key={recipe.data.slug} recipe={recipe.data} />
}

function Cooking({ recipe }: { recipe: RecipeDetail }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const toast = useToast()
  const start = useStartCooking()
  const update = useUpdateCooking(recipe.slug)
  const complete = useCompleteCooking()

  const [step, setStep] = useState(1)
  const [servings, setServings] = useState(recipe.servings)
  const [ready, setReady] = useState(false)
  const [finished, setFinished] = useState(false)
  const [showIngredients, setShowIngredients] = useState(false)
  const started = useRef(false)

  // Start or resume once (the server call is idempotent, so a second call in development StrictMode is harmless).
  useEffect(() => {
    if (started.current) return
    started.current = true
    start.mutate(
      { slug: recipe.slug },
      {
        onSuccess: (session) => {
          setStep(Math.min(Math.max(session.currentStep, 1), recipe.steps.length))
          setServings(session.servings ?? recipe.servings)
          setReady(true)
        },
      },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const total = recipe.steps.length
  const current = recipe.steps[step - 1]

  const save = (change: { currentStep?: number; servings?: number | null }) =>
    update.mutate(change, { onError: () => toast.show(t('cooking.saveError')) })

  const goTo = (next: number) => {
    const bounded = Math.min(Math.max(next, 1), total)
    setStep(bounded)
    save({ currentStep: bounded })
  }

  const changeServings = (value: number) => {
    const bounded = Math.min(Math.max(value, MIN_SERVINGS), MAX_SERVINGS)
    setServings(bounded)
    // The recipe's own serving count is stored as "no choice" (null).
    save({ servings: bounded === recipe.servings ? null : bounded })
  }

  const finish = () =>
    complete.mutate(recipe.slug, {
      onSuccess: () => setFinished(true),
      onError: () => toast.show(t('cooking.saveError')),
    })

  if (start.isError) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <ErrorState title={t('cooking.startError')} description="" onRetry={() => window.location.reload()} />
      </div>
    )
  }
  if (!ready) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-8" aria-busy="true">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-48 w-full rounded-card" />
      </div>
    )
  }

  if (finished) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
        <div className="mb-5 flex size-20 items-center justify-center rounded-full bg-success-soft text-success">
          <Check className="size-10" strokeWidth={2.5} />
        </div>
        <h1 className="text-[1.75rem] font-extrabold">{t('cooking.doneTitle')}</h1>
        <p className="mt-2 text-muted">{t('cooking.doneBody', { recipe: recipe.name })}</p>
        <div className="mt-8 flex w-full flex-col gap-3">
          <ButtonLink to={`/recipes/${recipe.slug}`} size="lg">
            {t('cooking.backToRecipe')}
          </ButtonLink>
          <ButtonLink to="/explore" variant="outline" size="lg">
            {t('cooking.exploreMore')}
          </ButtonLink>
        </div>
      </div>
    )
  }

  const isLast = step === total
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
      <header className="flex items-center gap-3 py-2">
        <IconButton label={t('cooking.exit')} icon={<X />} tone="surface" onClick={() => void navigate(`/recipes/${recipe.slug}`)} />
        <div className="min-w-0 flex-1">
          <Link to={`/recipes/${recipe.slug}`} className="block truncate py-1.5 text-sm font-bold">
            {recipe.name}
          </Link>
          <p className="text-xs font-medium text-muted tabular-nums">{t('cooking.stepOf', { current: step, total })}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowIngredients((open) => !open)}
          aria-expanded={showIngredients}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-sm font-semibold"
        >
          <CookingPot className="size-4" aria-hidden="true" />
          {t('cooking.ingredients')}
        </button>
      </header>

      <div className="h-1.5 overflow-hidden rounded-full bg-sand" role="progressbar" aria-valuenow={step} aria-valuemin={1} aria-valuemax={total} aria-label={t('cooking.stepOf', { current: step, total })}>
        <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${(step / total) * 100}%` }} />
      </div>

      {showIngredients && (
        <div className="mt-4 rounded-card border border-line bg-surface p-4">
          <IngredientList recipe={recipe} servings={servings} onServingsChange={changeServings} readOnly />
        </div>
      )}

      <main className="flex-1 py-8" aria-live="polite">
        {current && (
          <article key={current.stepNumber}>
            <p className="font-display text-sm font-extrabold tracking-wide text-primary uppercase">{t('cooking.stepOf', { current: step, total })}</p>
            <h1 className="mt-2 text-[1.75rem] leading-tight font-extrabold md:text-[2.25rem]">{current.title}</h1>
            <p className="mt-4 text-lg leading-relaxed text-ink-soft">{current.instruction}</p>
            {current.durationSeconds && (
              <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-sand px-3.5 py-1.5 text-sm font-semibold text-ink-soft">
                <Timer className="size-4" aria-hidden="true" />
                {t('cooking.duration', { count: Math.max(1, Math.round(current.durationSeconds / 60)) })}
              </p>
            )}
            {current.tips && (
              <p className="mt-5 flex gap-2.5 rounded-xl bg-warning-soft/70 px-3.5 py-3 text-[0.9375rem] leading-relaxed text-[#6d4a12]">
                <Lightbulb className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
                <span>
                  <strong className="font-semibold">{t('recipe.tip')}:</strong> {current.tips}
                </span>
              </p>
            )}
            {servings !== recipe.servings && <p className="mt-6 text-sm text-muted">{t('cooking.servingsNote', { count: recipe.servings })}</p>}
          </article>
        )}
      </main>

      <footer className={cn('flex gap-3 border-t border-line/80 pt-4')}>
        <Button variant="outline" size="lg" className="min-w-0 flex-1 px-4 sm:px-7" onClick={() => goTo(step - 1)} disabled={step === 1} leadingIcon={<ArrowLeft className="size-5" />}>
          {t('cooking.previous')}
        </Button>
        {isLast ? (
          <Button size="lg" className="min-w-0 flex-1 px-4 sm:px-7" onClick={finish} loading={complete.isPending} leadingIcon={<Check className="size-5" />}>
            {t('cooking.finish')}
          </Button>
        ) : (
          <Button size="lg" className="min-w-0 flex-1 px-4 sm:px-7" onClick={() => goTo(step + 1)} trailingIcon={<ArrowRight className="size-5" />}>
            {t('cooking.next')}
          </Button>
        )}
      </footer>
    </div>
  )
}
