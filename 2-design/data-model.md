# Data Model

**Status**: Draft

**Purpose**: Persistent data entities for the MVP, grounded in the ADR decision set
(identity, structured/frozen requirements, evidence storage separation, immutable history,
state separation).

> Authoritative state in PostgreSQL; evidence binaries in object storage
> ([DEC-evidence-storage-separated](../decisions/DEC-evidence-storage-separated.md),
> [DEC-authoritative-single-source](../decisions/DEC-authoritative-single-source.md)).

## ER overview

```mermaid
erDiagram
  USER ||--o{ VERIFICATION_REQUEST : creates
  VERIFICATION_REQUEST ||--|{ REQUIREMENT : has
  VERIFICATION_REQUEST ||--o| INSPECTION : has
  INSPECTION ||--o{ EVIDENCE : captures
  INSPECTION ||--o{ REQUIREMENT_RESULT : records
  INSPECTION ||--o{ HISTORY_EVENT : emits
  VERIFICATION_REQUEST ||--o{ HISTORY_EVENT : emits
  USER ||--o| VERIFIER : "is one"
  VERIFIER ||--o{ OFFER : receives
  VERIFICATION_REQUEST ||--o{ OFFER : "shortlists"
  USER ||--o{ SESSION : "signs in with"
  USER ||--o{ SETUP_CODE : "is issued"
```

## Entities

### USER
- `id`, `role` (buyer | verifier | platform), `phone`, `name?`, `kyc_status` (for verifiers,
  ADR-032/041), `capabilities[]` (verifier only, ADR-027), `created_at`
- `phone` is contact data, **not** a credential and not unique: a commit without a session
  always creates a new buyer ([DEC-mvp-session-auth](../decisions/DEC-mvp-session-auth.md)).

### SESSION
- `id`, `user_id` → USER, `token_hash` (SHA-256 of the bearer token, unique), `created_at`,
  `expires_at` (created + 90 days), `revoked_at?`
- Plaintext tokens are never stored ([DEC-mvp-session-auth](../decisions/DEC-mvp-session-auth.md)).

### SETUP_CODE
- `id`, `user_id` → USER, `code_hash` (SHA-256 of the normalized code, unique), `created_at`,
  `expires_at` (created + 72h), `redeemed_at?`
- Single use; redeeming revokes the user's other sessions. Issued only by the operator script.

### VERIFIER
- `id`, `user_id` → USER, `availability_status` (`AVAILABLE` | `BUSY` | `SNOOZED` | `BANNED`)
  ([DEC-verifier-selection](../decisions/DEC-verifier-selection.md))
- `version` (optimistic concurrency on claim)
- `AVAILABLE` is the only selection filter; **no rating/ranking field in the MVP**.

### OFFER
- `id`, `request_id`, `verifier_id`, `status` (`PENDING` | `CLAIMED` | `DECLINED` | `EXPIRED`),
  `version`, `created_at`, `expires_at`, `claimed_at?`
- DB-enforced: at most one `CLAIMED` offer per request; one `PENDING` offer per verifier/request.
- First `CLAIMED` wins; others released. Expiry window 24h → `EXPIRED` (re-select).
  ([DEC-verifier-selection](../decisions/DEC-verifier-selection.md))

### VERIFICATION_REQUEST
- `id`, `buyer_id`, `product_description`, `location` (Douala), `expected_identity[]`
  (serial/IMEI/notes, ADR-005/041), `state`, `assigned_verifier_id?` → VERIFIER,
  `requirement_set_version`, `created_at`, `updated_at`
- Transaction state separate from inspection ([DEC-inspection-state-separation](../decisions/DEC-inspection-state-separation.md), ADR-063)
- `version` (optimistic concurrency, ADR-138/139)
- Pre-commit drafts are ephemeral/not persisted; a committed request is attributed to
  `buyer_id` ([DEC-deferred-buyer-identity](../decisions/DEC-deferred-buyer-identity.md))

### REQUIREMENT
- `id`, `request_id`, `description`, `expected_result`, `test_method`, `required_evidence[]`
  (photo|video|observation, non-empty), `priority` (high|medium|low), `version`
  ([DEC-requirements-first-class](../decisions/DEC-requirements-first-class.md), ADR-012)
- Keyed by (`id`, `version`): each row is one immutable version (UPDATE/DELETE rejected by a DB
  trigger); a change appends a new version with `change_reason`. Also `set_version` (first set
  the version belongs to), `position`, `created_by` → USER, `created_at` (who/when/why, ADR-045).
- Each requirement row is versioned; `request.requirement_set_version` captures the frozen
  set an inspection runs against (ADR-044, ADR-128/129). Evaluations reference the exact
  requirement `version` applied ([AC-req-versioned](../../1-spec/requirements/REQ-F-requirements-first-class.md)).
- The **freeze trigger** (freezing the set when an inspection starts) is an **Epic 2** action;
  Epic 1 builds the version-aware model only.

### INSPECTION
- `id`, `request_id`, `verifier_id`
- `state`: REQUESTED → ASSIGNED → IN_PROGRESS → COMPLETED | INCONCLUSIVE | CANCELLED
  (ADR-017, ADR-063)
- Identity step: `identity_status` (NOT_ESTABLISHED | MATCH | MISMATCH) — mismatch blocks
  ([DEC-product-identity](../decisions/DEC-product-identity.md), ADR-041/042)
- Report immutable after submission — correction is a new event (ADR-014/079)

### EVIDENCE
- `id`, `inspection_id`, `requirement_id?`, `type` (photo|video|observation),
  `storage_reference` (object store), `content_hash` (SHA-256), `created_by`, `created_at`,
  `device_metadata?` ([DEC-evidence-storage-separated](../decisions/DEC-evidence-storage-separated.md), ADR-038/095/097)
- Append-only; corrections add rows (ADR-015/077)

### REQUIREMENT_RESULT
- `id`, `inspection_id`, `requirement_id`, `requirement_version`,
  `result` (PASS | FAIL | INCONCLUSIVE | NOT_TESTED), `observation`, `evidence_ref`,
  `verifier_id`, `recorded_at`
  ([DEC-outcome-semantics](../decisions/DEC-outcome-semantics.md), ADR-013/052/053/054/129)

### HISTORY_EVENT
- Identity events: `BUYER_REGISTERED`, `SESSION_ISSUED`, `SESSION_REVOKED`,
  `SETUP_CODE_ISSUED`, `SETUP_CODE_REDEEMED` ([DEC-mvp-session-auth](../decisions/DEC-mvp-session-auth.md)).
- `id` (unique), `event_type` (past-tense fact, ADR-103), `aggregate_type` + `aggregate_id`,
  `correlation_id`, `sequence` (unique per aggregate), `actor_id`, `actor_type`
  (buyer|verifier|platform|system), `occurred_at`, `payload` (event facts, e.g. original value and
  reason of a correction)
- UPDATE/DELETE rejected by a DB trigger.
  (ADR-068/069, ADR-101, ADR-118)
- Immutable append-only history ([DEC-evidence-immutable-append-only](../decisions/DEC-evidence-immutable-append-only.md), ADR-037 — conventional DB with append-only events suffices)

### IDEMPOTENCY_KEY
- `scope` (route + actor, or anonymous), `key` (client `Idempotency-Key`), `request_fingerprint`
  (SHA-256 of the canonical request), `response_status` (2xx), `response_body`, `created_at`,
  `expires_at` (created + 24h); primary key (`scope`, `key`)
  ([DEC-idempotency](../decisions/DEC-idempotency.md)).
- Written in the same transaction as the command it records; only successful results are kept.
  The 24h body retention is the only place a plaintext session token may persist
  ([DEC-mvp-session-auth](../decisions/DEC-mvp-session-auth.md)).

## Time semantics (ADR-098/099/100)

- Typed timestamps: `created_at`, `recorded_at`, `verified_at`, `uploaded_at`.
- Stored UTC; transaction-critical time set by server; ordering via `sequence`/`version`,
  not wall-clock alone ([DEC-time-semantics](../decisions/DEC-time-semantics.md)).

## Integrity (ADR-095/096)

Evidence binaries carry `content_hash` for alteration detection; hashes are presented as
integrity checks, never as proof an observation is truthful.
