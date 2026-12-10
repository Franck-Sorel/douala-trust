# TASK-buyer-app-request-draft — Implementation Log

- **Task:** [TASK-buyer-app-request-draft](../tasks.md)
- **Started:** 2026-12-10

---

## Understanding

_Populated once by the skill before it enters the "Execution" section. Captures the synthesized scope derived from the authoritative sources and links to every referenced artifact. Not modified afterwards._

### Synthesized scope

Build the buyer's **guest draft** screen: with no account, the buyer describes a product
located in Douala (description, optional identifiers such as serial/IMEI) and a list of
structured inspection requirements, each with description, expected result, test method,
required evidence (photo / video / written observation) and priority — exactly the
`product` + `requirements` shape of `POST /requests` in api.md, so
TASK-buyer-app-commit-request can send it unchanged. The draft lives only on the device
(`localStorage`), survives reloads, is never sent to the API by this task, and can be
discarded. The form validates that every requirement carries all four structured fields
(AC-req-structured) and guides the buyer toward 5–10 concrete requirements
(US-request-verification, Draft). Wording describes observations and checks, never
guarantees or verdicts. No contact/identity field: identity is captured only at commit.
Divergence from the brief description: none beyond making priority/evidence values explicit.

### Linked requirements

- [REQ-F-requirements-first-class](../../1-spec/requirements/REQ-F-requirements-first-class.md) — AC-req-structured: the client captures and enforces description, expected_result, test_method, required_evidence per requirement (server-side storage verified in TASK-api-create-request). AC-req-frozen / AC-req-versioned are API/Epic 2 concerns, not this task.

### Relevant design artifacts

- [api.md](../../2-design/api.md) — `POST /requests` body shape; "Draft vs commit (identity boundary)"
- [data-model.md](../../2-design/data-model.md) — REQUIREMENT fields; EVIDENCE.type values
- [architecture.md](../../2-design/architecture.md) — Buyer App responsibilities

### Applicable decisions

- [DEC-deferred-buyer-identity](../../decisions/DEC-deferred-buyer-identity.md) — guest drafting, draft held client-side, never listed as a request, no account needed
- [DEC-requirements-first-class](../../decisions/DEC-requirements-first-class.md) — requirements as structured fields, not free chat
- [DEC-evidence-over-verdicts](../../decisions/DEC-evidence-over-verdicts.md), [DEC-verification-not-certification](../../decisions/DEC-verification-not-certification.md) — copy asks for observable checks, no guarantee language
- [DEC-authoritative-single-source](../../decisions/DEC-authoritative-single-source.md) — the local draft is not authoritative state; it becomes a request only through the API
- [DEC-dev-toolchain](../../decisions/DEC-dev-toolchain.md) — React, Vitest + Testing Library

### Downstream tasks that depend on this

- TASK-buyer-app-commit-request — sends this draft (as-is) to `POST /requests` with the contact, then clears it

---

## Execution log

### 2026-12-10 — [DESIGN-GAP] Minor: requirement field values unspecified

api.md showed `priority: "high"` and `required_evidence: ["photo"]` only as examples, with no allowed values. Minor divergence (type made more specific) → updated 2-design/api.md: required_evidence ⊆ {photo, video, observation} (matches data-model EVIDENCE.type), non-empty; priority ∈ {high, medium, low}; description/expected_result/test_method non-empty; ≥ 1 requirement. Completeness assessment line is in passed form → no staleness flip.

### 2026-12-10 — [NOTE] Started ahead of Phase 1 completion

User asked to continue on the front end while the remaining Phase 1 tasks wait on Docker access; this task's only dependency (TASK-buyer-app-scaffold) is Done.

### 2026-12-10 — [WRITE] Draft domain (3-code/buyer-app/src/draft/)

model.ts (draft types, Douala location, evidence/priority values, toRequestPayload → POST /requests product + requirements), validation.ts (four structured fields required per requirement, product description, ≥1 requirement, 5–10 guidance hint), storage.ts (device-only localStorage under `douala-trust.buyer.draft.v1`, defensive parsing, survives unavailable storage), reducer.ts (add/edit/reorder/remove checks, identifiers, evidence toggles, reset), useDraft.ts (reducer + autosave + discard).

### 2026-12-10 — [WRITE] Draft UI

src/components/draft/DraftForm.tsx (product card, read-only Douala, optional identifiers, checks list, "Check my draft" validation summary, two-tap discard), RequirementEditor.tsx (per-check fields, test-method suggestions, evidence chips, priority, move/remove), FieldError.tsx; src/App.tsx renders the form with injectable draft storage; src/styles.css mobile-first form styles (2.75rem touch targets).

### 2026-12-10 — [PROBLEM] Error text inside <label> polluted accessible names

### 2026-12-10 — [FIX] Labels hold only the label text; errors linked via aria-describedby

### 2026-12-10 — [PROBLEM] Existing App test rejected any "guarantee" wording

test/App.test.tsx asserted no /guarantee|certif/ anywhere, but the form deliberately says the verifier "don’t guarantee the product" (DEC-verification-not-certification).

### 2026-12-10 — [FIX] Tightened the App assertion

Now rejects /certif|we guarantee|guaranteed/ — claims, not disclaimers. Same assertion added in DraftForm tests.

### 2026-12-10 — [TEST] Green run

typecheck clean (after typing fixes); lint clean (non-null assertion removed from a test); vitest 33/33 (27 new: model/validation/payload/reducer, storage round-trip/corruption/unavailable, form: no identity field, Douala, missing-field errors, complete draft, add/reorder/remove, persistence across visits, two-tap discard, 5–10 hint, wording); build OK.

### 2026-12-10 — [WRITE] 3-code/buyer-app/verification.md

5 rows for REQ-F-requirements-first-class/AC-req-structured (3 unit, 2 integration).

### 2026-12-10 — [CONCLUSION] Done

Guest draft screen delivered: structured requirements captured and enforced client-side, saved on the device only, no identity, payload ready for TASK-buyer-app-commit-request. AC-req-structured covered client-side (server-side storage still to be verified in TASK-api-create-request); AC-req-frozen / AC-req-versioned out of scope. REQ-F-requirements-first-class stays Approved (other linked tasks not Done). Design: api.md field values clarified (minor gap). Decisions applied: DEC-deferred-buyer-identity, DEC-requirements-first-class, DEC-evidence-over-verdicts, DEC-verification-not-certification, DEC-authoritative-single-source, DEC-dev-toolchain. No new decisions, no tensions.
