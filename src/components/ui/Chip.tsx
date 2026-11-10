import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface ChipProps extends ComponentProps<'button'> {
  selected?: boolean
  icon?: ReactNode
}

/** Toggleable pill used for filters and quick choices. */
export function Chip({ selected, icon, className, children, type = 'button', ...props }: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cn(
        'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors duration-200 focus-visible:outline-none focus-visible:shadow-ring [&_svg]:size-4',
        selected ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink',
        className,
      )}
      {...props}
    >
      {icon}
      {children}
    </button>
  )
}
