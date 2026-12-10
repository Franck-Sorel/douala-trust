import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';

import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';

describe('GET /health', () => {
  let app: FastifyInstance | undefined;

  afterEach(async () => {
    await app?.close();
  });

  it('reports ok with server time in UTC ISO-8601', async () => {
    const fixed = new Date('2026-12-10T08:30:00.000Z');
    app = await buildApp(loadConfig({ NODE_ENV: 'test' }), { now: () => fixed });

    const response = await app.inject({ method: 'GET', url: '/health' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      status: 'ok',
      service: 'douala-trust-api',
      time: '2026-12-10T08:30:00.000Z',
    });
  });

  it('allows configured app origins via CORS', async () => {
    app = await buildApp(loadConfig({ NODE_ENV: 'test', CORS_ORIGINS: 'http://buyer.test' }));

    const response = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { origin: 'http://buyer.test' },
    });

    expect(response.headers['access-control-allow-origin']).toBe('http://buyer.test');
  });

  it('does not grant CORS to unknown origins', async () => {
    app = await buildApp(loadConfig({ NODE_ENV: 'test', CORS_ORIGINS: 'http://buyer.test' }));

    const response = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { origin: 'http://evil.test' },
    });

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('loadConfig', () => {
  it('rejects an invalid port', () => {
    expect(() => loadConfig({ PORT: 'not-a-port' })).toThrow(/Invalid API configuration/);
  });
});
