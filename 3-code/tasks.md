# Tasks

## Status Legend

| Symbol | Status |
|--------|--------|
| `Todo` | Not started |
| `In Progress` | Currently being worked on |
| `Blocked` | Waiting on a dependency or decision (reason **must** be noted in the Notes column) |
| `Done` | Completed |
| `Decomposed` | Split into subtasks (subtask IDs **must** be noted in the Notes column) |
| `Cancelled` | No longer needed (reason **must** be noted in the Notes column) |

## Priority Legend

| Priority | Meaning |
|----------|---------|
| `P0` | Infrastructure / cross-cutting — required before feature work |
| `P1` | Implements a Must-have goal |
| `P2` | Implements a Should-have goal |
| `P3` | Implements a Could-have goal |

---

## Task Table

<!-- Req column: links to requirements this task implements (comma-separated), or "-" if none. -->

### Setup & Infrastructure

| ID | Task | Priority | Status | Req | Dependencies | Updated | Notes |
|----|------|----------|--------|-----|--------------|---------|-------|
| TASK-local-dev-environment | Provide Docker Compose for local Postgres and S3-compatible storage (MinIO) | P0 | In Progress | - | - | 2026-12-10 | Lives in 4-deploy/infrastructure/local |
| TASK-ci-pipeline | Add CI running lint, type-check and tests for each component | P0 | Done | - | TASK-api-scaffold, TASK-buyer-app-scaffold, TASK-verifier-app-scaffold | 2026-12-10 |  |

### API

| ID | Task | Priority | Status | Req | Dependencies | Updated | Notes |
|----|------|----------|--------|-----|--------------|---------|-------|
| TASK-api-scaffold | Scaffold the Node + TypeScript API with config, /health and lint/type-check/test tooling | P0 | Done | - | - | 2026-12-10 | Record framework, migration tool and test runner in api/CLAUDE.md (DEC-mvp-stack) |
| TASK-api-db-migrations | Set up migrations and the initial Epic 1 schema | P0 | Todo | [REQ-F-requirements-first-class](../1-spec/requirements/REQ-F-requirements-first-class.md) | TASK-api-scaffold, TASK-local-dev-environment | 2026-12-10 | users, verifiers, verification_requests, requirements, offers, history_events |
| TASK-api-error-model | Implement the machine-readable error envelope and codes | P0 | Done | - | TASK-api-scaffold | 2026-12-10 |  |
| TASK-api-transition-framework | Implement validated, atomic, versioned state transitions with HISTORY_EVENT | P0 | Todo | - | TASK-api-db-migrations, TASK-api-error-model | 2026-12-10 | DEC-state-transition-validation |
| TASK-api-idempotency | Implement Idempotency-Key storage and replay middleware | P0 | Todo | - | TASK-api-db-migrations, TASK-api-error-model | 2026-12-10 | DEC-idempotency |
| TASK-api-mvp-identity | Implement minimal buyer/verifier identity and session | P1 | Todo | [REQ-F-create-verification-request](../1-spec/requirements/REQ-F-create-verification-request.md) | TASK-api-db-migrations | 2026-12-10 | Designed per DEC-mvp-session-auth (sessions, setup codes, POST /sessions, GET /me, operator script) |
| TASK-api-create-request | Implement POST /requests | P1 | Todo | [REQ-F-create-verification-request](../1-spec/requirements/REQ-F-create-verification-request.md), [REQ-F-requirements-first-class](../1-spec/requirements/REQ-F-requirements-first-class.md) | TASK-api-mvp-identity, TASK-api-transition-framework, TASK-api-idempotency | 2026-12-10 |  |
| TASK-api-list-requests | Implement GET /requests scoped to the buyer | P1 | Todo | [REQ-F-create-verification-request](../1-spec/requirements/REQ-F-create-verification-request.md) | TASK-api-create-request | 2026-12-10 |  |
| TASK-api-list-verifiers | Implement GET /verifiers?availability=AVAILABLE | P1 | Todo | [REQ-F-create-verification-request](../1-spec/requirements/REQ-F-create-verification-request.md) | TASK-api-db-migrations | 2026-12-10 |  |
| TASK-api-send-offers | Implement POST /requests/{id}/offers (max 3) | P1 | Todo | [REQ-F-create-verification-request](../1-spec/requirements/REQ-F-create-verification-request.md) | TASK-api-create-request, TASK-api-list-verifiers | 2026-12-10 |  |
| TASK-api-list-my-offers | Implement GET /offers?status=PENDING scoped to the verifier | P1 | Todo | [REQ-F-create-verification-request](../1-spec/requirements/REQ-F-create-verification-request.md) | TASK-api-send-offers, TASK-api-mvp-identity | 2026-12-10 | Verifier inbox per api.md (DEC-mvp-session-auth); added 2026-12-10 |
| TASK-api-claim-offer | Implement atomic first-claim-wins POST /offers/{id}/claim | P1 | Todo | [REQ-F-create-verification-request](../1-spec/requirements/REQ-F-create-verification-request.md) | TASK-api-send-offers | 2026-12-10 |  |
| TASK-api-offer-expiry | Implement 24h offer expiry with return to re-select | P1 | Todo | [REQ-F-create-verification-request](../1-spec/requirements/REQ-F-create-verification-request.md) | TASK-api-claim-offer | 2026-12-10 | Expiry mechanism unspecified in design (Minor finding) |
| TASK-api-start-inspection | Implement inspection start with requirement-set freeze | P1 | Todo | [REQ-F-requirements-first-class](../1-spec/requirements/REQ-F-requirements-first-class.md) | TASK-api-claim-offer | 2026-12-10 | Needs api.md inspection endpoints (design gap) |
| TASK-api-identity-check | Implement product identity recording with mismatch blocking | P1 | Todo | [REQ-F-product-identity](../1-spec/requirements/REQ-F-product-identity.md) | TASK-api-start-inspection | 2026-12-10 | Needs api.md design |
| TASK-api-evidence-upload | Implement signed evidence upload with hash and provenance | P1 | Todo | [REQ-F-capture-evidence](../1-spec/requirements/REQ-F-capture-evidence.md) | TASK-api-identity-check | 2026-12-10 | Needs api.md design |
| TASK-api-submit-results | Implement per-requirement result submission and report lock | P1 | Todo | [REQ-F-inspection-results](../1-spec/requirements/REQ-F-inspection-results.md) | TASK-api-evidence-upload | 2026-12-10 | Needs api.md design |
| TASK-api-evidence-package | Implement buyer-scoped evidence package read | P1 | Todo | [REQ-F-review-evidence](../1-spec/requirements/REQ-F-review-evidence.md) | TASK-api-submit-results | 2026-12-10 | Needs api.md design |
| TASK-api-signed-evidence-urls | Implement short-lived signed evidence download URLs with access checks | P1 | Todo | [REQ-SEC-evidence-access](../1-spec/requirements/REQ-SEC-evidence-access.md) | TASK-api-evidence-package | 2026-12-10 | REQ Draft at planning time |
| TASK-api-record-decision | Implement buyer decision recording | P1 | Todo | [REQ-F-review-evidence](../1-spec/requirements/REQ-F-review-evidence.md) | TASK-api-evidence-package | 2026-12-10 | Needs api.md design |
| TASK-api-evidence-access-audit | Implement audit log for evidence access | P1 | Todo | [REQ-SEC-evidence-access](../1-spec/requirements/REQ-SEC-evidence-access.md) | TASK-api-signed-evidence-urls | 2026-12-10 | REQ Draft at planning time |

### Buyer App

| ID | Task | Priority | Status | Req | Dependencies | Updated | Notes |
|----|------|----------|--------|-----|--------------|---------|-------|
| TASK-buyer-app-scaffold | Scaffold the buyer TypeScript PWA shell with API client and health indicator | P0 | Done | - | TASK-api-scaffold | 2026-12-10 |  |
| TASK-buyer-app-request-draft | Build the guest draft form for product and structured requirements | P1 | Todo | [REQ-F-requirements-first-class](../1-spec/requirements/REQ-F-requirements-first-class.md) | TASK-buyer-app-scaffold | 2026-12-10 |  |
| TASK-buyer-app-commit-request | Build request commit with contact identity | P1 | Todo | [REQ-F-create-verification-request](../1-spec/requirements/REQ-F-create-verification-request.md) | TASK-buyer-app-request-draft, TASK-api-create-request | 2026-12-10 |  |
| TASK-buyer-app-request-list | Build the My requests screen | P1 | Todo | [REQ-F-create-verification-request](../1-spec/requirements/REQ-F-create-verification-request.md) | TASK-api-list-requests | 2026-12-10 |  |
| TASK-buyer-app-shortlist-verifiers | Build verifier shortlist and send offers | P1 | Todo | [REQ-F-create-verification-request](../1-spec/requirements/REQ-F-create-verification-request.md) | TASK-api-send-offers | 2026-12-10 |  |
| TASK-buyer-app-evidence-review | Build the evidence package view | P1 | Todo | [REQ-F-review-evidence](../1-spec/requirements/REQ-F-review-evidence.md) | TASK-api-signed-evidence-urls | 2026-12-10 |  |
| TASK-buyer-app-record-decision | Build the decision screen | P1 | Todo | [REQ-F-review-evidence](../1-spec/requirements/REQ-F-review-evidence.md) | TASK-api-record-decision | 2026-12-10 |  |
| TASK-buyer-app-pilot-feedback | Capture willingness to use/pay after decision | P1 | Todo | - | TASK-buyer-app-record-decision | 2026-12-10 | GOAL SC4; goal Draft at planning time |

### Verifier App

| ID | Task | Priority | Status | Req | Dependencies | Updated | Notes |
|----|------|----------|--------|-----|--------------|---------|-------|
| TASK-verifier-app-scaffold | Scaffold the verifier mobile-first TypeScript PWA shell with API client and health indicator | P0 | Done | - | TASK-api-scaffold | 2026-12-10 |  |
| TASK-verifier-app-offers-claim | Build offer inbox and claim with lost-race handling | P1 | Todo | [REQ-F-create-verification-request](../1-spec/requirements/REQ-F-create-verification-request.md) | TASK-api-claim-offer, TASK-api-list-my-offers | 2026-12-10 |  |
| TASK-verifier-app-identity-step | Build the identity confirmation step | P1 | Todo | [REQ-F-product-identity](../1-spec/requirements/REQ-F-product-identity.md) | TASK-api-identity-check | 2026-12-10 |  |
| TASK-verifier-app-guided-inspection | Build the one-requirement-at-a-time guided checklist | P2 | Todo | [REQ-USA-mobile-verifier](../1-spec/requirements/REQ-USA-mobile-verifier.md) | TASK-verifier-app-identity-step | 2026-12-10 | REQ Draft at planning time |
| TASK-verifier-app-evidence-capture | Build camera capture and upload | P1 | Todo | [REQ-F-capture-evidence](../1-spec/requirements/REQ-F-capture-evidence.md) | TASK-api-evidence-upload | 2026-12-10 |  |
| TASK-verifier-app-submit-results | Build result entry with observation | P1 | Todo | [REQ-F-inspection-results](../1-spec/requirements/REQ-F-inspection-results.md) | TASK-api-submit-results | 2026-12-10 |  |
| TASK-verifier-app-media-compression | Compress media client-side before upload | P2 | Todo | [REQ-USA-mobile-verifier](../1-spec/requirements/REQ-USA-mobile-verifier.md) | TASK-verifier-app-evidence-capture | 2026-12-10 | REQ Draft at planning time |
| TASK-verifier-app-refuse-task | Allow verifier to refuse an unsafe or unanswerable task | P2 | Todo | [REQ-USA-mobile-verifier](../1-spec/requirements/REQ-USA-mobile-verifier.md) | TASK-verifier-app-guided-inspection | 2026-12-10 | REQ Draft at planning time |

### Deploy & Operations

| ID | Task | Priority | Status | Req | Dependencies | Updated | Notes |
|----|------|----------|--------|-----|--------------|---------|-------|
| TASK-phase-1-manual-testing | Create runbook and READMEs for local startup of api, buyer-app, verifier-app | P0 | Todo | - | TASK-ci-pipeline | 2026-12-10 |  |
| TASK-deploy-staging | Deploy a staging environment and record the hosting decision | P1 | Todo | - | TASK-api-claim-offer | 2026-12-10 | Hosting choice not yet recorded as DEC |
| TASK-phase-2-manual-testing | Add runbook scenarios for request → offer → claim (api, buyer-app, verifier-app) | P1 | Todo | - | TASK-deploy-staging | 2026-12-10 |  |
| TASK-phase-3-manual-testing | Add inspection runbook scenarios (api, buyer-app, verifier-app) | P1 | Todo | - | TASK-verifier-app-submit-results | 2026-12-10 |  |
| TASK-phase-4-manual-testing | Add the end-to-end transaction runbook (api, buyer-app, verifier-app) | P1 | Todo | - | TASK-buyer-app-record-decision | 2026-12-10 |  |
| TASK-phase-5-manual-testing | Add the pilot runbook for 3 transactions (api, buyer-app, verifier-app) | P1 | Todo | - | TASK-buyer-app-pilot-feedback | 2026-12-10 |  |

---

## Execution Plan

Defines the order in which tasks should be executed. Tasks are grouped into phases; complete all tasks in a phase before moving to the next. Within a phase, execute tasks in the listed order. Each phase ends with a deployable or testable system.

<!-- Update this section whenever tasks are created, reordered, or cancelled. -->

### Phase 1: Scaffolding & Running Skeleton

**Capabilities delivered:**
- All three components start locally against Postgres + object storage
- API /health, versioned schema migrations, CI lint/type-check/test
- Error envelope, transition framework, idempotency ready for features

**Tasks:**
1. TASK-local-dev-environment
2. TASK-api-scaffold
3. TASK-api-db-migrations
4. TASK-api-error-model
5. TASK-api-transition-framework
6. TASK-api-idempotency
7. TASK-buyer-app-scaffold
8. TASK-verifier-app-scaffold
9. TASK-ci-pipeline
10. TASK-phase-1-manual-testing

### Phase 2: Request & Verifier Assignment (Epic 1)

**Capabilities delivered:**
- GOAL-mvp-trust-transaction SC1: buyer creates a request with concrete requirements
- Shortlist up to 3 verifiers; first claim wins; staging deployment

**Tasks:**
1. TASK-api-mvp-identity
2. TASK-api-create-request
3. TASK-api-list-requests
4. TASK-api-list-verifiers
5. TASK-api-send-offers
6. TASK-api-list-my-offers
7. TASK-api-claim-offer
8. TASK-api-offer-expiry
9. TASK-buyer-app-request-draft
10. TASK-buyer-app-commit-request
11. TASK-buyer-app-request-list
12. TASK-buyer-app-shortlist-verifiers
13. TASK-verifier-app-offers-claim
14. TASK-deploy-staging
15. TASK-phase-2-manual-testing

### Phase 3: Inspection & Evidence Capture (Epic 2)

**Capabilities delivered:**
- GOAL-mvp-trust-transaction SC2: identity, evidence per requirement, explicit outcomes

**Tasks:**
1. TASK-api-start-inspection
2. TASK-api-identity-check
3. TASK-api-evidence-upload
4. TASK-api-submit-results
5. TASK-verifier-app-identity-step
6. TASK-verifier-app-guided-inspection
7. TASK-verifier-app-evidence-capture
8. TASK-verifier-app-submit-results
9. TASK-phase-3-manual-testing

### Phase 4: Evidence Review & Buyer Decision

**Capabilities delivered:**
- GOAL-mvp-trust-transaction SC3: buyer reviews scoped package and records a decision

**Tasks:**
1. TASK-api-evidence-package
2. TASK-api-signed-evidence-urls
3. TASK-api-record-decision
4. TASK-buyer-app-evidence-review
5. TASK-buyer-app-record-decision
6. TASK-phase-4-manual-testing

### Phase 5: Pilot Hardening

**Capabilities delivered:**
- Evidence access audit, compressed uploads, task refusal
- GOAL-mvp-trust-transaction SC4 (partial): pilot feedback capture

**Tasks:**
1. TASK-api-evidence-access-audit
2. TASK-verifier-app-media-compression
3. TASK-verifier-app-refuse-task
4. TASK-buyer-app-pilot-feedback
5. TASK-phase-5-manual-testing
