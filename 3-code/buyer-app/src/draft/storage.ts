import {
  EVIDENCE_TYPES,
  PRIORITIES,
  type DraftRequirement,
  type EvidenceType,
  type Priority,
  type RequestDraft,
} from './model';

/** Device-only storage for the guest draft (DEC-deferred-buyer-identity). */
export const DRAFT_STORAGE_KEY = 'douala-trust.buyer.draft.v1';

export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface DraftStorage {
  load(): RequestDraft | undefined;
  save(draft: RequestDraft): void;
  clear(): void;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isString = (value: unknown): value is string => typeof value === 'string';

function parseRequirement(value: unknown): DraftRequirement | undefined {
  if (!isRecord(value)) return undefined;
  const { id, description, expected_result, test_method, required_evidence, priority } = value;
  if (
    !isString(id) ||
    !isString(description) ||
    !isString(expected_result) ||
    !isString(test_method) ||
    !Array.isArray(required_evidence) ||
    !PRIORITIES.includes(priority as Priority)
  ) {
    return undefined;
  }
  return {
    id,
    description,
    expected_result,
    test_method,
    required_evidence: required_evidence.filter((type): type is EvidenceType =>
      EVIDENCE_TYPES.includes(type as EvidenceType),
    ),
    priority: priority as Priority,
  };
}

/** Returns undefined for anything that is not a well-formed draft (old schema, tampering, corruption). */
export function parseDraft(raw: string | null): RequestDraft | undefined {
  if (raw === null) return undefined;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return undefined;
  }
  if (!isRecord(value) || value.schema !== 1 || !isRecord(value.product)) return undefined;
  const { description, expected_identity } = value.product;
  if (
    !isString(description) ||
    !Array.isArray(expected_identity) ||
    !Array.isArray(value.requirements)
  ) {
    return undefined;
  }
  const requirements = value.requirements.map(parseRequirement);
  if (requirements.some((requirement) => requirement === undefined)) return undefined;
  return {
    schema: 1,
    product: { description, expected_identity: expected_identity.filter(isString) },
    requirements: requirements as DraftRequirement[],
  };
}

export function createDraftStorage(store: KeyValueStore | undefined): DraftStorage {
  return {
    load: () => {
      try {
        return parseDraft(store?.getItem(DRAFT_STORAGE_KEY) ?? null);
      } catch {
        return undefined;
      }
    },
    save: (draft) => {
      try {
        store?.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
      } catch {
        // Storage full or disabled (private mode): the draft still works for this visit.
      }
    },
    clear: () => {
      try {
        store?.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Nothing to clear.
      }
    },
  };
}

export function browserDraftStorage(): DraftStorage {
  return createDraftStorage(typeof window === 'undefined' ? undefined : window.localStorage);
}
