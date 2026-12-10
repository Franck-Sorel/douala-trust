# DEC-dev-toolchain: Node 22 + Fastify API, Vite/React PWAs, Vitest

**Status**: Active

**Category**: Convention

**Scope**: system-wide (api, buyer-app, verifier-app)

**Source**: [DEC-mvp-stack](DEC-mvp-stack.md) (defers framework/migration/test-runner selection to the scaffold task)

**Last updated**: 2026-12-10

## Context

`DEC-mvp-stack` fixes Node + TypeScript but leaves the runtime version, frameworks, migration
tool, and test runner to the scaffold tasks. Without one recorded toolchain, each component
(and each agent) would choose differently, breaking the single-language/single-test-story
intent of `DEC-mvp-stack`.

## Decision

- **Runtime**: Node.js **22 LTS**, pinned with an `.nvmrc` (`22`) in every component, managed
  with **nvm**. Package manager **npm**, one `package-lock.json` per component (no workspaces —
  component isolation).
- **API** (`3-code/api`): **Fastify** HTTP framework, **Zod** for request/response validation,
  **node-postgres (`pg`)** with plain SQL, **node-pg-migrate** for versioned migrations
  (SQL migration files committed under `migrations/`).
- **Apps** (`3-code/buyer-app`, `3-code/verifier-app`): **Vite + React**, **vite-plugin-pwa**.
- **Tests**: **Vitest** everywhere; **@testing-library/react** + jsdom for apps; API integration
  tests run against the local Postgres from `4-deploy/infrastructure/local`.
- **Quality**: **ESLint** (typescript-eslint, flat config) + **Prettier**; TypeScript `strict: true`.
- **Module system**: ESM (`"type": "module"`) in all components.

## Enforcement

### Trigger conditions

- **Code phase**: creating or changing a component's tooling, dependencies, tests, or schema.
- **Deploy phase**: building or running components in CI or hosting (use Node 22).

### Required patterns

- Every component exposes the npm scripts `dev`, `build`, `typecheck`, `lint`, `test`.
- The API additionally exposes `migrate:up`, `migrate:down`, `migrate:create`.
- Schema changes happen only through a new migration file; never edit an applied migration.
- Run commands with the component's Node version (`nvm use` in the component directory).

### Required checks

1. `npm run typecheck`, `npm run lint` and `npm test` pass in each touched component.
2. CI uses Node 22.

### Prohibited patterns

- An ORM or query builder replacing `pg` + SQL without a new decision.
- A second test runner (Jest, Mocha) or a shared root `package.json` spanning components.
- Untyped JavaScript source files.
