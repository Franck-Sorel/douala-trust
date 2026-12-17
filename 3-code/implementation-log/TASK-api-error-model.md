# TASK-api-error-model — Implementation Log

- **Task:** [TASK-api-error-model](../tasks.md)
- **Started:** 2026-12-10

---

## Understanding

_Populated once by the skill before it enters the "Execution" section. Captures the synthesized scope derived from the authoritative sources and links to every referenced artifact. Not modified afterwards._

### Synthesized scope

Implement the API's single error contract from api.md "Conventions": every error response is
`{ "error": "<CODE>", "message": "...", "detail"? }`. Provide a typed `AppError` plus
constructors for the documented codes — `INVALID_STATE_TRANSITION` (400), `ALREADY_ASSIGNED`
(409), `CONFLICT` (409, optimistic-concurrency version conflict), `NOT_FOUND` (404),
`VALIDATION_FAILED` (422) — and a Fastify error handler that maps: AppError → its status/code;
Fastify schema / Zod validation failures → 422 `VALIDATION_FAILED` with field detail; unknown
routes → 404 `NOT_FOUND`; anything else → 500 `INTERNAL_ERROR` without leaking internals
(logged server-side). Also a Zod-based body/params parsing helper so routes validate payloads
uniformly. The design does not name an idempotency-key-reuse code; that belongs to
TASK-api-idempotency (it will reuse this envelope).

### Linked requirements

- None (infrastructure/enablement task).

### Relevant design artifacts

- [api.md](../../2-design/api.md) — Conventions: error envelope and code table
- [inspection-state.md](../../2-design/inspection-state.md) — invalid transition → explicit rejection

### Applicable decisions

- [DEC-state-transition-validation](../../decisions/DEC-state-transition-validation.md) — invalid transitions rejected explicitly with reason; version conflicts fail rather than overwrite
- [DEC-idempotency](../../decisions/DEC-idempotency.md) — future idempotency errors use this envelope
- [DEC-dev-toolchain](../../decisions/DEC-dev-toolchain.md) — Zod for validation

### Downstream tasks that depend on this

- TASK-api-transition-framework — throws INVALID_STATE_TRANSITION / CONFLICT
- TASK-api-idempotency — returns envelope errors for key misuse
- All endpoint tasks (Phase 2+) — VALIDATION_FAILED, NOT_FOUND, ALREADY_ASSIGNED

---

## Execution log

### 2026-12-10 — [WRITE] Error contract

3-code/api/src/errors.ts (AppError, ERROR_STATUS map, constructors invalidStateTransition/alreadyAssigned/versionConflict/notFound/validationFailed), src/validation.ts (parseInput + Zod issue mapping), src/plugins/error-handler.ts (error + not-found handlers), src/app.ts (registers handlers), README.md (Errors section).

### 2026-12-10 — [NOTE] Client errors from Fastify (malformed JSON etc.) mapped to 422 VALIDATION_FAILED

api.md lists no separate 400 "bad request" code; malformed payloads are "malformed/insufficient payload" per the 422 row, so they map there. 400 stays reserved for INVALID_STATE_TRANSITION as documented.

### 2026-12-10 — [WRITE] 3-code/api/test/error-handler.test.ts

10 tests: each documented code/status, transition detail, Zod 422 with field path, Fastify schema 422, malformed JSON 422, unknown route 404, 500 without leaking internals.

### 2026-12-10 — [TEST] Green run

typecheck clean; lint clean; vitest 14/14 passed.

### 2026-12-10 — [CONCLUSION] Done

Error envelope and codes implemented per api.md Conventions. No linked requirements (no verification rows). Decisions applied: DEC-state-transition-validation, DEC-idempotency (envelope reuse), DEC-dev-toolchain. No design gaps, tensions or new decisions.
