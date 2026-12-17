# ASM-whatsapp-primary-channel: WhatsApp Is the Channel Buyers and Verifiers Watch

**Category**: User

**Status**: Unverified

**Risk if wrong**: Medium — if users don't react to WhatsApp messages, status updates
will be missed. Fallback channels would be SMS or in-app checking.

## Statement

Buyers in Yaoundé and verifiers in Douala use WhatsApp daily. They will notice and act on
status updates sent there faster than on email or in-app notifications.

## Rationale

WhatsApp is the dominant messaging app in Cameroon. Buyer/seller trade already happens
there, and escrow services in the region (e.g., EscrowPay in Nigeria) are built around it.
For the MVP, click-to-chat links (wa.me) with a prefilled message need no WhatsApp Business
API account. The automated WhatsApp Cloud API needs Meta business verification, so it is
deferred.

## Verification Plan

In the pilot, record how long it takes from each WhatsApp notification to the recipient's
next action (claim, review). Verified if pilot participants act within the turnaround window
in at least 2 of 3 transactions.

## Related Artifacts

- [GOAL-sustainable-revenue](../goals/GOAL-sustainable-revenue.md), [REQ-F-whatsapp-notifications](../requirements/REQ-F-whatsapp-notifications.md)
