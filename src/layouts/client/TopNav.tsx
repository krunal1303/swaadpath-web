import { Sparkles } from 'lucide-react'
import { Link, NavLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Logo } from '@/components/brand/Logo'
import { Avatar, ButtonLink } from '@/components/ui'
import { useSession } from '@/features/auth/api'
import { cn } from '@/lib/cn'
import { clientNavItems } from './navItems'

/** Desktop / tablet top navigation. Mobile uses the bottom tab bar instead. */
export function TopNav() {
  const { t } = useTranslation()
  const { user } = useSession()

  return (
    <header className="sticky top-0 z-40 hidden border-b border-line/70 bg-canvas/85 backdrop-blur-xl md:block">
      <div className="mx-auto flex h-[4.25rem] max-w-6xl items-center gap-8 px-8">
        <Logo />
        <nav aria-label="Primary" className="flex flex-1 items-center gap-1">
          {clientNavItems.slice(0, 4).map(({ to, labelKey, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'rounded-full px-3.5 py-2 text-[0.9375rem] font-medium transition-colors',
                  isActive ? 'bg-surface text-ink shadow-[0_1px_2px_rgb(0_0_0/0.06)] ring-1 ring-line' : 'text-muted hover:text-ink',
                )
              }
            >
              {t(labelKey)}
            </NavLink>
          ))}
        </nav>
        <ButtonLink to="/ai" variant="secondary" size="sm" leadingIcon={<Sparkles className="size-4" />}>
          {t('nav.assistant')}
        </ButtonLink>
        {user ? (
          <Link to="/profile" aria-label={t('nav.profile')} className="rounded-full ring-offset-2 ring-offset-canvas hover:ring-2 hover:ring-line-strong">
            <Avatar name={user.name} src={user.avatar} className="size-9" />
          </Link>
        ) : (
          <ButtonLink to="/login" variant="outline" size="sm">
            {t('nav.signIn')}
          </ButtonLink>
        )}
      </div>
    </header>
  )
}
