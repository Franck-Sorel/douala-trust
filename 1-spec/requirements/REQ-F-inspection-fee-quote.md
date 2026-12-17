# REQ-F-inspection-fee-quote: Category-Tiered Inspection Fee, Paid Off-Platform

**Type**: Functional

**Status**: Draft

**Priority**: Should-have

**Source**: [US-see-fee-and-turnaround](../user-stories/US-see-fee-and-turnaround.md)

**Source stakeholder**: [STK-buyer](../stakeholders.md)

## Description

Every verification request carries a fee quote in FCFA, set from the product category's
tier. The quote shows the verifier share (initially 70%) and the platform share. The quote is
frozen when the request is committed. The platform does **not** process payments in the MVP
(CON-mvp-scope). The buyer pays via MTN MoMo / Orange Money outside the platform, and a
platform operator records the payment status (`UNPAID` → `PAID`) by hand.

## Acceptance Criteria

- **AC-fee-shown-before-commit**: Given a draft request with a product category, when the
  buyer reviews it before committing, then the fee in FCFA for that category's tier and
  instructions for paying via Mobile Money are shown.
- **AC-fee-frozen-on-commit**: Given a committed request, when fee tiers change afterwards,
  then the request's recorded fee, verifier share and platform share are unchanged.
- **AC-fee-split-recorded**: Given a committed request, when its fee is read, then the
  verifier share and platform share are integer FCFA amounts that add up to the fee.
- **AC-payment-marked-manually**: Given an `UNPAID` request, when an operator records the
  Mobile Money payment reference, then the payment status becomes `PAID`, the change is
  recorded in the request's history, and no automated payment is attempted.

## Related Constraints

- [CON-mvp-scope](../constraints/CON-mvp-scope.md) — automated payments and escrow are post-MVP.

## Related Assumptions

- [ASM-buyers-pay-per-inspection](../assumptions/ASM-buyers-pay-per-inspection.md) — the tiers and the 70% share are pilot hypotheses.
- [ASM-mobile-money](../assumptions/ASM-mobile-money.md) — payment rail.
