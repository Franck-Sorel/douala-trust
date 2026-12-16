import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { migrate } from '../../src/db/migrate.js';
import { migratedTestDatabase, resetTestDatabase, TEST_DATABASE_URL } from './test-database.js';

const EPIC_1_TABLES = [
  'history_events',
  'idempotency_keys',
  'offers',
  'requirements',
  'users',
  'verification_requests',
  'verifiers',
];

let pool: pg.Pool;

function firstRow<T>(rows: T[]): T {
  const [row] = rows;
  if (row === undefined) {
    throw new Error('expected a returned row');
  }
  return row;
}

async function tableNames(): Promise<string[]> {
  const { rows } = await pool.query<{ table_name: string }>(
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = 'public' AND table_name <> 'pgmigrations' ORDER BY table_name`,
  );
  return rows.map((row) => row.table_name);
}

async function insertUser(role = 'buyer', phone = '+237600000000'): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    'INSERT INTO users (role, phone) VALUES ($1, $2) RETURNING id',
    [role, phone],
  );
  return firstRow(rows).id;
}

async function insertVerifier(): Promise<string> {
  const userId = await insertUser('verifier', '+237611111111');
  const { rows } = await pool.query<{ id: string }>(
    'INSERT INTO verifiers (user_id) VALUES ($1) RETURNING id',
    [userId],
  );
  return firstRow(rows).id;
}

async function insertRequest(buyerId: string): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO verification_requests (buyer_id, product_description, location, state)
     VALUES ($1, 'iPhone 13, 128GB', 'Douala', 'REQUIREMENTS_SET') RETURNING id`,
    [buyerId],
  );
  return firstRow(rows).id;
}

interface RequirementInput {
  description?: string;
  expected_result?: string;
  test_method?: string;
  required_evidence?: string[];
  priority?: string;
}

async function insertRequirement(
  requestId: string,
  createdBy: string,
  overrides: RequirementInput = {},
): Promise<{ id: string; version: number }> {
  const values = {
    description: 'Screen has no cracks',
    expected_result: 'intact',
    test_method: 'visual inspection',
    required_evidence: ['photo'],
    priority: 'high',
    ...overrides,
  };
  const { rows } = await pool.query<{ id: string; version: number }>(
    `INSERT INTO requirements
       (request_id, position, description, expected_result, test_method, required_evidence,
        priority, created_by)
     VALUES ($1, 0, $2, $3, $4, $5, $6, $7) RETURNING id, version`,
    [
      requestId,
      values.description,
      values.expected_result,
      values.test_method,
      values.required_evidence,
      values.priority,
      createdBy,
    ],
  );
  return firstRow(rows);
}

beforeAll(async () => {
  await resetTestDatabase();
  pool = new pg.Pool({ connectionString: TEST_DATABASE_URL });
});

afterAll(async () => {
  await pool.end();
});

describe('migrations', () => {
  it('apply every migration, revert them all, and re-apply cleanly', async () => {
    const applied = await migrate({ databaseUrl: TEST_DATABASE_URL, direction: 'up' });
    expect(applied).toEqual([
      '1797428207438_epic-1-initial-schema',
      '1797428942408_idempotency-keys',
    ]);
    expect(await tableNames()).toEqual(EPIC_1_TABLES);

    await migrate({ databaseUrl: TEST_DATABASE_URL, direction: 'down', count: Infinity });
    expect(await tableNames()).toEqual([]);

    await migrate({ databaseUrl: TEST_DATABASE_URL, direction: 'up' });
    expect(await tableNames()).toEqual(EPIC_1_TABLES);
  });

  it('report nothing to do when already up to date', async () => {
    await migratedTestDatabase();
    expect(await migrate({ databaseUrl: TEST_DATABASE_URL, direction: 'up' })).toEqual([]);
  });
});

describe('Epic 1 schema', () => {
  let buyerId: string;
  let requestId: string;

  beforeEach(async () => {
    await migratedTestDatabase();
    buyerId = await insertUser();
    requestId = await insertRequest(buyerId);
  });

  describe('requirements', () => {
    // Verifies: REQ-F-requirements-first-class/AC-req-structured
    it('store description, expected result, test method, required evidence and priority', async () => {
      await insertRequirement(requestId, buyerId, { required_evidence: ['photo', 'video'] });

      const { rows } = await pool.query(
        `SELECT description, expected_result, test_method, required_evidence, priority, version
         FROM requirements WHERE request_id = $1`,
        [requestId],
      );
      expect(rows).toEqual([
        {
          description: 'Screen has no cracks',
          expected_result: 'intact',
          test_method: 'visual inspection',
          required_evidence: ['photo', 'video'],
          priority: 'high',
          version: 1,
        },
      ]);
    });

    // Verifies: REQ-F-requirements-first-class/AC-req-structured
    it.each<[string, RequirementInput]>([
      ['an empty description', { description: '' }],
      ['an empty expected result', { expected_result: '' }],
      ['an empty test method', { test_method: '' }],
      ['no required evidence', { required_evidence: [] }],
      ['an unknown evidence type', { required_evidence: ['audio'] }],
      ['an unknown priority', { priority: 'urgent' }],
    ])('reject a requirement with %s', async (_label, overrides) => {
      await expect(insertRequirement(requestId, buyerId, overrides)).rejects.toThrow(
        /violates check constraint/,
      );
    });

    // Verifies: REQ-F-requirements-first-class/AC-req-frozen
    it('cannot be edited or deleted in place', async () => {
      const { id } = await insertRequirement(requestId, buyerId);

      await expect(
        pool.query(`UPDATE requirements SET description = 'changed' WHERE id = $1`, [id]),
      ).rejects.toThrow(/append-only/);
      await expect(pool.query('DELETE FROM requirements WHERE id = $1', [id])).rejects.toThrow(
        /append-only/,
      );
    });

    // Verifies: REQ-F-requirements-first-class/AC-req-frozen, REQ-F-requirements-first-class/AC-req-versioned
    it('change by appending a new version with a reason, preserving the original', async () => {
      const { id } = await insertRequirement(requestId, buyerId);

      await pool.query(
        `INSERT INTO requirements
           (id, version, request_id, set_version, position, description, expected_result,
            test_method, required_evidence, priority, created_by, change_reason)
         SELECT id, 2, request_id, 2, position, 'Screen and frame have no cracks',
                expected_result, test_method, required_evidence, priority, $2, 'buyer clarified'
         FROM requirements WHERE id = $1 AND version = 1`,
        [id, buyerId],
      );

      const { rows } = await pool.query(
        'SELECT version, description FROM requirements WHERE id = $1 ORDER BY version',
        [id],
      );
      expect(rows).toEqual([
        { version: 1, description: 'Screen has no cracks' },
        { version: 2, description: 'Screen and frame have no cracks' },
      ]);
    });

    it('require a change reason for any version after the first', async () => {
      const { id } = await insertRequirement(requestId, buyerId);

      await expect(
        pool.query(
          `INSERT INTO requirements
             (id, version, request_id, position, description, expected_result, test_method,
              required_evidence, priority, created_by)
           VALUES ($1, 2, $2, 0, 'x', 'y', 'z', '{photo}', 'low', $3)`,
          [id, requestId, buyerId],
        ),
      ).rejects.toThrow(/violates check constraint/);
    });
  });

  describe('history_events', () => {
    async function appendEvent(sequence: number): Promise<string> {
      const { rows } = await pool.query<{ id: string }>(
        `INSERT INTO history_events (event_type, aggregate_type, aggregate_id, sequence, actor_id, actor_type)
         VALUES ('REQUEST_CREATED', 'verification_request', $1, $2, $3, 'buyer') RETURNING id`,
        [requestId, sequence, buyerId],
      );
      return firstRow(rows).id;
    }

    it('are append-only', async () => {
      const id = await appendEvent(1);

      await expect(
        pool.query(`UPDATE history_events SET event_type = 'OTHER' WHERE id = $1`, [id]),
      ).rejects.toThrow(/append-only/);
      await expect(pool.query('DELETE FROM history_events WHERE id = $1', [id])).rejects.toThrow(
        /append-only/,
      );
    });

    it('reject a duplicate sequence for the same aggregate', async () => {
      await appendEvent(1);
      await expect(appendEvent(1)).rejects.toThrow(/duplicate key/);
      await expect(appendEvent(2)).resolves.toBeTypeOf('string');
    });
  });

  describe('offers', () => {
    async function insertOffer(verifierId: string, status = 'PENDING'): Promise<void> {
      await pool.query(
        `INSERT INTO offers (request_id, verifier_id, status, expires_at, claimed_at)
         VALUES ($1, $2, $3, now() + interval '24 hours',
                 CASE WHEN $3 = 'CLAIMED' THEN now() END)`,
        [requestId, verifierId, status],
      );
    }

    it('allow at most one claimed offer per request', async () => {
      await insertOffer(await insertVerifier(), 'CLAIMED');
      await expect(insertOffer(await insertVerifier(), 'CLAIMED')).rejects.toThrow(
        /offers_one_claim_per_request/,
      );
    });

    it('allow at most one pending offer per verifier and request', async () => {
      const verifierId = await insertVerifier();
      await insertOffer(verifierId);
      await expect(insertOffer(verifierId)).rejects.toThrow(/offers_one_pending_per_verifier/);
    });
  });

  it('restrict verifier availability to the four known statuses', async () => {
    const userId = await insertUser('verifier');
    await expect(
      pool.query(`INSERT INTO verifiers (user_id, availability_status) VALUES ($1, 'RANKED')`, [
        userId,
      ]),
    ).rejects.toThrow(/violates check constraint/);
  });

  it('restrict request state to the transaction state machine', async () => {
    await expect(
      pool.query(`UPDATE verification_requests SET state = 'COMPLETED' WHERE id = $1`, [requestId]),
    ).rejects.toThrow(/violates check constraint/);
  });

  it('treat phone as non-unique contact data', async () => {
    await expect(insertUser('buyer', '+237600000000')).resolves.toBeTypeOf('string');
  });
});
