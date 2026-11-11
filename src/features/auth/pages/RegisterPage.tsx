import { useMemo } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { Button, Input, PasswordInput } from '@/components/ui'
import { useLocale } from '@/hooks/useLocale'
import { useRegister, useSession } from '../api'
import { authErrorMessage, passwordProblem } from '../authErrors'
import { AuthShell } from '../components/AuthShell'
import { safeNext } from '../safeNext'

export default function RegisterPage() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const { user } = useSession()
  const register = useRegister()

  const schema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(1, t('auth.errors.nameRequired')).max(80),
        email: z.string().trim().min(1, t('auth.errors.emailInvalid')).pipe(z.email(t('auth.errors.emailInvalid'))),
        password: z.string().min(8, t('auth.errors.passwordShort')).max(128, t('auth.errors.passwordLong')),
      }),
    [t],
  )
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { name: '', email: '', password: '' } })

  if (user) return <Navigate to={next} replace />

  const submit = form.handleSubmit((values) => {
    // The role is never sent: the server always creates a regular user.
    register.mutate({ ...values, language: locale }, { onSuccess: () => void navigate(next, { replace: true }) })
  })
  const passwordError = form.formState.errors.password?.message ?? passwordProblem(register.error, t)

  return (
    <AuthShell
      title={t('auth.createAccount')}
      subtitle={t('auth.registerSubtitle')}
      footer={
        <>
          {t('auth.haveAccount')}{' '}
          <Link to={`/login${next === '/' ? '' : `?next=${encodeURIComponent(next)}`}`} className="font-semibold text-primary hover:text-primary-dark">
            {t('auth.signIn')}
          </Link>
        </>
      }
    >
      <form onSubmit={(e) => void submit(e)} noValidate className="space-y-4">
        <Input label={t('auth.name')} autoComplete="name" error={form.formState.errors.name?.message} {...form.register('name')} />
        <Input label={t('auth.email')} type="email" autoComplete="email" inputMode="email" error={form.formState.errors.email?.message} {...form.register('email')} />
        <PasswordInput
          label={t('auth.password')}
          autoComplete="new-password"
          hint={t('auth.passwordHint')}
          showLabel={t('auth.showPassword')}
          hideLabel={t('auth.hidePassword')}
          error={passwordError}
          {...form.register('password')}
        />
        {register.isError && !passwordProblem(register.error, t) && (
          <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
            {authErrorMessage(register.error, t)}
          </p>
        )}
        <Button type="submit" block size="lg" loading={register.isPending}>
          {t('auth.signUp')}
        </Button>
      </form>
    </AuthShell>
  )
}
