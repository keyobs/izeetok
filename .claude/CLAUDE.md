# EuroMillions Geometry Lab (izeetok)

Mathematical analysis & visualization of EuroMillions grids and draws.
**Non-negotiable rule:** All valid combinations have equal theoretical probability. Never frame scores, variations, or models as predictive.

## Key References (Read On Demand)
- `CONTEXT.md`: Domain glossary (`Grid`, `Draw`, `FeatureVector`, `GeometryDescriptor`, `SpatialEmbedding`, `DiscoveryModel`, `Family`, `Strategy`, `Experiment`, `TemporalWindow`, and the 4 score axes).
- `README.md`: Setup, commands, architecture, API, deployment.
- `docs/AUTH_STRATEGY.md`: Auth context, refresh, multi-tab coordination, logout.
- `docs/adr/`: Historical decisions; do not resurrect deprecated architecture blindly. Flag contradictions that affect contracts or business logic.
- `devdx/`: Local git-ignored specs/notes (read when relevant; not a durable source of truth).
- `.agents/skills/`: Shared workflows/procedures. `.claude/agents/` & `.agents/workflows/feature.md`: Claude-specific tooling (do not assume available across all tools).

## Workflow & Token Discipline
- Read current files before editing; make targeted edits without clobbering user changes.
- For non-trivial or ambiguous tasks, state the plan and target files first, then execute approved scope without file-by-file prompts.
- Resolve local/reversible choices using existing conventions; ask only when blocked by ambiguity or irreversible impact.
- Avoid premature abstractions, unrequested folders/aliases, and unverified facts/commands.
- Any design artifact/study must be served via a working local URL shared with the user (chat preview alone is insufficient).
- End responses with: touched files, observed behavior, checks run (and skipped/blocked checks).
- Do not scan the whole repo: start from paths mentioned in the prompt, read only targeted files, and run scoped checks (`pnpm --filter ...`) before full workspace checks.

## Workspace & Commands
Monorepo: **pnpm workspaces + Turborepo**, **Node 26.x**. Respect `package.json` pnpm version and `pnpm-lock.yaml`.
- `apps/web` | `apps/api` | `packages/database` | `scripts` (and `apps/worker` when present)
- Core checks: `pnpm check` (tsc), `pnpm lint` (`oxlint`), `pnpm test:run` (Vitest), `pnpm build`.
- Scoped runs: `pnpm --filter @izeetok/web <cmd>`, `pnpm --filter @izeetok/api <cmd>`, `pnpm --filter @izeetok/database db:generate`.
- Never claim a check passed if not executed.

## Git & Delivery
- `main` is protected (PR only); `develop` is integration; branch as `type/slug`.
- Merge feature PRs to `develop` via **merge commit** (no squash/rebase); reference PR `#N` in `CHANGELOG.md`.
- Commits: `type(scope): subject` (mandatory scope; `commitlint.config.mjs` rules).
- Ask explicit permission before `git push`, branch deletion, history rewrite, or GitHub actions. Never bypass hooks.
- `develop` deploys to GitHub Pages and opens/updates a PR to `main` (manual merge to `main` / Vercel prod). Never commit secrets or `.env` files.