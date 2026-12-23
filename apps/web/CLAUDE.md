# Web (`apps/web`)

React 19, TypeScript, Vite, React Router, `@tanstack/react-query`, `zod`, SCSS / CSS Modules.

## Architecture & Domain Rules
- `src/analysis/` (or pure domain modules): Pure TypeScript only—no React, DOM/rendering libs, network, or storage; keep unit-testable in isolation.
- Feature pages follow `use<Page>Page.ts` (state, queries, computations, handlers), `<Page>Screen.tsx` (view), and `<Page>Page.tsx` (composition). Call the page hook once; avoid duplicated view state.
- Generic UI components hold no business logic.
- `SpatialEmbedding` is the single spatial truth—views must not recompute coordinates/metrics already provided by it.
- Draws may still read committed CSV data until an explicit migration is made.

## Code & UI Conventions
- Functional components as arrow functions with `export default`; named interface for props (`interface FooProps`).
- Split Context/hook (named exports in `*Context.ts(x)`) from Provider component (default export in `*Provider.tsx`).
- Named React hooks; prefer `useState`/`useReducer` for local state; reserve Context for shared state.
- No `any`; narrow `unknown` immediately. Code comments in English. Semicolons on imports; use `import type`; keep relative imports unless a real alias exists.
- Import order: CSS/SCSS -> external libs -> types/models -> data/api -> utils -> hooks -> providers -> shared components -> local feature components.
- Naming: PascalCase `.tsx` components, camelCase hooks/utils/files, `<Subject>.test.ts(x)` tests.
- Use `SubmitEvent`, `ChangeEvent`, or `SyntheticEvent` (never deprecated `FormEvent`/`FormEventHandler`).
- Avoid `autoFocus`; preserve labels, keyboard nav, and accessible semantics; add stable `data-testid` on interactive/observable elements.

## Auth & Testing
- Root `AuthProvider` owns session state (`useAuth()` / `useAccount()`); use `apiFetch` for authenticated requests (single-flight refresh, single replay, no blind retry on uncertain refresh response). Keep opaque tokens in `HttpOnly` cookies; profile in memory only.
- Vitest + Testing Library for unit/component tests; Playwright (`pnpm test:e2e`) for user journeys.
- Test scientific invariants: grid order invariance, `distance(x, x) = 0` & symmetry, no temporal leakage in backtests, deterministic seeds.