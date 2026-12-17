import { describe, expect, it } from 'vitest';

import {
  emptyDraft,
  emptyRequirement,
  toRequestPayload,
  type RequestDraft,
} from '../../src/draft/model';
import type { DraftRequirement } from '../../src/draft/model';
import { draftReducer } from '../../src/draft/reducer';
import {
  isDraftValid,
  MESSAGES,
  requirementCountHint,
  validateDraft,
  type RequirementField,
} from '../../src/draft/validation';

function completeDraft(): RequestDraft {
  return {
    schema: 1,
    product: { description: ' iPhone 13, 128GB, blue ', expected_identity: [' IMEI 123 ', '  '] },
    requirements: [
      {
        id: 'a',
        description: ' Screen has no cracks ',
        expected_result: 'Glass intact',
        test_method: 'Visual inspection',
        required_evidence: ['video', 'photo'],
        priority: 'high',
      },
    ],
  };
}

describe('validateDraft', () => {
  it('accepts a draft whose requirements carry all four structured fields', () => {
    // Verifies: REQ-F-requirements-first-class/AC-req-structured
    expect(isDraftValid(validateDraft(completeDraft()))).toBe(true);
  });

  const missingFieldCases: [RequirementField, Partial<DraftRequirement>][] = [
    ['description', { description: '  ' }],
    ['expected_result', { expected_result: '' }],
    ['test_method', { test_method: '' }],
    ['required_evidence', { required_evidence: [] }],
  ];

  it.each(missingFieldCases)('rejects a requirement missing %s', (field, patch) => {
    // Verifies: REQ-F-requirements-first-class/AC-req-structured
    const base = completeDraft();
    const draft = {
      ...base,
      requirements: base.requirements.map((requirement) => ({ ...requirement, ...patch })),
    };

    const errors = validateDraft(draft);

    expect(isDraftValid(errors)).toBe(false);
    expect(errors.requirements.a?.[field]).toBe(MESSAGES[field]);
  });

  it('requires a product description and at least one requirement', () => {
    const draft = {
      ...completeDraft(),
      product: { description: '', expected_identity: [] },
      requirements: [],
    };

    const errors = validateDraft(draft);

    expect(errors.productDescription).toBe(MESSAGES.productDescription);
    expect(errors.requirementsList).toBe(MESSAGES.noRequirements);
  });
});

describe('requirementCountHint', () => {
  it('nudges toward 5–10 checks without blocking', () => {
    expect(requirementCountHint(2)).toMatch(/5–10 checks/);
    expect(requirementCountHint(7)).toBeUndefined();
    expect(requirementCountHint(12)).toMatch(/12 checks/);
  });
});

describe('toRequestPayload', () => {
  it('produces the POST /requests product and requirements shape without local ids', () => {
    // Verifies: REQ-F-requirements-first-class/AC-req-structured
    expect(toRequestPayload(completeDraft())).toEqual({
      product: {
        description: 'iPhone 13, 128GB, blue',
        location: 'Douala',
        expected_identity: ['IMEI 123'],
      },
      requirements: [
        {
          description: 'Screen has no cracks',
          expected_result: 'Glass intact',
          test_method: 'Visual inspection',
          required_evidence: ['photo', 'video'],
          priority: 'high',
        },
      ],
    });
  });

  it('carries no buyer identity: drafts are anonymous until commit', () => {
    const payload = toRequestPayload(completeDraft());

    expect(Object.keys(payload).sort()).toEqual(['product', 'requirements']);
  });
});

describe('draftReducer', () => {
  it('adds, edits, reorders and removes requirements', () => {
    let draft = { ...emptyDraft(), requirements: [emptyRequirement('a')] };
    draft = draftReducer(draft, { type: 'addRequirement', id: 'b' });
    draft = draftReducer(draft, {
      type: 'updateRequirement',
      id: 'b',
      patch: { description: 'Battery' },
    });
    draft = draftReducer(draft, { type: 'moveRequirement', id: 'b', direction: -1 });

    expect(draft.requirements.map((r) => r.id)).toEqual(['b', 'a']);
    expect(draft.requirements[0]?.description).toBe('Battery');

    draft = draftReducer(draft, { type: 'removeRequirement', id: 'a' });
    expect(draft.requirements.map((r) => r.id)).toEqual(['b']);
  });

  it('toggles evidence types', () => {
    let draft = { ...emptyDraft(), requirements: [emptyRequirement('a')] };
    draft = draftReducer(draft, { type: 'toggleEvidence', id: 'a', evidence: 'video' });
    draft = draftReducer(draft, { type: 'toggleEvidence', id: 'a', evidence: 'photo' });

    expect(draft.requirements[0]?.required_evidence).toEqual(['video']);
  });

  it('ignores moves past either end', () => {
    const draft = { ...emptyDraft(), requirements: [emptyRequirement('a')] };

    expect(draftReducer(draft, { type: 'moveRequirement', id: 'a', direction: -1 })).toBe(draft);
  });
});
