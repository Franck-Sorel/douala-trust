# TASK-api-transition-framework — Implementation Log

- **Task:** [TASK-api-transition-framework](../tasks.md)
- **Started:** 2026-12-16

---

## Understanding

_Populated once by the skill before it enters the "Execution" section. Captures the synthesized scope derived from the authoritative sources and links to every referenced artifact. Not modified afterwards._

### Synthesized scope

A reusable API module that every state-changing command handler uses:

- **Explicit state machines** per lifecycle entity, each command declaring its allowed `from`
  states, its `to` state and the past-tense history event it emits: verification request
  (transaction state), verifier availability, offer. Separate machines, no shared status field.
  The inspection machine is deferred to Epic 2 (its table does not exist yet).
- **Validation**: a command not allowed from the current state is rejected with
  `INVALID_STATE_TRANSITION` (existing error model).
- **Atomic + versioned write**: inside one DB transaction, lock the row, validate, `UPDATE ...
  WHERE id = ? AND version = ?` (bumping `version`), and append a `history_events` row with the
  next per-aggregate `sequence`; an optional caller-supplied expected version mismatch, or a lost
  update, fails with `CONFLICT`; unknown id → `NOT_FOUND`. Retries re-read and re-validate.
- Helpers: `withTransaction`, `appendHistoryEvent` (also used for creation events, e.g. a
  request's first event), and unique-violation detection for callers (e.g. claim races).
- Column names come from a fixed registry (no caller-built SQL identifiers); extra columns set
  alongside a transition are allowlisted per entity (e.g. offer `claimed_at`).

The brief description matches; scope is limited to entities that exist in the schema.

### Linked requirements

- None (cross-cutting infrastructure task).

### Relevant design artifacts

- [inspection-state.md](../../2-design/inspection-state.md) — state machines, transition validation & concurrency, immutable history
- [data-model.md](../../2-design/data-model.md) — `version` columns, HISTORY_EVENT fields
- [api.md](../../2-design/api.md) — error semantics (`INVALID_STATE_TRANSITION`, `CONFLICT`, `ALREADY_ASSIGNED`)

### Applicable decisions

- [DEC-state-transition-validation](../../decisions/DEC-state-transition-validation.md) — validate current state, explicit reject, atomic state+event, optimistic concurrency, retries re-validate
- [DEC-inspection-state-separation](../../decisions/DEC-inspection-state-separation.md) — one machine per concern
- [DEC-evidence-immutable-append-only](../../decisions/DEC-evidence-immutable-append-only.md) — events appended, never rewritten
- [DEC-time-semantics](../../decisions/DEC-time-semantics.md) — server time; ordering by `sequence`/`version`
- [DEC-verifier-selection](../../decisions/DEC-verifier-selection.md) — availability transitions and status ownership
- [DEC-authoritative-single-source](../../decisions/DEC-authoritative-single-source.md) — validation reads authoritative rows
- [DEC-dev-toolchain](../../decisions/DEC-dev-toolchain.md) — `pg` + plain SQL, Vitest integration tests on the local DB

### Downstream tasks that depend on this

- TASK-api-create-request — creation event + REQUIREMENTS_SET
- TASK-api-send-offers, TASK-api-claim-offer, TASK-api-offer-expiry — request/offer/availability transitions, race handling
- TASK-api-start-inspection and later Epic 2 tasks — add the inspection machine on the same framework

---

## Execution log

### 2026-12-16 — [WRITE] 3-code/tasks.md

Status Todo → In Progress. No constraint tensions found; environment convention already established (DEC-dev-toolchain).

### 2026-12-16 — [WRITE] 3-code/api/src/state/{machine,machines,history,transition}.ts, src/db/transaction.ts

`defineMachine`/`resolveTransition` (validates rules reference declared states; unknown current state is rejected, never coerced). Machines: request (7 states, incl. `reopen_selection` VERIFIER_OFFERING → REQUIREMENTS_SET), verifier availability, offer; each command names its past-tense event. `applyTransition`: SELECT … FOR UPDATE, expected-version check, validation, `UPDATE … WHERE id AND version` + `version + 1` (+ `updated_at` where present), allowlisted extra columns, history event with `{from, to, …payload}`. Table/column identifiers only from a fixed registry. `withTransaction`, `isUniqueViolation`, `appendHistoryEvent` (next per-aggregate sequence).

### 2026-12-16 — [WRITE] 3-code/api/test/state/{machine,transition}.test.ts, vitest.config.ts

Unit tests for machines; integration tests for state+version+event write, sequence ordering, invalid transition writes nothing, CONFLICT on stale expected version, NOT_FOUND, rollback when a later write fails, two concurrent identical commands (one wins, the other re-validates → INVALID_STATE_TRANSITION), allowlisted/forbidden extra columns, creation event, unique-violation detection. `fileParallelism: false` because DB test files share the single test database.

### 2026-12-16 — [PROBLEM] appendHistoryEvent called with a Pool in a test

Type error: the helper takes a transaction client by design (it must share the state change's transaction).

### 2026-12-16 — [FIX] Test wraps the call in withTransaction

Fixes the previous [PROBLEM]; the helper's signature stays `pg.ClientBase`.

### 2026-12-16 — [TEST] Green

typecheck, lint, build, 57/57 tests; `test/state` re-run 5× (24/24 each) to check the concurrency test is not flaky.

### 2026-12-16 — [NOTE] Design and decisions

No design gap: the machines follow inspection-state.md; per-command event names are an implementation detail kept in `machines.ts` (single source). No new decision: the pattern is the application of DEC-state-transition-validation, documented in the API README. Inspection machine deferred to Epic 2 (no table yet).

### 2026-12-16 — [WRITE] 3-code/api/README.md, 3-code/tasks.md, CLAUDE.md

README "State transitions" section; task → Done; Current State 9/45.

### 2026-12-16 — [CONCLUSION] Done

Transition framework delivered and verified. Files: api src/state/*, src/db/transaction.ts, test/state/*, vitest.config.ts, README.md; tasks.md; CLAUDE.md. No linked requirements, so no verification rows and no status propagation. No pre-existing issues observed.
