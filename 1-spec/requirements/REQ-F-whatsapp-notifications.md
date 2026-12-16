# REQ-F-whatsapp-notifications: Status Updates via WhatsApp

**Type**: Functional

**Status**: Draft

**Priority**: Should-have

**Source**: [US-whatsapp-updates](../user-stories/US-whatsapp-updates.md)

**Source stakeholder**: [STK-buyer](../stakeholders.md), [STK-verifier](../stakeholders.md)

## Description

Buyers and verifiers can register a WhatsApp number. At the transitions that need someone to
act, the platform produces a WhatsApp message for the right person, with a deep link back to
the relevant screen. The transitions are: offer sent → verifier; offer claimed → buyer;
results submitted (evidence ready) → buyer. In the MVP, messages are delivered through
WhatsApp click-to-chat links (`https://wa.me/<number>?text=<message>`), which an operator or
the sender's app opens. Automated sending through the WhatsApp Cloud API is post-MVP. The
WhatsApp conversation never replaces the structured requirements or results
(DEC-buyer-verifier-communication).

## Acceptance Criteria

- **AC-whatsapp-number-optional**: Given a buyer or verifier, when they give a WhatsApp
  number in international format (+237…), then it is stored. Giving no number is allowed
  and disables WhatsApp updates for that person.
- **AC-notification-on-transition**: Given the recipient has a WhatsApp number, when one of
  the listed transitions happens, then a notification record is created with a valid
  `wa.me` link whose prefilled text names the request and contains the app deep link.
- **AC-no-evidence-in-message**: Given any WhatsApp notification, when its text is
  generated, then it contains no evidence media and no evidence download URL — only a link
  to the authenticated app (REQ-SEC-evidence-access).

## Related Assumptions

- [ASM-whatsapp-primary-channel](../assumptions/ASM-whatsapp-primary-channel.md)
