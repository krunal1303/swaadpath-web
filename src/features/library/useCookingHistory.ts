import { useMemo } from 'react'
import { useRecipes } from '@/features/recipes/api'
import type { CookingSession, RecipeSummary } from '@/types/domain'
import { useCookingSessions } from './api'

export interface SessionWithRecipe {
  session: CookingSession
  recipe: RecipeSummary
}

/** Cooking sessions joined with their recipe summaries, split into in-progress and completed. */
export function useCookingHistory() {
  const sessions = useCookingSessions()
  const recipes = useRecipes({ pageSize: 100 })

  const data = useMemo(() => {
    const byId = new Map(recipes.data?.items.map((r) => [r.id, r]))
    const joined: SessionWithRecipe[] = (sessions.data ?? []).flatMap((session) => {
      const recipe = byId.get(session.recipeId)
      return recipe ? [{ session, recipe }] : []
    })
    return {
      inProgress: joined.filter((item) => !item.session.completedAt),
      completed: joined.filter((item) => item.session.completedAt),
    }
  }, [sessions.data, recipes.data])

  return {
    ...data,
    isLoading: sessions.isLoading || recipes.isLoading,
    isError: sessions.isError || recipes.isError,
    refetch: () => {
      void sessions.refetch()
      void recipes.refetch()
    },
  }
}
