import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { storage } from '@/lib/storage'
import type { Locale } from '@/types/domain'
import en from './locales/en'
import hi from './locales/hi'

const STORAGE_KEY = 'swaadpath.locale'

export const supportedLocales: Locale[] = ['en', 'hi']

function initialLocale(): Locale {
  const saved = storage.get<Locale | null>(STORAGE_KEY, null)
  if (saved && supportedLocales.includes(saved)) return saved
  return navigator.language.toLowerCase().startsWith('hi') ? 'hi' : 'en'
}

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, hi: { translation: hi } },
  lng: initialLocale(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
  // Some units (e.g. "pcs") intentionally render as an empty label.
  returnEmptyString: true,
})

function syncDocument(locale: string) {
  document.documentElement.lang = locale
}

syncDocument(i18n.language)
i18n.on('languageChanged', (locale) => {
  syncDocument(locale)
  storage.set(STORAGE_KEY, locale)
})

export default i18n
