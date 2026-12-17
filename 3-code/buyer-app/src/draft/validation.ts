import { RECOMMENDED_REQUIREMENTS, type RequestDraft } from './model';

export type RequirementField =
  'description' | 'expected_result' | 'test_method' | 'required_evidence';

export interface DraftErrors {
  productDescription?: string;
  requirementsList?: string;
  requirements: Record<string, Partial<Record<RequirementField, string>>>;
}

export const MESSAGES = {
  productDescription: 'Describe the product so the verifier can find the right one.',
  noRequirements: 'Add at least one check for the verifier.',
  description: 'Say what the verifier should check.',
  expected_result: 'Say what you expect the verifier to observe.',
  test_method: 'Say how the verifier should check it.',
  required_evidence: 'Choose at least one kind of evidence.',
} as const;

const isBlank = (value: string): boolean => value.trim().length === 0;

/**
 * Every requirement must carry description, expected result, test method and required
 * evidence (REQ-F-requirements-first-class/AC-req-structured).
 */
export function validateDraft(draft: RequestDraft): DraftErrors {
  const errors: DraftErrors = { requirements: {} };

  if (isBlank(draft.product.description)) {
    errors.productDescription = MESSAGES.productDescription;
  }
  if (draft.requirements.length === 0) {
    errors.requirementsList = MESSAGES.noRequirements;
  }

  for (const requirement of draft.requirements) {
    const fieldErrors: Partial<Record<RequirementField, string>> = {};
    if (isBlank(requirement.description)) fieldErrors.description = MESSAGES.description;
    if (isBlank(requirement.expected_result))
      fieldErrors.expected_result = MESSAGES.expected_result;
    if (isBlank(requirement.test_method)) fieldErrors.test_method = MESSAGES.test_method;
    if (requirement.required_evidence.length === 0) {
      fieldErrors.required_evidence = MESSAGES.required_evidence;
    }
    if (Object.keys(fieldErrors).length > 0) {
      errors.requirements[requirement.id] = fieldErrors;
    }
  }

  return errors;
}

export function isDraftValid(errors: DraftErrors): boolean {
  return (
    errors.productDescription === undefined &&
    errors.requirementsList === undefined &&
    Object.keys(errors.requirements).length === 0
  );
}

export function countErrors(errors: DraftErrors): number {
  const perRequirement = Object.values(errors.requirements).reduce(
    (total, fields) => total + Object.keys(fields).length,
    0,
  );
  return (errors.productDescription ? 1 : 0) + (errors.requirementsList ? 1 : 0) + perRequirement;
}

/** Guidance toward 5–10 concrete checks; never blocks the draft. */
export function requirementCountHint(count: number): string | undefined {
  if (count < RECOMMENDED_REQUIREMENTS.min) {
    return `Most requests list ${RECOMMENDED_REQUIREMENTS.min}–${RECOMMENDED_REQUIREMENTS.max} checks. You have ${count}.`;
  }
  if (count > RECOMMENDED_REQUIREMENTS.max) {
    return `You have ${count} checks. Keeping to the ${RECOMMENDED_REQUIREMENTS.max} that matter most makes the inspection faster.`;
  }
  return undefined;
}
