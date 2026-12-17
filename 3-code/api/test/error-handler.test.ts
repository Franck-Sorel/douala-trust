import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import {
  alreadyAssigned,
  invalidStateTransition,
  notFound,
  versionConflict,
} from '../src/errors.js';
import { parseInput } from '../src/validation.js';

describe('error envelope', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildApp(loadConfig({ NODE_ENV: 'test' }));
    app.get('/t/invalid-transition', async () => {
      throw invalidStateTransition('verification request', 'ASSIGNED', 'send offers for');
    });
    app.get('/t/already-assigned', async () => {
      throw alreadyAssigned();
    });
    app.get('/t/conflict', async () => {
      throw versionConflict('offer', 'o-1');
    });
    app.get('/t/missing', async () => {
      throw notFound('Verification request', 'r-1');
    });
    app.post('/t/zod', async (request) => {
      parseInput(z.object({ verifier_ids: z.array(z.string()).max(3) }), request.body);
      return { ok: true };
    });
    app.post(
      '/t/schema',
      {
        schema: {
          body: { type: 'object', required: ['name'], properties: { name: { type: 'string' } } },
        },
      },
      async () => ({ ok: true }),
    );
    app.get('/t/crash', async () => {
      throw new Error('database password is hunter2');
    });
  });

  afterEach(async () => {
    await app.close();
  });

  it.each([
    ['/t/invalid-transition', 400, 'INVALID_STATE_TRANSITION'],
    ['/t/already-assigned', 409, 'ALREADY_ASSIGNED'],
    ['/t/conflict', 409, 'CONFLICT'],
    ['/t/missing', 404, 'NOT_FOUND'],
  ])('maps %s to %i %s', async (url, status, code) => {
    const response = await app.inject({ method: 'GET', url });

    expect(response.statusCode).toBe(status);
    expect(response.json()).toMatchObject({ error: code, message: expect.any(String) });
  });

  it('includes the rejected transition in detail', async () => {
    const response = await app.inject({ method: 'GET', url: '/t/invalid-transition' });

    expect(response.json().detail).toEqual({
      entity: 'verification request',
      from: 'ASSIGNED',
      command: 'send offers for',
    });
  });

  it('returns 422 VALIDATION_FAILED with field issues for Zod-validated input', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/t/zod',
      payload: { verifier_ids: ['v1', 'v2', 'v3', 'v4'] },
    });

    expect(response.statusCode).toBe(422);
    const body = response.json();
    expect(body.error).toBe('VALIDATION_FAILED');
    expect(body.detail.issues[0].path).toBe('verifier_ids');
  });

  it('returns 422 VALIDATION_FAILED for Fastify schema validation', async () => {
    const response = await app.inject({ method: 'POST', url: '/t/schema', payload: {} });

    expect(response.statusCode).toBe(422);
    expect(response.json().error).toBe('VALIDATION_FAILED');
  });

  it('returns 422 VALIDATION_FAILED for malformed JSON', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/t/zod',
      headers: { 'content-type': 'application/json' },
      payload: '{not json',
    });

    expect(response.statusCode).toBe(422);
    expect(response.json().error).toBe('VALIDATION_FAILED');
  });

  it('returns 404 NOT_FOUND envelope for unknown routes', async () => {
    const response = await app.inject({ method: 'GET', url: '/nope' });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: 'NOT_FOUND' });
  });

  it('hides internal error details behind 500 INTERNAL_ERROR', async () => {
    const response = await app.inject({ method: 'GET', url: '/t/crash' });

    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({ error: 'INTERNAL_ERROR', message: 'Internal server error' });
    expect(response.body).not.toContain('hunter2');
  });
});
