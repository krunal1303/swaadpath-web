export const env = {
  /**
   * Same-origin API prefix. In production Vercel proxies `/api/*` to the backend (adding the proxy secret), and in
   * development Vite does the same, so the browser only ever talks to its own origin and the Render URL never
   * appears in the client. Overridable for tests.
   */
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL ?? '/api/v1').replace(/\/$/, ''),
}
