const fractions: Array<[number, string]> = [
  [0.25, '¼'],
  [0.333, '⅓'],
  [0.5, '½'],
  [0.666, '⅔'],
  [0.75, '¾'],
]

/** Kitchen-friendly quantity: 1.5 → "1½", 0.25 → "¼", 333.3 → "335". */
export function formatQuantity(value: number): string {
  if (value >= 20) return String(Math.round(value / 5) * 5)
  const whole = Math.floor(value)
  const rest = value - whole
  if (rest < 0.08) return String(whole || value.toFixed(1))
  if (rest > 0.92) return String(whole + 1)
  const [, glyph] = fractions.reduce((best, current) => (Math.abs(current[0] - rest) < Math.abs(best[0] - rest) ? current : best))
  return whole ? `${whole}${glyph}` : glyph
}

export function formatCompact(value: number, locale = 'en'): string {
  return new Intl.NumberFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(value)
}

export function formatNumber(value: number, locale = 'en'): string {
  return new Intl.NumberFormat(locale === 'hi' ? 'hi-IN' : 'en-IN').format(value)
}

export function formatDate(iso: string, locale = 'en', options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }): string {
  return new Intl.DateTimeFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', options).format(new Date(iso))
}

/** "2 days ago", "yesterday", etc. */
export function formatRelative(iso: string, locale = 'en'): string {
  const diffMs = new Date(iso).getTime() - Date.now()
  const rtf = new Intl.RelativeTimeFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', { numeric: 'auto' })
  const minutes = Math.round(diffMs / 60000)
  if (Math.abs(minutes) < 60) return rtf.format(minutes, 'minute')
  const hours = Math.round(minutes / 60)
  if (Math.abs(hours) < 24) return rtf.format(hours, 'hour')
  const days = Math.round(hours / 24)
  if (Math.abs(days) < 7) return rtf.format(days, 'day')
  return formatDate(iso, locale)
}
