/** Where to send a user after signing in: only same-site paths, never an external or protocol-relative URL. */
export function safeNext(value: string | null): string {
  if (value === null || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\') || /^\/(login|register)(\/|\?|$)/.test(value)) return '/'
  return value
}
