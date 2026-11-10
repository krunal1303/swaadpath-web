import type { RecipeSummary } from '@/types/domain'

export const totalMinutes = (recipe: Pick<RecipeSummary, 'prepMinutes' | 'cookMinutes'>) => recipe.prepMinutes + recipe.cookMinutes
