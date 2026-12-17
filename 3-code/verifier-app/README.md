# Douala Trust — Verifier App

Mobile-first PWA for Douala verifiers (see `../../2-design/architecture.md`), built for Android
phones on mobile data. Toolchain: [DEC-dev-toolchain](../../decisions/DEC-dev-toolchain.md) —
Vite + React + vite-plugin-pwa, Vitest.

## Prerequisites

- Node 22 (`nvm use` in this directory reads `.nvmrc`)
- The API running (default <http://localhost:3000>, see `../api/README.md`)
- Full local startup and smoke test: [Phase 1 local startup runbook](../../4-deploy/runbooks/phase-1-local-startup.md)

## Commands

| Command | Purpose |
|---------|---------|
| `npm install` | Install dependencies |
| `npm run dev` | Dev server on <http://localhost:5174> (`npm run dev -- --host` to open it from a phone on the same Wi-Fi) |
| `npm run build` / `npm run preview` | Production build (with service worker) and local preview on :4174 |
| `npm run typecheck` | TypeScript strict type check |
| `npm run lint` | ESLint + Prettier check (`npm run format` to fix) |
| `npm test` | Vitest + Testing Library suite |

## Configuration

`VITE_API_BASE_URL` — API base URL (see `.env.example`). API responses are never cached; the
API is the single source of truth.
