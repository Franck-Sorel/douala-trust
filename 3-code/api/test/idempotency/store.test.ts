import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { AppError } from '../../src/errors.js';
import {
  idempotencyScope,
  purgeExpiredIdempotencyKeys,
  requestFingerprint,
  runIdempotent,
  type StoredResponse,
} from '../../src/idempotency/store.js';
import { migratedTestDatabase, TEST_DATABASE_URL } from '../db/test-database.js';

const KEY = 'c7a1f0e2-5b4d-4f6a-9c3e-2d1b0a9f8e7d';
const SCOPE = idempotencyScope('POST /requests', null);

let pool: pg.Pool;

/** A command with a visible side effect: it registers a buyer and returns its id. */
function createBuyer(phone: string) {
  return async (client: pg.PoolClient): Promise<StoredResponse<{ user_id: string }>> => {
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO users (role, phone) VALUES ('buyer', $1) RETURNING id`,
      [phone],
    );
    const [row] = rows;
    if (row === undefined) {
      throw new Error('insert returned no row');
    }
    return { status: 201, body: { user_id: row.id } };
  };
}

async function userCount(): Promise<number> {
  const { rows } = await pool.query<{ count: string }>('SELECT count(*) FROM users');
  return Number(rows[0]?.count);
}

async function keyCount(): Promise<number> {
  const { rows } = await pool.query<{ count: string }>('SELECT count(*) FROM idempotency_keys');
  return Number(rows[0]?.count);
}

beforeAll(() => {
  pool = new pg.Pool({ connectionString: TEST_DATABASE_URL });
});

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await migratedTestDatabase();
});

describe('runIdempotent', () => {
  it('replays the original result for the same key and request, without a second side effect', async () => {
    const request = { scope: SCOPE, key: KEY, request: { contact: '+237600000000' } };

    const first = await runIdempotent(pool, request, createBuyer('+237600000000'));
    const second = await runIdempotent(pool, request, createBuyer('+237600000000'));

    expect(first.replayed).toBe(false);
    expect(second).toEqual({ status: 201, body: first.body, replayed: true });
    expect(await userCount()).toBe(1);
  });

  it('treats the request content independently of object key order', async () => {
    await runIdempotent(
      pool,
      { scope: SCOPE, key: KEY, request: { a: 1, b: [1, 2] } },
      createBuyer('+1'),
    );
    const replay = await runIdempotent(
      pool,
      { scope: SCOPE, key: KEY, request: { b: [1, 2], a: 1 } },
      createBuyer('+1'),
    );
    expect(replay.replayed).toBe(true);
  });

  it('refuses the same key for a different request', async () => {
    await runIdempotent(
      pool,
      { scope: SCOPE, key: KEY, request: { contact: 'a' } },
      createBuyer('a'),
    );

    const reuse = runIdempotent(
      pool,
      { scope: SCOPE, key: KEY, request: { contact: 'b' } },
      createBuyer('b'),
    );

    await expect(reuse).rejects.toSatisfy(
      (error: unknown) => error instanceof AppError && error.code === 'VALIDATION_FAILED',
    );
    expect(await userCount()).toBe(1);
  });

  it('keeps keys of different callers apart', async () => {
    const buyerScope = idempotencyScope('POST /requests', '11111111-1111-4111-8111-111111111111');

    await runIdempotent(pool, { scope: SCOPE, key: KEY, request: {} }, createBuyer('a'));
    const other = await runIdempotent(
      pool,
      { scope: buyerScope, key: KEY, request: {} },
      createBuyer('b'),
    );

    expect(other.replayed).toBe(false);
    expect(await userCount()).toBe(2);
  });

  it('runs every time when no key is given', async () => {
    const request = { scope: SCOPE, key: undefined, request: {} };
    await runIdempotent(pool, request, createBuyer('a'));
    await runIdempotent(pool, request, createBuyer('a'));
    expect(await userCount()).toBe(2);
    expect(await keyCount()).toBe(0);
  });

  it('stores nothing for a failed attempt, so a retry runs again and re-validates', async () => {
    const request = { scope: SCOPE, key: KEY, request: {} };
    let attempts = 0;
    const failsOnce = async (
      client: pg.PoolClient,
    ): Promise<StoredResponse<{ user_id: string }>> => {
      attempts += 1;
      const result = await createBuyer('+237600000000')(client);
      if (attempts === 1) {
        throw new Error('state no longer valid');
      }
      return result;
    };

    await expect(runIdempotent(pool, request, failsOnce)).rejects.toThrow('state no longer valid');
    expect(await userCount()).toBe(0);
    expect(await keyCount()).toBe(0);

    const retry = await runIdempotent(pool, request, failsOnce);
    expect(retry.replayed).toBe(false);
    expect(attempts).toBe(2);
    expect(await userCount()).toBe(1);
  });

  it('executes concurrent attempts with one key only once; the other replays', async () => {
    const request = { scope: SCOPE, key: KEY, request: {} };

    const results = await Promise.all([
      runIdempotent(pool, request, createBuyer('a')),
      runIdempotent(pool, request, createBuyer('a')),
    ]);

    expect(results.map((result) => result.replayed).sort()).toEqual([false, true]);
    expect(results[0]?.body).toEqual(results[1]?.body);
    expect(await userCount()).toBe(1);
  });

  it('runs again once the stored key has expired', async () => {
    const request = { scope: SCOPE, key: KEY, request: {} };
    await runIdempotent(pool, request, createBuyer('a'));
    await pool.query(`UPDATE idempotency_keys SET expires_at = now() - interval '1 second'`);

    const again = await runIdempotent(pool, request, createBuyer('a'));

    expect(again.replayed).toBe(false);
    expect(await userCount()).toBe(2);
  });

  it('keeps stored results for 24 hours', async () => {
    await runIdempotent(pool, { scope: SCOPE, key: KEY, request: {} }, createBuyer('a'));
    const { rows } = await pool.query<{ hours: string }>(
      'SELECT extract(epoch FROM expires_at - created_at) / 3600 AS hours FROM idempotency_keys',
    );
    expect(Number(rows[0]?.hours)).toBe(24);
  });

  it('only stores successful results', async () => {
    const notOk = async (): Promise<StoredResponse<null>> => ({ status: 400, body: null });
    await expect(
      runIdempotent(pool, { scope: SCOPE, key: KEY, request: {} }, notOk),
    ).rejects.toThrow(/must return a 2xx result/);
    expect(await keyCount()).toBe(0);
  });
});

describe('purgeExpiredIdempotencyKeys', () => {
  it('removes only expired keys', async () => {
    await runIdempotent(pool, { scope: SCOPE, key: KEY, request: {} }, createBuyer('a'));
    await runIdempotent(pool, { scope: SCOPE, key: `${KEY}-2`, request: {} }, createBuyer('b'));
    await pool.query(
      `UPDATE idempotency_keys SET expires_at = now() - interval '1 second' WHERE key = $1`,
      [KEY],
    );

    expect(await purgeExpiredIdempotencyKeys(pool)).toBe(1);
    expect(await keyCount()).toBe(1);
  });
});

describe('requestFingerprint', () => {
  it('ignores key order and undefined fields but not values', () => {
    expect(requestFingerprint({ a: 1, b: undefined, c: { d: 2, e: 3 } })).toBe(
      requestFingerprint({ c: { e: 3, d: 2 }, a: 1 }),
    );
    expect(requestFingerprint({ a: 1 })).not.toBe(requestFingerprint({ a: 2 }));
    expect(requestFingerprint([1, 2])).not.toBe(requestFingerprint([2, 1]));
  });
});
