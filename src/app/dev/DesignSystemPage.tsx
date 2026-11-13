import { useState } from 'react'
import { ArrowRight, ChefHat, Heart, Mail, Plus, Search as SearchIcon, Trash2 } from 'lucide-react'
import {
  Avatar,
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  Modal,
  PasswordInput,
  SearchField,
  SegmentedControl,
  Select,
  Skeleton,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
  useToast,
} from '@/components/ui'
import { useRecipes } from '@/features/recipes/api'
import { RecipeCard, RecipeCardSkeleton } from '@/features/recipes/components/RecipeCard'
import { useLocale } from '@/hooks/useLocale'

const swatches = [
  ['primary', '#B4532F'],
  ['primary-dark', '#9A4526'],
  ['primary-soft', '#F7E9E1'],
  ['canvas', '#FAF8F4'],
  ['surface', '#FFFFFF'],
  ['sand', '#F3EFE8'],
  ['ink', '#252525'],
  ['muted', '#6B6761'],
  ['line', '#EAE5DC'],
  ['success', '#2F7452'],
  ['warning', '#8A5A12'],
  ['danger', '#AB3F35'],
] as const

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line py-10">
      <h2 className="mb-6 text-sm font-semibold tracking-wider text-muted uppercase">{title}</h2>
      {children}
    </section>
  )
}

/** Development-only living style guide (/_design). Not part of the production route tree. */
export default function DesignSystemPage() {
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const [segment, setSegment] = useState<'en' | 'hi'>('en')
  const [chip, setChip] = useState('All')
  const toast = useToast()
  const { locale, setLocale } = useLocale()
  const { data, isLoading } = useRecipes({ pageSize: 4 })

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-8">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-primary">SwaadPath</p>
          <h1 className="text-display font-extrabold">Design system</h1>
          <p className="mt-2 max-w-lg text-muted">Warm, calm and food-first. Colour is used sparingly so photography carries the emotion.</p>
        </div>
        <SegmentedControl label="Language" value={locale} onChange={(v) => void setLocale(v)} options={[{ value: 'en', label: 'English' }, { value: 'hi', label: 'हिन्दी' }]} />
      </header>

      <Section title="Colour">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {swatches.map(([name, hex]) => (
            <div key={name}>
              <div className="h-16 rounded-tile border border-line" style={{ background: hex }} />
              <p className="mt-2 text-sm font-semibold">{name}</p>
              <p className="text-xs text-muted">{hex}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Typography">
        <div className="space-y-4">
          <p className="text-display font-extrabold">Learn cooking, one step at a time.</p>
          <h2 className="text-2xl font-bold">Section heading — Manrope 700</h2>
          <h3 className="text-lg font-bold">Card title — Manrope 700</h3>
          <p className="max-w-prose leading-relaxed text-ink-soft">
            Body copy is Inter at 15–16px with relaxed leading. Heat 1 tbsp ghee in a kadhai. Add the onion and cook until golden, then add tomato and cook until soft.
          </p>
          <p lang="hi" className="max-w-prose font-[Noto_Sans_Devanagari] leading-relaxed text-ink-soft">
            कड़ाही में 1 बड़ा चम्मच घी गरम करें। प्याज़ सुनहरा होने तक भूनें, फिर टमाटर डालकर नरम होने तक पकाएं।
          </p>
          <p className="text-sm text-muted">Secondary text — 14px muted</p>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button leadingIcon={<ChefHat className="size-4" />}>Start cooking</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger" leadingIcon={<Trash2 className="size-4" />}>
            Delete
          </Button>
          <Button loading>Saving</Button>
          <Button size="sm" trailingIcon={<ArrowRight className="size-4" />}>
            Small
          </Button>
          <Button size="lg">Large</Button>
          <IconButton label="Search" icon={<SearchIcon />} tone="surface" />
          <IconButton label="Favourite" icon={<Heart />} tone="primary" />
          <IconButton label="Add" icon={<Plus />} />
        </div>
      </Section>

      <Section title="Inputs">
        <div className="grid gap-5 sm:grid-cols-2">
          <SearchField value={search} onValueChange={setSearch} placeholder="Search dal, paneer, biryani…" size="lg" />
          <SearchField value={search} onValueChange={setSearch} placeholder="Compact search" />
          <Input label="Email" placeholder="you@example.com" leading={<Mail />} />
          <Input label="With error" defaultValue="not-an-email" error="Enter a valid email address" />
          <PasswordInput label="Password" showLabel="Show password" hideLabel="Hide password" defaultValue="secret123" />
          <Select label="Difficulty" defaultValue="easy">
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
          </Select>
        </div>
      </Section>

      <Section title="Badges, chips, segmented, avatars">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>Neutral</Badge>
          <Badge tone="primary">Featured</Badge>
          <Badge tone="success" dot>
            Published
          </Badge>
          <Badge tone="warning" dot>
            In review
          </Badge>
          <Badge tone="danger" dot>
            Rejected
          </Badge>
          <Badge tone="info">Draft</Badge>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          {['All', 'Vegetarian', 'Under 30 min', 'Easy'].map((c) => (
            <Chip key={c} selected={chip === c} onClick={() => setChip(c)}>
              {c}
            </Chip>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-6">
          <SegmentedControl label="Demo" value={segment} onChange={setSegment} options={[{ value: 'en', label: 'Ingredients' }, { value: 'hi', label: 'Method' }]} />
          <div className="flex -space-x-2">
            {['Meera Iyer', 'Arjun Malhotra', 'Sana Qureshi', 'Rohan Desai'].map((n) => (
              <Avatar key={n} name={n} className="ring-2 ring-canvas" />
            ))}
          </div>
        </div>
      </Section>

      <Section title="Recipe cards">
        <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {isLoading || !data
            ? Array.from({ length: 4 }, (_, i) => <RecipeCardSkeleton key={i} />)
            : data.items.map((r) => <RecipeCard key={r.slug} recipe={r} />)}
        </div>
        <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {data?.items[0] && <RecipeCard recipe={data.items[0]} variant="feature" />}
          <div className="space-y-5">{data?.items.slice(1, 4).map((r) => <RecipeCard key={r.slug} recipe={r} variant="compact" />)}</div>
          <div className="space-y-5">
            <RecipeCardSkeleton variant="compact" />
            <RecipeCardSkeleton variant="compact" />
          </div>
        </div>
      </Section>

      <Section title="Cards, modal, toast">
        <div className="grid gap-5 sm:grid-cols-3">
          <Card>
            <p className="text-sm text-muted">Recipes cooked</p>
            <p className="mt-1 font-display text-3xl font-extrabold">24</p>
          </Card>
          <Card interactive>
            <p className="font-semibold">Interactive card</p>
            <p className="mt-1 text-sm text-muted">Lifts gently on hover.</p>
          </Card>
          <Card className="flex flex-col justify-between gap-3">
            <Button variant="outline" onClick={() => setOpen(true)}>
              Open modal
            </Button>
            <Button variant="secondary" onClick={() => toast.show('Saved to favorites')}>
              Show toast
            </Button>
          </Card>
        </div>
        <Modal
          open={open}
          onClose={() => setOpen(false)}
          title="Filters"
          description="Bottom sheet on mobile, dialog on desktop."
          footer={
            <>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Clear
              </Button>
              <Button block onClick={() => setOpen(false)}>
                Show 12 recipes
              </Button>
            </>
          }
        >
          <div className="space-y-3">
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
            <Skeleton className="h-24" />
          </div>
        </Modal>
      </Section>

      <Section title="Table">
        <Card padded={false} className="overflow-hidden">
          <Table>
            <THead>
              <tr>
                <TH>Recipe</TH>
                <TH>Status</TH>
                <TH className="text-right">Cooked</TH>
              </tr>
            </THead>
            <TBody>
              {data?.items.slice(0, 3).map((r) => (
                <TR key={r.slug}>
                  <TD className="font-semibold text-ink">{r.name}</TD>
                  <TD>
                    <Badge tone="success" dot>
                      Published
                    </Badge>
                  </TD>
                  <TD className="text-right tabular-nums">{r.cookedCount.toLocaleString()}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      </Section>

      <Section title="Empty & error states">
        <div className="grid gap-5 sm:grid-cols-2">
          <Card>
            <EmptyState icon={<Heart />} title="No favorites yet" description="Tap the heart on any recipe to keep it here." action={<Button>Browse recipes</Button>} />
          </Card>
          <Card>
            <ErrorState onRetry={() => toast.show('Retrying…', 'info')} />
          </Card>
        </div>
      </Section>
    </div>
  )
}
