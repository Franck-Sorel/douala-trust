# REQ-F-turnaround-promise: Promised Evidence Deadline

**Type**: Functional

**Status**: Draft

**Priority**: Should-have

**Source**: [US-see-fee-and-turnaround](../user-stories/US-see-fee-and-turnaround.md)

**Source stakeholder**: [STK-buyer](../stakeholders.md)

## Description

When a verifier claims a request, the platform sets a promised deadline for delivering the
evidence package: the claim time + 24 hours (the standard turnaround). The buyer sees this
deadline. A request whose evidence package is not delivered by the deadline is shown as
overdue. The pilot measures how often the promise is met. Rush (same-day) turnaround is a
post-MVP paid extra.

## Acceptance Criteria

- **AC-deadline-set-on-claim**: Given an offer is claimed at time T, when the request is
  read, then its promised evidence deadline is T + 24 hours (UTC-stored, shown in
  Africa/Douala time).
- **AC-deadline-visible-to-buyer**: Given a claimed request, when the buyer views it, then
  the promised deadline is shown.
- **AC-overdue-flag**: Given the deadline has passed and no evidence package has been
  submitted, when the request is read, then it is marked overdue. Once results are
  submitted, it is not marked overdue.

## Related Constraints

- [CON-verification-not-certification](../constraints/CON-verification-not-certification.md) — the deadline is a delivery promise, not a guarantee about the product.
