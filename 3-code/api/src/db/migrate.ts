import { fileURLToPath } from 'node:url';

import { runner } from 'node-pg-migrate';

/** SQL migration files (DEC-dev-toolchain). Applied files are never edited: add a new one. */
export const MIGRATIONS_DIR = fileURLToPath(new URL('../../migrations', import.meta.url));

export type MigrationDirection = 'up' | 'down';

export interface MigrateOptions {
  databaseUrl: string;
  direction: MigrationDirection;
  /** Number of migrations to apply; default: all pending for `up`, one for `down`. */
  count?: number | undefined;
  log?: (message: string) => void;
}

/** Runs migrations and returns the names of the migrations applied or reverted. */
export async function migrate(options: MigrateOptions): Promise<string[]> {
  const applied = await runner({
    databaseUrl: options.databaseUrl,
    dir: MIGRATIONS_DIR,
    direction: options.direction,
    count: options.count ?? (options.direction === 'up' ? Infinity : 1),
    migrationsTable: 'pgmigrations',
    checkOrder: true,
    singleTransaction: true,
    log: options.log ?? (() => undefined),
  });
  return applied.map((migration) => migration.name);
}
