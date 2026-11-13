import { Link } from 'react-router'
import { cn } from '@/lib/cn'

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-8', className)} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#B4532F" />
      <path d="M8.5 16.5h15a7.5 7.5 0 0 1-15 0Z" fill="#FAF8F4" />
      <path d="M13.2 13.2c0-1.6 1.6-2 1.6-3.7M18 13.2c0-1.6 1.6-2 1.6-3.7" stroke="#FAF8F4" strokeWidth="1.6" strokeLinecap="round" fill="none" />
    </svg>
  )
}

export function Logo({ to = '/', className, inverse }: { to?: string; className?: string; inverse?: boolean }) {
  return (
    <Link to={to} className={cn('inline-flex items-center gap-2.5 rounded-lg', className)} aria-label="SwaadPath home">
      <LogoMark />
      <span className={cn('font-display text-[1.2rem] font-extrabold tracking-[-0.03em]', inverse ? 'text-white' : 'text-ink')}>
        Swaad<span className={inverse ? 'text-[#F0B59A]' : 'text-primary'}>Path</span>
      </span>
    </Link>
  )
}
