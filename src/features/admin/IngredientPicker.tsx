import { useId, useState } from 'react'
import { Input } from '@/components/ui'
import { cn } from '@/lib/cn'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import type { AdminIngredient } from '@/types/domain'
import { useAdminIngredients } from './api'

interface Props {
  label: string
  /** The chosen ingredient's display name (empty when none is chosen). */
  name: string
  hasValue: boolean
  error?: string | undefined
  disabled?: boolean
  onPick: (ingredient: AdminIngredient) => void
}

/**
 * A searchable ingredient picker: type part of a name, pick from the matches. Searches the catalogue on the server
 * (active ingredients only), so it stays usable as the catalogue grows; nothing external is involved.
 */
export function IngredientPicker({ label, name, hasValue, error, disabled = false, onPick }: Props) {
  const listId = useId()
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState(false)
  const query = useDebouncedValue(text.trim(), 200)
  const results = useAdminIngredients({ q: query, active: true, pageSize: 8 }, open && typed && query.length > 0)

  const items = results.data?.items ?? []
  return (
    <div className="relative">
      <Input
        label={label}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        value={typed ? text : name}
        disabled={disabled}
        placeholder="Search ingredients…"
        error={error}
        hint={hasValue ? undefined : 'Type to search the catalogue'}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onChange={(e) => {
          setTyped(true)
          setText(e.target.value)
          setOpen(true)
        }}
      />
      {open && typed && query.length > 0 && (
        <ul id={listId} role="listbox" aria-label={`${label} matches`} className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-line bg-surface py-1 shadow-float">
          {results.isLoading && <li className="px-3.5 py-2 text-sm text-muted">Searching…</li>}
          {!results.isLoading && items.length === 0 && <li className="px-3.5 py-2 text-sm text-muted">No ingredient matches “{query}”. Add it under Ingredients first.</li>}
          {items.map((ingredient) => (
            <li
              key={ingredient.id}
              role="option"
              aria-selected={ingredient.translations.en?.name === name}
              className={cn('cursor-pointer px-3.5 py-2 text-sm hover:bg-sand')}
              onMouseDown={(e) => {
                e.preventDefault()
                setTyped(false)
                setOpen(false)
                onPick(ingredient)
              }}
            >
              <span className="font-medium">{ingredient.translations.en?.name ?? ingredient.slug}</span>
              {ingredient.translations.hi && <span className="ml-2 text-muted">{ingredient.translations.hi.name}</span>}
              <span className="ml-2 text-xs text-muted">{ingredient.category.toLowerCase()}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
