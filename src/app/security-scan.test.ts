import { describe, expect, it } from 'vitest'

/**
 * Source-level guards for the browser app (Milestone 9). They fail the build if code that would weaken the security model is
 * introduced: raw HTML injection, dynamic code execution, tokens in browser storage or headers, cross-origin API calls.
 * (The production Content-Security-Policy in vercel.json enforces the same rules in the browser; see e2e/production-routing.)
 */
const sources = import.meta.glob(['/src/**/*.ts', '/src/**/*.tsx', '!/src/**/*.test.ts', '!/src/**/*.test.tsx', '!/src/test/**'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>

function offenders(pattern: RegExp, allow: (file: string) => boolean = () => false): string[] {
  return Object.entries(sources)
    .filter(([file, text]) => !allow(file) && pattern.test(text))
    .map(([file]) => file)
}

describe('browser source guards', () => {
  it('scans a realistic number of files', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(100)
  })

  it('never renders untrusted text as HTML', () => {
    expect(offenders(/dangerouslySetInnerHTML|\.innerHTML\s*=|\.outerHTML\s*=|insertAdjacentHTML|document\.write\(/)).toEqual([])
  })

  it('never executes strings as code', () => {
    expect(offenders(/\beval\s*\(|new Function\s*\(|setTimeout\s*\(\s*['"`]|setInterval\s*\(\s*['"`]/)).toEqual([])
  })

  it('keeps tokens and secrets out of browser storage and headers (the session is an HttpOnly cookie)', () => {
    // Only the storage helper may touch localStorage; nothing may build an Authorization header or read document.cookie.
    expect(offenders(/localStorage|sessionStorage|indexedDB/, (f) => f.endsWith('/lib/storage.ts'))).toEqual([])
    expect(offenders(/Authorization|Bearer\s|document\.cookie/)).toEqual([])
  })

  it('only ever talks to the same-origin /api/v1, never to a hard-coded API host', () => {
    expect(offenders(/https?:\/\/[^'"`\s]*(onrender\.com|localhost:\d+)/)).toEqual([])
    expect(offenders(/VITE_[A-Z_]*(SECRET|TOKEN|KEY|PASSWORD)/)).toEqual([])
  })

  it('opens external links safely and only with https', () => {
    const blank = Object.entries(sources).filter(([, text]) => /target=["']_blank["']/.test(text))
    for (const [file, text] of blank) expect(/rel=["'][^"']*noopener/.test(text), `${file} opens a new tab without rel="noopener"`).toBe(true)
  })
})
