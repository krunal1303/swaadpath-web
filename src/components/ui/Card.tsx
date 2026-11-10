import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

interface CardProps extends ComponentProps<'div'> {
  padded?: boolean
  interactive?: boolean
}

export function Card({ padded = true, interactive, className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-card border border-line bg-surface',
        padded && 'p-5',
        interactive && 'transition-[box-shadow,transform,border-color] duration-300 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-card',
        className,
      )}
      {...props}
    />
  )
}

export function CardHeader({ title, description, action, className }: { title: string; description?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('mb-4 flex items-start justify-between gap-4', className)}>
      <div>
        <h3 className="text-base font-bold">{title}</h3>
        {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      </div>
      {action}
    </div>
  )
}
