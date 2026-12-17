import { defineMachine } from './machine.js';

// Independent machines per concern (DEC-inspection-state-separation; 2-design/inspection-state.md).
// The inspection machine is added with its table in Epic 2.

/** Transaction state of a verification request. */
export const requestMachine = defineMachine({
  entity: 'verification_request',
  states: [
    'CREATED',
    'REQUIREMENTS_SET',
    'VERIFIER_OFFERING',
    'ASSIGNED',
    'INSPECTION',
    'REVIEW',
    'DECISION_RECORDED',
  ],
  commands: {
    set_requirements: { from: ['CREATED'], to: 'REQUIREMENTS_SET', event: 'REQUIREMENTS_SET' },
    send_offers: { from: ['REQUIREMENTS_SET'], to: 'VERIFIER_OFFERING', event: 'OFFERS_SENT' },
    assign_verifier: { from: ['VERIFIER_OFFERING'], to: 'ASSIGNED', event: 'VERIFIER_ASSIGNED' },
    // All offers declined or expired: the buyer re-selects (ADR-066/067).
    reopen_selection: {
      from: ['VERIFIER_OFFERING'],
      to: 'REQUIREMENTS_SET',
      event: 'VERIFIER_SELECTION_REOPENED',
    },
    start_inspection: { from: ['ASSIGNED'], to: 'INSPECTION', event: 'INSPECTION_STARTED' },
    submit_report: { from: ['INSPECTION'], to: 'REVIEW', event: 'REPORT_SUBMITTED' },
    record_decision: {
      from: ['REVIEW'],
      to: 'DECISION_RECORDED',
      event: 'BUYER_DECISION_RECORDED',
    },
  },
});

/** Verifier availability; status ownership per DEC-verifier-selection. */
export const verifierAvailabilityMachine = defineMachine({
  entity: 'verifier',
  states: ['AVAILABLE', 'BUSY', 'SNOOZED', 'BANNED'],
  commands: {
    claim_job: { from: ['AVAILABLE'], to: 'BUSY', event: 'VERIFIER_BECAME_BUSY' },
    release: { from: ['BUSY'], to: 'AVAILABLE', event: 'VERIFIER_RELEASED' },
    snooze: { from: ['AVAILABLE'], to: 'SNOOZED', event: 'VERIFIER_SNOOZED' },
    resume: { from: ['SNOOZED'], to: 'AVAILABLE', event: 'VERIFIER_RESUMED' },
    ban: { from: ['AVAILABLE'], to: 'BANNED', event: 'VERIFIER_BANNED' },
  },
});

/** An offer sent to one shortlisted verifier. */
export const offerMachine = defineMachine({
  entity: 'offer',
  states: ['PENDING', 'CLAIMED', 'DECLINED', 'EXPIRED'],
  commands: {
    claim: { from: ['PENDING'], to: 'CLAIMED', event: 'OFFER_CLAIMED' },
    decline: { from: ['PENDING'], to: 'DECLINED', event: 'OFFER_DECLINED' },
    expire: { from: ['PENDING'], to: 'EXPIRED', event: 'OFFER_EXPIRED' },
  },
});
