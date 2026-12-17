import Fastify, { type FastifyInstance } from 'fastify';
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { idempotencyKeyFrom, sendIdempotent } from '../../src/idempotency/http.js';
import { idempotencyScope, runIdempotent } from '../../src/idempotency/store.js';
import { registerErrorHandling } from '../../src/plugins/error-handler.js';
import { migratedTestDatabase, TEST_DATABASE_URL } from '../db/test-database.js';

const KEY = 'b2f6d9a0-1c3e-4a5b-8d7f-6e5c4b3a2918';

let pool: pg.Pool;
let app: FastifyInstance;

/** A stand-in critical write wired like the real ones will be. */
function buildTestApp(): FastifyInstance {
  const instance = Fastify();
  registerErrorHandling(instance);
  instance.post<{ Body: { phone: string } }>('/buyers', async (request, reply) => {
    const result = await runIdempotent(
      pool,
      {
        scope: idempotencyScope('POST /buyers', null),
        key: idempotencyKeyFrom(request),
        request: request.body,
      },
      async (client) => {
        const { rows } = await client.query<{ id: string }>(
          `INSERT INTO users (role, phone) VALUES ('buyer', $1) RETURNING id`,
          [request.body.phone],
        );
        return { status: 201, body: { user_id: rows[0]?.id } };
      },
    );
    return sendIdempotent(reply, result);
  });
  return instance;
}

function post(headers: Record<string, string> = {}, phone = '+237600000000') {
  return app.inject({ method: 'POST', url: '/buyers', headers, payload: { phone } });
}

beforeAll(() => {
  pool = new pg.Pool({ connectionString: TEST_DATABASE_URL });
  app = buildTestApp();
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

beforeEach(async () => {
  await migratedTestDatabase();
});

describe('Idempotency-Key over HTTP', () => {
  it('replays the original status and body and marks the replay', async () => {
    const first = await post({ 'idempotency-key': KEY });
    const second = await post({ 'idempotency-key': KEY });

    expect(first.statusCode).toBe(201);
    expect(first.headers['idempotent-replayed']).toBeUndefined();
    expect(second.statusCode).toBe(201);
    expect(second.json()).toEqual(first.json());
    expect(second.headers['idempotent-replayed']).toBe('true');
  });

  it('runs normally without the header', async () => {
    const first = await post();
    const second = await post();
    expect(second.json()).not.toEqual(first.json());
  });

  it.each(['short', 'has spaces in it but is long enough', 'x'.repeat(129)])(
    'rejects a malformed key %#',
    async (key) => {
      const response = await post({ 'idempotency-key': key });
      expect(response.statusCode).toBe(422);
      expect(response.json()).toMatchObject({
        error: 'VALIDATION_FAILED',
        detail: { issues: [{ path: 'Idempotency-Key' }] },
      });
    },
  );

  it('answers a key reused for a different body with 422', async () => {
    await post({ 'idempotency-key': KEY }, '+237600000000');
    const reuse = await post({ 'idempotency-key': KEY }, '+237699999999');

    expect(reuse.statusCode).toBe(422);
    expect(reuse.json()).toMatchObject({
      error: 'VALIDATION_FAILED',
      message: 'Idempotency-Key was already used for a different request',
    });
  });
});
