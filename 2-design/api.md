# API / Interface Design

**Status**: Draft

**Purpose**: The HTTP interface for the MVP vertical slice of Epic 1 — endpoints, payloads,
error semantics, and the offer/claim handoff — grounded in the state-separation, idempotency,
transition-validation, and verifier-selection decisions. This is the contract that makes
backend tickets precise ("given payload → this response / this transition").

> Stack decision: Node + TypeScript ([DEC-mvp-stack](../decisions/DEC-mvp-stack.md)).
> Authoritative state in PostgreSQL; requests are two-phase (draft vs committed)
> ([DEC-deferred-buyer-identity](../decisions/DEC-deferred-buyer-identity.md),
> [DEC-authoritative-single-source](../decisions/DEC-authoritative-single-source.md)).

## Conventions

- **Identifiers**: opaque keys. `buyer_id`, `verifier_id`, `request_id`, `offer_id`.
- **Idempotency**: every critical write (create request, send offers, claim) accepts an
  optional `Idempotency-Key` header; a replay returns the original result, never a duplicate
  side effect ([DEC-idempotency](../decisions/DEC-idempotency.md), ADR-073).
  Keys are 16–128 chars of `[A-Za-z0-9_-]` (e.g. a UUID), scoped per endpoint and caller, kept
  24h. A replay returns the original status and body with header `Idempotent-Replayed: true`;
  the same key with a different request → `422 VALIDATION_FAILED`. Only successful results are
  stored, so a retry after a failure runs again with full state validation (ADR-141).
- **Errors**: machine-readable `{ "error": "code", "message": "...", "detail?" }`.

| Code | Meaning |
|------|---------|
| `400 INVALID_STATE_TRANSITION` | The command is not valid for the request's current state (ADR-136) |
| `409 ALREADY_ASSIGNED` / `409 CONFLICT` | Concurrent claim lost or optimistic-concurrency version conflict (ADR-138/139) |
| `404 NOT_FOUND` | Unknown resource |
| `401 UNAUTHENTICATED` | Missing, invalid, expired or revoked session token |
| `403 FORBIDDEN` | Authenticated, but the caller's role may not use this endpoint |
| `422 VALIDATION_FAILED` | Malformed/insufficient payload (e.g. >3 verifiers) |

A resource that exists but belongs to another participant is answered with `404 NOT_FOUND`,
never `403`, so its existence is not disclosed.

## Authentication & sessions (MVP)

Per [DEC-mvp-session-auth](../decisions/DEC-mvp-session-auth.md): opaque bearer tokens
(`Authorization: Bearer dts_…`, 90-day lifetime, stored only as SHA-256 hashes). The phone
number is contact data, never a credential. SMS/OTP verification is deferred to the security epic.

| Actor | How a session is obtained |
|-------|---------------------------|
| Buyer | Returned by the first committing `POST /requests` (no token sent) |
| Verifier | Platform operator creates the verifier and a one-time setup code; the verifier redeems it with `POST /sessions` |
| Any user (recovery) | Operator issues a new setup code; redeeming it revokes the user's older sessions |

Every endpoint below states its **Auth** rule. The API resolves the token to an actor
`{ user_id, role, buyer_id | verifier_id }` before the handler runs.

### `POST /sessions` — redeem a setup code
**Auth**: none. Rate-limited: 5 failed attempts per IP per 15 minutes.
Body: `{ "setup_code": "K7QX-M2PA" }` (hyphen and case ignored).
Response `201`: `{ "session_token": "dts_…", "user_id", "role": "verifier" | "buyer", "expires_at" }`.
Unknown, expired or already-redeemed code → `401 UNAUTHENTICATED`.

### `DELETE /sessions/current` — sign out
**Auth**: any session. Revokes the calling session. Response `204`.

### `GET /me` — who am I
**Auth**: any session. Response `200`: `{ "user_id", "role", "buyer_id?", "verifier_id?", "name?", "availability_status?" }`.

### Operator script (not an HTTP endpoint)
`npm run admin:create-verifier -- --name "…" --phone "+237…"` creates USER + VERIFIER and
prints a setup code; `npm run admin:issue-setup-code -- --user <user_id>` issues a recovery
code. No HTTP endpoint lets anyone register as a verifier.

## Draft vs commit (identity boundary)

- **Draft** (no identity): product + requirements edited in the app; held client-side /
  ephemeral. Nothing listable.
- **Commit**: first authenticated write to `POST /requests` below captures minimal buyer
  identity and persists the request. All later reads are scoped to that buyer.

## Endpoints (Epic 1)

### `POST /requests` — create a committed verification request
Captures identity at commit, persists product detail + structured requirements, moves the
request to `REQUIREMENTS_SET`.

**Auth**: none (creates a new buyer from `contact`) **or** a buyer session (attributes the
request to that buyer; `contact` optional). Verifier session → `403 FORBIDDEN`.

Body:
```json
{
  "contact": "+2376XXXXXXXX",
  "product": {
    "description": "iPhone 13, 128GB",
    "location": "Douala",
    "expected_identity": ["serial: X"]        // optional identifiers (AC-request-product-detail)
  },
  "requirements": [                            // structured, AC-req-structured
    {
      "description": "Screen has no cracks",
      "expected_result": "intact",
      "test_method": "visual inspection",
      "required_evidence": ["photo"],
      "priority": "high"
    }
  ]
}
```
Field values: `required_evidence` is a non-empty array of `"photo" | "video" | "observation"`
(the EVIDENCE types in data-model.md); `priority` is `"high" | "medium" | "low"`; every
requirement needs non-empty `description`, `expected_result` and `test_method`; at least one
requirement per request.
Response `201`: `{ "request_id", "state": "REQUIREMENTS_SET", "assigned_verifier": null, "session_token?" }`
— `session_token` is present only when this call created the buyer; an idempotent replay
returns the same body.
Traces: [REQ-F-create-verification-request/AC-request-product-detail](../1-spec/requirements/REQ-F-create-verification-request.md),
[REQ-F-requirements-first-class/AC-req-structured](../1-spec/requirements/REQ-F-requirements-first-class.md),
[DEC-deferred-buyer-identity](../decisions/DEC-deferred-buyer-identity.md).

### `GET /requests` — list my requests
**Auth**: buyer. Scoped to the authenticated buyer's `buyer_id`. Each row: `request_id`, `state`, `assigned_verifier`,
and `inspection_status` — the last is **Epic 2 data** and is returned as `null`/`"-"` until an
inspection exists (ownership split, G8).
Traces: [REQ-F-create-verification-request/AC-request-list](../1-spec/requirements/REQ-F-create-verification-request.md).

### `GET /verifiers?availability=AVAILABLE` — discover selectable verifiers
**Auth**: buyer. Returns verifiers whose `availability_status = AVAILABLE` only. Payload is identity + availability
**only** — no rating/ranking in the MVP
([DEC-verifier-selection](../decisions/DEC-verifier-selection.md)).

Response:
```json
{ "verifiers": [ { "verifier_id", "name", "availability_status": "AVAILABLE" } ] }
```

### `POST /requests/{request_id}/offers` — shortlist and send offers
**Auth**: buyer who owns the request (otherwise `404`). Buyer chooses up to **3** `verifier_id`s from the available pool. The system creates `OFFER`
records and the request moves to `VERIFIER_OFFERING`. More than 3 → `422`.

Body: `{ "verifier_ids": ["v1","v2","v3"] }`
Response `201`: `{ "offer_ids": [...], "state": "VERIFIER_OFFERING" }`.
Traces: [DEC-verifier-selection](../decisions/DEC-verifier-selection.md),
[REQ-F-create-verification-request/AC-request-assign-verifier](../1-spec/requirements/REQ-F-create-verification-request.md).

### `GET /offers?status=PENDING` — my offer inbox
**Auth**: verifier. Returns only offers addressed to the authenticated verifier:
`{ "offers": [ { "offer_id", "request_id", "status", "created_at", "expires_at", "product": { "description", "location" }, "requirements_count" } ] }`.
Lapsed offers are reported as `EXPIRED`.

### `POST /offers/{offer_id}/claim` — first responder claims the job
**Auth**: the verifier the offer is addressed to (otherwise `404`). Atomic, idempotent, optimistic-concurrency write ([DEC-idempotency](../decisions/DEC-idempotency.md),
[DEC-state-transition-validation](../decisions/DEC-state-transition-validation.md)):
`UPDATE offers SET status='CLAIMED' ... WHERE offer_id=? AND status='PENDING' AND version=?`.
On success: verifier → `BUSY`, request → `ASSIGNED`; other offers → `DECLINED`; response `200
{ "request_id", "state": "ASSIGNED" }`. If another verifier won the race: `409 ALREADY_ASSIGNED`.

Traces: [REQ-F-create-verification-request/AC-request-assign-verifier](../1-spec/requirements/REQ-F-create-verification-request.md),
[DEC-verifier-selection](../decisions/DEC-verifier-selection.md).

## Invitation lifecycle & fallback

- **Offers** are sent simultaneously to the shortlisted verifiers.
- **First** `claim` wins; the rest are released.
- If all offers **decline or lapse** (default window **24h**, then expired), the request
  returns to a re-select state; the buyer may send new offers.
- `Timeout ≠ acceptance` (ADR-066/067). The `REJECT` / expiry is a past-tense event, never a
  silent overwrite ([DEC-evidence-immutable-append-only](../decisions/DEC-evidence-immutable-append-only.md) —
  history applies to request/offer events too).

## Requirement freeze boundary (Epic 1 vs Epic 2)

- Epic 1 builds the **version-aware model** (`requirement_set_version`, `REQUIREMENT_VERSION`
  refs) and satisfies [REQ-F-requirements-first-class/AC-req-versioned](../1-spec/requirements/REQ-F-requirements-first-class.md).
- The **freeze trigger** — freezing the frozen set when *an inspection starts* — is owned by
  **Epic 2** ([AC-req-frozen](../1-spec/requirements/REQ-F-requirements-first-class.md)). No
  requirement-editing endpoint exists in Epic 1's API.

## Out of scope for this document

Payments, disputes, in-app buyer–verifier messaging ([DEC-buyer-verifier-communication](../decisions/DEC-buyer-verifier-communication.md)
— deferred), evidence upload/download (Epic 2), full authentication and SMS/OTP phone verification (security epic / REQ-SEC; MVP sessions per DEC-mvp-session-auth).
