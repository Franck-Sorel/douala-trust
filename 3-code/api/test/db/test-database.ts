import pg from 'pg';

import { migrate } from '../../src/db/migrate.js';

/** Integration tests use a dedicated database, never the dev one (DEC-dev-toolchain). */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgres://douala:douala_dev@localhost:5432/douala_trust_test';

function assertTestDatabase(url: string): void {
  const name = new URL(url).pathname.replace(/^\//, '');
  if (!name.endsWith('_test')) {
    throw new Error(`Refusing to reset non-test database "${name}" (name must end in _test)`);
  }
}

/** Drops everything in the test database's public schema. */
export async function resetTestDatabase(): Promise<void> {
  assertTestDatabase(TEST_DATABASE_URL);
  const client = new pg.Client({ connectionString: TEST_DATABASE_URL });
  await client.connect();
  try {
    await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  } finally {
    await client.end();
  }
}

/** Fresh test database with every migration applied. */
export async function migratedTestDatabase(): Promise<void> {
  await resetTestDatabase();
  await migrate({ databaseUrl: TEST_DATABASE_URL, direction: 'up' });
}
