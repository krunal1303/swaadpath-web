import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** Standard client page width and gutters. */
export function PageContainer({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('mx-auto w-full max-w-6xl px-4 sm:px-6 md:px-8', className)} {...props} />
}

interface PageHeaderProps {
  title: string
  subtitle?: string
  actions?: ReactNode
  className?: string
}

export function PageHeader({ title, subtitle, actions, className }: PageHeaderProps) {
  return (
    <header className={cn('flex items-end justify-between gap-4 pt-6 pb-5 md:pt-10 md:pb-7', className)}>
      <div className="min-w-0">
        <h1 className="text-[1.75rem] leading-tight font-extrabold md:text-[2.25rem]">{title}</h1>
        {subtitle && <p className="mt-1 text-[0.9375rem] text-muted md:text-base">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  )
}

interface SectionHeaderProps {
  title: string
  action?: ReactNode
  className?: string
}

export function SectionHeader({ title, action, className }: SectionHeaderProps) {
  return (
    <div className={cn('mb-4 flex items-center justify-between gap-4', className)}>
      <h2 className="text-lg font-bold md:text-xl">{title}</h2>
      {action}
    </div>
  )
}
