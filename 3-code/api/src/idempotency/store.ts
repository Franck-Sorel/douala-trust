import { createHash } from 'node:crypto';

import type pg from 'pg';

import { withTransaction } from '../db/transaction.js';
import { validationFailed } from '../errors.js';

/** A successful command result, as it is sent and replayed. */
export interface StoredResponse<B = unknown> {
  readonly status: number;
  readonly body: B;
}

export interface IdempotentResult<B> extends StoredResponse<B> {
  /** True when this result was replayed from an earlier attempt instead of executed now. */
  readonly replayed: boolean;
}

export interface IdempotencyRequest {
  /** Caller scope, e.g. from `idempotencyScope()`; keys are unique per scope. */
  readonly scope: string;
  /** The client's Idempotency-Key, or undefined when the client sent none. */
  readonly key: string | undefined;
  /** Anything that identifies the request content (path params, body). */
  readonly request: unknown;
}

/** Scope = route + actor, so two callers (or two endpoints) can never share a key. */
export function idempotencyScope(route: string, actorId: string | null): string {
  return `${route}|${actorId ?? 'anonymous'}`;
}

/** JSON with sorted object keys, so equal requests hash equally regardless of key order. */
function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(',')}]`;
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

export function requestFingerprint(request: unknown): string {
  return createHash('sha256').update(canonicalJson(request)).digest('hex');
}

/**
 * Runs a critical write at most once per idempotency key (DEC-idempotency).
 *
 * The key is claimed inside the command's own transaction: the key row and the command's writes
 * commit or roll back together. A concurrent attempt with the same key blocks on the key's
 * primary key until the first finishes, then replays its result. Only successful results are
 * stored — a failed attempt leaves nothing behind, so a retry runs again and re-validates current
 * state (ADR-140/141). Without a key, `work` simply runs in a transaction.
 */
export async function runIdempotent<B>(
  pool: pg.Pool,
  request: IdempotencyRequest,
  work: (client: pg.PoolClient) => Promise<StoredResponse<B>>,
): Promise<IdempotentResult<B>> {
  const { key, scope } = request;
  if (key === undefined) {
    const result = await withTransaction(pool, work);
    return { ...result, replayed: false };
  }
  const fingerprint = requestFingerprint(request.request);

  return withTransaction(pool, async (client) => {
    await client.query(
      'DELETE FROM idempotency_keys WHERE scope = $1 AND key = $2 AND expires_at <= now()',
      [scope, key],
    );
    const claimed = await client.query(
      `INSERT INTO idempotency_keys (scope, key, request_fingerprint) VALUES ($1, $2, $3)
       ON CONFLICT (scope, key) DO NOTHING`,
      [scope, key, fingerprint],
    );

    if (claimed.rowCount === 0) {
      return replay<B>(client, scope, key, fingerprint);
    }

    const result = await work(client);
    if (result.status < 200 || result.status > 299) {
      throw new Error(`Idempotent work must return a 2xx result, got ${result.status}`);
    }
    await client.query(
      `UPDATE idempotency_keys SET response_status = $3, response_body = $4
       WHERE scope = $1 AND key = $2`,
      [scope, key, result.status, JSON.stringify(result.body)],
    );
    return { ...result, replayed: false };
  });
}

async function replay<B>(
  client: pg.PoolClient,
  scope: string,
  key: string,
  fingerprint: string,
): Promise<IdempotentResult<B>> {
  const { rows } = await client.query<{
    request_fingerprint: string;
    response_status: number | null;
    response_body: B;
  }>(
    `SELECT request_fingerprint, response_status, response_body
     FROM idempotency_keys WHERE scope = $1 AND key = $2`,
    [scope, key],
  );
  const [stored] = rows;
  if (stored?.response_status == null) {
    // Unreachable once the claiming transaction committed; guard rather than replay garbage.
    throw new Error('Idempotency key has no stored response');
  }
  if (stored.request_fingerprint !== fingerprint) {
    throw validationFailed(
      [{ path: 'Idempotency-Key', message: 'already used for a different request' }],
      'Idempotency-Key was already used for a different request',
    );
  }
  return { status: stored.response_status, body: stored.response_body, replayed: true };
}

/** Removes expired keys (and with them any stored session tokens). Returns the count removed. */
export async function purgeExpiredIdempotencyKeys(
  client: pg.ClientBase | pg.Pool,
): Promise<number> {
  const result = await client.query('DELETE FROM idempotency_keys WHERE expires_at <= now()');
  return result.rowCount ?? 0;
}
