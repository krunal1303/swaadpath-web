import type { ReactNode } from 'react'
import { Logo } from '@/components/brand/Logo'

/** Centered card layout for sign-in and registration. */
export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center bg-canvas px-4 py-8 sm:justify-center">
      {/* The logo is already a link to the home page. */}
      <Logo className="mb-8" />
      <main className="w-full max-w-md rounded-card border border-line bg-surface p-6 shadow-card sm:p-8">
        <h1 className="text-[1.625rem] leading-tight font-extrabold">{title}</h1>
        <p className="mt-1.5 text-[0.9375rem] text-muted">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </main>
      <p className="mt-6 text-sm text-muted">{footer}</p>
    </div>
  )
}
