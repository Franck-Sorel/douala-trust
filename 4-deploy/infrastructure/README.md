# Infrastructure

Infrastructure-as-code for the project (Terraform modules, SAM/CloudFormation templates, Dockerfiles, Kubernetes manifests, …), created during Code-phase tasks that touch deployment (see [`../CLAUDE.deploy.md`](../CLAUDE.deploy.md)).

Document resource dependencies here, or in comments within the IaC files, as resources are added.

## MVP hosting decision (from 2-design/architecture.md)

Managed cloud, chosen for the Yaoundé ↔ Douala audience (Cameroonian mobile data, Android):

- **API**: single backend on a managed PaaS (Render/Railway/Fly) or a small regional VPS.
- **Authoritative state**: managed **PostgreSQL** (single source of truth — DEC-authoritative-single-source); append-only history table for evidence/inspection events.
- **Evidence binaries**: private **object storage** (Cloudflare R2 / S3), referenced by the DB, served via short-lived signed URLs (DEC-evidence-storage-separated, DEC-evidence-access-control, ADR-092).
- **Apps**: mobile-first **PWA** (buyer + verifier) served via Cloudflare for reach toward Cameroonian networks; verifier workflow optimized for low data (media compressed before upload — ASM-cameroon-mobile-android).
- **No broker/stream infra in the MVP** (defer ADR-113 outbox / ADR-132 projections / ADR-116 dead-letter).

Out of MVP (deferred): payments automation (Mobile Money — ASM-mobile-money), dispute engine, custody/logistics network, AI.


## Local backing services (`local/`)

Docker Compose stack for development and API integration tests (TASK-local-dev-environment):

| Service | Host port | Purpose |
|---------|-----------|---------|
| `postgres` (16-alpine) | 5432 | Databases `douala_trust` (dev) and `douala_trust_test` (integration tests) |
| `seaweedfs` | 9000 (S3 API) | S3-compatible stand-in for R2/S3; private bucket `douala-evidence` |
| `seaweedfs-init` | — | One-shot, idempotent bucket creation |

```sh
cd 4-deploy/infrastructure/local
cp .env.example .env            # optional: override local-only credentials
docker compose up -d --wait postgres seaweedfs
docker compose up seaweedfs-init
```

S3 clients use endpoint `http://localhost:9000`, region `us-east-1`, path-style addressing, and the
`S3_ACCESS_KEY`/`S3_SECRET_KEY` from `.env`. Unsigned requests are denied (no anonymous identity).
`docker compose down -v` wipes both volumes. MinIO is not used: its community images are no longer published.
