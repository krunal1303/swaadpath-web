import { describe, expect, it } from 'vitest'
import { emptyForm, emptyIngredient, firstErrorPath, fromContent, parseQuantity, serverFieldErrors, toContent, validate, type FormState } from './form'

const complete = (): FormState => ({
  ...emptyForm('en'),
  title: 'Grandma Dal',
  description: 'A simple family dal.',
  servings: '4',
  preparationTime: '10',
  cookingTime: '25',
  difficulty: 'EASY',
  provenanceOrigin: 'FAMILY',
  ingredients: [
    { name: 'Toor dal', quantity: '1', quantityMax: '', unit: 'CUP', note: '' },
    { name: 'Salt', quantity: '', quantityMax: '', unit: 'TO_TASTE', note: '' },
  ],
  steps: [{ instruction: 'Boil the dal.' }, { instruction: 'Temper and serve.' }],
})

describe('parseQuantity', () => {
  it('reads whole numbers, decimals, comma decimals and fractions', () => {
    expect(parseQuantity('2')).toBe(2)
    expect(parseQuantity('2.5')).toBe(2.5)
    expect(parseQuantity('2,5')).toBe(2.5)
    expect(parseQuantity('1/2')).toBe(0.5)
    expect(parseQuantity('1 1/2')).toBe(1.5)
    expect(parseQuantity('  ')).toBeUndefined()
  })
  it('rejects anything else', () => {
    for (const bad of ['abc', '1/0', '-2', '1..2', '1/', '2 cups']) expect(parseQuantity(bad), bad).toBeNaN()
  })
})

describe('toContent and fromContent', () => {
  it('drops blank rows and empty fields, and round-trips', () => {
    const form = { ...complete(), ingredients: [...complete().ingredients, emptyIngredient()], steps: [...complete().steps, { instruction: '   ' }], tips: '', story: ' ' }
    const content = toContent(form)
    expect(content.ingredients).toEqual([
      { name: 'Toor dal', quantity: 1, unit: 'CUP' },
      { name: 'Salt', unit: 'TO_TASTE' },
    ])
    expect(content.steps).toEqual([{ instruction: 'Boil the dal.' }, { instruction: 'Temper and serve.' }])
    expect(content).not.toHaveProperty('tips')
    expect(content).not.toHaveProperty('story')
    expect(content.provenance).toEqual({ origin: 'FAMILY' })
    expect(toContent(fromContent(content, 'en'))).toEqual(content)
  })

  it('only ever produces the fields the API accepts (no identity, status or publication fields)', () => {
    const keys = Object.keys(toContent({ ...complete(), tips: 'Use ghee', story: 'Sunday lunch', categorySlug: 'curries', cuisine: 'north-indian', dietaryType: 'VEGETARIAN' }))
    expect(keys.sort()).toEqual(['categorySlug', 'cookingTime', 'cuisine', 'description', 'dietaryType', 'difficulty', 'ingredients', 'preparationTime', 'provenance', 'schemaVersion', 'servings', 'steps', 'story', 'tips', 'title'])
  })
})

describe('validate', () => {
  it('lets a complete recipe be saved and submitted', () => {
    expect(validate(complete(), 'save')).toEqual({})
    expect(validate(complete(), 'submit')).toEqual({})
  })

  it('needs only a name to save a draft, but reports malformed values', () => {
    expect(validate({ ...emptyForm('en') }, 'save')).toEqual({ title: 'contribute.errors.titleShort' })
    const errors = validate({ ...complete(), servings: '25', preparationTime: 'ten', ingredients: [{ name: 'Dal', quantity: 'lots', quantityMax: '', unit: 'CUP', note: '' }] }, 'save')
    expect(errors.servings).toBe('contribute.errors.servingsRange')
    expect(errors.preparationTime).toBe('contribute.errors.minutesRange')
    expect(errors['ingredients.0.quantity']).toBe('contribute.errors.quantityInvalid')
  })

  it('asks for everything the editors need before submission', () => {
    const errors = validate({ ...emptyForm('en'), title: 'Dal' }, 'submit')
    expect(Object.keys(errors).sort()).toEqual(['cookingTime', 'description', 'difficulty', 'ingredients', 'preparationTime', 'provenanceOrigin', 'steps'])
    expect(firstErrorPath(errors)).toBe('description')
  })

  it('applies the unit rules: an amount unless the unit is "to taste" or "as required"', () => {
    const base = complete()
    const withLine = (line: FormState['ingredients'][number]) => validate({ ...base, ingredients: [line] }, 'submit')
    expect(withLine({ name: 'Dal', quantity: '', quantityMax: '', unit: 'CUP', note: '' })['ingredients.0.quantity']).toBe('contribute.errors.quantityRequired')
    expect(withLine({ name: 'Salt', quantity: '1', quantityMax: '', unit: 'TO_TASTE', note: '' })['ingredients.0.quantity']).toBe('contribute.errors.quantityEmptyForUnit')
    expect(withLine({ name: 'Dal', quantity: '1', quantityMax: '', unit: '', note: '' })['ingredients.0.unit']).toBe('contribute.errors.unitRequired')
    expect(withLine({ name: 'Dal', quantity: '2', quantityMax: '1', unit: 'CUP', note: '' })['ingredients.0.quantityMax']).toBe('contribute.errors.quantityMaxHigher')
    expect(withLine({ name: '', quantity: '2', quantityMax: '', unit: 'CUP', note: '' })['ingredients.0.name']).toBe('contribute.errors.ingredientName')
  })

  it('does not accept zero total time', () => {
    expect(validate({ ...complete(), preparationTime: '0', cookingTime: '0' }, 'submit').cookingTime).toBe('contribute.errors.timeZero')
  })
})

describe('serverFieldErrors', () => {
  it('maps the API paths onto the form paths', () => {
    expect(serverFieldErrors([{ path: 'content.ingredients.1.quantity', message: 'is required' }, { path: 'content.provenance', message: 'tell us' }, { path: 'title', message: 'x' }])).toEqual({
      'ingredients.1.quantity': 'is required',
      provenanceOrigin: 'tell us',
      title: 'x',
    })
  })
})
