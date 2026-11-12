import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { privateKey, useSession } from '@/features/auth/api'
import { api } from '@/services'
import type { AdminRecipeDetail, AuditQuery, CategoryInput, CategoryPatch, IngredientInput, IngredientPatch, KitchenTestInput, RecipeDraftContent, ReviewChecklist, Role } from '@/types/domain'

/**
 * Admin data. Everything is private (`['me', 'admin', …]`: dropped on sign-out or a 401), nothing is stored in the
 * browser, and nothing here assumes a role: the server answers 401/403 and the screens show that.
 */
const root = [...privateKey, 'admin'] as const

export const adminKeys = {
  all: root,
  dashboard: [...root, 'dashboard'] as const,
  recipes: [...root, 'recipes'] as const,
  recipeList: (query: object) => [...root, 'recipes', 'list', query] as const,
  recipe: (id: string) => [...root, 'recipes', 'detail', id] as const,
  versions: (id: string) => [...root, 'recipes', 'versions', id] as const,
  version: (id: string, version: number) => [...root, 'recipes', 'version', id, version] as const,
  kitchenTests: (id: string) => [...root, 'recipes', 'kitchen-tests', id] as const,
  categories: [...root, 'categories'] as const,
  ingredients: [...root, 'ingredients'] as const,
  ingredientList: (query: object) => [...root, 'ingredients', 'list', query] as const,
  translations: (query: object) => [...root, 'translations', query] as const,
  users: [...root, 'users'] as const,
  userList: (query: object) => [...root, 'users', 'list', query] as const,
  user: (id: string) => [...root, 'users', 'detail', id] as const,
  audit: (query: object) => [...root, 'audit', query] as const,
}

const staleShort = { retry: false, staleTime: 10_000 } as const

function useEnabled() {
  const { user } = useSession()
  return Boolean(user)
}

export function useDashboard() {
  const enabled = useEnabled()
  return useQuery({ queryKey: adminKeys.dashboard, queryFn: () => api.admin.dashboard(), enabled, ...staleShort })
}

// ───────────────────────────── recipes ─────────────────────────────

type RecipeListQuery = Parameters<typeof api.admin.listRecipes>[0]

export function useAdminRecipes(query: RecipeListQuery) {
  const enabled = useEnabled()
  return useQuery({ queryKey: adminKeys.recipeList(query), queryFn: ({ signal }) => api.admin.listRecipes(query, { signal }), enabled, placeholderData: keepPreviousData, ...staleShort })
}

export function useAdminRecipe(id: string | undefined) {
  const enabled = useEnabled()
  return useQuery({ queryKey: adminKeys.recipe(id ?? ''), queryFn: () => api.admin.getRecipe(id as string), enabled: enabled && id !== undefined, retry: false, staleTime: 0 })
}

/** After any change: store the fresh recipe and refresh everything that counts or lists recipes. */
function useRemember() {
  const queryClient = useQueryClient()
  return (detail: AdminRecipeDetail) => {
    queryClient.setQueryData(adminKeys.recipe(detail.recipe.id), detail)
    void queryClient.invalidateQueries({ queryKey: adminKeys.recipeList({}).slice(0, 4) })
    void queryClient.invalidateQueries({ queryKey: adminKeys.dashboard })
    void queryClient.invalidateQueries({ queryKey: adminKeys.versions(detail.recipe.id) })
    void queryClient.invalidateQueries({ queryKey: adminKeys.kitchenTests(detail.recipe.id) })
    void queryClient.invalidateQueries({ queryKey: [...root, 'audit'] })
    void queryClient.invalidateQueries({ queryKey: [...root, 'translations'] })
  }
}

const key = (name: string) => [...root, name] as const

export function useCreateRecipe() {
  const remember = useRemember()
  return useMutation({ mutationKey: key('create-recipe'), mutationFn: (content: RecipeDraftContent) => api.admin.createRecipe(content), onSuccess: remember })
}

export function useSaveRecipe() {
  const remember = useRemember()
  return useMutation({
    mutationKey: key('save-recipe'),
    mutationFn: ({ id, ...input }: { id: string; content: RecipeDraftContent; revision?: number; attributionChangeReason?: string }) => api.admin.saveRecipe(id, input),
    onSuccess: remember,
  })
}

export function useRecipeAction() {
  const remember = useRemember()
  return useMutation({
    mutationKey: key('recipe-action'),
    mutationFn: (action: { type: 'submit'; id: string; revision: number } | { type: 'discard' | 'publish' | 'archive' | 'unarchive'; id: string } | { type: 'verify'; id: string; revision: number; notes?: string; checklist?: ReviewChecklist } | { type: 'reject'; id: string; revision: number; notes: string } | { type: 'feature'; id: string; isFeatured: boolean }) => {
      switch (action.type) {
        case 'submit':
          return api.admin.submitRecipe(action.id, action.revision)
        case 'discard':
          return api.admin.discardDraft(action.id)
        case 'publish':
          return api.admin.publishRecipe(action.id)
        case 'archive':
          return api.admin.archiveRecipe(action.id)
        case 'unarchive':
          return api.admin.unarchiveRecipe(action.id)
        case 'verify':
          return api.admin.verifyRecipe(action.id, { revision: action.revision, ...(action.notes ? { notes: action.notes } : {}), ...(action.checklist ? { checklist: action.checklist } : {}) })
        case 'reject':
          return api.admin.rejectRecipe(action.id, { revision: action.revision, notes: action.notes })
        case 'feature':
          return api.admin.setFeatured(action.id, action.isFeatured)
      }
    },
    onSuccess: remember,
  })
}

export function useDeleteRecipe() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationKey: key('delete-recipe'),
    mutationFn: (id: string) => api.admin.deleteRecipe(id),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: adminKeys.recipe(id) })
      void queryClient.invalidateQueries({ queryKey: adminKeys.recipes })
      void queryClient.invalidateQueries({ queryKey: adminKeys.dashboard })
    },
  })
}

export function useVersions(id: string | undefined, enabled = true) {
  const signedIn = useEnabled()
  return useQuery({ queryKey: adminKeys.versions(id ?? ''), queryFn: () => api.admin.listVersions(id as string), enabled: signedIn && enabled && id !== undefined, ...staleShort })
}

export function useVersion(id: string | undefined, version: number | undefined) {
  const signedIn = useEnabled()
  return useQuery({ queryKey: adminKeys.version(id ?? '', version ?? 0), queryFn: () => api.admin.getVersion(id as string, version as number), enabled: signedIn && id !== undefined && version !== undefined, retry: false })
}

export function useKitchenTests(id: string | undefined, enabled = true) {
  const signedIn = useEnabled()
  return useQuery({ queryKey: adminKeys.kitchenTests(id ?? ''), queryFn: () => api.admin.listKitchenTests(id as string), enabled: signedIn && enabled && id !== undefined, ...staleShort })
}

export function useRecordKitchenTest() {
  const remember = useRemember()
  return useMutation({
    mutationKey: key('kitchen-test'),
    mutationFn: ({ id, input }: { id: string; input: KitchenTestInput }) => api.admin.recordKitchenTest(id, input),
    onSuccess: ({ recipe }) => remember(recipe),
  })
}

// ───────────────────────────── categories and ingredients ─────────────────────────────

export function useAdminCategories() {
  const enabled = useEnabled()
  return useQuery({ queryKey: adminKeys.categories, queryFn: () => api.admin.listCategories(), enabled, ...staleShort })
}

export function useCategoryMutations() {
  const queryClient = useQueryClient()
  const done = () => {
    void queryClient.invalidateQueries({ queryKey: adminKeys.categories })
    void queryClient.invalidateQueries({ queryKey: [...root, 'translations'] })
    void queryClient.invalidateQueries({ queryKey: [...root, 'audit'] })
  }
  return {
    create: useMutation({ mutationKey: key('category-create'), mutationFn: (input: CategoryInput) => api.admin.createCategory(input), onSuccess: done }),
    update: useMutation({ mutationKey: key('category-update'), mutationFn: ({ id, patch }: { id: string; patch: CategoryPatch }) => api.admin.updateCategory(id, patch), onSuccess: done }),
    remove: useMutation({ mutationKey: key('category-delete'), mutationFn: (id: string) => api.admin.deleteCategory(id), onSuccess: done }),
  }
}

type IngredientListQuery = Parameters<typeof api.admin.listIngredients>[0]

export function useAdminIngredients(query: IngredientListQuery, enabled = true) {
  const signedIn = useEnabled()
  return useQuery({ queryKey: adminKeys.ingredientList(query), queryFn: ({ signal }) => api.admin.listIngredients(query, { signal }), enabled: signedIn && enabled, placeholderData: keepPreviousData, ...staleShort })
}

export function useIngredientMutations() {
  const queryClient = useQueryClient()
  const done = () => {
    void queryClient.invalidateQueries({ queryKey: adminKeys.ingredients })
    void queryClient.invalidateQueries({ queryKey: [...root, 'translations'] })
    void queryClient.invalidateQueries({ queryKey: [...root, 'audit'] })
  }
  return {
    create: useMutation({ mutationKey: key('ingredient-create'), mutationFn: (input: IngredientInput) => api.admin.createIngredient(input), onSuccess: done }),
    update: useMutation({ mutationKey: key('ingredient-update'), mutationFn: ({ id, patch }: { id: string; patch: IngredientPatch }) => api.admin.updateIngredient(id, patch), onSuccess: done }),
    remove: useMutation({ mutationKey: key('ingredient-delete'), mutationFn: (id: string) => api.admin.deleteIngredient(id), onSuccess: done }),
  }
}

// ───────────────────────────── translations, users, audit ─────────────────────────────

type TranslationQuery = Parameters<typeof api.admin.listTranslations>[0]

export function useTranslationStatus(query: TranslationQuery) {
  const enabled = useEnabled()
  return useQuery({ queryKey: adminKeys.translations(query), queryFn: () => api.admin.listTranslations(query), enabled, placeholderData: keepPreviousData, ...staleShort })
}

type UserListQuery = Parameters<typeof api.admin.listUsers>[0]

export function useAdminUsers(query: UserListQuery) {
  const enabled = useEnabled()
  return useQuery({ queryKey: adminKeys.userList(query), queryFn: () => api.admin.listUsers(query), enabled, placeholderData: keepPreviousData, ...staleShort })
}

export function useAdminUser(id: string | undefined) {
  const enabled = useEnabled()
  return useQuery({ queryKey: adminKeys.user(id ?? ''), queryFn: () => api.admin.getUser(id as string), enabled: enabled && id !== undefined, retry: false, staleTime: 0 })
}

export function useUserMutations() {
  const queryClient = useQueryClient()
  const done = (id: string) => {
    void queryClient.invalidateQueries({ queryKey: adminKeys.users })
    void queryClient.invalidateQueries({ queryKey: adminKeys.user(id) })
    void queryClient.invalidateQueries({ queryKey: adminKeys.dashboard })
    void queryClient.invalidateQueries({ queryKey: [...root, 'audit'] })
  }
  return {
    setActive: useMutation({ mutationKey: key('user-active'), mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => api.admin.setUserActive(id, isActive), onSuccess: (_user, { id }) => done(id) }),
    setRole: useMutation({ mutationKey: key('user-role'), mutationFn: ({ id, role }: { id: string; role: Exclude<Role, 'ADMIN'> }) => api.admin.setUserRole(id, role), onSuccess: (_user, { id }) => done(id) }),
  }
}

export function useAudit(query: AuditQuery) {
  const enabled = useEnabled()
  return useQuery({ queryKey: adminKeys.audit(query), queryFn: () => api.admin.listAudit(query), enabled, placeholderData: keepPreviousData, ...staleShort })
}
