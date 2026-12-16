# TASK-local-dev-environment — Implementation Log

- **Task:** [TASK-local-dev-environment](../tasks.md)
- **Started:** 2026-12-10

---

## Understanding

_Populated once by the skill before it enters the "Execution" section. Captures the synthesized scope derived from the authoritative sources and links to every referenced artifact. Not modified afterwards._

### Synthesized scope

Provide a one-command local backing-services environment for development and API integration
tests: PostgreSQL (authoritative state) and an S3-compatible private object store (MinIO,
standing in for Cloudflare R2/S3) with a private evidence bucket created at startup. Lives in
`4-deploy/infrastructure/local/` (infrastructure-as-code, not component code). Local-only
credentials in an `.env.example`; no real secrets. Includes a separate test database for
integration tests.

### Linked requirements

- None (infrastructure/enablement task).

### Relevant design artifacts

- [architecture.md](../../2-design/architecture.md) — Hosting: Postgres + private object storage
- [evidence-security.md](../../2-design/evidence-security.md) — private storage, no public links

### Applicable decisions

- [DEC-evidence-storage-separated](../../decisions/DEC-evidence-storage-separated.md) — binaries in object storage, not the DB
- [DEC-evidence-access-control](../../decisions/DEC-evidence-access-control.md) — bucket must be private (no anonymous policy)
- [DEC-authoritative-single-source](../../decisions/DEC-authoritative-single-source.md) — Postgres is authoritative
- [DEC-dev-toolchain](../../decisions/DEC-dev-toolchain.md) — API integration tests run against this local Postgres

### Downstream tasks that depend on this

- TASK-api-db-migrations — needs a reachable Postgres (dev + test DBs)
- TASK-api-evidence-upload (Phase 3) — needs S3-compatible storage with a private bucket

---

## Execution log

### 2026-12-10 — [Q&A] Environment setup

Asked: install Node 22 via nvm? → "Yes, install it". Toolchain? → "Proposed stack (Recommended)". Docker daemon unreachable → "I'll start it now".

### 2026-12-10 — [WRITE] decisions/DEC-dev-toolchain.md (+ .history.md, indexes)

Recorded the toolchain convention established by this first scaffold work; indexed in api/buyer-app/verifier-app CLAUDE.md, 4-deploy/CLAUDE.deploy.md, decisions/README.md.

### 2026-12-10 — [NOTE] Node installed

nvm v0.40.3 + Node v22.24.0 installed in the user's home (user-approved).

### 2026-12-10 — [WRITE] 4-deploy/infrastructure/local/

docker-compose.yml (postgres:16, minio, one-shot minio-init), minio-init.sh (idempotent private bucket), postgres-init/01-test-database.sql (douala_trust_test), .env.example.

### 2026-12-10 — [WRITE] .gitignore

Enabled node_modules/ and dist/; added coverage/ and dev-dist/.

### 2026-12-16 — [NOTE] Docker access granted

User added `favvie` to the `docker` group; the current session reaches the daemon via `sg docker`.

### 2026-12-16 — [DEVIATION] MinIO replaced by SeaweedFS

`minio/minio` and `minio/mc` can no longer be pulled (Docker Hub: repository denied; quay.io: unauthorized) — MinIO stopped publishing community images. Replaced with SeaweedFS (`chrislusf/seaweedfs`, pinned by digest), single-node `weed server -s3`. No decision names MinIO; DEC-evidence-storage-separated and DEC-evidence-access-control only require S3-compatible private storage. Privacy: the S3 config declares only a signed dev identity (no `anonymous` identity), so unsigned access is denied. Env vars renamed `MINIO_*` → `S3_ACCESS_KEY`/`S3_SECRET_KEY`/`S3_PORT` (host port 9000 kept). Files: docker-compose.yml, seaweedfs-start.sh, seaweedfs-init.sh (replaces minio-init.sh), .env.example.

### 2026-12-16 — [TEST] Local stack verified

`docker compose up -d --wait postgres seaweedfs` → both healthy; `seaweedfs-init` created `douala-evidence`, second run reported "already exists" (idempotent). Postgres: `douala_trust` and `douala_trust_test` present. S3 via AWS CLI (endpoint localhost:9000): signed upload/list/delete succeed; unsigned list/get/put → 403 AccessDenied; wrong secret → SignatureDoesNotMatch. (curl `--aws-sigv4` signatures are rejected by SeaweedFS — use a real S3 SDK/CLI.) No automated tests: infrastructure-only task, no linked requirements.

### 2026-12-16 — [WRITE] 4-deploy/infrastructure/README.md

Added "Local backing services" usage section.

### 2026-12-16 — [DONE] Task completed

Status → Done; Current State task progress 7/45.
