import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Chip } from '@/components/ui'
import { cuisineLabel } from '@/features/recipes/amounts'
import { useCuisines } from '@/features/recipes/api'
import { DIETS, DIFFICULTIES, TIMES, type ExploreFilters } from '../useExploreFilters'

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

const dietKey = (diet: string) => diet.toUpperCase().replaceAll('-', '_') as 'VEGETARIAN' | 'EGGETARIAN' | 'NON_VEGETARIAN' | 'VEGAN'

export function FilterPanel({ filters, onChange }: FilterPanelProps) {
  const { t } = useTranslation()
  const cuisines = useCuisines()

  const sortOptions = [
    ['popular', t('explore.sortPopular')],
    ['quickest', t('explore.sortQuickest')],
    ['newest', t('explore.sortNewest')],
    ['name', t('explore.sortName')],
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
        {DIETS.map((diet) => (
          <Chip key={diet} selected={filters.diet === diet} onClick={() => onChange({ diet })}>
            {t(`diet.${dietKey(diet)}`)}
          </Chip>
        ))}
      </Group>

      <Group title={t('explore.difficulty')}>
        <Chip selected={!filters.difficulty} onClick={() => onChange({ difficulty: '' })}>
          {t('explore.all')}
        </Chip>
        {DIFFICULTIES.map((level) => (
          <Chip key={level} selected={filters.difficulty === level} onClick={() => onChange({ difficulty: level })}>
            {t(`difficulty.${level.toUpperCase() as 'EASY' | 'MEDIUM' | 'HARD'}`)}
          </Chip>
        ))}
      </Group>

      <Group title={t('explore.time')}>
        <Chip selected={!filters.time} onClick={() => onChange({ time: '' })}>
          {t('explore.anyTime')}
        </Chip>
        {TIMES.map((time) => (
          <Chip key={time} selected={filters.time === time} onClick={() => onChange({ time })}>
            {t('explore.under', { count: Number(time) })}
          </Chip>
        ))}
      </Group>

      {cuisines.data && cuisines.data.length > 0 && (
        <Group title={t('explore.cuisine')}>
          <Chip selected={!filters.cuisine} onClick={() => onChange({ cuisine: '' })}>
            {t('explore.all')}
          </Chip>
          {cuisines.data.map((cuisine) => (
            <Chip key={cuisine.slug} selected={filters.cuisine === cuisine.slug} onClick={() => onChange({ cuisine: cuisine.slug })}>
              {cuisineLabel(t, cuisine.slug)}
            </Chip>
          ))}
        </Group>
      )}
    </div>
  )
}
