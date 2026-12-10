# DEC-mvp-session-auth: Opaque Bearer Sessions; Buyers at Commit, Verifiers via Setup Codes

**Status**: Active

**Category**: Architecture

**Scope**: system-wide (api, buyer-app, verifier-app)

**Source**: [REQ-F-create-verification-request](../1-spec/requirements/REQ-F-create-verification-request.md), [DEC-deferred-buyer-identity](DEC-deferred-buyer-identity.md), [CON-separate-responsibilities](../1-spec/constraints/CON-separate-responsibilities.md), [REQ-SEC-evidence-access](../1-spec/requirements/REQ-SEC-evidence-access.md) (Draft)

**Last updated**: 2026-12-10

## Context

`DEC-deferred-buyer-identity` captures a minimal buyer identity when a request is committed
and defers full authentication to the security epic, but nothing defined how the buyer (or a
verifier claiming an offer) proves identity on later calls. Without it, "my requests",
offer ownership and claim authorization are unenforceable, and later evidence access
(role + transaction scoping) has no actor to check. The pilot is a handful of supported
transactions on Cameroonian mobile networks; an SMS provider would add cost and setup before
anything can be tested.

## Decision

- **Session token**: opaque random token (32 bytes, base64url, prefix `dts_`) sent as
  `Authorization: Bearer <token>`. Only its SHA-256 hash is stored (`SESSION`). Lifetime
  90 days, revocable, no refresh in the MVP.
- **Buyer**: `POST /requests` without a token creates the buyer (`USER.role = buyer`,
  `phone = contact`) plus a session and returns `session_token` once in the 201 body; with a
  valid buyer token the request is attributed to that buyer. An idempotent replay returns the
  original response (including the token).
- **Phone is contact data, not a login**: the phone number never authenticates or looks up an
  existing buyer; a commit without a token always creates a new buyer.
- **Verifier**: created only by the platform via an operator script, which prints a one-time
  **setup code** (8 chars, unambiguous alphabet, hashed, single-use, 72h expiry). The same
  script issues recovery codes for any user (e.g. a buyer who lost their device).
  `POST /sessions { setup_code }` exchanges a code for a session and revokes the user's
  previous sessions.
- **Authorization**: every request resolves the token to an actor
  `{ user_id, role, buyer_id | verifier_id }`. Missing/invalid/expired/revoked token →
  `401 UNAUTHENTICATED`; wrong role → `403 FORBIDDEN`; a resource owned by someone else →
  `404 NOT_FOUND` (existence is not disclosed).
- SMS/OTP phone verification and full authentication remain deferred to the security epic.

## Enforcement

### Trigger conditions

- **Design phase**: any new endpoint declares which role(s) may call it and how ownership is
  checked.
- **Code phase**: implementing sessions, setup codes, authenticated endpoints, or app code
  that stores/sends the token.
- **Deploy phase**: running the operator script in an environment; token/code secrets in logs.

### Required patterns

- Store only `sha256(token)` and `sha256(setup_code)`; compare by hash lookup.
- Generate tokens and codes with a CSPRNG (`crypto.randomBytes` / `crypto.getRandomValues`).
- Resolve the actor in one shared authentication hook; route handlers check role and
  ownership explicitly.
- Rate-limit `POST /sessions` failures (5 per IP per 15 minutes).
- Record `BUYER_REGISTERED`, `SESSION_ISSUED`, `SESSION_REVOKED`, `SETUP_CODE_ISSUED`,
  `SETUP_CODE_REDEEMED` as past-tense history events.
- Apps keep the token on the device (e.g. `localStorage`) and send it on every API call; on
  `401` they clear it and return to the signed-out flow.

### Required checks

1. No plaintext token or setup code is persisted (except the 24h idempotency replay of the
   commit response) or logged.
2. Every authenticated endpoint has a test for 401 (no token) and for the wrong role/owner.
3. A buyer cannot see or act on another buyer's request; a verifier cannot claim an offer not
   addressed to them.
4. No endpoint lets a user self-register as a verifier.

### Prohibited patterns

- Logging in, or listing requests, by phone number alone.
- Long-lived tokens in URLs or query strings.
- Verifier self-sign-up.
- Building SMS/OTP or full account management in the MVP without a new decision.
