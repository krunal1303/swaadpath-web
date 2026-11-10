import type { ComponentProps } from 'react'
import { Search, X } from 'lucide-react'
import { cn } from '@/lib/cn'

interface SearchFieldProps extends Omit<ComponentProps<'input'>, 'onChange' | 'value' | 'size'> {
  value: string
  onValueChange: (value: string) => void
  clearLabel?: string
  size?: 'md' | 'lg'
}

export function SearchField({ value, onValueChange, clearLabel = 'Clear search', size = 'md', className, ...props }: SearchFieldProps) {
  return (
    <div className={cn('relative', className)}>
      <Search className={cn('pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted', size === 'lg' ? 'left-4.5 size-5' : 'left-3.5 size-[1.1rem]')} aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        className={cn(
          'w-full appearance-none rounded-full border border-line bg-surface text-ink placeholder:text-subtle transition-[border-color,box-shadow] duration-200 hover:border-line-strong focus:border-primary focus:shadow-ring focus:outline-none [&::-webkit-search-cancel-button]:hidden',
          size === 'lg' ? 'h-14 pr-12 pl-12 text-base shadow-card' : 'h-11 pr-10 pl-10 text-[0.9375rem]',
        )}
        {...props}
      />
      {value && (
        <button
          type="button"
          onClick={() => onValueChange('')}
          aria-label={clearLabel}
          className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-sand hover:text-ink"
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  )
}
