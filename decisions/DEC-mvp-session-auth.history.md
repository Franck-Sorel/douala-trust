# DEC-mvp-session-auth: Trail

> Companion to `DEC-mvp-session-auth.md`.
> AI agents read this only when evaluating whether the decision is still
> valid or when proposing a change or supersession.

## Alternatives considered

### Option A: Device bearer token for buyers + platform-issued setup codes for verifiers (chosen)
- Pros: no SMS provider, cost or delivery delays; works offline-tolerant on flaky mobile data
  (idempotent commit replay returns the token); verifiers are onboarded by the platform
  anyway (KYC), so codes fit; recovery via the same code mechanism.
- Cons: phone numbers are unverified; losing the device loses access until support issues a
  code; the token is replayable from the idempotency store for 24h.

### Option B: SMS one-time passcodes for everyone
- Pros: proves phone ownership; self-service recovery on a new device.
- Cons: requires an SMS provider for Cameroonian networks (cost, integration, delivery
  reliability) before Phase 2 can be tested end to end; more moving parts for a 3-transaction
  pilot.

### Option C: Option A plus reserved phone-verification fields/endpoints
- Pros: smoother later upgrade to SMS.
- Cons: speculative design for a deferred epic; can be added later without breaking the
  bearer-token contract.

## Reasoning

The pilot is small and supported by the team, so unverified contact numbers are an
acceptable risk, while an SMS dependency would delay the first testable vertical slice.
Opaque hashed tokens are the simplest conventional mechanism that gives every later endpoint
(offers, claim, evidence access) a role and an owner to check. Phone numbers must never act as
credentials, otherwise anyone could read another buyer's requests by typing their number.
Invalidated if the pilot grows beyond assisted onboarding, if buyers routinely switch
devices, or when REQ-SEC (security epic) requires verified identity.

## User involvement

**Type**: ai-proposed/user-approved

**Notes**: User chose "Device token + codes" over SMS OTP and the reserved-fields variant
(2026-12-10), then approved the detailed design ("yes write it").

## Changelog

| Date | Change | Involvement |
|------|--------|-------------|
| 2026-12-10 | Initial decision | ai-proposed/user-approved |
