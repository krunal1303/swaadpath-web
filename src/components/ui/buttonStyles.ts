import { cn } from '@/lib/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'inverse'
export type ButtonSize = 'sm' | 'md' | 'lg'

const base =
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-[background-color,border-color,color,box-shadow,transform] duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:shadow-ring'

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-white hover:bg-primary-dark shadow-[0_6px_16px_-8px_rgb(169_79_45/0.6)]',
  secondary: 'bg-primary-soft text-primary-dark hover:bg-[#f2dccf]',
  outline: 'border border-line-strong bg-surface text-ink hover:border-ink/30 hover:bg-sand/60',
  ghost: 'text-ink-soft hover:bg-sand',
  danger: 'bg-danger text-white hover:bg-[#9b3a31]',
  inverse: 'bg-white text-ink hover:bg-canvas',
}

const sizes: Record<ButtonSize, string> = {
  sm: 'h-9 px-4 text-sm',
  md: 'h-11 px-5 text-[0.9375rem]',
  lg: 'h-13 px-7 text-base',
}

export function buttonClasses({ variant = 'primary', size = 'md', block }: { variant?: ButtonVariant; size?: ButtonSize; block?: boolean }) {
  return cn(base, variants[variant], sizes[size], block && 'w-full')
}
