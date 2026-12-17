# Buyer App

**Responsibility**: Buyer PWA: draft and commit a verification request with structured requirements, shortlist verifiers, track requests, review the evidence package, record a decision

**Technology**: TypeScript (strict) mobile-first PWA — React 19, Vite + vite-plugin-pwa, Vitest + Testing Library (jsdom), ESLint + Prettier — per [DEC-dev-toolchain](../../decisions/DEC-dev-toolchain.md)

## Interfaces

- HTTP/JSON (REST) with api: all reads/writes; no direct DB or object-storage access except via API-issued signed URLs

## Requirements Addressed

| File | Type | Priority | Summary |
|------|------|----------|---------|
| [REQ-F-create-verification-request](../../1-spec/requirements/REQ-F-create-verification-request.md) | Functional | Must-have | Buyer creates a verification request |
| [REQ-F-requirements-first-class](../../1-spec/requirements/REQ-F-requirements-first-class.md) | Functional | Must-have | Requirements are structured, frozen, versioned |
| [REQ-F-review-evidence](../../1-spec/requirements/REQ-F-review-evidence.md) | Functional | Must-have | Buyer reviews package and records a separate decision |
| [REQ-SEC-evidence-access](../../1-spec/requirements/REQ-SEC-evidence-access.md) | Security | Must-have | Role-based, least-privilege, no public URLs |

## Relevant Decisions

| File | Title | Trigger |
|------|-------|---------|
| [DEC-mvp-scope](../../decisions/DEC-mvp-scope.md) | MVP is one verification transaction, not the platform | Scoping any feature |
| [DEC-mvp-stack](../../decisions/DEC-mvp-stack.md) | MVP backend and apps use Node + TypeScript | Choosing tooling; all source |
| [DEC-deferred-buyer-identity](../../decisions/DEC-deferred-buyer-identity.md) | Guest drafting; identity at request step | Request drafting/commit, identity |
| [DEC-verifier-selection](../../decisions/DEC-verifier-selection.md) | Buyer selects verifiers; first responder claims | Verifier discovery, offers, claim |
| [DEC-requirements-first-class](../../decisions/DEC-requirements-first-class.md) | Requirements structured and frozen | Requirement storage and editing |
| [DEC-evidence-over-verdicts](../../decisions/DEC-evidence-over-verdicts.md) | Report observations, not verdicts | Result payloads and wording |
| [DEC-verification-not-certification](../../decisions/DEC-verification-not-certification.md) | Verified ≠ certified; integrity ≠ truth | User-facing copy, hash usage |
| [DEC-outcome-semantics](../../decisions/DEC-outcome-semantics.md) | PASS/FAIL/INCONCLUSIVE/NOT_TESTED distinct | Result enum and report display |
| [DEC-inspection-state-separation](../../decisions/DEC-inspection-state-separation.md) | Independent state machines | State fields and transitions |
| [DEC-evidence-access-control](../../decisions/DEC-evidence-access-control.md) | Role-based, least-privilege access | Authorization, signed URLs, evidence display |
| [DEC-buyer-verifier-communication](../../decisions/DEC-buyer-verifier-communication.md) | Direct buyer–verifier communication | Messaging features |
| [DEC-idempotency](../../decisions/DEC-idempotency.md) | Critical writes idempotent with validation | Create/offer/claim/submit writes |
| [DEC-authoritative-single-source](../../decisions/DEC-authoritative-single-source.md) | Authoritative state is single source of truth | Storage, caching, client state |
| [DEC-time-semantics](../../decisions/DEC-time-semantics.md) | Typed timestamps, server UTC time | Timestamp fields and display |
| [DEC-dev-toolchain](../../decisions/DEC-dev-toolchain.md) | Node 22 + Fastify API, Vite/React PWAs, Vitest | Tooling, dependencies, tests, schema |
| [DEC-mvp-session-auth](../../decisions/DEC-mvp-session-auth.md) | Opaque bearer sessions; buyers at commit, verifiers via setup codes | Sessions, setup codes, authenticated endpoints, token storage |
