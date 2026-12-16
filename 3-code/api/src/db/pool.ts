import pg from 'pg';

/** Connection pool to the authoritative Postgres (DEC-authoritative-single-source). */
export function createPool(databaseUrl: string): pg.Pool {
  return new pg.Pool({ connectionString: databaseUrl });
}
