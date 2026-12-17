# DEC-dev-toolchain: Trail

> Companion to `DEC-dev-toolchain.md`.
> AI agents read this only when evaluating whether the decision is still
> valid or when proposing a change or supersession.

## Alternatives considered

### Option A: Fastify + pg/node-pg-migrate, Vite + React, Vitest (chosen)
- Pros: lightweight, strongly typed, fast tests; plain SQL keeps append-only history and
  optimistic-concurrency `UPDATE ... WHERE version=?` explicit (DEC-state-transition-validation).
- Cons: more hand-written SQL than an ORM.

### Option B: NestJS + Prisma
- Pros: opinionated structure, generated client.
- Cons: heavier; ORM abstractions obscure the conditional-update concurrency patterns.

### Option C: Express
- Pros: most familiar.
- Cons: weaker built-in typing/validation; slower.

## Reasoning

The MVP's correctness rests on explicit transactional SQL (atomic state + history event,
version checks, first-claim-wins). A thin framework and plain SQL keep those patterns visible
and testable. Vite/React/Vitest give one test runner across all components. Node 22 is the
active LTS line. Invalidated if the team needs heavy generated CRUD or a framework mandated
by hosting.

## User involvement

**Type**: ai-proposed/user-approved

**Notes**: User selected the proposed stack during TASK-local-dev-environment preparation
(2026-12-10), and approved installing Node 22 via nvm.

## Changelog

| Date | Change | Involvement |
|------|--------|-------------|
| 2026-12-10 | Initial decision | ai-proposed/user-approved |
| 2026-12-16 | Supersedes DEC-mvp-tooling (pnpm workspaces + Drizzle, merged to `main` via PR #13); user chose to keep this toolchain when resolving the merge | user-decided |
