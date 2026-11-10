import { useId, useState, type ComponentProps, type ReactNode } from 'react'
import { ChevronDown, Eye, EyeOff } from 'lucide-react'
import { cn } from '@/lib/cn'

const fieldBase =
  'w-full rounded-xl border border-line bg-surface text-ink placeholder:text-subtle transition-[border-color,box-shadow] duration-200 hover:border-line-strong focus:border-primary focus:shadow-ring focus:outline-none disabled:bg-sand disabled:text-muted aria-[invalid=true]:border-danger aria-[invalid=true]:focus:shadow-[0_0_0_4px_rgb(180_68_58/0.14)]'

interface FieldShellProps {
  id: string
  label?: string
  hint?: string
  error?: string
  className?: string
  children: ReactNode
}

/** Label + hint/error wrapper shared by every form control. */
export function FieldShell({ id, label, hint, error, className, children }: FieldShellProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-ink-soft">
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-[0.8125rem] text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[0.8125rem] text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

interface InputProps extends Omit<ComponentProps<'input'>, 'size'> {
  label?: string
  hint?: string
  error?: string
  leading?: ReactNode
  trailing?: ReactNode
  inputSize?: 'md' | 'lg'
  containerClassName?: string
}

export function Input({ label, hint, error, leading, trailing, inputSize = 'md', id, className, containerClassName, ...props }: InputProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  return (
    <FieldShell id={inputId} label={label} hint={hint} error={error} className={containerClassName}>
      <div className="relative">
        {leading && <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted [&_svg]:size-[1.1rem]">{leading}</span>}
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
          className={cn(fieldBase, inputSize === 'lg' ? 'h-13 px-4 text-base' : 'h-11 px-3.5 text-[0.9375rem]', leading && 'pl-10', trailing && 'pr-11', className)}
          {...props}
        />
        {trailing && <span className="absolute top-1/2 right-1.5 -translate-y-1/2">{trailing}</span>}
      </div>
    </FieldShell>
  )
}

export function PasswordInput({ showLabel, hideLabel, ...props }: InputProps & { showLabel: string; hideLabel: string }) {
  const [visible, setVisible] = useState(false)
  return (
    <Input
      {...props}
      type={visible ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? hideLabel : showLabel}
          className="flex size-8 items-center justify-center rounded-full text-muted hover:bg-sand hover:text-ink"
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      }
    />
  )
}

interface TextareaProps extends ComponentProps<'textarea'> {
  label?: string
  hint?: string
  error?: string
}

export function Textarea({ label, hint, error, id, className, ...props }: TextareaProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  return (
    <FieldShell id={inputId} label={label} hint={hint} error={error}>
      <textarea
        id={inputId}
        aria-invalid={error ? true : undefined}
        className={cn(fieldBase, 'min-h-24 px-3.5 py-2.5 text-[0.9375rem] leading-relaxed', className)}
        {...props}
      />
    </FieldShell>
  )
}

interface SelectProps extends ComponentProps<'select'> {
  label?: string
  hint?: string
  error?: string
}

export function Select({ label, hint, error, id, className, children, ...props }: SelectProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  return (
    <FieldShell id={inputId} label={label} hint={hint} error={error}>
      <div className="relative">
        <select
          id={inputId}
          aria-invalid={error ? true : undefined}
          className={cn(fieldBase, 'h-11 appearance-none pr-10 pl-3.5 text-[0.9375rem]', className)}
          {...props}
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
      </div>
    </FieldShell>
  )
}
