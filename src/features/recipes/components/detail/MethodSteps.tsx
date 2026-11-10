import { Lightbulb, Timer } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/hooks/useLocale'
import type { RecipeStep } from '@/types/domain'

/** Read-through view of the method. Cooking mode shows one step at a time. */
export function MethodSteps({ steps }: { steps: RecipeStep[] }) {
  const { t } = useTranslation()
  const { l } = useLocale()

  return (
    <div>
      <h2 className="mb-5 text-xl font-bold">
        {t('recipe.method')} <span className="font-medium text-muted">· {t('common.steps', { count: steps.length })}</span>
      </h2>
      <ol className="relative space-y-7">
        {steps.map((step, index) => (
          <li key={step.id} className="relative flex gap-4">
            {/* Connector line between step numbers */}
            {index < steps.length - 1 && <span className="absolute top-10 bottom-[-1.5rem] left-[1.0625rem] w-px bg-line" aria-hidden="true" />}
            <span className="relative flex size-[2.125rem] shrink-0 items-center justify-center rounded-full bg-primary-soft font-display text-sm font-extrabold text-primary-dark">
              {step.order}
            </span>
            <div className="min-w-0 flex-1 pt-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h3 className="text-base font-bold">{l(step.title)}</h3>
                {step.timerMinutes && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted">
                    <Timer className="size-3.5" />
                    {t('common.minutes', { count: step.timerMinutes })}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink-soft">{l(step.instruction)}</p>
              {step.tip && (
                <p className="mt-3 flex gap-2.5 rounded-xl bg-warning-soft/70 px-3.5 py-2.5 text-sm leading-relaxed text-[#6d4a12]">
                  <Lightbulb className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
                  <span>
                    <strong className="font-semibold">{t('recipe.tip')}:</strong> {l(step.tip)}
                  </span>
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
