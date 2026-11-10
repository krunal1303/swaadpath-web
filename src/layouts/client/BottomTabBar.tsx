import { NavLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { clientNavItems } from './navItems'

export function BottomTabBar() {
  const { t } = useTranslation()
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line/80 bg-surface/92 pb-safe backdrop-blur-xl md:hidden"
    >
      <ul className="mx-auto grid h-16 max-w-lg grid-cols-5">
        {clientNavItems.map(({ to, labelKey, icon: Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                cn('group flex h-full flex-col items-center justify-center gap-1 text-[0.6875rem] font-semibold transition-colors', isActive ? 'text-primary' : 'text-muted')
              }
            >
              {({ isActive }) => (
                <>
                  <span className={cn('flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-300', isActive && 'bg-primary-soft')}>
                    <Icon className="size-[1.2rem]" strokeWidth={isActive ? 2.25 : 1.9} />
                  </span>
                  <span className="max-w-full truncate px-0.5 leading-none">{t(labelKey)}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
