import { describe, expect, it } from 'vitest';

import { AppError } from '../../src/errors.js';
import { defineMachine, resolveTransition } from '../../src/state/machine.js';
import {
  offerMachine,
  requestMachine,
  verifierAvailabilityMachine,
} from '../../src/state/machines.js';

describe('resolveTransition', () => {
  it('returns the target state and event for an allowed command', () => {
    expect(resolveTransition(requestMachine, 'REQUIREMENTS_SET', 'send_offers')).toEqual({
      from: ['REQUIREMENTS_SET'],
      to: 'VERIFIER_OFFERING',
      event: 'OFFERS_SENT',
    });
  });

  it('rejects a command from a state it is not allowed in, with the reason', () => {
    let caught: unknown;
    try {
      resolveTransition(requestMachine, 'CREATED', 'assign_verifier');
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(AppError);
    expect((caught as AppError).toBody()).toEqual({
      error: 'INVALID_STATE_TRANSITION',
      message: 'Cannot assign_verifier a verification_request in state CREATED',
      detail: { entity: 'verification_request', from: 'CREATED', command: 'assign_verifier' },
    });
  });

  it('rejects any command from a state the machine does not know', () => {
    expect(() => resolveTransition(offerMachine, 'ARCHIVED', 'claim')).toThrow(
      /Cannot claim a offer in state ARCHIVED/,
    );
  });
});

describe('defineMachine', () => {
  it('refuses a rule that references an undeclared state', () => {
    expect(() =>
      defineMachine({
        entity: 'thing',
        states: ['A', 'B'],
        commands: { go: { from: ['A'], to: 'C' as 'B', event: 'WENT' } },
      }),
    ).toThrow(/thing.go references unknown state C/);
  });
});

describe('request machine', () => {
  it('follows the Epic 1 happy path to ASSIGNED', () => {
    let state: string = 'CREATED';
    for (const command of ['set_requirements', 'send_offers', 'assign_verifier'] as const) {
      state = resolveTransition(requestMachine, state, command).to;
    }
    expect(state).toBe('ASSIGNED');
  });

  it('returns to re-selection when offers lapse', () => {
    expect(resolveTransition(requestMachine, 'VERIFIER_OFFERING', 'reopen_selection').to).toBe(
      'REQUIREMENTS_SET',
    );
  });

  it('cannot record a buyer decision before review', () => {
    expect(() => resolveTransition(requestMachine, 'INSPECTION', 'record_decision')).toThrow(
      AppError,
    );
  });
});

describe('verifier availability machine', () => {
  it.each(['BUSY', 'SNOOZED', 'BANNED'])('cannot claim a job while %s', (state) => {
    expect(() => resolveTransition(verifierAvailabilityMachine, state, 'claim_job')).toThrow(
      AppError,
    );
  });

  it('never leaves BANNED through a verifier-owned command', () => {
    for (const command of ['resume', 'release', 'snooze'] as const) {
      expect(() => resolveTransition(verifierAvailabilityMachine, 'BANNED', command)).toThrow(
        AppError,
      );
    }
  });
});

describe('offer machine', () => {
  it.each(['CLAIMED', 'DECLINED', 'EXPIRED'])('is final once %s', (state) => {
    for (const command of ['claim', 'decline', 'expire'] as const) {
      expect(() => resolveTransition(offerMachine, state, command)).toThrow(AppError);
    }
  });
});
