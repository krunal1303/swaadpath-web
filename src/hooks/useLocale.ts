import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import type { Locale } from '@/types/domain'

/** The current locale. API content is requested in this language (`?lang=`), so it is part of every data query key. */
export function useLocale() {
  const { i18n } = useTranslation()
  const locale: Locale = i18n.resolvedLanguage === 'hi' ? 'hi' : 'en'
  const setLocale = useCallback((next: Locale) => i18n.changeLanguage(next), [i18n])
  return { locale, setLocale }
}
