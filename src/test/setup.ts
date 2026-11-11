import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// jsdom has no layout engine or these browser APIs.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({ matches: false, media: query, onchange: null, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn() }),
})
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo
class NoopObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('IntersectionObserver', NoopObserver)
vi.stubGlobal('ResizeObserver', NoopObserver)

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

// Lazy route chunks and debounced search need a little longer than the default 1 s in CI-like environments.
import { configure } from '@testing-library/react'
configure({ asyncUtilTimeout: 5000 })
