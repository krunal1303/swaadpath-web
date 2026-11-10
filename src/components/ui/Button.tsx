import type { ComponentProps, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import { cn } from '@/lib/cn'
import { buttonClasses, type ButtonSize, type ButtonVariant } from './buttonStyles'
import { Spinner } from './Spinner'

interface StyleProps {
  variant?: ButtonVariant
  size?: ButtonSize
  block?: boolean
  leadingIcon?: ReactNode
  trailingIcon?: ReactNode
}

interface ButtonProps extends ComponentProps<'button'>, StyleProps {
  loading?: boolean
}

export function Button({ variant, size, block, loading, leadingIcon, trailingIcon, className, children, disabled, type = 'button', ...props }: ButtonProps) {
  return (
    <button type={type} className={cn(buttonClasses({ variant, size, block }), className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading ? <Spinner className="size-4" /> : leadingIcon}
      {children}
      {!loading && trailingIcon}
    </button>
  )
}

type ButtonLinkProps = LinkProps & StyleProps

export function ButtonLink({ variant, size, block, leadingIcon, trailingIcon, className, children, ...props }: ButtonLinkProps) {
  return (
    <Link className={cn(buttonClasses({ variant, size, block }), className)} {...props}>
      {leadingIcon}
      {children}
      {trailingIcon}
    </Link>
  )
}
