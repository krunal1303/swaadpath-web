import { Link } from 'react-router'
import { Card, ErrorState, Skeleton } from '@/components/ui'
import { useSession } from '@/features/auth/api'
import { useDashboard } from '../api'
import { AdminPage } from '../components'

interface Tile {
  label: string
  value: number
  to: string
  hint?: string
}

function Tiles({ title, tiles }: { title: string; tiles: Tile[] }) {
  return (
    <section aria-labelledby={`tiles-${title}`}>
      <h2 id={`tiles-${title}`} className="mb-3 text-base font-bold">
        {title}
      </h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map((tile) => (
          <Link key={tile.label} to={tile.to} className="group rounded-card focus-visible:shadow-ring focus-visible:outline-none">
            <Card interactive className="h-full">
              <p className="text-3xl font-extrabold tabular-nums">{tile.value}</p>
              <p className="mt-1 text-sm font-semibold text-ink-soft group-hover:text-primary">{tile.label}</p>
              {tile.hint && <p className="mt-0.5 text-xs text-muted">{tile.hint}</p>}
            </Card>
          </Link>
        ))}
      </div>
    </section>
  )
}

/** Real counts from the database and links to the screens that deal with them. No charts, no invented metrics. */
export default function DashboardPage() {
  const { user } = useSession()
  const stats = useDashboard()

  if (stats.isLoading) {
    return (
      <AdminPage title="Dashboard">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 rounded-card" />
          ))}
        </div>
      </AdminPage>
    )
  }
  if (stats.isError || !stats.data) {
    return (
      <AdminPage title="Dashboard">
        <ErrorState onRetry={() => void stats.refetch()} />
      </AdminPage>
    )
  }
  const { recipes, contributions, users } = stats.data
  return (
    <AdminPage title="Dashboard" subtitle={`Welcome, ${user?.name ?? ''}. Here is where things stand.`}>
      <div className="space-y-8">
        <Tiles
          title="Needs attention"
          tiles={[
            { label: 'Recipes awaiting review', value: recipes.awaitingReview, to: '/admin/recipes?state=in_review', hint: 'Submitted by an editor' },
            { label: 'Recipes awaiting publication', value: recipes.awaitingPublication, to: '/admin/recipes?state=verified', hint: 'Verified, not yet live' },
            { label: 'Contributions awaiting review', value: contributions.awaitingReview, to: '/admin/contributions', hint: 'From the community' },
            { label: 'Returned drafts', value: recipes.rejected, to: '/admin/recipes?state=rejected', hint: 'Sent back with notes' },
          ]}
        />
        <Tiles
          title="Recipes"
          tiles={[
            { label: 'Published', value: recipes.published, to: '/admin/recipes?state=published' },
            { label: 'Drafts in progress', value: recipes.drafts, to: '/admin/recipes?state=draft' },
            { label: 'Never published', value: recipes.neverPublished, to: '/admin/recipes?state=never_published' },
            { label: 'Archived', value: recipes.archived, to: '/admin/recipes?state=archived' },
          ]}
        />
        {users !== null && (
          <Tiles
            title="People"
            tiles={[
              { label: 'Registered users', value: users.total, to: '/admin/users' },
              { label: 'Active', value: users.active, to: '/admin/users?status=active' },
              { label: 'Deactivated', value: users.deactivated, to: '/admin/users?status=inactive' },
              { label: 'Editors', value: users.editors, to: '/admin/users?role=EDITOR', hint: `${users.admins} administrator${users.admins === 1 ? '' : 's'}` },
            ]}
          />
        )}
        {contributions.changesRequested > 0 && <p className="text-sm text-muted">{contributions.changesRequested} contribution{contributions.changesRequested === 1 ? ' is' : 's are'} waiting for the contributor to make changes.</p>}
      </div>
    </AdminPage>
  )
}
