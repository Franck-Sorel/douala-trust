import type { FastifyError, FastifyInstance } from 'fastify';
import { ZodError } from 'zod';

import { AppError, notFound, validationFailed, type ErrorBody } from '../errors.js';
import { toFieldIssues } from '../validation.js';

function toAppError(error: unknown): AppError | undefined {
  if (error instanceof AppError) {
    return error;
  }
  if (error instanceof ZodError) {
    return validationFailed(toFieldIssues(error));
  }
  const fastifyError = error as Partial<FastifyError>;
  if (fastifyError.validation) {
    return validationFailed(
      fastifyError.validation.map((v) => ({
        path: v.instancePath.replace(/^\//, '').replace(/\//g, '.') || '(root)',
        message: v.message ?? 'invalid',
      })),
    );
  }
  // Malformed JSON bodies, unsupported media types and similar client errors from Fastify.
  if (
    typeof fastifyError.statusCode === 'number' &&
    fastifyError.statusCode >= 400 &&
    fastifyError.statusCode < 500
  ) {
    return validationFailed([], fastifyError.message ?? 'Invalid request');
  }
  return undefined;
}

/** Every error leaves the API in the documented envelope; internals are logged, never returned. */
export function registerErrorHandling(app: FastifyInstance): void {
  app.setErrorHandler((error, request, reply) => {
    const appError = toAppError(error);
    if (appError) {
      return reply.status(appError.statusCode).send(appError.toBody());
    }
    request.log.error({ err: error }, 'unhandled error');
    const body: ErrorBody = { error: 'INTERNAL_ERROR', message: 'Internal server error' };
    return reply.status(500).send(body);
  });

  app.setNotFoundHandler((request, reply) => {
    const error = notFound('Route', `${request.method} ${request.url}`);
    return reply.status(error.statusCode).send(error.toBody());
  });
}
