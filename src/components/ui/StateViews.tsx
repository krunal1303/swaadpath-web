import type { ReactNode } from 'react'
import { CloudOff, RotateCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { Button } from './Button'

interface EmptyStateProps {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
  className?: string
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-14 text-center', className)}>
      {icon && <div className="mb-5 flex size-16 items-center justify-center rounded-full bg-primary-tint text-primary [&_svg]:size-7">{icon}</div>}
      <h3 className="text-lg font-bold">{title}</h3>
      {description && <p className="mt-1.5 max-w-xs text-[0.9375rem] leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

interface ErrorStateProps {
  title?: string
  description?: string
  onRetry?: () => void
  className?: string
}

export function ErrorState({ title, description, onRetry, className }: ErrorStateProps) {
  const { t } = useTranslation()
  return (
    <EmptyState
      className={className}
      icon={<CloudOff />}
      title={title ?? t('common.errorTitle')}
      description={description ?? t('common.errorBody')}
      action={
        onRetry && (
          <Button variant="outline" onClick={onRetry} leadingIcon={<RotateCw className="size-4" />}>
            {t('common.retry')}
          </Button>
        )
      }
    />
  )
}
