import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Input, Modal, Select, Textarea } from '@/components/ui'
import { DIETS, DIFFICULTIES } from '@/features/contributions/form'
import { useTr } from '@/features/contributions/tr'
import type { AcceptInput, ContributionContent, Difficulty, DietaryType, Locale, ReviewDetail, ReviewLookups, ScalingMode } from '@/types/domain'

const SCALING: ScalingMode[] = ['LINEAR', 'ADJUST_TO_TASTE', 'FIXED']

interface Props {
  open: boolean
  onClose: () => void
  contribution: ReviewDetail
  lookups: ReviewLookups | undefined
  pending: boolean
  error?: string | undefined
  /** Server-side field problems, keyed by the field path the API returned. */
  fieldErrors?: Record<string, string>
  onConfirm: (input: AcceptInput) => void
}

/**
 * Accepting creates a normal recipe draft: the editor maps each free-text ingredient onto the catalogue and picks the
 * category, cuisine, difficulty and diet. Hindi contributions also need English text. The recipe is not published.
 */
export function AcceptDialog({ open, onClose, contribution, lookups, pending, error, fieldErrors = {}, onConfirm }: Props) {
  const { t } = useTranslation()
  const tr = useTr()
  const content: ContributionContent = contribution.content
  const language: Locale = contribution.language
  const [categoryId, setCategoryId] = useState(contribution.suggestions.category?.id ?? '')
  const [cuisine, setCuisine] = useState(content.cuisine ?? '')
  const [difficulty, setDifficulty] = useState<Difficulty | ''>(content.difficulty ?? '')
  const [diet, setDiet] = useState<DietaryType | ''>(content.dietaryType ?? '')
  const [lines, setLines] = useState(() => content.ingredients.map((_, index) => ({ ingredientId: contribution.suggestions.ingredients[index]?.ingredientId ?? '', scalingMode: '' as ScalingMode | '' })))
  const [englishName, setEnglishName] = useState('')
  const [englishDescription, setEnglishDescription] = useState('')
  const [englishSteps, setEnglishSteps] = useState(() => content.steps.map(() => ({ title: '', instruction: '' })))
  const [tried, setTried] = useState(false)

  const missing =
    categoryId === '' ||
    cuisine.trim() === '' ||
    difficulty === '' ||
    diet === '' ||
    lines.some((line) => line.ingredientId === '') ||
    (language === 'hi' && (englishName.trim() === '' || englishDescription.trim() === '' || englishSteps.some((s) => s.title.trim() === '' || s.instruction.trim() === '')))

  function confirm() {
    setTried(true)
    if (missing) return
    onConfirm({
      categoryId,
      cuisine: cuisine.trim(),
      difficulty,
      dietaryType: diet,
      ingredients: lines.map((line) => ({ ingredientId: line.ingredientId, ...(line.scalingMode === '' ? {} : { scalingMode: line.scalingMode }) })),
      ...(language === 'hi'
        ? { english: { name: englishName.trim(), description: englishDescription.trim(), steps: englishSteps.map((s) => ({ title: s.title.trim(), instruction: s.instruction.trim() })) } }
        : {}),
    })
  }

  const need = (value: string) => (tried && value.trim() === '' ? t('contribute.errors.required') : undefined)
  const sortedIngredients = [...(lookups?.ingredients ?? [])].sort((a, b) => a.name.localeCompare(b.name))

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('review.acceptTitle')}
      description={t('review.acceptBody')}
      closeLabel={t('common.close')}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            {t('common.cancel')}
          </Button>
          <Button loading={pending} disabled={lookups === undefined} onClick={confirm}>
            {t('review.acceptConfirm')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select label={t('review.category')} value={categoryId} error={need(categoryId) ?? fieldErrors.categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">{t('review.choose')}</option>
            {(lookups?.categories ?? []).map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
          <Input label={t('review.cuisine')} value={cuisine} error={need(cuisine) ?? fieldErrors.cuisine} onChange={(e) => setCuisine(e.target.value)} />
          <Select label={t('review.difficulty')} value={difficulty} error={need(difficulty)} onChange={(e) => setDifficulty(e.target.value as Difficulty | '')}>
            <option value="">{t('review.choose')}</option>
            {DIFFICULTIES.map((value) => (
              <option key={value} value={value}>
                {tr(`difficulty.${value}`)}
              </option>
            ))}
          </Select>
          <Select label={t('review.diet')} value={diet} error={need(diet)} onChange={(e) => setDiet(e.target.value as DietaryType | '')}>
            <option value="">{t('review.choose')}</option>
            {DIETS.map((value) => (
              <option key={value} value={value}>
                {tr(`diet.${value}`)}
              </option>
            ))}
          </Select>
        </div>

        <h3 className="pt-2 text-base font-bold">{t('review.ingredients')}</h3>
        <ul className="space-y-3">
          {content.ingredients.map((line, index) => {
            const suggestion = contribution.suggestions.ingredients[index]
            const row = lines[index] ?? { ingredientId: '', scalingMode: '' as const }
            return (
              <li key={index} className="grid grid-cols-1 gap-3 rounded-tile border border-line p-3 sm:grid-cols-2">
                <Select
                  label={t('review.ingredientMatch', { name: line.name })}
                  value={row.ingredientId}
                  error={need(row.ingredientId) ?? fieldErrors[`ingredients.${index}.ingredientId`]}
                  onChange={(e) => setLines(lines.map((l, i) => (i === index ? { ...l, ingredientId: e.target.value } : l)))}
                  hint={suggestion ? t('review.matchedTo', { name: suggestion.name }) : t('review.noMatch')}
                >
                  <option value="">{t('review.choose')}</option>
                  {sortedIngredients.map((ingredient) => (
                    <option key={ingredient.id} value={ingredient.id}>
                      {ingredient.name}
                    </option>
                  ))}
                </Select>
                <Select label={`${t('review.scaling')} (${line.name})`} value={row.scalingMode} onChange={(e) => setLines(lines.map((l, i) => (i === index ? { ...l, scalingMode: e.target.value as ScalingMode | '' } : l)))}>
                  <option value="">{lookups?.ingredients.find((i) => i.id === row.ingredientId) ? tr(`review.scalingMode.${lookups.ingredients.find((i) => i.id === row.ingredientId)?.defaultScalingMode}`) : t('review.choose')}</option>
                  {SCALING.map((mode) => (
                    <option key={mode} value={mode}>
                      {tr(`review.scalingMode.${mode}`)}
                    </option>
                  ))}
                </Select>
              </li>
            )
          })}
        </ul>

        {language === 'hi' && (
          <section className="space-y-3 border-t border-line pt-4">
            <h3 className="text-base font-bold">{t('review.englishHeading')}</h3>
            <p className="text-sm text-muted">{t('review.englishHint')}</p>
            <Input label={t('review.englishName')} value={englishName} error={need(englishName)} onChange={(e) => setEnglishName(e.target.value)} />
            <Textarea label={t('review.englishDescription')} value={englishDescription} error={need(englishDescription)} onChange={(e) => setEnglishDescription(e.target.value)} />
            {content.steps.map((_, index) => (
              <div key={index} className="space-y-2 rounded-tile border border-line p-3">
                <Input
                  label={t('review.englishStepTitle', { number: index + 1 })}
                  value={englishSteps[index]?.title ?? ''}
                  error={need(englishSteps[index]?.title ?? '')}
                  onChange={(e) => setEnglishSteps(englishSteps.map((s, i) => (i === index ? { ...s, title: e.target.value } : s)))}
                />
                <Textarea
                  label={t('review.englishStep', { number: index + 1 })}
                  value={englishSteps[index]?.instruction ?? ''}
                  error={need(englishSteps[index]?.instruction ?? '')}
                  onChange={(e) => setEnglishSteps(englishSteps.map((s, i) => (i === index ? { ...s, instruction: e.target.value } : s)))}
                />
              </div>
            ))}
          </section>
        )}

        {tried && missing && (
          <p role="alert" className="text-sm text-danger">
            {t('review.needsIngredientMatch')}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
      </div>
    </Modal>
  )
}
