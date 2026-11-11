import type { Translate } from './tr'

/** "cup(s)", "g", "to taste": the unit text for a contribution line. */
export function unitLabel(tr: Translate, unit: string | undefined, quantity?: number): string {
  if (unit === undefined) return ''
  if (unit === 'PIECE') return tr('contribute.fields.pieces')
  return tr(`units.${unit}`, { count: quantity ?? 2 })
}

/** "north-indian" becomes the translated cuisine name when we have one, otherwise a tidied-up slug. */
export function cuisineName(tr: Translate, slug: string): string {
  const key = `cuisine.${slug}`
  const translated = tr(key)
  return translated === key ? slug.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()) : translated
}
