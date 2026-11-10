import { useState, type ReactNode } from 'react'
import { Sparkles } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { LogoMark } from '@/components/brand/Logo'
import { SearchField } from '@/components/ui'
import { useSession } from '@/features/auth/api'
import { imagery } from '@/config/imagery'

function useGreeting() {
  const { t } = useTranslation()
  // Computed once per mount — the greeting shouldn't flip mid-visit.
  const [hour] = useState(() => new Date().getHours())
  if (hour < 12) return t('home.greetingMorning')
  if (hour < 17) return t('home.greetingAfternoon')
  return t('home.greetingEvening')
}

const quickSearches = ['Dal', 'Paneer', 'Biryani', 'Chai']

/** `children` renders under the search (e.g. the continue-cooking card). */
export function HomeHero({ children }: { children?: ReactNode }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user } = useSession()
  const greeting = useGreeting()
  const [query, setQuery] = useState('')

  const submit = (value: string) => navigate(value.trim() ? `/explore?q=${encodeURIComponent(value.trim())}` : '/explore')

  return (
    <section className="relative pt-5 md:grid md:grid-cols-[1.1fr_1fr] md:items-center md:gap-12 md:pt-12 lg:gap-16">
      <div>
        {/* Mobile-only brand row; desktop shows the top nav instead. */}
        <div className="mb-6 flex items-center justify-between md:hidden">
          <LogoMark className="size-9" />
          <Link
            to="/ai"
            aria-label={t('nav.assistant')}
            className="flex size-10 items-center justify-center rounded-full border border-line bg-surface text-primary shadow-card"
          >
            <Sparkles className="size-[1.1rem]" />
          </Link>
        </div>

        <p className="text-[0.9375rem] font-medium text-muted">
          {greeting}
          {user ? `, ${user.name.split(' ')[0]}` : ''} 👋
        </p>
        <h1 className="mt-1.5 max-w-md text-[1.875rem] leading-[1.12] font-extrabold tracking-[-0.03em] md:text-[2.875rem]">{t('home.heading')}</h1>

        <form
          role="search"
          className="mt-6 md:mt-8"
          onSubmit={(e) => {
            e.preventDefault()
            submit(query)
          }}
        >
          <SearchField value={query} onValueChange={setQuery} placeholder={t('home.searchPlaceholder')} size="lg" aria-label={t('common.search')} enterKeyHint="search" />
        </form>

        <div className="mt-4 hidden flex-wrap gap-2 md:flex">
          {quickSearches.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => submit(term)}
              className="rounded-full bg-sand px-3.5 py-1.5 text-sm font-medium text-ink-soft transition-colors hover:bg-line"
            >
              {term}
            </button>
          ))}
        </div>

        {children && <div className="mt-8 md:mt-10">{children}</div>}
      </div>

      <div className="relative hidden md:block">
        <img src={imagery.homeHero} alt="" className="aspect-[5/4] w-full rounded-[2rem] object-cover" />
        <div className="absolute -bottom-5 -left-6 flex items-center gap-3 rounded-2xl border border-line bg-surface/95 py-3 pr-5 pl-3 shadow-float backdrop-blur">
          <span className="flex size-10 items-center justify-center rounded-full bg-success-soft text-lg">🍲</span>
          <span>
            <span className="block font-display text-sm font-bold">{t('brand.tagline')}</span>
            <span className="block text-xs text-muted">English · हिन्दी</span>
          </span>
        </div>
      </div>
    </section>
  )
}
