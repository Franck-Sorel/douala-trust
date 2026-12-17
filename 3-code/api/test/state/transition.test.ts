import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { isUniqueViolation, withTransaction } from '../../src/db/transaction.js';
import { AppError } from '../../src/errors.js';
import { appendHistoryEvent, type Actor } from '../../src/state/history.js';
import { applyTransition } from '../../src/state/transition.js';
import { migratedTestDatabase, TEST_DATABASE_URL } from '../db/test-database.js';

let pool: pg.Pool;
let buyer: Actor;
let requestId: string;

async function one<T extends pg.QueryResultRow>(sql: string, params: unknown[] = []): Promise<T> {
  const { rows } = await pool.query<T>(sql, params);
  const [row] = rows;
  if (row === undefined) {
    throw new Error('expected a row');
  }
  return row;
}

async function requestRow(): Promise<{ state: string; version: number }> {
  return one('SELECT state, version FROM verification_requests WHERE id = $1', [requestId]);
}

async function events(): Promise<{ event_type: string; sequence: string; payload: unknown }[]> {
  const { rows } = await pool.query<{ event_type: string; sequence: string; payload: unknown }>(
    `SELECT event_type, sequence, payload FROM history_events
     WHERE aggregate_id = $1 ORDER BY sequence`,
    [requestId],
  );
  return rows;
}

function errorCode(error: unknown): string | undefined {
  return error instanceof AppError ? error.code : undefined;
}

beforeAll(() => {
  pool = new pg.Pool({ connectionString: TEST_DATABASE_URL });
});

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await migratedTestDatabase();
  const user = await one<{ id: string }>(
    `INSERT INTO users (role, phone) VALUES ('buyer', '+237600000000') RETURNING id`,
  );
  buyer = { id: user.id, type: 'buyer' };
  const request = await one<{ id: string }>(
    `INSERT INTO verification_requests (buyer_id, product_description, location)
     VALUES ($1, 'iPhone 13', 'Douala') RETURNING id`,
    [user.id],
  );
  requestId = request.id;
});

describe('applyTransition', () => {
  it('writes the new state, bumps the version and records the event atomically', async () => {
    const result = await withTransaction(pool, (client) =>
      applyTransition(client, {
        aggregate: 'verification_request',
        id: requestId,
        command: 'set_requirements',
        actor: buyer,
        payload: { requirement_count: 2 },
      }),
    );

    expect(result).toMatchObject({ from: 'CREATED', to: 'REQUIREMENTS_SET', version: 2 });
    expect(result.event).toMatchObject({ eventType: 'REQUIREMENTS_SET', sequence: 1 });
    expect(await requestRow()).toEqual({ state: 'REQUIREMENTS_SET', version: 2 });
    expect(await events()).toEqual([
      {
        event_type: 'REQUIREMENTS_SET',
        sequence: '1',
        payload: { from: 'CREATED', to: 'REQUIREMENTS_SET', requirement_count: 2 },
      },
    ]);
  });

  it('orders successive events of one aggregate by sequence', async () => {
    for (const command of ['set_requirements', 'send_offers'] as const) {
      await withTransaction(pool, (client) =>
        applyTransition(client, {
          aggregate: 'verification_request',
          id: requestId,
          command,
          actor: buyer,
        }),
      );
    }
    expect((await events()).map((event) => [event.event_type, event.sequence])).toEqual([
      ['REQUIREMENTS_SET', '1'],
      ['OFFERS_SENT', '2'],
    ]);
  });

  it('rejects an invalid transition and writes nothing', async () => {
    const attempt = withTransaction(pool, (client) =>
      applyTransition(client, {
        aggregate: 'verification_request',
        id: requestId,
        command: 'assign_verifier',
        actor: buyer,
      }),
    );

    await expect(attempt).rejects.toSatisfy(
      (error: unknown) => errorCode(error) === 'INVALID_STATE_TRANSITION',
    );
    expect(await requestRow()).toEqual({ state: 'CREATED', version: 1 });
    expect(await events()).toEqual([]);
  });

  it('fails with CONFLICT when the caller expected an older version', async () => {
    const attempt = withTransaction(pool, (client) =>
      applyTransition(client, {
        aggregate: 'verification_request',
        id: requestId,
        command: 'set_requirements',
        actor: buyer,
        expectedVersion: 7,
      }),
    );

    await expect(attempt).rejects.toSatisfy((error: unknown) => errorCode(error) === 'CONFLICT');
    expect(await requestRow()).toEqual({ state: 'CREATED', version: 1 });
  });

  it('fails with NOT_FOUND for an unknown id', async () => {
    const attempt = withTransaction(pool, (client) =>
      applyTransition(client, {
        aggregate: 'verification_request',
        id: '00000000-0000-4000-8000-000000000000',
        command: 'set_requirements',
        actor: buyer,
      }),
    );
    await expect(attempt).rejects.toSatisfy((error: unknown) => errorCode(error) === 'NOT_FOUND');
  });

  it('rolls back the state change when a later write of the same command fails', async () => {
    const attempt = withTransaction(pool, async (client) => {
      await applyTransition(client, {
        aggregate: 'verification_request',
        id: requestId,
        command: 'set_requirements',
        actor: buyer,
      });
      throw new Error('requirement insert failed');
    });

    await expect(attempt).rejects.toThrow('requirement insert failed');
    expect(await requestRow()).toEqual({ state: 'CREATED', version: 1 });
    expect(await events()).toEqual([]);
  });

  it('lets only one of two concurrent identical commands succeed; the other is re-validated', async () => {
    const run = (): Promise<unknown> =>
      withTransaction(pool, (client) =>
        applyTransition(client, {
          aggregate: 'verification_request',
          id: requestId,
          command: 'set_requirements',
          actor: buyer,
        }),
      );

    const outcomes = await Promise.allSettled([run(), run()]);

    expect(outcomes.filter((outcome) => outcome.status === 'fulfilled')).toHaveLength(1);
    const [rejected] = outcomes.filter((outcome) => outcome.status === 'rejected');
    expect(errorCode(rejected?.reason)).toBe('INVALID_STATE_TRANSITION');
    expect(await requestRow()).toEqual({ state: 'REQUIREMENTS_SET', version: 2 });
    expect(await events()).toHaveLength(1);
  });

  it('writes allowlisted columns with the transition and refuses others', async () => {
    const verifierUser = await one<{ id: string }>(
      `INSERT INTO users (role, phone) VALUES ('verifier', '+237611111111') RETURNING id`,
    );
    const verifier = await one<{ id: string }>(
      'INSERT INTO verifiers (user_id) VALUES ($1) RETURNING id',
      [verifierUser.id],
    );
    const offer = await one<{ id: string }>(
      `INSERT INTO offers (request_id, verifier_id, expires_at)
       VALUES ($1, $2, now() + interval '24 hours') RETURNING id`,
      [requestId, verifier.id],
    );
    const claimedAt = new Date('2026-12-16T09:00:00.000Z');
    const actor: Actor = { id: verifierUser.id, type: 'verifier' };

    await withTransaction(pool, (client) =>
      applyTransition(client, {
        aggregate: 'offer',
        id: offer.id,
        command: 'claim',
        actor,
        set: { claimed_at: claimedAt },
      }),
    );
    expect(
      await one('SELECT status, version, claimed_at FROM offers WHERE id = $1', [offer.id]),
    ).toEqual({ status: 'CLAIMED', version: 2, claimed_at: claimedAt });

    const forbidden = withTransaction(pool, (client) =>
      applyTransition(client, {
        aggregate: 'verifier',
        id: verifier.id,
        command: 'claim_job',
        actor,
        set: { user_id: buyer.id } as never,
      }),
    );
    await expect(forbidden).rejects.toThrow(/user_id cannot be set by a verifier transition/);
  });
});

describe('appendHistoryEvent', () => {
  it('records a creation event as sequence 1 with no actor for system changes', async () => {
    const event = await withTransaction(pool, (client) =>
      appendHistoryEvent(client, {
        eventType: 'REQUEST_CREATED',
        aggregateType: 'verification_request',
        aggregateId: requestId,
        actor: { id: null, type: 'system' },
      }),
    );
    expect(event).toMatchObject({ eventType: 'REQUEST_CREATED', sequence: 1 });
    expect(event.occurredAt).toBeInstanceOf(Date);
  });
});

describe('isUniqueViolation', () => {
  it('recognises a named unique index violation', async () => {
    const error = await pool
      .query(
        `INSERT INTO history_events (event_type, aggregate_type, aggregate_id, sequence, actor_type)
         VALUES ('A', 'x', $1, 1, 'system'), ('B', 'x', $1, 1, 'system')`,
        [requestId],
      )
      .catch((caught: unknown) => caught);

    expect(isUniqueViolation(error)).toBe(true);
    expect(
      isUniqueViolation(error, 'history_events_aggregate_type_aggregate_id_sequence_key'),
    ).toBe(true);
    expect(isUniqueViolation(error, 'offers_one_claim_per_request')).toBe(false);
    expect(isUniqueViolation(new Error('other'))).toBe(false);
  });
});
