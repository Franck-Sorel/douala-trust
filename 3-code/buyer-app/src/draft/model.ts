/**
 * A guest's request draft (DEC-deferred-buyer-identity): held on the device only, never listed
 * as a request, and carrying no identity. Its product + requirements match the body of
 * `POST /requests` (2-design/api.md) so the commit step can send it unchanged.
 */

export const PRODUCT_LOCATION = 'Douala';

export const EVIDENCE_TYPES = ['photo', 'video', 'observation'] as const;
export type EvidenceType = (typeof EVIDENCE_TYPES)[number];

export const PRIORITIES = ['high', 'medium', 'low'] as const;
export type Priority = (typeof PRIORITIES)[number];

export interface DraftRequirement {
  /** Local key for editing only; not sent to the API. */
  id: string;
  description: string;
  expected_result: string;
  test_method: string;
  required_evidence: EvidenceType[];
  priority: Priority;
}

export interface DraftProduct {
  description: string;
  /** Identifiers the buyer already knows (serial, IMEI, notes); blank rows are ignored. */
  expected_identity: string[];
}

export interface RequestDraft {
  schema: 1;
  product: DraftProduct;
  requirements: DraftRequirement[];
}

/** Recommended range from US-request-verification; guidance, not a hard limit. */
export const RECOMMENDED_REQUIREMENTS = { min: 5, max: 10 } as const;

export function newLocalId(): string {
  return (
    globalThis.crypto?.randomUUID?.() ?? `r-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}

export function emptyRequirement(id: string = newLocalId()): DraftRequirement {
  return {
    id,
    description: '',
    expected_result: '',
    test_method: '',
    required_evidence: ['photo'],
    priority: 'medium',
  };
}

export function emptyDraft(): RequestDraft {
  return {
    schema: 1,
    product: { description: '', expected_identity: [''] },
    requirements: [emptyRequirement()],
  };
}

/** The `product` + `requirements` part of the `POST /requests` body. */
export interface DraftPayload {
  product: { description: string; location: string; expected_identity: string[] };
  requirements: Omit<DraftRequirement, 'id'>[];
}

export function toRequestPayload(draft: RequestDraft): DraftPayload {
  return {
    product: {
      description: draft.product.description.trim(),
      location: PRODUCT_LOCATION,
      expected_identity: draft.product.expected_identity
        .map((value) => value.trim())
        .filter((value) => value.length > 0),
    },
    requirements: draft.requirements.map((requirement) => ({
      description: requirement.description.trim(),
      expected_result: requirement.expected_result.trim(),
      test_method: requirement.test_method.trim(),
      required_evidence: EVIDENCE_TYPES.filter((type) =>
        requirement.required_evidence.includes(type),
      ),
      priority: requirement.priority,
    })),
  };
}
