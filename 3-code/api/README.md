# Douala Trust — API

Single backend for the MVP verification transaction (see `../../2-design/architecture.md`).
Toolchain: [DEC-dev-toolchain](../../decisions/DEC-dev-toolchain.md).

## Prerequisites

- Node 22 (`nvm use` in this directory reads `.nvmrc`)
- Local backing services (Postgres + S3-compatible storage), then `npm run migrate:up` — see the
  [Phase 1 local startup runbook](../../4-deploy/runbooks/phase-1-local-startup.md) (Steps 1–3)

## Commands

| Command | Purpose |
|---------|---------|
| `npm install` | Install dependencies |
| `npm run dev` | Start the API with reload on <http://localhost:3000> |
| `npm run build` / `npm start` | Compile to `dist/` and run the compiled server |
| `npm run typecheck` | TypeScript strict type check |
| `npm run lint` | ESLint + Prettier check (`npm run format` to fix) |
| `npm test` | Vitest test suite (DB integration tests need the local stack running) |
| `npm run migrate:up` / `migrate:down` | Apply all pending / revert the last migration on `DATABASE_URL` (optional count: `-- 2`) |
| `npm run migrate:create -- <name>` | New SQL migration in `migrations/` (never edit an applied one) |

## Configuration

Environment variables (see `.env.example`): `PORT`, `HOST`, `LOG_LEVEL`, `CORS_ORIGINS`
(comma-separated app origins), `NODE_ENV`, `DATABASE_URL` (defaults to the local dev database).
Integration tests use `TEST_DATABASE_URL` (default: local `douala_trust_test`); they wipe and
re-migrate it, and refuse any database whose name does not end in `_test`.

## Database

Schema lives in SQL migrations under `migrations/` (node-pg-migrate, table `pgmigrations`).
`requirements` and `history_events` are append-only: a database trigger rejects UPDATE/DELETE,
so a requirement change is a new `(id, version)` row with a `change_reason`.

## State transitions

Every state-changing command goes through `applyTransition` (`src/state/transition.ts`) inside
`withTransaction` (`src/db/transaction.ts`), per DEC-state-transition-validation:

- machines (allowed `from` states, `to` state, past-tense event per command) live in
  `src/state/machines.ts`: verification request, verifier availability, offer;
- an invalid command → `INVALID_STATE_TRANSITION`; a stale `expectedVersion` or lost update →
  `CONFLICT`; unknown id → `NOT_FOUND`;
- the row is locked, re-validated, updated with `version = version + 1`, and a `history_events`
  row (next per-aggregate `sequence`) is written in the same transaction;
- creation facts with no transition use `appendHistoryEvent` (`src/state/history.ts`);
  `isUniqueViolation(error, constraint)` maps DB races (e.g. `offers_one_claim_per_request`).

## Idempotency

Critical writes (create request, send offers, claim, …) wrap their work in `runIdempotent`
(`src/idempotency/store.ts`) with `idempotencyKeyFrom(request)` and reply via `sendIdempotent`
(`src/idempotency/http.ts`), per DEC-idempotency:

- the key is claimed in the command's own transaction (table `idempotency_keys`), so key and side
  effects commit together; concurrent duplicates wait, then replay;
- only 2xx results are stored (24h); a failed attempt leaves nothing, so retries re-validate state;
- replay → original status/body + `Idempotent-Replayed: true`; key reused for another request → 422;
- `purgeExpiredIdempotencyKeys` removes expired rows (and any session token kept for replay).

## Endpoints

- `GET /health` — liveness; returns `{ status, service, time }` with server UTC time.

## Errors

Every error uses the envelope `{ "error": "<CODE>", "message": "...", "detail"? }`
(`src/errors.ts`, handler in `src/plugins/error-handler.ts`):
`INVALID_STATE_TRANSITION` 400, `NOT_FOUND` 404, `ALREADY_ASSIGNED` 409, `CONFLICT` 409,
`VALIDATION_FAILED` 422 (field issues in `detail.issues`), `INTERNAL_ERROR` 500 (no internals leaked).
Validate input in routes with `parseInput(schema, value)` from `src/validation.ts`.
