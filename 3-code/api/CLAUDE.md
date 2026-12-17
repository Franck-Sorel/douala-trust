# API

**Responsibility**: Single backend: request/offer/claim lifecycle, state-transition validation, idempotency, authorization, evidence upload/download via object storage, history events

**Technology**: Node.js (LTS) + TypeScript (strict), PostgreSQL (authoritative state), S3-compatible object storage (Cloudflare R2/S3); Fastify 5 (HTTP), Zod (validation), node-postgres + node-pg-migrate (SQL migrations), Vitest (tests), ESLint + Prettier — per [DEC-dev-toolchain](../../decisions/DEC-dev-toolchain.md)

## Interfaces

- HTTP/JSON (REST) with buyer-app: request creation, verifier discovery, offers, evidence package, buyer decision (see [api.md](../../2-design/api.md))
- HTTP/JSON (REST) with verifier-app: offer claim, inspection, identity, evidence, results
- SQL with PostgreSQL: authoritative state + append-only HISTORY_EVENT
- S3 API with object storage: evidence binaries, short-lived signed URLs

## Requirements Addressed

| File | Type | Priority | Summary |
|------|------|----------|---------|
| [REQ-F-create-verification-request](../../1-spec/requirements/REQ-F-create-verification-request.md) | Functional | Must-have | Buyer creates a verification request |
| [REQ-F-requirements-first-class](../../1-spec/requirements/REQ-F-requirements-first-class.md) | Functional | Must-have | Requirements are structured, frozen, versioned |
| [REQ-F-product-identity](../../1-spec/requirements/REQ-F-product-identity.md) | Functional | Must-have | Identity established; mismatch blocks |
| [REQ-F-capture-evidence](../../1-spec/requirements/REQ-F-capture-evidence.md) | Functional | Must-have | Append-only, provenanced, integrity-checked evidence |
| [REQ-F-inspection-results](../../1-spec/requirements/REQ-F-inspection-results.md) | Functional | Must-have | Explicit PASS/FAIL/INCONCLUSIVE/NOT_TESTED outcomes |
| [REQ-F-review-evidence](../../1-spec/requirements/REQ-F-review-evidence.md) | Functional | Must-have | Buyer reviews package and records a separate decision |
| [REQ-SEC-evidence-access](../../1-spec/requirements/REQ-SEC-evidence-access.md) | Security | Must-have | Role-based, least-privilege, no public URLs |
| [REQ-USA-mobile-verifier](../../1-spec/requirements/REQ-USA-mobile-verifier.md) | Usability | Should-have | Guided, low-friction mobile verifier workflow |

## Relevant Decisions

| File | Title | Trigger |
|------|-------|---------|
| [DEC-mvp-scope](../../decisions/DEC-mvp-scope.md) | MVP is one verification transaction, not the platform | Scoping any feature |
| [DEC-mvp-stack](../../decisions/DEC-mvp-stack.md) | MVP backend and apps use Node + TypeScript | Choosing tooling; all source |
| [DEC-verifier-independent-evidence](../../decisions/DEC-verifier-independent-evidence.md) | Verifier is an independent evidence producer | Role/actor permissions |
| [DEC-evidence-over-verdicts](../../decisions/DEC-evidence-over-verdicts.md) | Report observations, not verdicts | Result payloads and wording |
| [DEC-verification-not-certification](../../decisions/DEC-verification-not-certification.md) | Verified ≠ certified; integrity ≠ truth | User-facing copy, hash usage |
| [DEC-product-identity](../../decisions/DEC-product-identity.md) | Identity before inspection; mismatch blocks | Inspection start / identity step |
| [DEC-requirements-first-class](../../decisions/DEC-requirements-first-class.md) | Requirements structured and frozen | Requirement storage and editing |
| [DEC-outcome-semantics](../../decisions/DEC-outcome-semantics.md) | PASS/FAIL/INCONCLUSIVE/NOT_TESTED distinct | Result enum and report display |
| [DEC-inspection-state-separation](../../decisions/DEC-inspection-state-separation.md) | Independent state machines | State fields and transitions |
| [DEC-evidence-immutable-append-only](../../decisions/DEC-evidence-immutable-append-only.md) | Evidence history is immutable | Any update/delete of evidence or history |
| [DEC-evidence-storage-separated](../../decisions/DEC-evidence-storage-separated.md) | Binaries outside the transactional DB | Evidence upload/storage |
| [DEC-evidence-access-control](../../decisions/DEC-evidence-access-control.md) | Role-based, least-privilege access | Authorization, signed URLs, evidence display |
| [DEC-state-transition-validation](../../decisions/DEC-state-transition-validation.md) | State changes validated, atomic, versioned | Command handlers |
| [DEC-idempotency](../../decisions/DEC-idempotency.md) | Critical writes idempotent with validation | Create/offer/claim/submit writes |
| [DEC-time-semantics](../../decisions/DEC-time-semantics.md) | Typed timestamps, server UTC time | Timestamp fields and display |
| [DEC-authoritative-single-source](../../decisions/DEC-authoritative-single-source.md) | Authoritative state is single source of truth | Storage, caching, client state |
| [DEC-verifier-selection](../../decisions/DEC-verifier-selection.md) | Buyer selects verifiers; first responder claims | Verifier discovery, offers, claim |
| [DEC-deferred-buyer-identity](../../decisions/DEC-deferred-buyer-identity.md) | Guest drafting; identity at request step | Request drafting/commit, identity |
| [DEC-dev-toolchain](../../decisions/DEC-dev-toolchain.md) | Node 22 + Fastify API, Vite/React PWAs, Vitest | Tooling, dependencies, tests, schema |
| [DEC-mvp-session-auth](../../decisions/DEC-mvp-session-auth.md) | Opaque bearer sessions; buyers at commit, verifiers via setup codes | Sessions, setup codes, authenticated endpoints, token storage |
