# TASK-api-db-migrations — Implementation Log

- **Task:** [TASK-api-db-migrations](../tasks.md)
- **Started:** 2026-12-16

---

## Understanding

_Populated once by the skill before it enters the "Execution" section. Captures the synthesized scope derived from the authoritative sources and links to every referenced artifact. Not modified afterwards._

### Synthesized scope

Set up versioned SQL migrations for the API (node-pg-migrate, SQL files under `3-code/api/migrations/`,
npm scripts `migrate:up` / `migrate:down` / `migrate:create`) plus a `pg` connection layer
configured through `DATABASE_URL`, and the initial Epic 1 schema:

- `users` (role buyer|verifier|platform, phone as non-unique contact data, name, kyc_status, capabilities)
- `verifiers` (availability_status AVAILABLE|BUSY|SNOOZED|BANNED, `version` for optimistic concurrency, no rating)
- `verification_requests` (buyer, product description/location/expected_identity, transaction `state`
  per inspection-state.md, `requirement_set_version`, assigned verifier, `version`)
- `requirements` — structured (description, expected_result, test_method, required_evidence, priority)
  and version-aware: a requirement version row is immutable, a change appends a new version
  (enforced in the database), with who/when/why audit columns. The freeze trigger itself is Epic 2.
- `offers` (PENDING|CLAIMED|DECLINED|EXPIRED, `version`, `expires_at`; at most one CLAIMED offer per
  request enforced in the database)
- `history_events` (append-only, enforced in the database; per-aggregate `sequence`)

All timestamps `timestamptz` (UTC) with server defaults. Sessions/setup codes (TASK-api-mvp-identity),
idempotency keys (TASK-api-idempotency), and inspection/evidence/result tables (Epic 2) are out of
scope — they arrive as later migrations. Integration tests run migrations against the local test
database (`TEST_DATABASE_URL`) and verify the schema rules. The brief description matches; the
scope adds the migration tooling the downstream tasks need.

### Linked requirements

- [REQ-F-requirements-first-class](../../1-spec/requirements/REQ-F-requirements-first-class.md) — AC-req-structured (schema stores the four structured fields); schema groundwork for AC-req-frozen / AC-req-versioned (immutable requirement versions; results referencing a version arrive in Epic 2).

### Relevant design artifacts

- [data-model.md](../../2-design/data-model.md) — entities USER, VERIFIER, VERIFICATION_REQUEST, REQUIREMENT, OFFER, HISTORY_EVENT
- [inspection-state.md](../../2-design/inspection-state.md) — request and availability state machines
- [api.md](../../2-design/api.md) — request payload field values (required_evidence, priority), offer inbox `expires_at`, requirement freeze boundary

### Applicable decisions

- [DEC-dev-toolchain](../../decisions/DEC-dev-toolchain.md) — `pg` + plain SQL, node-pg-migrate, SQL migration files, migrate scripts, never edit an applied migration
- [DEC-requirements-first-class](../../decisions/DEC-requirements-first-class.md) — structured fields, versions not in-place edits, auditable changes
- [DEC-evidence-immutable-append-only](../../decisions/DEC-evidence-immutable-append-only.md) — history is append-only
- [DEC-time-semantics](../../decisions/DEC-time-semantics.md) — typed UTC timestamps, ordering via sequence/version
- [DEC-state-transition-validation](../../decisions/DEC-state-transition-validation.md) — `version` columns for optimistic concurrency
- [DEC-verifier-selection](../../decisions/DEC-verifier-selection.md) — availability enum, no rating, no double claim
- [DEC-inspection-state-separation](../../decisions/DEC-inspection-state-separation.md) — request state separate from inspection state
- [DEC-authoritative-single-source](../../decisions/DEC-authoritative-single-source.md) — Postgres is authoritative
- [DEC-mvp-session-auth](../../decisions/DEC-mvp-session-auth.md) — phone is contact data, not unique

### Downstream tasks that depend on this

- TASK-api-transition-framework — versioned rows + `history_events` table
- TASK-api-idempotency — migration tooling for its key table
- TASK-api-mvp-identity — `users`/`verifiers`; adds sessions/setup codes as a new migration
- TASK-api-list-verifiers — `verifiers.availability_status`

---

## Execution log

### 2026-12-16 — [NOTE] Preparation

No constraint tensions found (CON-mvp-scope, CON-separate-responsibilities, CON-verification-not-certification reviewed). Environment convention exists (DEC-dev-toolchain: nvm + `.nvmrc`, npm); local Postgres verified by TASK-local-dev-environment.

### 2026-12-16 — [WRITE] 3-code/tasks.md

Status Todo → In Progress.

### 2026-12-16 — [WRITE] 3-code/api/package.json, package-lock.json

Added `pg`, `node-pg-migrate` (9.0.1), dev `@types/pg`; scripts `migrate:up` / `migrate:down` (via `src/db/migrate-cli.ts`, so they share `loadConfig`'s `DATABASE_URL` default) and `migrate:create` (node-pg-migrate CLI, SQL files).

### 2026-12-16 — [WRITE] 3-code/api/migrations/1797428207438_epic-1-initial-schema.sql

Tables users, verifiers, verification_requests, requirements, offers, history_events with CHECK enums, `version` columns, UTC `timestamptz` server defaults. `reject_append_only_change()` trigger on requirements and history_events. Partial unique indexes: one CLAIMED offer per request, one PENDING offer per verifier/request. Full down migration.

### 2026-12-16 — [WRITE] 3-code/api/src/config.ts, src/db/{migrate,migrate-cli,pool}.ts, .env.example, README.md

`DATABASE_URL` config (local dev default); programmatic `migrate()` (single transaction, order check) reused by CLI and tests; `createPool()` for downstream tasks; docs for migrate scripts, `TEST_DATABASE_URL`, append-only tables.

### 2026-12-16 — [WRITE] 3-code/api/test/db/{test-database,schema}.test.ts, verification.md

Integration tests against `douala_trust_test` (reset guarded by `_test` name suffix): up/down/re-up, idempotent up, structured requirement fields and rejections, append-only requirements and history, versioned change with reason, one claim per request, one pending offer per verifier, availability/state enums, non-unique phone. 5 verification rows for AC-req-structured / AC-req-frozen / AC-req-versioned.

### 2026-12-16 — [TEST] Checks green

typecheck, lint (after replacing non-null assertions with a `firstRow` helper and fixing an `exactOptionalPropertyTypes` error), 33/33 tests, build. `npm run migrate:up` / `down` / `up` verified on the dev DB; an invalid count exits 1.

### 2026-12-16 — [DESIGN-GAP] Minor schema refinements → data-model.md updated

Minor divergences (fields renamed/added, per the shared procedure): REQUIREMENT `text` → `description` (matches REQ and api.md), key (`id`,`version`) plus `set_version`, `position`, `created_by`, `change_reason`; VERIFICATION_REQUEST `assigned_verifier_id`, `requirement_set_version`, timestamps; OFFER `expires_at` (api.md inbox already returns it); HISTORY_EVENT `aggregate_ref` split into `aggregate_type` + `aggregate_id`, plus `payload`; DB-enforced append-only and offer uniqueness noted. Completeness assessment is in passed form, so no staleness flip; data-model stays Draft.

### 2026-12-16 — [NOTE] Status propagation

REQ-F-requirements-first-class not flipped: TASK-api-create-request and TASK-api-start-inspection still Todo.

### 2026-12-16 — [CONCLUSION] Done

Migration tooling and the Epic 1 schema are in place and verified. Files: api migrations/, src/db/*, src/config.ts, package.json/lock, .env.example, README.md, test/db/*, verification.md; 2-design/data-model.md; tasks.md; CLAUDE.md (8/45). AC-req-structured covered at the schema level; AC-req-frozen/AC-req-versioned have DB-level groundwork (the freeze action and results referencing versions arrive in Epic 2). No new decision recorded; open question to user whether DB-trigger enforcement of append-only tables and the integration-test reset pattern should become a recorded convention. No pre-existing issues observed.
