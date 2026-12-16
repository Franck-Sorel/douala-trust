// Usage: npm run migrate:up [-- <count>] | npm run migrate:down [-- <count>]
import { loadConfig } from '../config.js';
import { migrate, type MigrationDirection } from './migrate.js';

function parseArgs(argv: string[]): { direction: MigrationDirection; count?: number } {
  const [direction, countArg] = argv;
  if (direction !== 'up' && direction !== 'down') {
    throw new Error('Usage: migrate-cli.ts <up|down> [count]');
  }
  if (countArg === undefined) {
    return { direction };
  }
  const count = Number(countArg);
  if (!Number.isInteger(count) || count < 1) {
    throw new Error(`Invalid migration count: ${countArg}`);
  }
  return { direction, count };
}

try {
  const { direction, count } = parseArgs(process.argv.slice(2));
  const { DATABASE_URL } = loadConfig();
  const names = await migrate({ databaseUrl: DATABASE_URL, direction, count });
  console.log(
    names.length === 0 ? 'No migrations to run.' : `Migrated ${direction}: ${names.join(', ')}`,
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
