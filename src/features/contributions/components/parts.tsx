import { useTranslation } from 'react-i18next'
import { Badge, type BadgeTone } from '@/components/ui'
import { formatShortDate } from '@/features/recipes/amounts'
import { useLocale } from '@/hooks/useLocale'
import type { ContributionContent, ContributionStatus } from '@/types/domain'
import { unitLabel } from '../labels'
import { useTr } from '../tr'

const TONES: Record<ContributionStatus, BadgeTone> = {
  DRAFT: 'neutral',
  SUBMITTED: 'info',
  CHANGES_REQUESTED: 'warning',
  ACCEPTED: 'success',
  REJECTED: 'danger',
  WITHDRAWN: 'neutral',
}

export function StatusBadge({ status }: { status: ContributionStatus }) {
  const tr = useTr()
  return (
    <Badge tone={TONES[status]} dot data-status={status}>
      {tr(`contribute.status.${status}`)}
    </Badge>
  )
}

/** The contributor's text as the editor and the contributor read it back. Plain text only: nothing here is rendered as HTML. */
export function ContentView({ content }: { content: ContributionContent }) {
  const { t } = useTranslation()
  const tr = useTr()
  return (
    <div className="space-y-6">
      {content.description && <p className="text-[0.9375rem] leading-relaxed whitespace-pre-line">{content.description}</p>}

      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
        {content.servings !== undefined && (
          <Fact label={t('contribute.fields.servings')} value={String(content.servings)} />
        )}
        {content.preparationTime !== undefined && <Fact label={t('contribute.fields.prep')} value={t('common.minutes', { count: content.preparationTime })} />}
        {content.cookingTime !== undefined && <Fact label={t('contribute.fields.cook')} value={t('common.minutes', { count: content.cookingTime })} />}
        {content.difficulty && <Fact label={t('contribute.fields.difficulty')} value={tr(`difficulty.${content.difficulty}`)} />}
        {content.dietaryType && <Fact label={t('contribute.fields.diet')} value={tr(`diet.${content.dietaryType}`)} />}
        {content.categorySlug && <Fact label={t('contribute.fields.category')} value={content.categorySlug} />}
        {content.cuisine && <Fact label={t('contribute.fields.cuisine')} value={content.cuisine} />}
      </dl>

      <section>
        <h3 className="mb-2 text-base font-bold">{t('contribute.sections.ingredients')}</h3>
        <ul className="divide-y divide-line rounded-card border border-line bg-surface">
          {content.ingredients.map((line, index) => (
            <li key={index} className="flex flex-wrap items-baseline gap-x-3 px-4 py-2.5 text-[0.9375rem]">
              <span className="font-semibold">{line.name}</span>
              <span className="text-muted">
                {[line.quantity !== undefined ? String(line.quantity) : '', line.quantityMax !== undefined ? `– ${line.quantityMax}` : '', unitLabel(tr, line.unit, line.quantityMax ?? line.quantity)].filter(Boolean).join(' ')}
              </span>
              {line.note && <span className="text-sm text-muted italic">{line.note}</span>}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="mb-2 text-base font-bold">{t('contribute.sections.steps')}</h3>
        <ol className="space-y-3">
          {content.steps.map((step, index) => (
            <li key={index} className="flex gap-3 text-[0.9375rem] leading-relaxed">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary-dark" aria-hidden="true">
                {index + 1}
              </span>
              <p className="whitespace-pre-line">{step.instruction}</p>
            </li>
          ))}
        </ol>
      </section>

      {content.tips && (
        <section>
          <h3 className="mb-1 text-base font-bold">{t('contribute.fields.tips')}</h3>
          <p className="text-[0.9375rem] leading-relaxed whitespace-pre-line">{content.tips}</p>
        </section>
      )}
      {content.story && (
        <section>
          <h3 className="mb-1 text-base font-bold">{t('contribute.fields.story')}</h3>
          <p className="text-[0.9375rem] leading-relaxed whitespace-pre-line">{content.story}</p>
        </section>
      )}
      {content.provenance && (
        <section>
          <h3 className="mb-1 text-base font-bold">{t('contribute.sections.source')}</h3>
          <p className="text-[0.9375rem]">{tr(`contribute.origin.${content.provenance.origin}`)}</p>
          {content.provenance.note && <p className="mt-1 text-[0.9375rem] leading-relaxed whitespace-pre-line text-muted">{content.provenance.note}</p>}
        </section>
      )}
    </div>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  )
}

export function HistoryList({ events }: { events: { key: string; label: string; at: string; notes: string | null }[] }) {
  const { locale } = useLocale()
  if (events.length === 0) return null
  return (
    <ol className="space-y-3 border-l-2 border-line pl-4">
      {events.map((event) => (
        <li key={event.key}>
          <p className="text-sm font-semibold">
            {event.label} <span className="font-normal text-muted">· {formatShortDate(event.at, locale)}</span>
          </p>
          {event.notes && <p className="mt-1 rounded-tile bg-sand px-3 py-2 text-sm leading-relaxed whitespace-pre-line">{event.notes}</p>}
        </li>
      ))}
    </ol>
  )
}
