# SwaadPath web

The SwaadPath client: React 19, Vite, TypeScript, Tailwind 4, TanStack Query, react-router, react-i18next (English and Hindi).
It talks to the SwaadPath API (`../swaadpath.api`) and has no mock data. Roadmap and decisions: `../TODO.md`.

## Run it locally

```bash
# 1. In ../swaadpath.api: start the local database and the API (see its README)
npm run db:up && npm run db:migrate && npm run db:seed -- --actor <admin email> --publish-local
npm run dev                    # API on http://localhost:8080

# 2. Here
npm ci
npm run dev                    # http://localhost:5173, proxies /api to the API
```

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server. `/api/*` is proxied to `API_PROXY_TARGET` (default `http://localhost:8080`) |
| `npm run build` | Type-check and production build |
| `npm run typecheck` / `npm run lint` | `tsc -b` / oxlint |
| `npm test` | Vitest + Testing Library (jsdom) against an in-memory fake of the API |
| `npm run test:e2e` | Playwright in 5 browser engines against the real local API and database (needs the steps above; uses ports 5174 and 18090) |
| `E2E_CONTRIBUTIONS=on npx playwright test contributions` | Also runs the contribution workflow: starts the throw-away test API with contributions switched **on** for that run only (the default, and every committed config, is off) |

## How it reaches the API

- The browser only calls its own origin, under `/api/v1`. Vite proxies it in development and Vercel will in production
  (adding the proxy secret), so no API host or secret is ever in the client.
- Sign-in is the server's **HttpOnly session cookie** (`credentials: 'include'`). The client never reads, stores or
  sends a token, and keeps no personal data in browser storage.
- All requests go through `src/services/http/client.ts`, which understands the API's `{ success, data, meta }` and
  `{ success: false, code, errors }` envelopes and raises a typed `ApiError` (401, 403, 404, 409, 422, 429, network).
- Recipes are identified by `slug` everywhere. Recipe text arrives in the requested language (`?lang=`); changing the
  language refetches.
- A 401 on private data, a sign-out in another tab (checked on window focus, plus a `BroadcastChannel` hint) or a
  sign-out here all drop the user and every private query (`['me', …]`), so a signed-out screen never shows stale data.

## Structure

```
src/services/   api contracts, http client, endpoint calls (one implementation: the real backend)
src/features/   auth, recipes (+ scaling.ts, the D19 serving calculation), explore, home, library (favorites and
                My Cooking), cooking (step-by-step mode), profile,
                contributions (share a recipe), review (editors' queue)
src/app/        router (protected routes use RequireAuth), providers, query client
src/test/       fake API, fixtures and render helper used by the tests
e2e/            Playwright specs
```

Serving scaling (1–20) is calculated in the browser from the API's base quantities and `scalingMode`. `scaling.ts` is a
copy of the backend's reference implementation and is checked against the same shared test vectors.

## Community contributions (off by default)

The screens for sharing a recipe (`/contribute`) and for editors to review them (`/review/contributions`) are built, but the API's
`CONTRIBUTIONS_ENABLED` is `false`. While it is, the app shows "Recipe sharing isn't open yet", offers no form and sends no
contribution requests. The terms shown in the submit dialog are a **draft that has not been legally reviewed**. Hiding buttons is not
security: the API enforces the switch, the roles and ownership on every call.
