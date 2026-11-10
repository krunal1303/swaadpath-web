import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Chip } from '@/components/ui'
import type { ExploreFilters } from '../useExploreFilters'

function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <div role="group" aria-labelledby={id} className="border-b border-line py-5 first:pt-0 last:border-0">
      <h3 id={id} className="mb-3 font-sans text-sm font-bold tracking-normal text-ink">
        {title}
      </h3>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}

interface FilterPanelProps {
  filters: ExploreFilters
  onChange: (patch: Partial<ExploreFilters>) => void
}

export function FilterPanel({ filters, onChange }: FilterPanelProps) {
  const { t } = useTranslation()

  const sortOptions = [
    ['popular', t('explore.sortPopular')],
    ['rating', t('explore.sortRating')],
    ['quickest', t('explore.sortQuickest')],
    ['newest', t('explore.sortNewest')],
  ] as const

  return (
    <div>
      <Group title={t('explore.sort')}>
        {sortOptions.map(([value, label]) => (
          <Chip key={value} selected={filters.sort === value} onClick={() => onChange({ sort: value })}>
            {label}
          </Chip>
        ))}
      </Group>

      <Group title={t('explore.diet')}>
        <Chip selected={!filters.diet} onClick={() => onChange({ diet: '' })}>
          {t('explore.all')}
        </Chip>
        {(['veg', 'non-veg'] as const).map((diet) => (
          <Chip key={diet} selected={filters.diet === diet} onClick={() => onChange({ diet })}>
            {t(`diet.${diet}`)}
          </Chip>
        ))}
      </Group>

      <Group title={t('explore.difficulty')}>
        <Chip selected={!filters.difficulty} onClick={() => onChange({ difficulty: '' })}>
          {t('explore.all')}
        </Chip>
        {(['easy', 'medium', 'hard'] as const).map((level) => (
          <Chip key={level} selected={filters.difficulty === level} onClick={() => onChange({ difficulty: level })}>
            {t(`difficulty.${level}`)}
          </Chip>
        ))}
      </Group>

      <Group title={t('explore.time')}>
        <Chip selected={!filters.time} onClick={() => onChange({ time: '' })}>
          {t('explore.anyTime')}
        </Chip>
        {(['20', '30', '60'] as const).map((time) => (
          <Chip key={time} selected={filters.time === time} onClick={() => onChange({ time })}>
            {t('explore.under', { count: Number(time) })}
          </Chip>
        ))}
      </Group>
    </div>
  )
}
