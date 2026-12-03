import type {
  AdminCategory,
  AdminIngredient,
  AdminKitchenTest,
  AdminRecipeDetail,
  AdminRecipeRow,
  AdminUserDetail,
  AdminUserRow,
  AuditEntry,
  CatalogueTranslationRow,
  DashboardStats,
  RecipeCapabilities,
  RecipeDraftContent,
  RecipeTranslationRow,
  User,
} from '@/types/domain'

/**
 * The admin half of the fake backend: the same envelopes, status codes and rules as the real `/admin/...` API
 * (roles, revision checks, safe deletes), in memory. Test files add what they need and inspect the result.
 */
export interface FakeAdmin {
  recipes: AdminRecipeDetail[]
  categories: AdminCategory[]
  ingredients: AdminIngredient[]
  users: AdminUserRow[]
  audit: AuditEntry[]
  tests: Record<string, AdminKitchenTest[]>
  stats: DashboardStats
  translationRecipes: RecipeTranslationRow[]
  translationCategories: CatalogueTranslationRow[]
  translationIngredients: CatalogueTranslationRow[]
}

export const emptyStats = (): DashboardStats => ({
  recipes: { published: 0, archived: 0, neverPublished: 0, featured: 0, drafts: 0, awaitingReview: 0, awaitingPublication: 0, rejected: 0 },
  contributions: { awaitingReview: 0, changesRequested: 0 },
  users: { total: 0, active: 0, deactivated: 0, editors: 0, admins: 0 },
  generatedAt: '2026-11-11T10:00:00.000Z',
})

export const emptyAdmin = (): FakeAdmin => ({ recipes: [], categories: [], ingredients: [], users: [], audit: [], tests: {}, stats: emptyStats(), translationRecipes: [], translationCategories: [], translationIngredients: [] })

type Reply = (data: unknown, meta?: object, status?: number) => Response
type Fail = (status: number, code: string, message: string, errors?: { path: string; message: string }[]) => Response

function capabilities(role: 'EDITOR' | 'ADMIN', recipe: AdminRecipeDetail['recipe'], published: boolean, draftState: string | null): RecipeCapabilities {
  const admin = role === 'ADMIN'
  return {
    edit: draftState !== 'IN_REVIEW',
    submit: draftState === 'DRAFT',
    discardDraft: draftState !== null && published && (draftState !== 'IN_REVIEW' || admin),
    verify: admin && draftState === 'IN_REVIEW',
    reject: admin && draftState === 'IN_REVIEW',
    publish: admin && draftState === 'VERIFIED',
    archive: admin && recipe.status === 'PUBLISHED',
    unarchive: admin && recipe.status === 'ARCHIVED',
    feature: admin,
    delete: admin && !published && recipe.status === 'DRAFT',
    recordKitchenTest: admin && recipe.status === 'PUBLISHED',
  }
}

const refresh = (d: AdminRecipeDetail, role: 'EDITOR' | 'ADMIN'): AdminRecipeDetail => ({ ...d, can: capabilities(role, d.recipe, d.published !== null, d.draft?.state ?? null) })

function rowOf(d: AdminRecipeDetail): AdminRecipeRow {
  const content = d.draft?.content ?? d.published?.content
  return {
    id: d.recipe.id,
    slug: d.recipe.slug,
    title: content?.translations.en.name ?? d.recipe.slug,
    status: d.recipe.status,
    verificationStatus: d.recipe.verificationStatus,
    qualityStatus: d.recipe.qualityStatus,
    isFeatured: d.recipe.isFeatured,
    isCommunity: d.recipe.contributor !== null,
    aiAssisted: d.recipe.aiAssisted,
    category: d.recipe.category.slug,
    cuisine: d.recipe.cuisine,
    publishedVersion: d.published?.version ?? null,
    draft: d.draft ? { version: d.draft.version, state: d.draft.state, revision: d.draft.revision, updatedAt: d.draft.updatedAt } : null,
    updatedAt: d.recipe.updatedAt,
  }
}

const paginate = <T,>(items: T[], q: URLSearchParams, defaultSize = 20) => {
  const pageSize = Number(q.get('pageSize') ?? defaultSize)
  const page = Number(q.get('page') ?? 1)
  return { slice: items.slice((page - 1) * pageSize, page * pageSize), meta: { page, pageSize, total: items.length, totalPages: Math.max(1, Math.ceil(items.length / pageSize)) } }
}

/** Returns a response for an `/admin/...` path (other than contributions), or null when the path is not one of ours. */
export function adminRoute(admin: FakeAdmin, me: User | null, method: string, path: string, q: URLSearchParams, body: unknown, reply: Reply, fail: Fail): Response | null {
  if (!path.startsWith('/admin/')) return null
  if (path.startsWith('/admin/contributions')) return null
  if (me === null) return fail(401, 'UNAUTHENTICATED', 'Please sign in to continue')
  if (me.role === 'USER') return fail(403, 'FORBIDDEN', 'You do not have permission to perform this action')
  const role = me.role as 'EDITOR' | 'ADMIN'
  const isAdmin = role === 'ADMIN'
  const forbidden = () => fail(403, 'FORBIDDEN', 'You do not have permission to perform this action')
  const log = (action: string, entityType: AuditEntry['entityType'], entityId: string, entityLabel: string | null, metadata: AuditEntry['metadata'] = {}) =>
    admin.audit.unshift({ id: `audit-${admin.audit.length + 1}`, at: '2026-11-11T12:00:00.000Z', action, entityType, entityId, entityLabel, actor: { id: me.id, name: me.name, role: me.role }, metadata })
  let m: RegExpMatchArray | null

  if (method === 'GET' && path === '/admin/dashboard/stats') return reply({ ...admin.stats, users: isAdmin ? admin.stats.users : null })

  // ───────────── recipes ─────────────
  if (path === '/admin/recipes' && method === 'GET') {
    let rows = admin.recipes.map(rowOf)
    const search = q.get('q')?.toLowerCase()
    if (search) rows = rows.filter((r) => r.title.toLowerCase().includes(search) || r.slug.includes(search))
    const state = q.get('state')
    if (state === 'published') rows = rows.filter((r) => r.status === 'PUBLISHED')
    if (state === 'archived') rows = rows.filter((r) => r.status === 'ARCHIVED')
    if (state === 'draft') rows = rows.filter((r) => r.draft?.state === 'DRAFT')
    if (state === 'in_review') rows = rows.filter((r) => r.draft?.state === 'IN_REVIEW')
    if (state === 'verified') rows = rows.filter((r) => r.draft?.state === 'VERIFIED')
    if (state === 'rejected') rows = rows.filter((r) => r.draft?.state === 'REJECTED')
    if (state === 'never_published') rows = rows.filter((r) => r.publishedVersion === null)
    if (q.get('category')) rows = rows.filter((r) => r.category === q.get('category'))
    if (q.get('community')) rows = rows.filter((r) => r.isCommunity === (q.get('community') === 'true'))
    const { slice, meta } = paginate(rows, q)
    return reply(slice, meta)
  }
  if (path === '/admin/recipes' && method === 'POST') {
    const { content } = body as { content: RecipeDraftContent }
    if (admin.recipes.some((r) => r.recipe.slug === content.slug)) return fail(400, 'VALIDATION_ERROR', 'Validation failed', [{ path: 'slug', message: 'is already used by another recipe' }])
    const category = admin.categories.find((c) => c.id === content.categoryId)
    if (!category) return fail(400, 'VALIDATION_ERROR', 'Validation failed', [{ path: 'categoryId', message: 'unknown or inactive category' }])
    const id = `recipe-${admin.recipes.length + 1}`
    const detail: AdminRecipeDetail = {
      recipe: { id, slug: content.slug, status: 'DRAFT', verificationStatus: 'PENDING', qualityStatus: 'UNREVIEWED', kitchenTestId: null, isFeatured: false, aiAssisted: content.aiAssisted, category: { id: category.id, slug: category.slug }, cuisine: content.cuisine, publishedAt: null, createdAt: '2026-11-11T10:00:00.000Z', updatedAt: '2026-11-11T10:00:00.000Z', createdBy: me.name, verifiedBy: null, verifiedAt: null, contributor: null, contributionId: null, source: { type: content.source.type, name: content.source.name ?? null, url: content.source.url ?? null, originalAuthor: content.source.originalAuthor ?? null, license: content.source.license, licenseNotes: content.source.licenseNotes ?? null, attributionText: content.source.attributionText ?? null, importedAt: content.source.importedAt ?? null }, attributionLocked: false },
      published: null,
      draft: { version: 1, state: 'DRAFT', revision: 1, content, basedOnVersion: null, reviewNotes: null, reviewChecklist: null, submittedBy: null, submittedAt: null, reviewedBy: null, reviewedAt: null, updatedBy: null, updatedAt: '2026-11-11T10:00:00.000Z' },
      can: {} as RecipeCapabilities,
    }
    admin.recipes.push(detail)
    log('recipe.create', 'recipe', id, content.slug)
    return reply(refresh(detail, role), undefined, 201)
  }
  if ((m = path.match(/^\/admin\/recipes\/([^/]+)(?:\/([a-z-]+))?(?:\/(\d+))?$/))) {
    const id = m[1] ?? ''
    const action = m[2]
    const d = admin.recipes.find((r) => r.recipe.id === id)
    if (!d) return fail(404, 'NOT_FOUND', 'Recipe not found')
    const state = d.draft?.state ?? null
    const input = (body ?? {}) as { revision?: number; notes?: string; content?: RecipeDraftContent; attributionChangeReason?: string; isFeatured?: boolean; checklist?: Record<string, boolean> }
    const stale = () => fail(409, 'DRAFT_CONFLICT', 'The draft was changed by someone else; reload and try again')
    const wrong = (message: string) => fail(409, 'WORKFLOW_INVALID_STATE', message)

    if (action === undefined && method === 'GET') return reply(refresh(d, role))
    if (action === undefined && method === 'PATCH') {
      if (state === 'IN_REVIEW') return wrong('The draft is in review and cannot be edited')
      const content = input.content as RecipeDraftContent
      const sourceBefore = JSON.stringify((d.draft?.content ?? d.published?.content)?.source)
      if (d.draft) {
        if (input.revision !== d.draft.revision) return stale()
        d.draft = { ...d.draft, content, state: 'DRAFT', revision: d.draft.revision + 1, updatedBy: me.name }
      } else {
        d.draft = { version: (d.published?.version ?? 0) + 1, state: 'DRAFT', revision: 1, content, basedOnVersion: d.published?.version ?? null, reviewNotes: null, reviewChecklist: null, submittedBy: null, submittedAt: null, reviewedBy: null, reviewedAt: null, updatedBy: me.name, updatedAt: '2026-11-11T11:00:00.000Z' }
      }
      if (d.recipe.attributionLocked && sourceBefore !== JSON.stringify(content.source)) {
        if (!isAdmin) return fail(403, 'ATTRIBUTION_LOCKED', 'The source and attribution of this recipe can only be changed by an admin, with a reason')
        if (!input.attributionChangeReason?.trim()) return fail(403, 'ATTRIBUTION_LOCKED', 'The source and attribution of this recipe can only be changed by an admin, with a reason')
        log('recipe.attribution_change', 'recipe', id, d.recipe.slug, { reason: input.attributionChangeReason })
      }
      log('recipe.update', 'recipe', id, d.recipe.slug, { revision: d.draft.revision })
      return reply(refresh(d, role))
    }
    if (action === 'submit' && method === 'POST') {
      if (state !== 'DRAFT') return wrong(`Only a DRAFT can be submitted (current: ${state})`)
      if (input.revision !== d.draft?.revision) return stale()
      d.draft = { ...(d.draft as NonNullable<typeof d.draft>), state: 'IN_REVIEW', submittedBy: me.name }
      log('recipe.submit', 'recipe', id, d.recipe.slug)
      return reply(refresh(d, role))
    }
    if (action === 'discard-draft' && method === 'POST') {
      if (!d.draft) return wrong('The recipe has no open draft')
      if (!d.published) return wrong('This recipe has never been published, so there is no live version to fall back to. Delete the recipe instead')
      if (state === 'IN_REVIEW' && !isAdmin) return forbidden()
      d.draft = null
      log('recipe.discard_draft', 'recipe', id, d.recipe.slug)
      return reply(refresh(d, role))
    }
    // ── admin only from here ──
    if (['verify', 'reject', 'publish', 'archive', 'unarchive', 'featured', 'kitchen-tests'].includes(action ?? '') && method !== 'GET' && !isAdmin) return forbidden()
    if (action === undefined && method === 'DELETE') {
      if (!isAdmin) return forbidden()
      if (d.published) return wrong('A recipe that has been published cannot be deleted. Archive it instead')
      admin.recipes = admin.recipes.filter((r) => r !== d)
      log('recipe.delete', 'recipe', id, d.recipe.slug)
      return new Response(null, { status: 204 })
    }
    if (action === 'verify' && method === 'POST') {
      if (state !== 'IN_REVIEW') return wrong(`Only a draft IN_REVIEW can be verified (current: ${state})`)
      if (input.revision !== d.draft?.revision) return stale()
      d.draft = { ...(d.draft as NonNullable<typeof d.draft>), state: 'VERIFIED', reviewedBy: me.name, reviewNotes: input.notes ?? null, reviewChecklist: input.checklist ?? null }
      log('recipe.verify', 'recipe', id, d.recipe.slug)
      return reply(refresh(d, role))
    }
    if (action === 'reject' && method === 'POST') {
      if ((input.notes ?? '').trim().length < 5) return fail(400, 'VALIDATION_ERROR', 'Validation failed', [{ path: 'notes', message: 'must be 5 to 2000 characters' }])
      if (state !== 'IN_REVIEW') return wrong(`Only a draft IN_REVIEW can be rejected (current: ${state})`)
      d.draft = { ...(d.draft as NonNullable<typeof d.draft>), state: 'REJECTED', reviewedBy: me.name, reviewNotes: input.notes ?? null }
      log('recipe.reject', 'recipe', id, d.recipe.slug)
      return reply(refresh(d, role))
    }
    if (action === 'publish' && method === 'POST') {
      if (state !== 'VERIFIED') return wrong(`Only a VERIFIED draft can be published (current: ${state})`)
      const draft = d.draft as NonNullable<typeof d.draft>
      d.published = { version: draft.version, publishedAt: '2026-11-11T13:00:00.000Z', publishedBy: me.name, content: draft.content }
      d.draft = null
      d.recipe.status = 'PUBLISHED'
      d.recipe.verificationStatus = 'VERIFIED'
      log('recipe.publish', 'recipe', id, d.recipe.slug, { toVersion: draft.version })
      return reply(refresh(d, role))
    }
    if (action === 'archive' && method === 'POST') {
      if (d.recipe.status !== 'PUBLISHED') return wrong('Only a published recipe can be archived')
      d.recipe.status = 'ARCHIVED'
      log('recipe.archive', 'recipe', id, d.recipe.slug)
      return reply(refresh(d, role))
    }
    if (action === 'unarchive' && method === 'POST') {
      if (d.recipe.status !== 'ARCHIVED') return wrong('Only an archived recipe can be restored')
      d.recipe.status = 'PUBLISHED'
      log('recipe.unarchive', 'recipe', id, d.recipe.slug)
      return reply(refresh(d, role))
    }
    if (action === 'featured' && method === 'PATCH') {
      d.recipe.isFeatured = input.isFeatured === true
      return reply(refresh(d, role))
    }
    if (action === 'versions' && method === 'GET' && !m[3]) {
      const rows = [...(d.draft ? [{ version: d.draft.version, state: d.draft.state, title: d.draft.content.translations.en.name, revision: d.draft.revision, isLive: false, isOpenDraft: true, createdBy: me.name, createdAt: '2026-11-11T10:00:00.000Z', reviewedBy: null, reviewedAt: null, reviewNotes: d.draft.reviewNotes, publishedBy: null, publishedAt: null }] : []), ...(d.published ? [{ version: d.published.version, state: 'PUBLISHED' as const, title: d.published.content.translations.en.name, revision: 1, isLive: true, isOpenDraft: false, createdBy: me.name, createdAt: '2026-11-10T10:00:00.000Z', reviewedBy: null, reviewedAt: null, reviewNotes: null, publishedBy: d.published.publishedBy, publishedAt: d.published.publishedAt }] : [])]
      return reply(rows)
    }
    if (action === 'versions' && method === 'GET' && m[3]) {
      const version = Number(m[3])
      const content = d.published?.version === version ? d.published.content : d.draft?.version === version ? d.draft.content : null
      return content ? reply({ version, state: 'PUBLISHED', title: content.translations.en.name, revision: 1, createdBy: me.name, createdAt: '2026-11-10T10:00:00.000Z', reviewNotes: null, reviewChecklist: null, content }) : fail(404, 'NOT_FOUND', 'Version not found')
    }
    if (action === 'kitchen-tests' && method === 'GET') return reply(admin.tests[id] ?? [])
    if (action === 'kitchen-tests' && method === 'POST') {
      const test = input as unknown as { outcome: 'PASSED' | 'NEEDS_CHANGES'; testedOn: string; servingsTested: number; testerName: string; notes: string }
      if (d.recipe.status !== 'PUBLISHED') return fail(409, 'QUALITY_UPGRADE_NOT_ALLOWED', 'The quality status cannot be raised', [{ path: 'qualityStatus', message: 'not_published' }])
      if (test.outcome === 'PASSED' && d.recipe.qualityStatus === 'UNREVIEWED') return fail(409, 'QUALITY_UPGRADE_NOT_ALLOWED', 'The quality status cannot be raised', [{ path: 'qualityStatus', message: 'source_review_required' }])
      const created: AdminKitchenTest = { id: `kt-${(admin.tests[id]?.length ?? 0) + 1}`, version: d.published?.version ?? 1, outcome: test.outcome, testedOn: test.testedOn, servingsTested: test.servingsTested, testerName: test.testerName, notes: test.notes, recordedBy: me.name, createdAt: '2026-11-11T14:00:00.000Z', isCurrent: test.outcome === 'PASSED', matchesLiveCooking: true }
      admin.tests[id] = [created, ...(admin.tests[id] ?? []).map((t) => ({ ...t, isCurrent: false }))]
      d.recipe.qualityStatus = test.outcome === 'PASSED' ? 'KITCHEN_TESTED' : 'SOURCE_REVIEWED'
      log('recipe.kitchen_test', 'recipe', id, d.recipe.slug, { outcome: test.outcome })
      return reply({ testId: created.id, qualityStatus: d.recipe.qualityStatus, tests: admin.tests[id], recipe: refresh(d, role) }, undefined, 201)
    }
  }

  // ───────────── categories ─────────────
  if (path === '/admin/categories' && method === 'GET') return reply(admin.categories)
  if (path === '/admin/categories' && method === 'POST') {
    const input = body as { slug: string; parentId?: string | null; isActive?: boolean; sortOrder?: number; translations: { en: { name: string; description?: string }; hi?: { name: string; description?: string } } }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.slug)) return fail(400, 'VALIDATION_ERROR', 'Validation failed', [{ path: 'slug', message: 'lower-case letters, digits and single hyphens' }])
    if (admin.categories.some((c) => c.slug === input.slug)) return fail(409, 'CONFLICT', 'A category with this slug already exists')
    const created: AdminCategory = { id: `cat-${admin.categories.length + 1}`, slug: input.slug, parentId: input.parentId ?? null, isActive: input.isActive ?? true, sortOrder: input.sortOrder ?? 0, translations: { en: { name: input.translations.en.name, description: input.translations.en.description ?? null }, hi: input.translations.hi ? { name: input.translations.hi.name, description: input.translations.hi.description ?? null } : null }, recipeCount: 0, childCount: 0 }
    admin.categories.push(created)
    log('category.create', 'category', created.id, created.slug)
    return reply(created, undefined, 201)
  }
  if ((m = path.match(/^\/admin\/categories\/([^/]+)$/))) {
    const c = admin.categories.find((x) => x.id === m?.[1])
    if (!c) return fail(404, 'NOT_FOUND', 'Category not found')
    if (method === 'PATCH') {
      const patch = body as { slug?: string; isActive?: boolean; sortOrder?: number; parentId?: string | null; translations?: { en?: { name: string; description?: string }; hi?: { name: string; description?: string } | null } }
      if (c.recipeCount > 0 && patch.isActive === false) return fail(409, 'CONFLICT', 'This category is used by recipes. Move or archive them before deactivating it')
      if (c.recipeCount > 0 && patch.slug && patch.slug !== c.slug) return fail(409, 'CONFLICT', 'This category is used by recipes, so its slug cannot change')
      if (patch.slug !== undefined) c.slug = patch.slug
      if (patch.isActive !== undefined) c.isActive = patch.isActive
      if (patch.sortOrder !== undefined) c.sortOrder = patch.sortOrder
      if (patch.parentId !== undefined) c.parentId = patch.parentId
      if (patch.translations?.en) c.translations.en = { name: patch.translations.en.name, description: patch.translations.en.description ?? null }
      if (patch.translations && 'hi' in patch.translations) c.translations.hi = patch.translations.hi ? { name: patch.translations.hi.name, description: patch.translations.hi.description ?? null } : null
      log('category.update', 'category', c.id, c.slug)
      return reply(c)
    }
    if (method === 'DELETE') {
      if (!isAdmin) return forbidden()
      if (c.recipeCount > 0) return fail(409, 'CONFLICT', 'This category is used by recipes and cannot be deleted')
      if (admin.categories.some((x) => x.parentId === c.id)) return fail(409, 'CONFLICT', 'This category has sub-categories and cannot be deleted')
      admin.categories = admin.categories.filter((x) => x !== c)
      log('category.delete', 'category', c.id, c.slug)
      return new Response(null, { status: 204 })
    }
  }

  // ───────────── ingredients ─────────────
  if (path === '/admin/ingredients' && method === 'GET') {
    let rows = admin.ingredients
    const search = q.get('q')?.toLowerCase()
    if (search) rows = rows.filter((i) => i.slug.includes(search) || (i.translations.en?.name.toLowerCase().includes(search) ?? false))
    if (q.get('active')) rows = rows.filter((i) => i.isActive === (q.get('active') === 'true'))
    if (q.get('category')) rows = rows.filter((i) => i.category === q.get('category'))
    if (q.get('missing') === 'hi') rows = rows.filter((i) => i.translations.hi === null)
    if (q.get('missing') === 'nutrition') rows = rows.filter((i) => i.nutrition === null)
    if (q.get('ids')) rows = rows.filter((i) => (q.get('ids') as string).split(',').includes(i.id))
    const { slice, meta } = paginate(rows, q)
    return reply(slice, meta)
  }
  if (path === '/admin/ingredients' && method === 'POST') {
    const input = body as { slug: string; defaultUnit: AdminIngredient['defaultUnit']; defaultScalingMode?: AdminIngredient['defaultScalingMode']; category: AdminIngredient['category']; allergens?: AdminIngredient['allergens']; isActive?: boolean; nutrition?: AdminIngredient['nutrition']; translations: { en: { name: string }; hi?: { name: string } } }
    const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()
    if (admin.ingredients.some((i) => i.slug === input.slug)) return fail(409, 'CONFLICT', 'An ingredient with this slug already exists')
    if (admin.ingredients.some((i) => i.translations.en && norm(i.translations.en.name) === norm(input.translations.en.name))) return fail(409, 'CONFLICT', `An ingredient named "${input.translations.en.name}" already exists`)
    const created: AdminIngredient = { id: `ing-${admin.ingredients.length + 1}`, slug: input.slug, defaultUnit: input.defaultUnit, defaultScalingMode: input.defaultScalingMode ?? 'LINEAR', category: input.category, allergens: input.allergens ?? [], isActive: input.isActive ?? true, translations: { en: { name: input.translations.en.name.trim().replace(/\s+/g, ' '), description: null }, hi: input.translations.hi ? { name: input.translations.hi.name, description: null } : null }, usedByRecipes: 0, nutrition: input.nutrition ?? null }
    admin.ingredients.push(created)
    log('ingredient.create', 'ingredient', created.id, created.slug)
    return reply(created, undefined, 201)
  }
  if ((m = path.match(/^\/admin\/ingredients\/([^/]+)$/))) {
    const i = admin.ingredients.find((x) => x.id === m?.[1])
    if (!i) return fail(404, 'NOT_FOUND', 'Ingredient not found')
    if (method === 'PATCH') {
      const patch = body as { isActive?: boolean; nutrition?: AdminIngredient['nutrition']; translations?: { en?: { name: string }; hi?: { name: string } | null } }
      if (patch.isActive !== undefined) i.isActive = patch.isActive
      // Like the API: an object replaces all nutrition values, null clears them, absent leaves them alone.
      if ('nutrition' in patch) i.nutrition = patch.nutrition === undefined ? i.nutrition : patch.nutrition
      if (patch.translations?.en) i.translations.en = { name: patch.translations.en.name, description: null }
      if (patch.translations && 'hi' in patch.translations) i.translations.hi = patch.translations.hi ? { name: patch.translations.hi.name, description: null } : null
      log('ingredient.update', 'ingredient', i.id, i.slug)
      return reply(i)
    }
    if (method === 'DELETE') {
      if (!isAdmin) return forbidden()
      if (i.usedByRecipes > 0) return fail(409, 'CONFLICT', 'This ingredient is used by published recipes. Deactivate it instead of deleting it')
      admin.ingredients = admin.ingredients.filter((x) => x !== i)
      log('ingredient.delete', 'ingredient', i.id, i.slug)
      return new Response(null, { status: 204 })
    }
  }

  // ───────────── translations ─────────────
  if (path === '/admin/translations' && method === 'GET') {
    const entity = q.get('entity') ?? 'recipe'
    const rows: { complete: boolean }[] = entity === 'recipe' ? admin.translationRecipes : entity === 'category' ? admin.translationCategories : admin.translationIngredients
    const filtered = q.get('missing') === 'hi' ? rows.filter((r) => !r.complete) : rows
    const { slice, meta } = paginate(filtered, q)
    return reply(slice, { ...meta, entity })
  }

  // ───────────── users (administrators only) ─────────────
  if (path.startsWith('/admin/users') && !isAdmin) return forbidden()
  if (path === '/admin/users' && method === 'GET') {
    let rows = admin.users
    const search = q.get('q')?.toLowerCase()
    if (search) rows = rows.filter((u) => u.name.toLowerCase().includes(search) || u.email.includes(search))
    if (q.get('role')) rows = rows.filter((u) => u.role === q.get('role'))
    if (q.get('status')) rows = rows.filter((u) => u.isActive === (q.get('status') === 'active'))
    const { slice, meta } = paginate(rows, q)
    return reply(slice, meta)
  }
  if ((m = path.match(/^\/admin\/users\/([^/]+)(?:\/(status|role))?$/))) {
    const u = admin.users.find((x) => x.id === m?.[1])
    if (!u) return fail(404, 'NOT_FOUND', 'User not found')
    if (!m[2] && method === 'GET') {
      const detail: AdminUserDetail = { ...u, preference: { language: 'EN', skillLevel: 'BEGINNER', dietaryType: null, timezone: 'Asia/Kolkata' }, counts: { favorites: 2, cookingSessions: 1, activeSessions: 1, contributions: {} }, history: admin.audit.filter((a) => a.entityType === 'user' && a.entityId === u.id).map((a) => ({ id: a.id, at: a.at, action: a.action, actor: a.actor, metadata: a.metadata })) }
      return reply(detail)
    }
    if (m[2] && method === 'PATCH') {
      if (u.id === me.id) return fail(403, 'FORBIDDEN', 'You cannot change your own account here')
      if (u.role === 'ADMIN') return fail(403, 'FORBIDDEN', 'Administrator accounts cannot be changed through the API')
      const input = body as { isActive?: boolean; role?: string }
      if (m[2] === 'status') {
        u.isActive = input.isActive === true
        log(u.isActive ? 'user.activate' : 'user.deactivate', 'user', u.id, u.name)
      } else {
        if (input.role !== 'USER' && input.role !== 'EDITOR') return fail(400, 'VALIDATION_ERROR', 'Validation failed', [{ path: 'role', message: 'Invalid option' }])
        log('user.role_change', 'user', u.id, u.name, { from: u.role, to: input.role })
        u.role = input.role
      }
      return reply(u)
    }
  }

  // ───────────── audit ─────────────
  if (path === '/admin/audit' && method === 'GET') {
    let rows = admin.audit.filter((a) => isAdmin || a.entityType !== 'user')
    if (q.get('entityType')) rows = rows.filter((a) => a.entityType === q.get('entityType'))
    if (q.get('action')) rows = rows.filter((a) => a.action === q.get('action'))
    if (q.get('entityId')) rows = rows.filter((a) => a.entityId === q.get('entityId'))
    const { slice, meta } = paginate(rows, q, 25)
    return reply(slice, meta)
  }

  return fail(404, 'NOT_FOUND', `No route for ${method} ${path}`)
}
