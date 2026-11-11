import { BadgeCheck, ExternalLink } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/hooks/useLocale'
import type { RecipeDetail } from '@/types/domain'
import { formatShortDate } from '../../amounts'

type Translate = (key: string, options?: Record<string, unknown>) => string

/** Where the recipe comes from, under what licence, who gets credit, and whether it has been tested by a person. */
export function AttributionBlock({ recipe }: { recipe: RecipeDetail }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const tr = t as unknown as Translate
  const { source, quality } = recipe
  const sourceName = source.type === 'COMMUNITY' ? (source.originalAuthor ?? source.name ?? recipe.author.name) : (source.name ?? '')
  const credits = [...recipe.images, ...recipe.steps.flatMap((step) => step.images)].flatMap((image) => (image.credit ? [image.credit] : []))
  const uniqueCredits = [...new Map(credits.map((credit) => [credit.name, credit])).values()]

  return (
    <section aria-labelledby="about-recipe" className="mt-10 rounded-card border border-line bg-surface p-5">
      <h2 id="about-recipe" className="text-base font-bold">
        {t('recipe.about')}
      </h2>

      {quality.status === 'KITCHEN_TESTED' && quality.kitchenTest && (
        <p className="mt-3 flex items-start gap-2.5 text-sm text-ink-soft">
          <BadgeCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
          <span>
            <strong className="font-semibold text-ink">{t('recipe.kitchenTested')}.</strong>{' '}
            {t('recipe.kitchenTestedBody', { count: quality.kitchenTest.servingsTested, date: formatShortDate(quality.kitchenTest.testedOn, locale) })}
          </span>
        </p>
      )}
      {quality.status === 'SOURCE_REVIEWED' && <p className="mt-3 text-sm text-ink-soft">{t('recipe.sourceChecked')}.</p>}

      <p className="mt-3 text-sm text-ink-soft">{tr(`recipe.source${source.type}`, { name: sourceName })}</p>
      {source.attribution && <p className="mt-1 text-sm text-ink-soft">{source.attribution}</p>}
      <p className="mt-1 text-sm text-muted">
        {t('recipe.license', { name: source.license.name })}
        {source.license.url && (
          <a href={source.license.url} target="_blank" rel="noreferrer noopener" className="ml-1.5 inline-flex items-center gap-0.5 text-primary hover:text-primary-dark">
            <ExternalLink className="size-3.5" aria-hidden="true" />
            <span className="sr-only">{source.license.name}</span>
          </a>
        )}
      </p>
      {source.url && (
        <p className="mt-1 text-sm">
          <a href={source.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-primary hover:text-primary-dark">
            {t('recipe.viewSource')}
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        </p>
      )}
      {source.aiAssisted && <p className="mt-1 text-sm text-muted">{t('recipe.aiAssisted')}</p>}
      {uniqueCredits.map((credit) => (
        <p key={credit.name} className="mt-1 text-sm text-muted">
          {credit.url ? (
            <a href={credit.url} target="_blank" rel="noreferrer noopener" className="text-primary hover:text-primary-dark">
              {t('recipe.photoBy', { name: credit.name })}
            </a>
          ) : (
            t('recipe.photoBy', { name: credit.name })
          )}
        </p>
      ))}
    </section>
  )
}
