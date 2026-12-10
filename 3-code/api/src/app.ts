import cors from '@fastify/cors';
import Fastify, { type FastifyInstance } from 'fastify';

import type { AppConfig } from './config.js';
import { registerErrorHandling } from './plugins/error-handler.js';
import { healthRoutes } from './routes/health.js';

export interface AppDependencies {
  /** Server clock; injectable so tests can pin time (DEC-time-semantics: server time is authoritative). */
  now?: () => Date;
}

export async function buildApp(
  config: AppConfig,
  deps: AppDependencies = {},
): Promise<FastifyInstance> {
  const app = Fastify({
    logger: config.NODE_ENV === 'test' ? false : { level: config.LOG_LEVEL },
  });

  registerErrorHandling(app);
  await app.register(cors, { origin: config.CORS_ORIGINS });
  await app.register(healthRoutes, { now: deps.now ?? (() => new Date()) });

  return app;
}
