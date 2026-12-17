# Runbook: Phase 1 local startup and smoke test

## Overview

Starts the whole Phase 1 system on one machine — backing services, database migrations, the
API, the buyer app and the verifier app — and smoke-tests each piece. Use it to check a fresh
checkout works, before a demo, or after changing local infrastructure. Each scenario below has an
expected outcome; scenarios referenced by [`3-code/verification.md`](../../3-code/verification.md)
are manual verification of requirement criteria.

Pieces involved:

| Piece | Where | Local address |
|-------|-------|---------------|
| Postgres 16 (`douala_trust`, `douala_trust_test`) | [`infrastructure/local`](../infrastructure/local/docker-compose.yml) | `localhost:5432` |
| SeaweedFS S3 gateway, private bucket `douala-evidence` | [`infrastructure/local`](../infrastructure/local/docker-compose.yml) | `http://localhost:9000` |
| API | [`3-code/api`](../../3-code/api/README.md) | `http://localhost:3000` |
| Buyer app (PWA) | [`3-code/buyer-app`](../../3-code/buyer-app/README.md) | `http://localhost:5173` |
| Verifier app (PWA) | [`3-code/verifier-app`](../../3-code/verifier-app/README.md) | `http://localhost:5174` |

## Prerequisites

- Docker with Compose v2, and your user in the `docker` group (`docker info` works without sudo).
- nvm with Node 22 (`nvm install 22`); each component pins it in `.nvmrc` (DEC-dev-toolchain).
- Free ports 5432, 9000, 3000, 5173, 5174 (see Troubleshooting if one is taken).
- `npm install` run once in `3-code/api`, `3-code/buyer-app` and `3-code/verifier-app`.
- Optional, for scenario S8: the AWS CLI.

Run every command from the repository root unless a `cd` is shown. Use one terminal per
long-running process (API, buyer app, verifier app).

## Procedure

### Step 1 (S1): Start the backing services

```bash
cd 4-deploy/infrastructure/local
docker compose up -d --wait postgres seaweedfs
docker compose up seaweedfs-init
```

Expected outcome: both services report `Healthy`; the init job prints
`evidence bucket 'douala-evidence' created (private)` (or `already exists` on later runs) and
exits with code 0.

### Step 2 (S2): Apply database migrations

```bash
cd 3-code/api && nvm use
npm run migrate:up
```

Expected outcome: `Migrated up: …` listing every migration on a fresh database, or
`No migrations to run.` when already current. Running it a second time prints
`No migrations to run.`

### Step 3 (S3): Start the API and check it

```bash
cd 3-code/api && nvm use
npm run dev
```

In another terminal:

```bash
curl -s http://localhost:3000/health
curl -s http://localhost:3000/does-not-exist
curl -s -D - -o /dev/null -H 'Origin: http://localhost:5173' http://localhost:3000/health | grep -i access-control
```

Expected outcome:

- `/health` → `{"status":"ok","service":"douala-trust-api","time":"<now, UTC, ends in Z>"}`.
- unknown route → `{"error":"NOT_FOUND","message":"Route GET /does-not-exist not found"}`
  (the API's error envelope).
- `access-control-allow-origin: http://localhost:5173` (the apps are allowed to call the API).

### Step 4 (S4): Start the buyer app

```bash
cd 3-code/buyer-app && nvm use
npm run dev
```

Open <http://localhost:5173> (a phone-sized browser window is closest to real use).

Expected outcome: the header shows **"Service online"** and the "Request an inspection" draft form is shown.

### Step 5 (S5): Start the verifier app

```bash
cd 3-code/verifier-app && nvm use
npm run dev
```

Open <http://localhost:5174>.

Expected outcome: the header shows **"Service online"**.

### Step 6 (S6): The apps report a lost connection

Stop the API (Ctrl+C in its terminal) and reload both apps.

Expected outcome: both show **"Service unreachable — check your connection"**. Start the API
again (Step 3) and reload: both show "Service online" again.

### Step 7 (S7): Buyer guest draft with structured requirements

In the buyer app ("Request an inspection"), without signing in. A new draft starts with one
empty check (evidence "Photo" and priority "medium" preselected):

1. Click **Check my draft** with everything empty.
2. Fill in the product description and the check's "what to check" field only; click
   **Check my draft** again.
3. Fill in the check's expected result and how to check it, then untick every evidence type and
   click **Check my draft**; tick "Photo" again and click **Check my draft**.
4. Reload the page.

Expected outcome:

1. A red banner counts the things to fix; the product description and the check's description,
   expected result and test method are each flagged ("Say what you expect the verifier to
   observe.", "Say how the verifier should check it.", …).
2. Only the expected result and test method are still flagged.
3. With no evidence type, "Choose at least one kind of evidence." is shown; with "Photo" ticked,
   the green banner says "Your draft is complete. Sending it to a verifier is the next step."
4. The draft is still there after the reload — it is saved on this device only, no account was
   needed, and nothing was sent to the API (DEC-deferred-buyer-identity).

### Step 8 (S8): The evidence bucket is private

```bash
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:9000/douala-evidence/
AWS_ACCESS_KEY_ID=douala AWS_SECRET_ACCESS_KEY=douala_dev_secret AWS_DEFAULT_REGION=us-east-1 \
  aws --endpoint-url http://localhost:9000 s3 ls s3://douala-evidence/
```

Expected outcome: the unsigned request returns `403`; the signed listing succeeds (empty
output on a fresh bucket). Never make the bucket public (DEC-evidence-access-control).

### Step 9 (S9): Automated checks, as CI runs them

With the backing services up (Step 1), in each of `3-code/api`, `3-code/buyer-app` and
`3-code/verifier-app`:

```bash
nvm use
npm run typecheck && npm run lint && npm test && npm run build
```

Expected outcome: every command passes. The API tests wipe and re-migrate only
`douala_trust_test`; your dev data in `douala_trust` is untouched. CI (`.github/workflows/ci.yml`)
runs the same commands on every push to `main` and every pull request.

## Rollback

Nothing here touches a shared environment. To return to a clean local state:

```bash
# Stop the API and both apps with Ctrl+C in their terminals, then:
cd 4-deploy/infrastructure/local
docker compose down        # stop services, keep data
docker compose down -v     # stop services AND delete all local data (both databases, the bucket)
```

To undo only the last migration on the dev database: `cd 3-code/api && npm run migrate:down`.

## Troubleshooting

| Symptom | Cause and fix |
|---------|---------------|
| `permission denied … /var/run/docker.sock` | Your user is not in the `docker` group: `sudo usermod -aG docker $USER`, then log out and back in. |
| API logs `EADDRINUSE … :3000`, or Vite says port 5173/5174 is in use | Another copy is already running (the app ports are strict). Stop it, or run on other ports: `PORT=3100 CORS_ORIGINS=http://localhost:5183 npm run dev` for the API and `VITE_API_BASE_URL=http://localhost:3100 npx vite --port 5183` for an app. |
| App shows "Service unreachable" while the API is up | `VITE_API_BASE_URL` (app `.env`) does not point at the API, or the app's origin is missing from the API's `CORS_ORIGINS`. |
| `migrate:up` fails with `ECONNREFUSED` | Postgres is not running (Step 1) or `DATABASE_URL` points elsewhere. |
| API tests fail with connection errors | Postgres is not running, or `douala_trust_test` is missing: it is created only when the Postgres volume is first initialised — `docker compose down -v` then Step 1 recreates it. |
| A signed S3 request made with `curl --aws-sigv4` is refused | SeaweedFS rejects curl's signatures; use the AWS CLI or an S3 SDK. |
| `minio/minio` images cannot be pulled | Expected: MinIO is no longer used; the stack runs SeaweedFS. |
