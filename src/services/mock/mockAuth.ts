import type { User } from '@/types/domain'
import type { AuthApi } from '../api/contracts'
import { ApiError } from '../api/errors'
import { db } from './db'
import { delay } from './delay'

function makeUser(name: string, email: string): User {
  return {
    id: 'usr-demo',
    name,
    email,
    role: 'cook',
    preferredLocale: 'en',
    joinedAt: '2026-06-14',
    status: 'active',
    recipesCooked: 12,
  }
}

/** Any email + a password of 6+ characters signs in. "fail@swaadpath.in" simulates a wrong password. */
export const mockAuthApi: AuthApi = {
  async login({ email, password }) {
    await delay(600)
    if (email === 'fail@swaadpath.in' || password.length < 6) {
      throw new ApiError('Incorrect email or password', 401, 'INVALID_CREDENTIALS')
    }
    const name = email.split('@')[0]!.replace(/[._]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    const user = db.user?.email === email ? db.user : makeUser(name, email)
    db.user = user
    return { user, token: 'mock-token' }
  },

  async register({ name, email }) {
    await delay(700)
    const user = { ...makeUser(name, email), recipesCooked: 0, joinedAt: new Date().toISOString() }
    db.user = user
    return { user, token: 'mock-token' }
  },

  async requestPasswordReset() {
    await delay(700)
  },

  async logout() {
    await delay(150)
    db.user = null
  },

  async getCurrentUser() {
    await delay(150)
    return db.user
  },

  async updatePreferences({ preferredLocale }) {
    await delay(200)
    const user = db.user
    if (!user) throw new ApiError('Not signed in', 401)
    const next = { ...user, preferredLocale }
    db.user = next
    return next
  },
}
