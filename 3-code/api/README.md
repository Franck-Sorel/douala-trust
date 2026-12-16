# Douala Trust — API

Single backend for the MVP verification transaction (see `../../2-design/architecture.md`).
Toolchain: [DEC-dev-toolchain](../../decisions/DEC-dev-toolchain.md).

## Prerequisites

- Node 22 (`nvm use` in this directory reads `.nvmrc`)
- Local backing services: `docker compose -f ../../4-deploy/infrastructure/local/docker-compose.yml up -d`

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

## Endpoints

- `GET /health` — liveness; returns `{ status, service, time }` with server UTC time.

## Errors

Every error uses the envelope `{ "error": "<CODE>", "message": "...", "detail"? }`
(`src/errors.ts`, handler in `src/plugins/error-handler.ts`):
`INVALID_STATE_TRANSITION` 400, `NOT_FOUND` 404, `ALREADY_ASSIGNED` 409, `CONFLICT` 409,
`VALIDATION_FAILED` 422 (field issues in `detail.issues`), `INTERNAL_ERROR` 500 (no internals leaked).
Validate input in routes with `parseInput(schema, value)` from `src/validation.ts`.
