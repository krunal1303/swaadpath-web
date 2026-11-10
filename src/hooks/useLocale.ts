import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import type { Locale, Localized } from '@/types/domain'

/** Current locale plus `l()` for picking the right language out of API `Localized` content. */
export function useLocale() {
  const { i18n } = useTranslation()
  const locale: Locale = i18n.resolvedLanguage === 'hi' ? 'hi' : 'en'

  const l = useCallback((value: Localized | undefined) => (value ? value[locale] || value.en : ''), [locale])
  const setLocale = useCallback((next: Locale) => i18n.changeLanguage(next), [i18n])

  return { locale, l, setLocale }
}
