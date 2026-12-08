# API (`apps/api`)

Fastify service handling sessions, users, and draws, paired with `packages/database` (Prisma 7, PostgreSQL).

## Architecture & Security Rules
- Separate routing/controllers, input validation, domain/service logic, and data access.
- Validate all inputs and reject unexpected properties. Never treat frontend `isAdmin` as authorization; enforce authz and resource ownership on every route.
- Verify `Origin` against `CORS_ORIGINS` on auth/user mutations (do not confuse CORS with authorization). Enforce `/users/me` boundaries without accepting arbitrary user IDs.
- Return consistent HTTP status codes and safe error responses without leaking internals or stack traces.
- Never read/log secrets or expose opaque tokens in JSON/logs. Follow `README.md` for API env vars and local `packages/database/.env` fallback.

## Database & Testing
- Schema changes go through versioned Prisma migrations; never edit generated client code or run DB migrations inside a build.
- Unit tests run via `node:test` with `tsx`.
- Integration tests are separate and uncached: `pnpm exec turbo run test:integration --filter=@izeetok/api` against a migrated test DB (`TEST_DATABASE_URL`), using real transactions and cleaning up test accounts.