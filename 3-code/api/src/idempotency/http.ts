import type { FastifyReply, FastifyRequest } from 'fastify';

import { validationFailed } from '../errors.js';
import type { IdempotentResult } from './store.js';

export const IDEMPOTENCY_KEY_HEADER = 'idempotency-key';
export const REPLAYED_HEADER = 'Idempotent-Replayed';

// Clients send a random value such as a UUID; the minimum length keeps keys unguessable enough
// that one anonymous caller cannot replay another's response.
const KEY_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;

/** The optional Idempotency-Key header (api.md Conventions); malformed → 422. */
export function idempotencyKeyFrom(request: FastifyRequest): string | undefined {
  const raw = request.headers[IDEMPOTENCY_KEY_HEADER];
  if (raw === undefined) {
    return undefined;
  }
  if (typeof raw !== 'string' || !KEY_PATTERN.test(raw)) {
    throw validationFailed([
      {
        path: 'Idempotency-Key',
        message: 'must be 16-128 characters of letters, digits, "-" or "_"',
      },
    ]);
  }
  return raw;
}

/** Sends a command result; replays are marked so clients and logs can tell them apart. */
export function sendIdempotent<B>(reply: FastifyReply, result: IdempotentResult<B>): FastifyReply {
  if (result.replayed) {
    void reply.header(REPLAYED_HEADER, 'true');
  }
  return reply.status(result.status).send(result.body);
}
