import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/**
 * Horizontal, snap-scrolling row that bleeds to the screen edge on mobile
 * (so users see there is more to swipe) and can become a grid on larger screens.
 */
export function Rail({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <div
      role="list"
      aria-label={label}
      className={cn('scrollbar-none -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:scroll-px-6 sm:px-6 md:-mx-8 md:scroll-px-8 md:px-8', className)}
    >
      {children}
    </div>
  )
}

export function RailItem({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div role="listitem" className={cn('shrink-0 snap-start', className)}>
      {children}
    </div>
  )
}
