import type { RecipeDraftContent } from '@/types/domain'

export interface Change {
  path: string
  kind: 'added' | 'removed' | 'changed'
  before: string | undefined
  after: string | undefined
  /** Changes the cooking itself (quantities, units, scaling, servings, times, steps' timers): these can retire a Kitchen Tested badge. */
  cooking: boolean
  /** Changes the source or attribution. */
  source: boolean
}

function flatten(value: unknown, path: string, out: Map<string, string>): void {
  if (value === null || value === undefined) return
  if (Array.isArray(value)) {
    value.forEach((item, index) => flatten(item, path === '' ? String(index) : `${path}.${index}`, out))
    out.set(path === '' ? 'length' : `${path}.length`, String(value.length))
    return
  }
  if (typeof value === 'object') {
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) flatten(item, path === '' ? key : `${path}.${key}`, out)
    return
  }
  out.set(path, String(value))
}

const COOKING = [/^(servings|maxBatchServings|preparationTime|cookingTime)$/, /^ingredients\.(length|\d+\.(ingredientId|quantity|quantityMax|unit|pieceSize|scalingMode|isOptional))$/, /^steps\.(length|\d+\.(stepNumber|durationSeconds|temperatureC|heatLevel))$/]

/**
 * A readable list of what differs between the live version and a draft (or any two versions). It is a review aid: the
 * server decides what counts for the Kitchen Tested badge (the cooking fingerprint plus the reviewer's confirmation).
 */
export function diffContent(before: RecipeDraftContent | null | undefined, after: RecipeDraftContent): Change[] {
  const a = new Map<string, string>()
  const b = new Map<string, string>()
  if (before) flatten(before, '', a)
  flatten(after, '', b)
  a.delete('schemaVersion')
  b.delete('schemaVersion')
  const paths = [...new Set([...a.keys(), ...b.keys()])].sort((x, y) => x.localeCompare(y, undefined, { numeric: true }))
  const changes: Change[] = []
  for (const path of paths) {
    const x = a.get(path)
    const y = b.get(path)
    if (x === y) continue
    changes.push({
      path,
      kind: x === undefined ? 'added' : y === undefined ? 'removed' : 'changed',
      before: x,
      after: y,
      cooking: COOKING.some((pattern) => pattern.test(path)),
      source: path.startsWith('source.'),
    })
  }
  return changes
}
