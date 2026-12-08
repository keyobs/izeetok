# Worker (`apps/worker`)

Background jobs, queues, and scheduled/asynchronous tasks.

## Reliability & Execution Rules
- Make job handlers **idempotent** to handle retries, timeouts, and duplicate delivery safely.
- Distinguish transient errors (bounded retry/backoff) from permanent failures (dead-letter / clean failure handling).
- Enforce bounded execution: explicit timeouts, controlled batch sizes, and graceful shutdown on `SIGINT`/`SIGTERM`.
- Log structured context (job ID, entity ID, duration, status) without secrets or sensitive PII.
- Keep core calculation/domain logic pure and decoupled from queue/broker adapters so it can be unit-tested directly.