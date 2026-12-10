# Verifier App

**Responsibility**: Verifier mobile-first PWA: receive and claim offers, guided inspection, product identity confirmation, evidence capture, per-requirement results

**Technology**: TypeScript (strict) mobile-first PWA — React 19, Vite + vite-plugin-pwa, Vitest + Testing Library (jsdom), ESLint + Prettier — per [DEC-dev-toolchain](../../decisions/DEC-dev-toolchain.md)

## Interfaces

- HTTP/JSON (REST) with api: offers, claim, inspection commands, evidence upload (via API-issued signed URLs), results

## Requirements Addressed

| File | Type | Priority | Summary |
|------|------|----------|---------|
| [REQ-F-product-identity](../../1-spec/requirements/REQ-F-product-identity.md) | Functional | Must-have | Identity established; mismatch blocks |
| [REQ-F-capture-evidence](../../1-spec/requirements/REQ-F-capture-evidence.md) | Functional | Must-have | Append-only, provenanced, integrity-checked evidence |
| [REQ-F-inspection-results](../../1-spec/requirements/REQ-F-inspection-results.md) | Functional | Must-have | Explicit PASS/FAIL/INCONCLUSIVE/NOT_TESTED outcomes |
| [REQ-SEC-evidence-access](../../1-spec/requirements/REQ-SEC-evidence-access.md) | Security | Must-have | Role-based, least-privilege, no public URLs |
| [REQ-USA-mobile-verifier](../../1-spec/requirements/REQ-USA-mobile-verifier.md) | Usability | Should-have | Guided, low-friction mobile verifier workflow |

## Relevant Decisions

| File | Title | Trigger |
|------|-------|---------|
| [DEC-mvp-scope](../../decisions/DEC-mvp-scope.md) | MVP is one verification transaction, not the platform | Scoping any feature |
| [DEC-mvp-stack](../../decisions/DEC-mvp-stack.md) | MVP backend and apps use Node + TypeScript | Choosing tooling; all source |
| [DEC-verifier-independent-evidence](../../decisions/DEC-verifier-independent-evidence.md) | Verifier is an independent evidence producer | Role/actor permissions |
| [DEC-verifier-selection](../../decisions/DEC-verifier-selection.md) | Buyer selects verifiers; first responder claims | Verifier discovery, offers, claim |
| [DEC-product-identity](../../decisions/DEC-product-identity.md) | Identity before inspection; mismatch blocks | Inspection start / identity step |
| [DEC-outcome-semantics](../../decisions/DEC-outcome-semantics.md) | PASS/FAIL/INCONCLUSIVE/NOT_TESTED distinct | Result enum and report display |
| [DEC-evidence-over-verdicts](../../decisions/DEC-evidence-over-verdicts.md) | Report observations, not verdicts | Result payloads and wording |
| [DEC-verification-not-certification](../../decisions/DEC-verification-not-certification.md) | Verified ≠ certified; integrity ≠ truth | User-facing copy, hash usage |
| [DEC-evidence-immutable-append-only](../../decisions/DEC-evidence-immutable-append-only.md) | Evidence history is immutable | Any update/delete of evidence or history |
| [DEC-evidence-access-control](../../decisions/DEC-evidence-access-control.md) | Role-based, least-privilege access | Authorization, signed URLs, evidence display |
| [DEC-idempotency](../../decisions/DEC-idempotency.md) | Critical writes idempotent with validation | Create/offer/claim/submit writes |
| [DEC-time-semantics](../../decisions/DEC-time-semantics.md) | Typed timestamps, server UTC time | Timestamp fields and display |
| [DEC-authoritative-single-source](../../decisions/DEC-authoritative-single-source.md) | Authoritative state is single source of truth | Storage, caching, client state |
| [DEC-buyer-verifier-communication](../../decisions/DEC-buyer-verifier-communication.md) | Direct buyer–verifier communication | Messaging features |
| [DEC-dev-toolchain](../../decisions/DEC-dev-toolchain.md) | Node 22 + Fastify API, Vite/React PWAs, Vitest | Tooling, dependencies, tests, schema |
| [DEC-mvp-session-auth](../../decisions/DEC-mvp-session-auth.md) | Opaque bearer sessions; buyers at commit, verifiers via setup codes | Sessions, setup codes, authenticated endpoints, token storage |
