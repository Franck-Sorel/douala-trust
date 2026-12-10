# TASK-ci-pipeline — Implementation Log

- **Task:** [TASK-ci-pipeline](../tasks.md)
- **Started:** 2026-12-10

---

## Understanding

_Populated once by the skill before it enters the "Execution" section. Captures the synthesized scope derived from the authoritative sources and links to every referenced artifact. Not modified afterwards._

### Synthesized scope

Add a GitHub Actions workflow (`.github/workflows/ci.yml`) that, on pushes to `main` and on
pull requests, runs for each component independently (matrix: api, buyer-app, verifier-app):
`npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, on Node 22 taken
from each component's `.nvmrc` (DEC-dev-toolchain required check 2). Provide a Postgres
service matching the local environment so API integration tests and migrations (next tasks)
run in CI. The existing `ai-write-code.yml` comments refer to a `ci.yml` migrations job; this
workflow is that file.

### Linked requirements

- None (infrastructure/enablement task).

### Relevant design artifacts

- [architecture.md](../../2-design/architecture.md) — three components; Postgres

### Applicable decisions

- [DEC-dev-toolchain](../../decisions/DEC-dev-toolchain.md) — Node 22, npm with per-component lockfiles, required scripts, CI on Node 22
- [DEC-mvp-stack](../../decisions/DEC-mvp-stack.md) — every component builds and type-checks cleanly

### Downstream tasks that depend on this

- TASK-phase-1-manual-testing — documents CI alongside local commands
- All later tasks — CI gate on every PR

---

## Execution log

### 2026-12-10 — [WRITE] .github/workflows/ci.yml

Matrix job per component with working-directory 3-code/<component>; setup-node reads .nvmrc with npm cache keyed on the component lockfile; Postgres 16 service (douala/douala_dev, db douala_trust_test) and DATABASE_URL/TEST_DATABASE_URL env; steps install → typecheck → lint → test → build; read-only permissions; per-ref concurrency.

### 2026-12-10 — [TEST] Local equivalent

YAML parses. Each step's command already passed locally in all three components (see the scaffold task logs). The workflow itself first runs on GitHub when the changes are pushed (no auto-commit/push per skill rules).

### 2026-12-10 — [NOTE] Existing ai-write-code.yml conflicts with DEC-dev-toolchain

`.github/workflows/ai-write-code.yml` (pre-existing, outside this task) sets up **pnpm** and **Node 26** for its agent, while DEC-dev-toolchain fixes **npm** and **Node 22**. Not changed here; surfaced to the user.

### 2026-12-10 — [CONCLUSION] Done

CI workflow added for all three components. No linked requirements (no verification rows). Decisions applied: DEC-dev-toolchain, DEC-mvp-stack. No design gaps or new decisions. Pre-existing issue: ai-write-code.yml toolchain mismatch (pnpm/Node 26 vs npm/Node 22).
