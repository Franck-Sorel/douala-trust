import type { z } from 'zod';

import { validationFailed, type FieldIssue } from './errors.js';

export function toFieldIssues(error: z.ZodError): FieldIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.map(String).join('.') || '(root)',
    message: issue.message,
  }));
}

/** Parse untrusted input with a Zod schema; failures become 422 VALIDATION_FAILED. */
export function parseInput<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw validationFailed(toFieldIssues(result.error));
  }
  return result.data;
}
