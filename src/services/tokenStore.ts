import { storage } from '@/lib/storage'

const KEY = 'swaadpath.token'

/** Holds the bearer token. Swap for httpOnly cookies later if the backend prefers that. */
export const tokenStore = {
  get: () => storage.get<string | null>(KEY, null),
  set: (token: string) => storage.set(KEY, token),
  clear: () => storage.remove(KEY),
}
