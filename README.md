# EuroMillions Lab

EuroMillions Lab (izeetok) explores EuroMillions grids and official draws through
statistical features, geometry, PCA, clustering and backtesting.

Every valid combination has the same theoretical probability. The application
provides descriptive analysis, not predictions.

## Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, React Router, TanStack Query |
| Visualizations | Recharts, Three.js, React Three Fiber |
| API | Fastify, Node.js 26 |
| Database | PostgreSQL 18, Prisma 7 |
| Workspace | pnpm 12.23, Turborepo |

## Run locally

Requires Node.js 26, Docker Compose and access to the private `@keyobs` packages
on GitHub Packages.

From the repository root, on a fresh checkout:

```sh
nvm use
corepack enable
pnpm install
cp apps/api/.env.example packages/database/.env
docker compose up -d --wait
pnpm --filter @izeetok/database db:deploy
pnpm db:import-draws
pnpm dev
```

- Frontend: http://localhost:5173
- API: http://127.0.0.1:3001

The CSV import populates the official draw history needed by the application.
The API uses `packages/database/.env` locally; frontend `.env` files belong at
the repository root.

## Commands

Run from the repository root.

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start the frontend and API |
| `pnpm build` | Build all workspaces |
| `pnpm check` | Check TypeScript |
| `pnpm lint` | Lint the project |
| `pnpm test:run` | Run unit tests |
| `pnpm test:e2e` | Run browser tests |

Install the browser before the first E2E run:

```sh
pnpm --filter @izeetok/web exec playwright install chrome
```

## Repository

```text
apps/web/            React application
apps/api/            Fastify API
apps/automation/     FDJ result collection worker (collection only)
packages/analysis/   Shared mathematical analysis
packages/database/   Prisma schema, migrations and database client
```

At startup, `GET /auth/session` returns the profile (200), an anonymous response
without a body when no auth cookies are present (204), or an authentication
failure eligible for refresh (401). Anonymous visits make one session request
and no refresh request. The client starts once under React StrictMode too.

## Personal saved grids

The API lists the current user's saved grids by latest update (creation initially),
newest first, and supports saving
and editing their optional name, five numbers, two stars, favorite flag and
already-played flag. Both flags default to false and can be cleared independently.
The already-played flag does not create or modify a dated `GridPlay` declaration;
those declarations keep their snapshots. Testing or evaluating a grid does not
automatically save it. The `/mes-grilles` page lists the authenticated user's
collection and edits existing grids within their cards. It uses the same content
width as Geometry, with compact circular score tooltips and a second score row on
mobile. The pencil opens editing for the title, numbers, stars and both flags;
Save persists the changes and Cancel restores the saved values. The disclosure
section is reserved for future content. Each card has a crown to toggle its favorite
flag directly; the Favorites filter applies before pagination and remains available
even when no favorites match. A shared `GridForm` above the list saves
new grids with the Enregistrer button. Successful creation refreshes the list and
clears the form; a failed request preserves the entered numbers for retry.

Grid forms also expose a four-leaf clover at the top right of the stars fieldset.
It adds the current valid grid to the signed-in user's collection or removes its
matching saved copy. An outline means absent; a filled clover means saved.
This control is independent of the favorite flag. Reordered numbers and stars
identify the same grid. If several saved copies exist, removal targets only the
most recent matching copy; other copies and dated play snapshots are preserved.

Cookie-authenticated endpoints use the session owner, including for admins:

- `GET /users/me/grids?limit=20&offset=0` accepts optional `isFavorite=true` and returns `{ items, hasMore }` (maximum
  limit: 100).
- `POST /users/me/grids` saves `{ name?, numbers, stars, isFavorite?, isPlayed? }`.
  Each user may save at most 50 grids across all flags and copies. Concurrent
  creations are serialized per owner; exceeding the limit returns 409 with
  `code: "GRID_LIMIT_REACHED"`. Editing stays available; removal frees a slot.
- `POST /users/me/grids/lookup` reads the most recent matching saved grid for
  `{ numbers, stars }`, returning `{ item }` or `{ item: null }`.
- `DELETE /users/me/grids/:id` removes an owned saved grid and returns 204.
- `PATCH /users/me/grids/:id` updates those same fields; numbers and stars must
  be supplied together. Missing and foreign-owned grids both return 404.

Mutations require a trusted Origin. Apply the versioned migration with
`pnpm --filter @izeetok/database db:deploy` before running the updated API.

## Draw collection worker

`apps/automation` runs independently of the web and API servers. It reads the
dated official FDJ page, validates its visible grid against embedded result data,
and emits JSON including the official identifier. This first stage collects
results only: it does not write to the database or update the website yet.

```sh
pnpm exec turbo run build --filter=@izeetok/automation
pnpm --filter @izeetok/automation collect --once --date 2026-12-01
pnpm --filter @izeetok/automation start
```

Without arguments, the worker waits for Tuesdays and Fridays, polls every
30 seconds from 21:10 to 22:00 in `Europe/Paris`, and stops polling after a
complete result or a terminal failure. The process remains alive for future
sessions. SIGINT/SIGTERM cancels requests and waits.

Copy `apps/automation/.env.example` to `apps/automation/.env` to customize days,
hours, timezone, polling and network limits. `collect` and `start` load only this
workspace's `.env`, preserving existing shell variables. `pnpm dev` does not
start the worker. `--once` explicitly bypasses the publication window; a missing
result exits with code 2, an error with code 1, and a collected result with 0.

Replay a downloaded HTML file without network access:

```sh
pnpm --filter @izeetok/automation collect --html /absolute/path/result.html --date 2026-12-01
```

Completed sessions are remembered in process memory only. Persistent import
idempotency, Vercel deployment and the Hobby instance controller are subsequent
steps. See [crawler design and decisions](docs/DRAWS_CRAWLER.md).

## Deployment configuration

Frontend environment files belong at the repository root; `.env.example` contains
the local defaults. Vite embeds `VITE_*` values in the browser bundle, so they
must never contain secrets. Configure hosted values before building:

| Target | `VITE_BASE_PATH` | `VITE_API_URL` |
| --- | --- | --- |
| Local Vite server | `/` | `/api` (local proxy) |
| Vercel frontend | `/` | `/api` (requires a rewrite to the API project) |
| GitHub Pages | `/izeetok/` | Public staging API origin, without `/api` |

The root `vercel.json` routes `/api/:path*` to
`https://api-lilac-five-63.vercel.app/:path*` before the SPA fallback. The API routes
have no `/api` prefix. A frontend response containing `index.html` at an API URL
indicates that the request reached the SPA fallback.

The API Vercel project uses `apps/api` as its Root Directory. Configure
`DATABASE_URL` and `CORS_ORIGINS` in each Vercel environment; the production
frontend origin is `https://izeetok.vercel.app`. GitHub's migration database
secret does not configure the deployed API's runtime environment.

The API has no `/` route: check `/health` for liveness and `/health/ready` for
database connectivity. A 404 at `/` alone does not indicate a failed deployment.

`pnpm build` generates separate Pulsepit documents named `izeetok-web` and
`izeetok-api`, each using its workspace version and the checkout commit. Each
service exposes its own `/pulsepit-deployment.json`; the Pages web document is
under `/izeetok/pulsepit-deployment.json`. The API Vercel build generates only
its own document. Vercel Preview maps to Pulsepit `staging`, and `deployedAt`
stays `null` because the build does not know the deployment time.
