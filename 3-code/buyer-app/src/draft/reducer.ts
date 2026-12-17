import {
  emptyDraft,
  emptyRequirement,
  type DraftRequirement,
  type EvidenceType,
  type RequestDraft,
} from './model';

export type DraftAction =
  | { type: 'setProductDescription'; value: string }
  | { type: 'addIdentifier' }
  | { type: 'setIdentifier'; index: number; value: string }
  | { type: 'removeIdentifier'; index: number }
  | { type: 'addRequirement'; id?: string }
  | {
      type: 'updateRequirement';
      id: string;
      patch: Partial<Omit<DraftRequirement, 'id' | 'required_evidence'>>;
    }
  | { type: 'toggleEvidence'; id: string; evidence: EvidenceType }
  | { type: 'removeRequirement'; id: string }
  | { type: 'moveRequirement'; id: string; direction: -1 | 1 }
  | { type: 'reset' };

function mapRequirement(
  draft: RequestDraft,
  id: string,
  change: (requirement: DraftRequirement) => DraftRequirement,
): RequestDraft {
  return {
    ...draft,
    requirements: draft.requirements.map((requirement) =>
      requirement.id === id ? change(requirement) : requirement,
    ),
  };
}

export function draftReducer(draft: RequestDraft, action: DraftAction): RequestDraft {
  switch (action.type) {
    case 'setProductDescription':
      return { ...draft, product: { ...draft.product, description: action.value } };
    case 'addIdentifier':
      return {
        ...draft,
        product: { ...draft.product, expected_identity: [...draft.product.expected_identity, ''] },
      };
    case 'setIdentifier':
      return {
        ...draft,
        product: {
          ...draft.product,
          expected_identity: draft.product.expected_identity.map((value, index) =>
            index === action.index ? action.value : value,
          ),
        },
      };
    case 'removeIdentifier':
      return {
        ...draft,
        product: {
          ...draft.product,
          expected_identity: draft.product.expected_identity.filter(
            (_, index) => index !== action.index,
          ),
        },
      };
    case 'addRequirement':
      return { ...draft, requirements: [...draft.requirements, emptyRequirement(action.id)] };
    case 'updateRequirement':
      return mapRequirement(draft, action.id, (requirement) => ({
        ...requirement,
        ...action.patch,
      }));
    case 'toggleEvidence':
      return mapRequirement(draft, action.id, (requirement) => ({
        ...requirement,
        required_evidence: requirement.required_evidence.includes(action.evidence)
          ? requirement.required_evidence.filter((type) => type !== action.evidence)
          : [...requirement.required_evidence, action.evidence],
      }));
    case 'removeRequirement':
      return {
        ...draft,
        requirements: draft.requirements.filter((requirement) => requirement.id !== action.id),
      };
    case 'moveRequirement': {
      const from = draft.requirements.findIndex((requirement) => requirement.id === action.id);
      const to = from + action.direction;
      if (from < 0 || to < 0 || to >= draft.requirements.length) return draft;
      const requirements = [...draft.requirements];
      const [moved] = requirements.splice(from, 1);
      if (moved) requirements.splice(to, 0, moved);
      return { ...draft, requirements };
    }
    case 'reset':
      return emptyDraft();
  }
}
