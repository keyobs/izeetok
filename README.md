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
The frontend currently still uses the committed CSV dataset and localStorage;
the new API provides read-only draw endpoints independently.

## Getting started

```
nvm use
pnpm install
docker compose up -d --wait
pnpm --filter @izeetok/database db:deploy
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
| `pnpm release:patch/minor/major` | Version bump (dx-flow) |

Run these commands from the repository root. Turborepo orchestrates the workspace
tasks and caches builds, type checks, lint and unit tests in `.turbo/`. Development,
watch mode, lint fixes and E2E tests are not cached.

To target the frontend directly, use `pnpm --filter @izeetok/web <command>`.
For browser setup: `pnpm --filter @izeetok/web exec playwright install chrome`.
Keep frontend `.env` files at the repository root; Vite loads them from there.

## Backend

PostgreSQL runs locally on port `5733` (container port `5432`).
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
| `POST /users` | Admin: create a user profile (201) |
| `GET /users` | Admin: paginated user list (`limit`, `offset`) |
| `GET /users/:id` | Admin: read a user profile |
| `PATCH /users/:id` | Admin: update email and/or name |
| `DELETE /users/:id` | Admin: delete a user and dependent data (204) |

Dates use `YYYY-MM-DD`. Draw responses contain `id`, `date`, `numbers`, `stars`,
`source` and `jackpot` (decimal string in euros, or null). Lists return
`{ items, limit, offset }`. No import or sign-in/refresh routes exist yet.

User management requires an existing, unexpired, non-revoked `AuthSession` for a
user whose current `isAdmin` value is true. The API reads the opaque token from
the `access_token` cookie locally, or `__Host-access_token` in production, and
looks up only its SHA-256 digest. There is no token issuance endpoint yet. The
future sign-in flow must set HttpOnly cookies, with Secure in production and an
appropriate SameSite policy.

All user mutations require an `Origin` header matching an exact entry in
`CORS_ORIGINS`; missing or untrusted origins are rejected. CORS alone is not
authorization. User responses use `Cache-Control: no-store`, and successful
mutations produce structured audit logs containing actor and target IDs.

Only `email` and `name` are writable. Unknown properties, including `isAdmin`,
IDs and nested Prisma relations, are rejected. New accounts are not admins.
Emails are stored lowercase on creation/update and protected by a case-insensitive
unique database index; conflicts return 409. Missing users return 404, invalid
input 400, absent/invalid sessions 401 and non-admin callers 403. Creating a user
profile does not yet create a password or link a social identity. Deleting a user
also deletes their sessions, refresh tokens, saved grids and declared plays.

The PostgreSQL integration test uses a transaction and rolls back its fixtures.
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

`main` → Vercel (production, native Git integration) : [izeetok.vercel.app/](https://izeetok.vercel.app/)  
`develop` → GitHub Pages: [keyobs.github.io/izeetok](https://keyobs.github.io/izeetok)

Vercel uses the repository root as its Root Directory, `pnpm build` as its build
command and `apps/web/dist` as its output directory (configured in `vercel.json`).
The root build command also generates the deployment manifest after Turbo runs,
so its environment, version and commit stay current even on a cache hit.
GitHub Pages builds the same workspace with `VITE_BASE_PATH=/izeetok/`.

## Architecture

The repository is a pnpm workspace orchestrated by Turborepo:

```
apps/web/             React SPA, Vite, unit tests and E2E tests
apps/api/             Fastify server, draw routes and HTTP tests
packages/database/    Prisma models, migrations and shared database client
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
  analysis/       pure scientific logic — Grid, Draw, features, geometry, scoring, backtest...
  data/           data access — CSV, repositories, parsing
  features/       evaluation, geometry, draws, laboratory, discovery
  components/     generic reusable components, no business logic
  testing/        cross-cutting test tooling
```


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
