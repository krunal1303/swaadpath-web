import { useTranslation } from 'react-i18next'

/** A translate function that accepts keys built at runtime (statuses, units…). The locale files are type-checked against each other instead. */
export type Translate = (key: string, options?: Record<string, unknown>) => string

export function useTr(): Translate {
  const { t } = useTranslation()
  return t as unknown as Translate
}
