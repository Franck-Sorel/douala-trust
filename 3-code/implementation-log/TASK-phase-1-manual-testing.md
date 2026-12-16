# TASK-phase-1-manual-testing — Implementation Log

- **Task:** [TASK-phase-1-manual-testing](../tasks.md)
- **Started:** 2026-12-16

---

## Understanding

_Populated once by the skill before it enters the "Execution" section. Captures the synthesized scope derived from the authoritative sources and links to every referenced artifact. Not modified afterwards._

### Synthesized scope

Manual-testing readiness for Phase 1 ("all three components start locally against Postgres +
object storage; API /health, versioned migrations, CI"):

- A runbook (`4-deploy/runbooks/phase-1-local-startup.md`, from the template) that starts the
  backing services (Postgres + SeaweedFS + bucket init), applies migrations, runs the API, the
  buyer app and the verifier app, and smoke-tests each: API `/health`, each app's API health
  indicator (CORS from the app origins), migrations up/down, the CI-equivalent checks, and
  teardown/rollback. Includes the buyer guest-draft scenario delivered early by
  TASK-buyer-app-request-draft.
- Manual rows in the global `3-code/verification.md` for the scenarios that verify requirement
  criteria (AC-req-structured via the guest draft form).
- Runbooks Index row in `4-deploy/CLAUDE.deploy.md`; component READMEs point to the runbook and
  their local-service instructions are corrected (the stack now needs the bucket-init job).
- Procedures are cross-checked by executing them locally.

### Linked requirements

- None on the task. The guest-draft scenario adds manual verification of [REQ-F-requirements-first-class](../../1-spec/requirements/REQ-F-requirements-first-class.md) / AC-req-structured (client-side).

### Relevant design artifacts

- [architecture.md](../../2-design/architecture.md) — components and local topology
- [api.md](../../2-design/api.md) — `/health`, error envelope

### Applicable decisions

- [DEC-dev-toolchain](../../decisions/DEC-dev-toolchain.md) — Node 22 via nvm, npm scripts (`dev`, `build`, `typecheck`, `lint`, `test`, `migrate:*`)
- [DEC-evidence-access-control](../../decisions/DEC-evidence-access-control.md) — the runbook checks the evidence bucket stays private
- [DEC-deferred-buyer-identity](../../decisions/DEC-deferred-buyer-identity.md) — guest draft needs no account, stays on the device
- [DEC-mvp-session-auth](../../decisions/DEC-mvp-session-auth.md), [DEC-mvp-stack](../../decisions/DEC-mvp-stack.md) — reviewed, no runbook impact in Phase 1

### Downstream tasks that depend on this

- TASK-phase-2-manual-testing (via TASK-deploy-staging) — extends this runbook pattern with request → offer → claim scenarios

---

## Execution log

### 2026-12-16 — [WRITE] 3-code/tasks.md

Status Todo → In Progress. No constraint tensions.

### 2026-12-16 — [TEST] Procedure cross-checked locally

Backing services healthy, `migrate:up` → "No migrations to run.". First attempt to start API/apps on the default ports hit EADDRINUSE: an API (started 14:38 today) and both Vite servers (running since 2026-12-10) were already up, not started by this run — left untouched. Fresh start verified on alternate ports (API 3100 with matching `CORS_ORIGINS`, apps 5183/5184 with `VITE_API_BASE_URL`): `/health` ok with UTC time, CORS allowed for both app origins, both apps served and pointed at the API, 404 envelope correct; the servers started for the check were stopped. Bucket privacy (S8) verified in TASK-local-dev-environment with the same commands.

### 2026-12-16 — [NOTE] Scenario S7 aligned with the real UI

Read DraftForm/RequirementEditor/validation to state the actual labels, preselected defaults (one empty check, Photo, medium) and messages, so the manual check is unambiguous. Browser-level checks (S4–S7 indicator text and form behaviour) are manual by design.

### 2026-12-16 — [WRITE] 4-deploy/runbooks/phase-1-local-startup.md, 4-deploy/CLAUDE.deploy.md

Runbook from the template: S1 services, S2 migrations, S3 API, S4/S5 apps, S6 lost connection, S7 guest draft, S8 private bucket, S9 CI-equivalent checks; rollback (`down`, `down -v`, `migrate:down`); troubleshooting (docker group, busy ports with the alternate-port recipe, CORS/base URL, missing test DB, curl sigv4, MinIO). Runbooks Index row added.

### 2026-12-16 — [WRITE] 3-code/verification.md, 3-code/{api,buyer-app,verifier-app}/README.md

Manual row: REQ-F-requirements-first-class / AC-req-structured → S7. READMEs link to the runbook; the API README's outdated `docker compose … up -d` (no bucket init) replaced by a pointer to Steps 1–3. Lint (Prettier) green in all three components.

### 2026-12-16 — [WRITE] 3-code/tasks.md, CLAUDE.md

Task → Done; Phase 1 complete; Current State 11/45, now Phase 2.

### 2026-12-16 — [CONCLUSION] Done

Phase 1 manual-testing readiness delivered. Files: 4-deploy/runbooks/phase-1-local-startup.md, 4-deploy/CLAUDE.deploy.md, 3-code/verification.md, three component READMEs, tasks.md, CLAUDE.md. No design gaps, no new decisions, no status propagation (no linked requirement; REQ-F-requirements-first-class still has Todo tasks). Observation for the user: dev servers from earlier sessions are still running on ports 3000/5173/5174.
