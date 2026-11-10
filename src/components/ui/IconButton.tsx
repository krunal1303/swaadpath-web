import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/cn'

type Tone = 'plain' | 'surface' | 'glass' | 'primary'

const tones: Record<Tone, string> = {
  plain: 'text-ink-soft hover:bg-sand',
  surface: 'bg-surface text-ink border border-line hover:border-line-strong shadow-card',
  glass: 'bg-white/85 text-ink backdrop-blur-md hover:bg-white shadow-[0_4px_14px_-6px_rgb(0_0_0/0.3)]',
  primary: 'bg-primary text-white hover:bg-primary-dark',
}

interface IconButtonProps extends ComponentProps<'button'> {
  /** Accessible label — icon buttons must always have one. */
  label: string
  icon: ReactNode
  tone?: Tone
  size?: 'sm' | 'md' | 'lg'
}

export function IconButton({ label, icon, tone = 'plain', size = 'md', className, type = 'button', ...props }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full transition-colors duration-200 active:scale-95 disabled:opacity-40 focus-visible:outline-none focus-visible:shadow-ring',
        size === 'sm' && 'size-8 [&_svg]:size-4',
        size === 'md' && 'size-10 [&_svg]:size-[1.15rem]',
        size === 'lg' && 'size-12 [&_svg]:size-5',
        tones[tone],
        className,
      )}
      {...props}
    >
      {icon}
    </button>
  )
}
