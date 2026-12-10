import type { FastifyPluginAsync } from 'fastify';

export interface HealthRouteOptions {
  now: () => Date;
}

export interface HealthResponse {
  status: 'ok';
  service: 'douala-trust-api';
  /** Server time, canonical UTC ISO-8601 (DEC-time-semantics). */
  time: string;
}

/** Liveness probe: answers when the process can serve HTTP. Dependency readiness is separate. */
export const healthRoutes: FastifyPluginAsync<HealthRouteOptions> = async (app, options) => {
  app.get('/health', async (): Promise<HealthResponse> => ({
    status: 'ok',
    service: 'douala-trust-api',
    time: options.now().toISOString(),
  }));
};
