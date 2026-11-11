import { ClipboardCheck, LogOut, PencilLine } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { PageContainer, PageHeader } from '@/components/layout/PageContainer'
import { Avatar, Button, ButtonLink, Card, EmptyState, SegmentedControl, Skeleton, useToast } from '@/components/ui'
import { useLogout, useSession } from '@/features/auth/api'
import { useContributionTerms } from '@/features/contributions/api'
import { useLocale } from '@/hooks/useLocale'
import type { Locale } from '@/types/domain'

export default function ProfilePage() {
  const { t } = useTranslation()
  const { locale, setLocale } = useLocale()
  const { user, isLoading } = useSession()
  const logout = useLogout()
  // Only offered while contributions are open; otherwise the page does not mention them at all.
  const contributions = useContributionTerms()
  const toast = useToast()

  if (isLoading) {
    return (
      <PageContainer className="py-10">
        <Skeleton className="h-28 w-full rounded-card" />
      </PageContainer>
    )
  }

  return (
    <PageContainer className="pb-12 md:pb-20">
      <PageHeader title={t('profile.title')} />
      {user ? (
        <div className="max-w-xl space-y-5">
          <Card className="flex items-center gap-4">
            <Avatar name={user.name} className="size-14 text-lg" />
            <div className="min-w-0">
              <p className="truncate text-lg font-bold">{user.name}</p>
              <p className="truncate text-sm text-muted">{user.email}</p>
            </div>
          </Card>

          <Card>
            <h2 className="text-base font-bold">{t('profile.language')}</h2>
            <p className="mt-1 mb-3 text-sm text-muted">{t('profile.languageHint')}</p>
            <LanguageSwitch locale={locale} onChange={(value) => void setLocale(value)} />
          </Card>

          {contributions.data?.enabled && (
            <Card>
              <h2 className="text-base font-bold">{t('contribute.profileTitle')}</h2>
              <p className="mt-1 mb-3 text-sm text-muted">{t('contribute.profileBody')}</p>
              <ButtonLink to="/contribute" variant="outline" size="sm" leadingIcon={<PencilLine className="size-4" />}>
                {t('contribute.profileLink')}
              </ButtonLink>
            </Card>
          )}

          {(user.role === 'EDITOR' || user.role === 'ADMIN') && (
            <Card>
              <h2 className="text-base font-bold">{t('contribute.reviewTitle')}</h2>
              <p className="mt-1 mb-3 text-sm text-muted">{t('contribute.reviewBody')}</p>
              <ButtonLink to="/review/contributions" variant="outline" size="sm" leadingIcon={<ClipboardCheck className="size-4" />}>
                {t('contribute.profileLink')}
              </ButtonLink>
            </Card>
          )}

          <Button
            variant="outline"
            leadingIcon={<LogOut className="size-4" />}
            loading={logout.isPending}
            onClick={() => logout.mutate(undefined, { onError: () => toast.show(t('profile.signOutError')) })}
          >
            {t('profile.signOut')}
          </Button>
        </div>
      ) : (
        <>
          <EmptyState
            title={t('profile.guestTitle')}
            description={t('profile.guestBody')}
            action={
              <div className="flex gap-3">
                <ButtonLink to="/login?next=/profile">{t('nav.signIn')}</ButtonLink>
                <ButtonLink to="/register" variant="outline">
                  {t('auth.signUp')}
                </ButtonLink>
              </div>
            }
          />
          <div className="mx-auto max-w-xs">
            <LanguageSwitch locale={locale} onChange={(value) => void setLocale(value)} />
          </div>
        </>
      )}
    </PageContainer>
  )
}

function LanguageSwitch({ locale, onChange }: { locale: Locale; onChange: (locale: Locale) => void }) {
  const { t } = useTranslation()
  return (
    <SegmentedControl
      label={t('profile.language')}
      value={locale}
      onChange={onChange}
      options={[
        { value: 'en', label: t('profile.english') },
        { value: 'hi', label: t('profile.hindi') },
      ]}
    />
  )
}
