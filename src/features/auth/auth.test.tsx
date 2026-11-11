import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { installFakeApi } from '@/test/fakeApi'
import { recipe, user } from '@/test/fixtures'
import { renderApp } from '@/test/renderApp'
import { safeNext } from './safeNext'

const dal = recipe('dal-tadka', 'Dal Tadka')

async function fillLogin(email: string, password: string) {
  await userEvent.type(await screen.findByLabelText('Email'), email)
  await userEvent.type(screen.getByLabelText('Password'), password)
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
}

describe('sign in', () => {
  it('signs in, then returns to the page the user wanted', async () => {
    const api = installFakeApi({ recipes: [dal] })
    const view = renderApp('/login?next=%2Ffavorites')
    await fillLogin('asha@example.com', 'correct horse')
    await waitFor(() => expect(view.location()).toBe('/favorites'))
    expect(api.callsTo('POST', '/api/v1/auth/login')[0]?.body).toEqual({ email: 'asha@example.com', password: 'correct horse' })
    expect(api.callsTo('POST', '/api/v1/auth/login')[0]?.credentials).toBe('include')
    expect(await screen.findByText('No favorites yet')).toBeInTheDocument()
  })

  it('shows one message for a wrong email or password, and keeps the user on the page', async () => {
    installFakeApi({ recipes: [dal] })
    const view = renderApp('/login')
    await fillLogin('asha@example.com', 'wrong password')
    expect(await screen.findByRole('alert')).toHaveTextContent('That email and password don’t match. Please try again.')
    expect(view.location()).toBe('/login')
  })

  it('validates the form before sending anything', async () => {
    const api = installFakeApi({})
    renderApp('/login')
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument()
    expect(screen.getByText('Please enter your password')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Email'), 'not-an-email')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument()
    expect(api.callsTo('POST', '/api/v1/auth/login')).toHaveLength(0)
  })

  it('explains throttling (429) and network failures', async () => {
    const api = installFakeApi({})
    renderApp('/login')
    await fillLogin('locked@example.com', 'whatever')
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts. Please wait a moment and try again.')

    api.failNext('/api/v1/auth/login', 503, 'NOT_READY')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong. Please try again.')
  })

  it('an already signed-in user is sent past the login page', async () => {
    installFakeApi({ user, recipes: [dal] })
    const view = renderApp('/login?next=%2Fprofile')
    await waitFor(() => expect(view.location()).toBe('/profile'))
  })

  it('never follows a "next" that leaves the site or loops', () => {
    expect(safeNext('/favorites')).toBe('/favorites')
    expect(safeNext('/recipes/dal-tadka/cook?x=1')).toBe('/recipes/dal-tadka/cook?x=1')
    for (const bad of [null, '', 'https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)', '/login', '/register?next=/login', 'favorites']) {
      expect(safeNext(bad), String(bad)).toBe('/')
    }
  })

  it('does not put a "forgot password" link on the page (not part of the MVP)', async () => {
    installFakeApi({})
    renderApp('/login')
    await screen.findByRole('heading', { name: 'Welcome back' })
    expect(screen.queryByText(/forgot/i)).not.toBeInTheDocument()
  })
})

describe('registration', () => {
  async function fillRegister(name: string, email: string, password: string) {
    await userEvent.type(await screen.findByLabelText('Full name'), name)
    await userEvent.type(screen.getByLabelText('Email'), email)
    await userEvent.type(screen.getByLabelText('Password'), password)
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
  }

  it('creates an account with the current language and never sends a role', async () => {
    const api = installFakeApi({ recipes: [dal] })
    const view = renderApp('/register')
    await fillRegister('Meera K', 'meera@example.com', 'a long passphrase')
    await waitFor(() => expect(view.location()).toBe('/'))
    const body = api.callsTo('POST', '/api/v1/auth/register')[0]?.body as Record<string, unknown>
    expect(Object.keys(body).sort()).toEqual(['email', 'language', 'name', 'password'])
    expect(body.language).toBe('en')
    expect(await screen.findByText(/Meera/)).toBeInTheDocument()
  })

  it('shows the server\'s password feedback next to the field', async () => {
    installFakeApi({})
    renderApp('/register')
    await fillRegister('Meera K', 'meera@example.com', 'password123')
    expect(await screen.findByText('That password is too common. Please choose another.')).toBeInTheDocument()
  })

  it('tells the user when the email is already registered', async () => {
    installFakeApi({})
    renderApp('/register')
    await fillRegister('Asha', 'asha@example.com', 'a long passphrase')
    expect(await screen.findByRole('alert')).toHaveTextContent('An account with this email already exists. Try signing in instead.')
  })

  it('checks the password length before sending', async () => {
    const api = installFakeApi({})
    renderApp('/register')
    await fillRegister('Meera K', 'meera@example.com', 'short')
    expect(await screen.findByText('Password must be at least 8 characters')).toBeInTheDocument()
    expect(api.callsTo('POST', '/api/v1/auth/register')).toHaveLength(0)
  })
})

describe('the session on a fresh page load', () => {
  it('a signed-in user stays signed in after a refresh (the server cookie is the source of truth)', async () => {
    const api = installFakeApi({ user, recipes: [dal], favorites: ['dal-tadka'] })
    renderApp('/favorites') // a new app instance, as after a reload
    expect(await screen.findByRole('heading', { name: 'Dal Tadka' })).toBeInTheDocument()
    expect(api.callsTo('GET', '/api/v1/auth/me').length).toBeGreaterThan(0)
  })

  it('shows the backend role values, not the old mock ones', async () => {
    installFakeApi({ user: { ...user, role: 'EDITOR' }, recipes: [dal] })
    const view = renderApp('/profile')
    await screen.findByText(user.email)
    expect((view.client.getQueryData(['session']) as { role: string }).role).toBe('EDITOR')
  })
})
