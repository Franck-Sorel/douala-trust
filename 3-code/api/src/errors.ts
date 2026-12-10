/**
 * The API's single error contract (2-design/api.md, Conventions):
 * `{ "error": "<CODE>", "message": "...", "detail"? }`.
 */
export interface ErrorBody {
  error: ErrorCode;
  message: string;
  detail?: unknown;
}

export const ERROR_STATUS = {
  INVALID_STATE_TRANSITION: 400,
  NOT_FOUND: 404,
  ALREADY_ASSIGNED: 409,
  CONFLICT: 409,
  VALIDATION_FAILED: 422,
  INTERNAL_ERROR: 500,
} as const;

export type ErrorCode = keyof typeof ERROR_STATUS;

export class AppError extends Error {
  readonly statusCode: number;

  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly detail?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = ERROR_STATUS[code];
  }

  toBody(): ErrorBody {
    return this.detail === undefined
      ? { error: this.code, message: this.message }
      : { error: this.code, message: this.message, detail: this.detail };
  }
}

/** The command is not valid for the entity's current state (ADR-136). */
export const invalidStateTransition = (entity: string, from: string, command: string): AppError =>
  new AppError('INVALID_STATE_TRANSITION', `Cannot ${command} a ${entity} in state ${from}`, {
    entity,
    from,
    command,
  });

/** Another actor won a race for the same resource (e.g. first verifier claim wins). */
export const alreadyAssigned = (message = 'This job has already been claimed'): AppError =>
  new AppError('ALREADY_ASSIGNED', message);

/** Optimistic-concurrency version mismatch: never silently overwrite (ADR-138/139). */
export const versionConflict = (entity: string, id: string): AppError =>
  new AppError('CONFLICT', `The ${entity} was modified concurrently; reload and retry`, {
    entity,
    id,
  });

export const notFound = (entity: string, id?: string): AppError =>
  new AppError('NOT_FOUND', id ? `${entity} ${id} not found` : `${entity} not found`);

export interface FieldIssue {
  path: string;
  message: string;
}

export const validationFailed = (issues: FieldIssue[], message = 'Invalid request'): AppError =>
  new AppError('VALIDATION_FAILED', message, { issues });
