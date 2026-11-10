import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import en from '@/i18n/locales/en'

type UnitKey = keyof typeof en.units

/** Localised unit label; unknown units are shown as-is. */
export function useUnitLabel() {
  const { t } = useTranslation()
  return useCallback((unit: string) => (unit in en.units ? t(`units.${unit as UnitKey}`) : unit), [t])
}
