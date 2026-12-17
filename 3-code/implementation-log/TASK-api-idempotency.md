# TASK-api-idempotency — Implementation Log

- **Task:** [TASK-api-idempotency](../tasks.md)
- **Started:** 2026-12-16

---

## Understanding

_Populated once by the skill before it enters the "Execution" section. Captures the synthesized scope derived from the authoritative sources and links to every referenced artifact. Not modified afterwards._

### Synthesized scope

Reusable idempotency for critical writes (create request, send offers, claim; later inspection
submission, evidence upload, decisions):

- **Storage**: a new migration adding `idempotency_keys` — keyed by caller scope (route + actor,
  or anonymous) and the client's `Idempotency-Key`, with a request fingerprint, the stored
  response (status + body) and a 24h expiry (DEC-mvp-session-auth allows the commit response,
  including the one-time session token, to be kept for this replay window only).
- **Execution helper**: claims the key inside the **same DB transaction** as the command's
  writes, so key + side effects commit or roll back together; a concurrent request with the same
  key waits on the key's unique index and then replays the committed result instead of running
  twice. Only successful results are stored: a failed attempt rolls back, so a retry re-runs —
  and therefore re-validates current state (ADR-140/141; idempotency never replaces validation).
- **Replay**: same key + same request → original status and body, flagged with an
  `Idempotent-Replayed: true` header; same key + different request → `422 VALIDATION_FAILED`.
- **HTTP glue**: parse/validate the optional `Idempotency-Key` header (bounded length, safe
  charset); no key → the command runs normally (header is optional per api.md).
- Expired keys are ignored and can be purged.

The task description says "middleware"; the scope uses a transaction-scoped helper plus header
parsing instead, because a separate middleware transaction could not guarantee "no duplicate side
effect" if the process failed between the command commit and storing the response.

### Linked requirements

- None (cross-cutting infrastructure task).

### Relevant design artifacts

- [api.md](../../2-design/api.md) — Conventions (optional `Idempotency-Key`, replay returns original result), POST /requests replay incl. `session_token`, claim is idempotent
- [inspection-state.md](../../2-design/inspection-state.md) — idempotency key + state validation both applied
- [data-model.md](../../2-design/data-model.md) — no idempotency entity yet (added by this task)

### Applicable decisions

- [DEC-idempotency](../../decisions/DEC-idempotency.md) — replay original result, no duplicate side effects, re-validate on every attempt
- [DEC-state-transition-validation](../../decisions/DEC-state-transition-validation.md) — retries re-run validation
- [DEC-mvp-session-auth](../../decisions/DEC-mvp-session-auth.md) — 24h replay retention is the only allowed persistence of a plaintext token
- [DEC-time-semantics](../../decisions/DEC-time-semantics.md) — server-side expiry time
- [DEC-dev-toolchain](../../decisions/DEC-dev-toolchain.md) — new migration file, `pg` + SQL, Vitest

### Downstream tasks that depend on this

- TASK-api-create-request — idempotent commit (replay includes `session_token`)
- TASK-api-send-offers, TASK-api-claim-offer — idempotent offer/claim writes

---

## Execution log

### 2026-12-16 — [NOTE] Preparation

No constraint tensions; environment convention established (DEC-dev-toolchain).

### 2026-12-16 — [WRITE] 3-code/tasks.md

Status Todo → In Progress.

### 2026-12-16 — [WRITE] 3-code/api/migrations/1797428942408_idempotency-keys.sql

`idempotency_keys` (PK scope+key, fingerprint, 2xx response status/body, `expires_at` = created + 24h, expiry index). Applied to the dev DB.

### 2026-12-16 — [WRITE] 3-code/api/src/idempotency/{store,http}.ts

`runIdempotent`: in one transaction, drop an expired row for the key, `INSERT … ON CONFLICT DO NOTHING` to claim it (a concurrent duplicate blocks on the PK, then replays), run the work, store the 2xx result; no key → plain transaction. Replay checks the canonical-JSON SHA-256 fingerprint (mismatch → 422). `idempotencyScope`, `requestFingerprint`, `purgeExpiredIdempotencyKeys`. HTTP: `idempotencyKeyFrom` (16–128 chars `[A-Za-z0-9_-]`, else 422), `sendIdempotent` (sets `Idempotent-Replayed: true`).

### 2026-12-16 — [WRITE] 3-code/api/test/idempotency/{store,http}.test.ts, test/db/schema.test.ts

Store: replay without second side effect, key-order-insensitive fingerprint, key reuse → 422, per-scope keys, no key → runs each time, failed attempt stores nothing and the retry re-runs, concurrent duplicates execute once, expired key re-runs, 24h retention, non-2xx refused, purge, fingerprint unit test. HTTP: replay status/body/header, no header, malformed keys, reuse → 422. Schema test updated for the second migration (table list, applied list, full revert with `count: Infinity`).

### 2026-12-16 — [TEST] Green

typecheck, lint, build, 75/75 tests; `test/idempotency` re-run 5× (18/18 each).

### 2026-12-16 — [DESIGN-GAP] Minor: idempotency storage and replay details → design updated

data-model.md had no entity for stored keys; added IDEMPOTENCY_KEY. api.md Conventions gained the key format, per-caller scope, 24h window, replay header, reuse → 422, and "only successful results stored". Additions to an already-designed feature (api.md Conventions + DEC-idempotency), treated as minor. Completeness assessment is in passed form: no staleness flip.

### 2026-12-16 — [NOTE] Decisions

No new decision: the pattern applies DEC-idempotency and is documented in the API README.

### 2026-12-16 — [WRITE] 3-code/api/README.md, 3-code/tasks.md, CLAUDE.md

README "Idempotency" section; task → Done; Current State 10/45.

### 2026-12-16 — [CONCLUSION] Done

Idempotency storage and replay delivered and verified. Files: api migration, src/idempotency/*, test/idempotency/*, test/db/schema.test.ts, README.md; 2-design/data-model.md, 2-design/api.md; tasks.md; CLAUDE.md. Divergence from the description: a transaction-scoped helper + header parsing instead of a standalone middleware (see Understanding). No linked requirements, no status propagation. No pre-existing issues observed.
