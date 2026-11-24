# EuroMillions Geometry Lab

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

No backend — CSV dataset committed to the repo, user state in localStorage.

## Getting started

```
pnpm install
pnpm dev
```

## Commands

| Command | Role |
|---|---|
| `pnpm dev` | Dev server |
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
Keep local `.env` files at the repository root; Vite loads them from there.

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
scripts/              Repository tooling and deployment manifest generation
package.json          Shared tooling and workspace commands
pnpm-workspace.yaml   apps/* and packages/* workspace discovery
turbo.json            Task dependencies, cache outputs and environment inputs
```

Future applications belong in `apps/*` and shared packages in `packages/*`, each
with its own `package.json`. The frontend is currently the only application.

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
