# Phase 1: enter Code phase and scaffold api, buyer-app and verifier-app

## Summary

This PR moves Douala Trust from Design to Code and lands a running skeleton: an API with `/health` and a shared error format, two PWA shells that show whether the API is reachable, and CI for all three. 5 of 45 planned tasks are done; the remaining 5 Phase 1 tasks need Docker on the dev machine.

It also records the toolchain and the MVP login design, so Phase 2 (request → offer → claim) can start once Phase 1 is finished.

## What's included

### Design, plan and decisions (`e064588`)

- Design completeness assessment run on 2026-12-10; Design → Code gate crossed with 5 Important and 5 Minor findings accepted.
- Components created: `3-code/api`, `3-code/buyer-app`, `3-code/verifier-app`, each with `CLAUDE.md` and `verification.md`.
- Implementation plan in `3-code/tasks.md`: 5 phases, 45 tasks.
- New decision `DEC-dev-toolchain`: Node 22, Fastify, Zod, node-postgres + node-pg-migrate, Vite + React PWAs, Vitest, ESLint + Prettier.
- New decision `DEC-mvp-session-auth`: opaque bearer tokens; buyers get one when they send their first request, verifiers via platform-issued setup codes; phone number is contact data, not a login.
- `api.md`: `401 UNAUTHENTICATED` and `403 FORBIDDEN` errors, an Auth rule per endpoint, `POST /sessions`, `DELETE /sessions/current`, `GET /me`, and the verifier inbox `GET /offers?status=PENDING`.
- `data-model.md`: `SESSION` and `SETUP_CODE` entities and identity history events.

### Code (`420affb`)

| Area | What it does |
| --- | --- |
| `3-code/api` | Fastify + TypeScript (strict). `GET /health` with server UTC time, Zod-validated config, CORS limited to the two app origins, error envelope `{ error, message, detail? }` for every failure. |
| `3-code/buyer-app` | Vite + React PWA on port 5173. Typed API client, health badge, installable manifest and service worker that never caches API responses. |
| `3-code/verifier-app` | Same shell, mobile-first, on port 5174, portrait manifest, larger touch targets. |
| `.github/workflows/ci.yml` | Per-component job: install, type-check, lint, test, build on Node 22, with a Postgres service for later DB tests. |
| `4-deploy/infrastructure/local` | Docker Compose for Postgres 16 and SeaweedFS (S3-compatible) with a private evidence bucket and a separate test database. |
| `3-code/implementation-log` | One log per task worked on. |

## How it was tested

All checks ran locally on Node 22; CI runs them for the first time on this PR.

| Component | Type-check | Lint | Tests | Build | Runtime check |
| --- | --- | --- | --- | --- | --- |
| api | pass | pass | 14/14 | pass | `GET /health` returned 200 from the compiled server |
| buyer-app | pass | pass | 6/6 | pass, service worker generated | page served on :5173, showed "Service online" |
| verifier-app | pass | pass | 6/6 | pass, service worker generated | page served on :5174, showed "Service online" |

To try it: run `nvm use && npm install && npm run dev` in each of the three folders, then open http://localhost:5173 and http://localhost:5174.

## Known gaps and follow-ups

- **Local services running.** The Compose stack (Postgres 16 + SeaweedFS) is verified locally: dev and test databases present, evidence bucket private (unsigned access → 403). MinIO was swapped for SeaweedFS because its community images are no longer published. Migrations, state transitions and idempotency are unblocked.
- **No product screens yet.** Both apps are shells with a connection badge; request, offer and claim screens arrive in Phase 2.
- **API design still incomplete for later phases.** Inspection, identity check, evidence, results, evidence package and buyer decision endpoints need design before Phases 3–4.
- **`ai-write-code.yml` uses pnpm and Node 26**, while `DEC-dev-toolchain` fixes npm and Node 22. Not changed here.
- **4 moderate `npm audit` findings in each app**, in glob/minimatch pulled in by the PWA plugin's build step; they are not shipped to users. The only automatic fix is a breaking `npm audit fix --force`, not applied.
- **API client and health badge are duplicated in both apps** on purpose, because the project rules forbid code shared between components.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
