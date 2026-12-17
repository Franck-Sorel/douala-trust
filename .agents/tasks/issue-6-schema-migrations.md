---
title: "Schema + migrations: USER, VERIFIER, VERIFICATION_REQUEST, OFFER, REQUIREMENT"
issue: 6
status: done
---

# Schema + migrations — DONE, do not implement

> **Runner agent: stop.** This spec is retired. The work it describes is already
> implemented and merged on `phase-1-scaffolding` (PR #15). Do not write code, regenerate
> migrations or open a PR from this file. Report "issue #6 already done" and exit.

## Why it is retired

The original spec targeted the issue #5 / PR #13 scaffold (pnpm workspace, Drizzle,
Node 26) under `DEC-mvp-tooling`. That decision is now **superseded by
[`DEC-dev-toolchain`](../../decisions/DEC-dev-toolchain.md)** (user decision, 2026-12-16):
Node 22, npm with one lockfile per component, `pg` with plain SQL, node-pg-migrate. The
Drizzle scaffold was removed when `main` was merged into `phase-1-scaffolding`. The
original spec text stays in git history.

## Where the work lives

Implemented as `TASK-api-db-migrations` (see `3-code/tasks.md` and
`3-code/implementation-log/TASK-api-db-migrations.md`):

| Issue #6 acceptance criterion | Implemented in |
|-------------------------------|----------------|
| `verifiers.availability_status` (AVAILABLE, BUSY, SNOOZED, BANNED) + `version` | `3-code/api/migrations/1797428207438_epic-1-initial-schema.sql` |
| `verification_requests` (buyer, product fields, optional expected identity, state, version) | same migration |
| `offers` (request, verifier, PENDING/CLAIMED/DECLINED/EXPIRED, version) | same migration, plus one-claim-per-request and one-pending-per-verifier rules |
| Versioned `requirements` + `requirement_set_version` on the request | same migration; requirements are append-only, keyed by `(id, version)` |
| Migrations committed, versioned, runnable from clean | `npm run migrate:up` / `migrate:down` in `3-code/api` |
| Version-aware model test with `Verifies:` marker and index row | `3-code/api/test/db/schema.test.ts`, rows in `3-code/api/verification.md` |

`HISTORY_EVENT` (out of scope in the original spec) was also added, because the state
transition framework needs it. Column names follow `2-design/data-model.md`, which was
updated to match (for example `requirements.description`, not `text`).

## Verification commands (for reference only)

```bash
cd 3-code/api
npm ci
npm run migrate:up
npm run typecheck && npm run lint && npm test && npm run build
```
