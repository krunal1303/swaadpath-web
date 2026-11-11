import { useMemo } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { Button, Input, PasswordInput } from '@/components/ui'
import { useLogin, useSession } from '../api'
import { authErrorMessage } from '../authErrors'
import { AuthShell } from '../components/AuthShell'
import { safeNext } from '../safeNext'

export default function LoginPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const { user } = useSession()
  const login = useLogin()

  const schema = useMemo(
    () =>
      z.object({
        email: z.string().trim().min(1, t('auth.errors.emailInvalid')).pipe(z.email(t('auth.errors.emailInvalid'))),
        password: z.string().min(1, t('auth.errors.passwordRequired')),
      }),
    [t],
  )
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } })

  if (user) return <Navigate to={next} replace />

  const submit = form.handleSubmit((values) => {
    login.mutate(values, { onSuccess: () => void navigate(next, { replace: true }) })
  })

  return (
    <AuthShell
      title={t('auth.welcomeBack')}
      subtitle={t('auth.loginSubtitle')}
      footer={
        <>
          {t('auth.noAccount')}{' '}
          <Link to={`/register${next === '/' ? '' : `?next=${encodeURIComponent(next)}`}`} className="font-semibold text-primary hover:text-primary-dark">
            {t('auth.signUp')}
          </Link>
        </>
      }
    >
      <form onSubmit={(e) => void submit(e)} noValidate className="space-y-4">
        <Input label={t('auth.email')} type="email" autoComplete="email" inputMode="email" error={form.formState.errors.email?.message} {...form.register('email')} />
        <PasswordInput
          label={t('auth.password')}
          autoComplete="current-password"
          showLabel={t('auth.showPassword')}
          hideLabel={t('auth.hidePassword')}
          error={form.formState.errors.password?.message}
          {...form.register('password')}
        />
        {login.isError && (
          <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
            {authErrorMessage(login.error, t)}
          </p>
        )}
        <Button type="submit" block size="lg" loading={login.isPending}>
          {t('auth.signIn')}
        </Button>
      </form>
    </AuthShell>
  )
}
