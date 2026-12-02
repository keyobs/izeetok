# EuroMillions Lab

Why predict when you could analyze?

All combinations have the same theoretical probability: this app lets you analyze a combination against historical structures — it predicts nothing.

Since every grid has the same odds of being drawn, this app instead lets you look at them through the lens of mathematical objects (features, geometry, PCA/UMAP, clustering, backtesting) — never suggesting any predictive power.


## Stack

React 19  
TypeScript  
Vite  
react-router, TanStack Query, Zod  
recharts, three.js/@react-three  
pnpm workspaces + Turborepo.

React frontend, Fastify API and PostgreSQL accessed through Prisma.
The CSV initializes the official history in PostgreSQL. The frontend reads the
versioned history and grid evaluations through the API; localStorage keeps only
the last chosen grid. Official draws, shared grid calculations and personal saved
grids are separate data.

## Getting started

```
nvm use
pnpm install
docker compose up -d --wait
pnpm --filter @izeetok/database db:deploy
pnpm db:import-draws
pnpm dev
```

Node.js 26 is required (`.nvmrc` and package `engines`). Run `nvm install` first
if that version is not installed locally.

## Commands

| Command | Role |
|---|---|
| `pnpm dev` | Frontend and API development servers |
| `pnpm build` | Production build |
| `pnpm check` | Type-check (`tsc -b`) |
| `pnpm lint` / `pnpm lint:fix` | Lint (oxlint) |
| `pnpm test` / `pnpm test:run` | Unit tests (Vitest) |
| `pnpm test:e2e` | E2E tests (Playwright) |
| `pnpm perf:navigation` | Local Geometry/Discovery navigation benchmark (server already running) |
| `pnpm db:import-draws` | Import/update official CSV draws and publish a versioned history |
| `pnpm release:patch/minor/major` | Version bump (dx-flow) |

Run these commands from the repository root. Turborepo orchestrates the workspace
tasks and caches builds, type checks, lint and unit tests in `.turbo/`. Development,
watch mode, lint fixes and E2E tests are not cached.

To target the frontend directly, use `pnpm --filter @izeetok/web <command>`.
For browser setup: `pnpm --filter @izeetok/web exec playwright install chrome`.
Keep frontend `.env` files at the repository root; Vite loads them from there.

### LocatorJS

LocatorJS is enabled automatically by the web development server. Run `pnpm dev`
(or `pnpm --filter @izeetok/web dev`), then hold **Alt** (**Option** on macOS) and
click a component to open its source in your editor. Choose the editor in the
LocatorJS interface if needed; no browser extension is required.

The JSX instrumentation supports React 19 through explicit source metadata.
Both instrumentation and the LocatorJS interface are excluded from production
builds and test mode. Restart Vite after changing its configuration.

## Backend

PostgreSQL 18 runs locally on port `5733` (container port `5432`). Compose uses
the official `postgres:18` image and mounts `postgres_data` at
`/var/lib/postgresql`; PostgreSQL 18 stores its cluster in
`/var/lib/postgresql/18/docker`. See the
[official image documentation](https://hub.docker.com/_/postgres).

To recreate the local development database from scratch, stop the API and run:

```sh
docker compose down --volumes
docker compose up -d --wait
pnpm --filter @izeetok/database db:deploy
pnpm db:import-draws
```

This deletes all local PostgreSQL data, including accounts, sessions, saved grids,
evaluations and any test database. Migrations recreate the schema; the CSV import
restores the official draw history. Recreate and migrate the integration test
database separately when needed. Changing the image tag alone does not upgrade
an existing cluster from another PostgreSQL major version.

For a fresh checkout, copy `apps/api/.env.example` to `packages/database/.env`
before applying migrations. Prisma reads `packages/database/.env`; locally,
the API also uses that file as a fallback after `apps/api/.env`. Existing process
variables take priority. Production reads process variables only.

`pnpm dev` builds the shared database package, then starts the web app on Vite's
default port and the API on `http://127.0.0.1:3001`. To start only the backend:

```sh
pnpm exec turbo run dev --filter=@izeetok/api
```

The API accepts `DATABASE_URL`, `PORT`, `HOST` and `CORS_ORIGINS` (comma-separated
exact origins). Local CORS defaults to `http://localhost:5173`; production has no
trusted origin until configured. Set `HOST=0.0.0.0` when hosting in a container.

| Route | Behavior |
|---|---|
| `GET /health` | Process liveness |
| `GET /health/ready` | PostgreSQL connectivity; returns 503 if unavailable |
| `GET /draws` | Newest first; `limit` (1–100, default 50), `offset`, inclusive `from`/`to` dates |
| `GET /draws/latest` | Latest official draw, or 404 if history is empty |
| `GET /draws/:id` | Draw by official ID, or 404 |
| `GET /analysis/history` | Complete official history with its SHA-256 revision, or 503 before import |
| `POST /analysis/evaluations` | Validate a grid, reuse or persist its analysis for the requested official-history revision |
| `POST /users` | Admin: create a user profile (201) |
| `GET /users` | Admin: paginated user list (`limit`, `offset`) |
| `GET /users/:id` | Admin: read a user profile |
| `PATCH /users/:id` | Admin: update email and/or name |
| `DELETE /users/:id` | Admin: delete a user and dependent data (204) |
| `POST /auth/register` | Public: register with email/password and open a session (201) |
| `POST /auth/login` | Public: sign in with email/password |
| `POST /auth/refresh` | Rotate the session cookies using the refresh cookie (204) |
| `POST /auth/logout` | Revoke the current session and clear both cookies (204) |
| `GET /auth/session` | Restore the current user and read safe session expiry headers |
| `GET /users/me` | Signed-in user: read their own profile |
| `PATCH /users/me` | Signed-in user: update their own name |
| `PATCH /users/me/email` | Signed-in user: change email and revoke all sessions (204) |
| `PATCH /users/me/password` | Signed-in user: change password and revoke all sessions (204) |
| `DELETE /users/me` | Signed-in user: delete their own account (204) |

Dates use `YYYY-MM-DD`. Draw responses contain `id`, `date`, `numbers`, `stars`,
`source` and `jackpot` (decimal string in euros, or null). Lists return
`{ items, limit, offset }`. Official imports use the explicit CLI command, not a
public write endpoint. Importing the same CSV twice does not duplicate draws or
change the history revision. Rows missing from an imported CSV are preserved.

`pnpm db:import-draws` builds the API dependencies, then imports the committed CSV.
To import another official CSV after building, use
`pnpm --filter @izeetok/api import:draws /path/to/official.csv`.
The import validates the entire file, updates `Draw` and the intrinsic `Grid`
catalogue transactionally, and publishes one immutable `OfficialHistorySnapshot`.
It records counts/status in `ImportRun`; failed transactions keep the previous
official history. Builds never apply migrations or import data.

Analysis history is ordered newest first, then by official ID. Its revision covers
the analysis fields of every official draw, including corrections to older draws.
`POST /analysis/evaluations` accepts only `numbers`, `stars` and `historyRevision`;
numbers and stars are canonicalized. A changed revision returns 409 and the
frontend reloads the history. The route requires a trusted Origin and is rate
limited, but does not require an account: its catalogue stores unique grids and
shared results without visitor identities or a personal activity log.

`Grid` stores intrinsic geometry/features once per feature version.
`GridEvaluation` stores descriptive results, variations and nearest neighbors,
unique per canonical grid, official-history revision and algorithm version.
Database locks deduplicate concurrent evaluations across API instances. Old
evaluations remain tied to their original immutable history. These tables do not
write to `Draw` or create a `SavedGrid`/`GridPlay` for a user.

Administrative `/users` and `/users/:id` routes require an unexpired, non-revoked
`AuthSession` for a user whose current `isAdmin` value is true. `/users/me` uses
the authenticated user's ID exclusively and works for ordinary users. It does
not accept another user's ID, email changes or privilege changes. Email changes
use the dedicated `/users/me/email` route with current-password verification.

Email changes accept `{ email, currentPassword }`. Addresses are normalized to
lowercase; an already-used address returns 409 without changing the profile or
revoking sessions. An incorrect current password returns 403. Attempts are
limited to 5/minute per IP. A successful change atomically revokes all sessions,
clears the cookies and requires signing in with the new address. No email link
is sent: as with registration, this does not prove ownership of the address and
must not be used as proof for identity linking. Accounts without a password
credential cannot use this route.

Password changes accept `{ currentPassword, newPassword }` and require an active
session and trusted Origin. The new password must contain 8–128 characters and
differ from the current password. Incorrect current credentials return 403 without
clearing cookies; attempts are limited to 5/minute per IP. Password replacement
and revocation of all the user's sessions are atomic. Success clears both cookies
and requires signing in again on every device. Accounts without a password
credential cannot use this route to provision one.

Registration accepts `{ email, password, name? }`; login accepts
`{ email, password }`. Passwords must contain 8–128 characters on registration.
They are stored in `PasswordCredential` as salted scrypt hashes
(`N=32768, r=8, p=3`), separate from the public profile. Existing profiles created
by an admin have no password credential and cannot use password login until a
credential provisioning flow is added; registration never claims an existing
profile. Verification emails, password recovery and Google/Apple/Microsoft
sign-in are not implemented yet. Registration does not prove email ownership,
so that address must not be trusted for account linking.

Registration and login return only the profile, and issue opaque tokens in
HttpOnly, SameSite=Lax cookies: `access_token` / `refresh_token` locally,
`__Host-access_token` / `__Host-refresh_token` with Secure in production. The
database stores only their SHA-256 digests. Access lasts 12 hours, refresh
tokens last up to 5 days, and the absolute session lifetime is 30 days. Refresh
rotates both tokens atomically, retaining consumed digests for reuse detection.
Reusing a consumed token revokes the whole session. Clients must serialize
refresh attempts to avoid treating their own concurrent refresh as reuse.
Logout is idempotent and revokes the session, including when access has expired.
Browser requests must use `credentials: 'include'`.

The root `AuthProvider` exposes the user and session status through `useAuth()`
(also available as `useAccount()`). It restores cookies on startup, renews before
expiry and after wake, and recovers authenticated API calls on 401 with one
shared refresh and one replay. Web Locks coordinate cookie rotations between
tabs. Logout clears local user state and cached data immediately; a pending
server logout is tracked separately. See [authentication strategy](docs/AUTH_STRATEGY.md)
for the context API, request wrapper, failure handling and browser fallbacks.

Authentication attempts are limited per IP: registration 5/hour, login
10/minute, refresh and logout 30/minute each. The limiter uses process-local
memory; multiple replicas need a shared store and a trusted proxy configuration
appropriate to their hosting environment.

All authentication and user mutations require an `Origin` header matching an exact entry in
`CORS_ORIGINS`; missing or untrusted origins are rejected. CORS alone is not
authorization. User responses use `Cache-Control: no-store`, and successful
mutations produce structured audit logs containing actor and target IDs.

Admin CRUD permits `email` and `name`; self-service profile updates permit only
`name` (string or null). Unknown properties, including `isAdmin`,
IDs and nested Prisma relations, are rejected. New accounts are not admins.
Emails are stored lowercase on creation/update and protected by a case-insensitive
unique database index; conflicts return 409. Missing users return 404, invalid
input 400, absent/invalid sessions 401 and non-admin callers 403. Creating a user
profile through admin CRUD does not create a password or link a social identity.
Deleting a user also deletes their password credential, sessions, refresh tokens,
saved grids and declared plays. Self-deletion also clears both cookies.

For example, with the API running on its default port:

```sh
curl -i -c /tmp/izeetok-cookies.txt http://localhost:3001/auth/register \
  -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' \
  -d '{"email":"alice@example.test","password":"A long passphrase for Alice","name":"Alice"}'
curl -b /tmp/izeetok-cookies.txt http://localhost:3001/users/me
```

The PostgreSQL admin integration test rolls back its fixtures. Authentication
tests commit real transactions to exercise concurrent refresh and clean up
their uniquely named accounts afterward.
Run migrations on a test database first, supply its URL as `TEST_DATABASE_URL`,
then run `pnpm exec turbo run test:integration --filter=@izeetok/api`.
Integration tests are not cached and are separate from `pnpm test:run`.

For production execution after `pnpm build`:

```sh
NODE_ENV=production pnpm --filter @izeetok/api start
```

Supply `DATABASE_URL` through the deployment environment. Apply production
migrations explicitly with `pnpm --filter @izeetok/database db:deploy` before
starting the new version; builds never migrate a database.

## Deployment

The navigation's **Se connecter** link opens `/login`. Desktop shows login and
registration side by side; mobile offers a compact switch between the forms.
Email/password forms use the API's HttpOnly cookie sessions and return to
`/evaluation` on success. Google, Apple and Microsoft icons are prepared, and
their sign-in options stay hidden until backend OAuth routes are available.
No tokens are stored in
browser storage.

In development, Vite proxies `/api/*` to `http://127.0.0.1:3001/*`; run both apps
with `pnpm dev`. In production, set `VITE_API_URL` to the deployed API origin
before building the web app (or serve `/api` through a same-origin reverse
proxy). Configure the API's `CORS_ORIGINS` with the exact frontend origin.
Cross-site cookie restrictions still apply when the frontend and API are hosted
on unrelated sites; prefer the same site or a reverse proxy.

`main` → Vercel (production, native Git integration) : [izeetok.vercel.app/](https://izeetok.vercel.app/)  
`develop` → GitHub Pages: [keyobs.github.io/izeetok](https://keyobs.github.io/izeetok)

Vercel uses the repository root as its Root Directory, `pnpm build` as its build
command and `apps/web/dist` as its output directory (configured in `vercel.json`).
The root build command also generates the deployment manifest after Turbo runs,
so its environment, version and commit stay current even on a cache hit.
GitHub Pages builds the same workspace with `VITE_BASE_PATH=/izeetok/`.

The separate API Vercel project uses `apps/api` as its Root Directory. Its
GitHub Actions workflow deploys `develop` to staging (Vercel Preview) and `main`
to production after checks, a build and explicit database migrations. See
[API deployment](docs/API_DEPLOYMENT.md) for the Vercel settings, GitHub
environment secrets and initial Neon schema/CSV setup.

## Architecture

The repository is a pnpm workspace orchestrated by Turborepo:

```
apps/web/             React SPA, Vite, unit tests and E2E tests
apps/api/             Fastify server, draw routes and HTTP tests
packages/database/    Prisma models, migrations and shared database client
packages/analysis/    Shared pure grid, feature, geometry, evaluation and CSV logic
scripts/              Repository tooling and deployment manifest generation
package.json          Shared tooling and workspace commands
pnpm-workspace.yaml   apps/* and packages/* workspace discovery
turbo.json            Task dependencies, cache outputs and environment inputs
```

Future applications belong in `apps/*` and shared packages in `packages/*`, each
with its own `package.json`.

The mathematical domain stays pure TypeScript, decoupled from React:

```
apps/web/src/
  app/            router, layout, config (queryClient...)
  analysis/       pure discovery/backtest logic and scientific tests
  data/           API access, runtime response validation, history preparation
  features/       evaluation, geometry, draws, laboratory, discovery
  components/     generic reusable components, no business logic
  testing/        cross-cutting test tooling
```

`packages/analysis/src/` contains the pure grid, feature, geometry, evaluation and
official CSV parsing functions shared by the API and frontend. Changes to this
package require rebuilding it before a direct workspace command; `pnpm dev` and
root checks build dependencies through Turbo.

Draw loading uses the API's official-history revision and prepares features for
the client views and Discovery Worker.
TanStack Query shares grid statistics, variations and Geometry results across
consumers and route remounts. Inactive historical and Discovery queries are
retained for 30 minutes; inactive per-grid results for 10 minutes. Official history
becomes stale after one minute so focus/remount can discover imports. Evaluation
results remain fresh for the same versioned inputs until eviction, invalidation
or session cache cleanup. Browser caches are in memory; backend grid/evaluation
rows survive reloads and API restarts.

Geometry and Discovery load through lazy routes with accessible skeletons.
Discovery runs in a cancellable browser Worker using the prepared historical
features from the same official snapshot as the backend evaluations. Scores,
variations and nearest neighbors are calculated and persisted by the API.
Discovery's model fitting still runs client-side in its Worker.

To measure navigation, start the web server or serve a production build, then run
`PERF_URL=http://127.0.0.1:5186/evaluation pnpm perf:navigation`.
The benchmark uses installed Chrome by default; `PERF_CHROMIUM_PATH` can select
another executable and `PERF_RUNS` controls repetitions (default: 3). It uses the
real analysis API (which must be running and populated), mocks authentication
calls with 401, seeds a fixed grid in an isolated browser context, and waits for
the scatter points and results plus two frames. Its output includes medians,
ranges, browser version, official-history revision and main-thread long tasks. It does not
measure a real authenticated session or wait for summary-gauge animations.


## Claude Code & agents

The agentic tooling is versioned, not just used locally:

- `.claude/CLAUDE.md` — conventions and working process for Claude Code on this repo.
- `.claude/agents/` — specialized subagents:
  - `architect` — explores and plans a feature/change, doesn't write code
  - `test-strategist` — identifies which tests are worth writing
  - `quality-reviewer` — checks a diff against this repo's conventions
  - `deploy-troubleshooter` — diagnoses a broken CI/deploy run
  - `release-manager` — drafts the changelog and recommends the version bump
- `.agents/skills/` — shared skills (`domain-modeling`, `grilling`, `grill-me`, `grill-with-docs`).
- `.agents/workflows/feature.md` — chains plan → challenge → human validation →
  implementation → tests → review → validation, for any non-trivial feature.
