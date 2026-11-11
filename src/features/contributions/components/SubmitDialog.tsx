import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Input, Modal } from '@/components/ui'
import type { ContributionSubmitInput, ContributionTerms } from '@/types/domain'
import { LIMITS } from '../form'
import { useTr } from '../tr'

const DECLARATIONS = ['ownOrFamilyRecipe', 'notCopiedFromPublishedWork', 'grantLicence', 'adultOrGuardianConsent'] as const

interface Props {
  open: boolean
  onClose: () => void
  terms: ContributionTerms
  initialCreditName?: string
  pending: boolean
  /** A problem from the last attempt, already translated. */
  error?: string | undefined
  onConfirm: (input: Pick<ContributionSubmitInput, 'creditName' | 'termsVersion' | 'confirmations'>) => void
}

/**
 * The consent step. The terms shown here are served by the API with their version; while they are a draft this says so
 * plainly. The credit name is chosen here and is never pre-filled from the account name or email.
 */
export function SubmitDialog({ open, onClose, terms, initialCreditName = '', pending, error, onConfirm }: Props) {
  const { t } = useTranslation()
  const tr = useTr()
  const [creditName, setCreditName] = useState(initialCreditName)
  const [checked, setChecked] = useState<Record<(typeof DECLARATIONS)[number], boolean>>({ ownOrFamilyRecipe: false, notCopiedFromPublishedWork: false, grantLicence: false, adultOrGuardianConsent: false })

  const name = creditName.trim()
  const nameProblem = name.length > 0 && (name.length < 2 || name.length > LIMITS.creditName || name.includes('@'))
  const ready = name.length >= 2 && !nameProblem && DECLARATIONS.every((key) => checked[key])

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('contribute.submit.title')}
      description={t('contribute.submit.intro')}
      closeLabel={t('common.close')}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            {t('common.cancel')}
          </Button>
          <Button
            loading={pending}
            disabled={!ready}
            onClick={() => onConfirm({ creditName: name, termsVersion: terms.version, confirmations: { ownOrFamilyRecipe: true, notCopiedFromPublishedWork: true, grantLicence: true, adultOrGuardianConsent: true } })}
          >
            {t('contribute.submit.confirm')}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div role="note" className="rounded-tile border border-warning/40 bg-warning-soft px-4 py-3 text-sm font-medium text-warning">
          {t('contribute.draftTerms')}
        </div>

        <section aria-labelledby="terms-heading">
          <h3 id="terms-heading" className="mb-2 text-sm font-bold">
            {t('contribute.submit.termsHeading', { version: terms.version })}
          </h3>
          <div tabIndex={0} className="max-h-48 overflow-y-auto rounded-tile border border-line bg-sand/50 p-3 text-sm leading-relaxed whitespace-pre-line">
            {terms.text}
          </div>
        </section>

        <Input
          label={t('contribute.submit.credit')}
          hint={t('contribute.submit.creditHint')}
          value={creditName}
          maxLength={LIMITS.creditName}
          autoComplete="off"
          error={nameProblem ? t('contribute.errors.creditInvalid') : undefined}
          onChange={(e) => setCreditName(e.target.value)}
        />

        <fieldset className="space-y-2.5">
          <legend className="mb-1 text-sm font-medium text-ink-soft">{t('contribute.submit.declarations')}</legend>
          {DECLARATIONS.map((key) => (
            <label key={key} className="flex items-start gap-3 text-[0.9375rem] leading-snug">
              <input type="checkbox" className="mt-1 size-4 accent-[var(--color-primary)]" checked={checked[key]} onChange={(e) => setChecked({ ...checked, [key]: e.target.checked })} />
              <span>{tr(`contribute.submit.${key}`)}</span>
            </label>
          ))}
        </fieldset>

        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
      </div>
    </Modal>
  )
}
