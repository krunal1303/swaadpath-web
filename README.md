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
                contributions (share a recipe), review (editors' queue), admin (the staff area)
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

## Admin area (editors and administrators)

`/admin` is a separate desktop-first layout for staff: **Dashboard** (real counts), **Recipes** (list, create, edit as drafts, review changes, versions, verify / return / publish / archive, kitchen tests), **Categories**, **Ingredients** (with a searchable picker in the recipe form), **Translations** (where Hindi is missing), **Contributions** (the M6 queue), **Users** (administrators only) and a read-only **Audit history**.

- Editors prepare and submit recipes. Only administrators verify, publish, archive, record kitchen tests, delete or manage users (decision D11).
- The navigation only shows what a role can use, but that is a convenience: `RequireRole` just chooses what to show, and the API checks the role on every call (a cook who opens an admin address, or forces a request, gets 401/403).
- Saving always writes a **draft**; the live recipe is never overwritten. Drafts use the API's strict content rules, which the form checks first and shows beside each field.
- The admin screens are English-only (a staff tool); the cook-facing app stays English and Hindi.
- Old `/review/contributions` addresses redirect to `/admin/contributions`.
- `e2e/admin.spec.ts` creates throw-away `e2e-m7-*` accounts and recipes in the **local** database only, and archives the recipe it publishes.

## Production on Vercel Hobby (prepared, not deployed)

`vercel.json` is the production routing. In order: `/api/*` is proxied to the Render API with the proxy secret added as the `x-origin-secret` request header (the proxy **overwrites** any value the browser sends); non-API responses get basic security headers (`nosniff`, `X-Frame-Options: DENY`, referrer and permissions policies); real files in `dist` are served as they are; everything else falls back to `index.html`, so deep links and refreshes work. The API sends `Cache-Control: no-store` on every response, so nothing under `/api` is cached. Cookies are set by the API and pass through the proxy unchanged (`__Host-sp_session` in production).

Set these in the Vercel project (**names only; never commit values**), for Production:

| Variable | What it is |
|---|---|
| `API_ORIGIN` | The Render service origin, e.g. `https://<service>.onrender.com` (no trailing slash). Used only by the routing, never in the browser bundle |
| `ORIGIN_SHARED_SECRET` | The same value as the API's `ORIGIN_SHARED_SECRET` (at least 32 characters). Used only by the routing; mark it Sensitive |

`vercel.json` references them as `$API_ORIGIN` and `$ORIGIN_SHARED_SECRET` (not `${...}`) with an `env` list; Vercel substitutes them at request time, so the secret is never in the build output. `scripts/check-vercel-env.mjs` stops a Production build if either is missing or malformed.

The API's `APP_ORIGINS` must contain the exact production site origin (CSRF check). No `VITE_*` variable is needed: the client always calls its own origin under `/api/v1`.

`npm run test:e2e` includes `e2e/production-routing.spec.ts`: `scripts/vercel-emulator.mjs` reads `vercel.json` and serves the built `dist` in front of a local API that requires the secret. That proves the routing, that the secret is absent from the bundle and cannot be supplied by a client, and that cookies work through a proxy. It is **not** Vercel: the first real deployment (M9) still has to be verified.
