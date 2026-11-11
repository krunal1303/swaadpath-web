import { useState } from 'react'
import { Badge, Button, Card, EmptyState, ErrorState, Input, Modal, Select, Skeleton, Table, TBody, TD, TH, THead, Textarea, TR, useToast } from '@/components/ui'
import type { AdminRecipeDetail, KitchenTestInput } from '@/types/domain'
import { useKitchenTests, useRecordKitchenTest, useVersion, useVersions } from './api'
import { DraftBadge, ErrorNote } from './components'
import { formatDate, formatDateTime } from './helpers'
import { diffContent } from './diff'

// ───────────────────────────── changes ─────────────────────────────

/** What the open draft changes compared with the live version. A review aid; the server decides what counts. */
export function ChangesTab({ detail }: { detail: AdminRecipeDetail }) {
  const { draft, published } = detail
  if (!draft) return <EmptyState title="No open draft" description="There is nothing to review: the live version is the latest." />
  if (!published) return <EmptyState title="A brand-new recipe" description="There is no live version to compare with. Review the Edit tab, then submit it for review." />
  const changes = diffContent(published.content, draft.content)
  if (changes.length === 0) return <EmptyState title="No changes" description="The draft is identical to the live version." />
  const cooking = changes.some((c) => c.cooking)
  const source = changes.some((c) => c.source)
  return (
    <div className="space-y-4">
      <Card className="space-y-2 text-sm">
        <p className="font-semibold">
          Version {draft.version} compared with live version {published.version}: {changes.length} change{changes.length === 1 ? '' : 's'}
        </p>
        <p className={cooking ? 'font-medium text-warning' : 'text-muted'}>
          {cooking ? 'This changes how the dish is cooked (amounts, units, scaling, times or timers). A Kitchen Tested badge is kept only if the reviewer confirms the cooking is unchanged, and the system checks the cooking fingerprint.' : 'Wording only: nothing that changes how the dish is cooked.'}
        </p>
        {source && <p className="font-medium text-warning">The source or attribution changes.</p>}
      </Card>
      <Card padded={false}>
        <Table>
          <THead>
            <tr>
              <TH>Field</TH>
              <TH>Live</TH>
              <TH>Draft</TH>
            </tr>
          </THead>
          <TBody>
            {changes.slice(0, 200).map((change) => (
              <TR key={change.path}>
                <TD className="font-mono text-xs">
                  {change.path}
                  {change.cooking && (
                    <Badge tone="warning" className="ml-2">
                      cooking
                    </Badge>
                  )}
                </TD>
                <TD className="max-w-xs break-words">{change.before ?? <span className="text-muted">—</span>}</TD>
                <TD className="max-w-xs break-words">{change.after ?? <span className="text-muted">—</span>}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>
    </div>
  )
}

// ───────────────────────────── versions ─────────────────────────────

export function VersionsTab({ detail }: { detail: AdminRecipeDetail }) {
  const versions = useVersions(detail.recipe.id)
  const [viewing, setViewing] = useState<number | undefined>()
  const version = useVersion(detail.recipe.id, viewing)

  if (versions.isLoading) return <Skeleton className="h-40 rounded-card" />
  if (versions.isError || !versions.data) return <ErrorState onRetry={() => void versions.refetch()} />
  const live = detail.published?.content
  return (
    <>
      <Card padded={false}>
        <Table>
          <THead>
            <tr>
              <TH>Version</TH>
              <TH>State</TH>
              <TH>Title</TH>
              <TH>Created</TH>
              <TH>Published</TH>
              <TH>
                <span className="sr-only">Actions</span>
              </TH>
            </tr>
          </THead>
          <TBody>
            {versions.data.map((v) => (
              <TR key={v.version}>
                <TD className="font-semibold">
                  {v.version}
                  {v.isLive && (
                    <Badge tone="success" className="ml-2">
                      live
                    </Badge>
                  )}
                </TD>
                <TD>
                  <DraftBadge state={v.state} />
                </TD>
                <TD>
                  {v.title}
                  {v.reviewNotes && <p className="text-xs text-muted">Notes: {v.reviewNotes}</p>}
                </TD>
                <TD>
                  {v.createdBy}
                  <p className="text-xs text-muted">{formatDate(v.createdAt)}</p>
                </TD>
                <TD>{v.publishedAt ? `${formatDate(v.publishedAt)}${v.publishedBy ? ` by ${v.publishedBy}` : ''}` : '—'}</TD>
                <TD>
                  <Button size="sm" variant="outline" onClick={() => setViewing(v.version)}>
                    View version {v.version}
                  </Button>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>
      <Modal open={viewing !== undefined} onClose={() => setViewing(undefined)} title={`Version ${viewing ?? ''}`} size="lg" description="Compared with the live version.">
        {version.isLoading && <Skeleton className="h-32 rounded-card" />}
        {version.isError && <ErrorNote error={version.error} />}
        {version.data && (
          <div className="space-y-3 text-sm">
            <p className="font-semibold">{version.data.title}</p>
            <p className="text-muted">
              {version.data.content.ingredients.length} ingredients · {version.data.content.steps.length} steps · {version.data.content.servings} servings
            </p>
            {live && viewing !== detail.published?.version ? (
              <ul className="max-h-72 space-y-1 overflow-y-auto font-mono text-xs">
                {diffContent(live, version.data.content)
                  .slice(0, 150)
                  .map((c) => (
                    <li key={c.path}>
                      {c.path}: <span className="text-muted">{c.before ?? '—'}</span> → {c.after ?? '—'}
                    </li>
                  ))}
              </ul>
            ) : (
              <p className="text-muted">This is the live version.</p>
            )}
          </div>
        )}
      </Modal>
    </>
  )
}

// ───────────────────────────── kitchen tests ─────────────────────────────

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())

export function KitchenTestsTab({ detail }: { detail: AdminRecipeDetail }) {
  const tests = useKitchenTests(detail.recipe.id)
  const record = useRecordKitchenTest()
  const toast = useToast()
  const [form, setForm] = useState<{ outcome: KitchenTestInput['outcome']; testedOn: string; servingsTested: string; testerName: string; notes: string }>({ outcome: 'PASSED', testedOn: today(), servingsTested: String(detail.published?.content.servings ?? 4), testerName: '', notes: '' })
  const servings = Number(form.servingsTested)
  const ready = form.testerName.trim() !== '' && form.notes.trim() !== '' && Number.isInteger(servings) && servings >= 1 && servings <= 20 && form.testedOn !== ''

  return (
    <div className="space-y-5">
      <Card className="space-y-1 text-sm">
        <p>
          The Kitchen Tested badge shows only while a passing test by a real person matches the cooking content that is live. A change to the cooking (amounts, units, scaling, times, timers) retires it; a wording-only change confirmed by the reviewer keeps it. An AI cannot award it.
        </p>
        <p className="text-muted">Current quality: {detail.recipe.qualityStatus === 'KITCHEN_TESTED' ? 'Kitchen tested' : detail.recipe.qualityStatus === 'SOURCE_REVIEWED' ? 'Source reviewed' : 'Unreviewed'}</p>
      </Card>

      {detail.can.recordKitchenTest && (
        <Card className="space-y-4">
          <h2 className="text-base font-bold">Record a kitchen test</h2>
          <p className="text-sm text-muted">Recorded against the live version (version {detail.published?.version}) and its cooking fingerprint, under your account. A passing test needs a source-reviewed recipe.</p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <Select label="Result" value={form.outcome} onChange={(e) => setForm({ ...form, outcome: e.target.value as KitchenTestInput['outcome'] })}>
              <option value="PASSED">Passed</option>
              <option value="NEEDS_CHANGES">Needs changes</option>
            </Select>
            <Input label="Date cooked" type="date" value={form.testedOn} max={today()} onChange={(e) => setForm({ ...form, testedOn: e.target.value })} />
            <Input label="Servings cooked" inputMode="numeric" value={form.servingsTested} onChange={(e) => setForm({ ...form, servingsTested: e.target.value })} />
            <Input label="Who cooked it" value={form.testerName} maxLength={120} onChange={(e) => setForm({ ...form, testerName: e.target.value })} />
          </div>
          <Textarea label="Notes (what was cooked, how it turned out)" value={form.notes} maxLength={2000} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <ErrorNote error={record.error} />
          <Button
            loading={record.isPending}
            disabled={!ready}
            onClick={() =>
              record.mutate(
                { id: detail.recipe.id, input: { outcome: form.outcome, testedOn: form.testedOn, servingsTested: servings, testerName: form.testerName.trim(), notes: form.notes.trim() } },
                {
                  onSuccess: () => {
                    toast.show('Kitchen test recorded')
                    setForm({ ...form, testerName: '', notes: '' })
                  },
                },
              )
            }
          >
            Record test
          </Button>
        </Card>
      )}

      {tests.isLoading ? (
        <Skeleton className="h-32 rounded-card" />
      ) : tests.isError || !tests.data ? (
        <ErrorState onRetry={() => void tests.refetch()} />
      ) : tests.data.length === 0 ? (
        <EmptyState title="No kitchen tests yet" description="A real person cooking the live recipe and recording the result is the only way to earn the badge." />
      ) : (
        <Card padded={false}>
          <Table>
            <THead>
              <tr>
                <TH>Result</TH>
                <TH>Cooked</TH>
                <TH>Version</TH>
                <TH>By</TH>
                <TH>Notes</TH>
              </tr>
            </THead>
            <TBody>
              {tests.data.map((t) => (
                <TR key={t.id}>
                  <TD>
                    <Badge tone={t.outcome === 'PASSED' ? 'success' : 'warning'}>{t.outcome === 'PASSED' ? 'Passed' : 'Needs changes'}</Badge>
                    {t.isCurrent && (
                      <Badge tone="success" className="mt-1">
                        behind the badge
                      </Badge>
                    )}
                    {!t.matchesLiveCooking && <p className="mt-1 text-xs text-muted">Cooking has changed since</p>}
                  </TD>
                  <TD>
                    {formatDate(t.testedOn)}
                    <p className="text-xs text-muted">{t.servingsTested} servings</p>
                  </TD>
                  <TD>{t.version}</TD>
                  <TD>
                    {t.testerName}
                    <p className="text-xs text-muted">recorded by {t.recordedBy}, {formatDateTime(t.createdAt)}</p>
                  </TD>
                  <TD className="max-w-sm whitespace-pre-line">{t.notes}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      )}
    </div>
  )
}
