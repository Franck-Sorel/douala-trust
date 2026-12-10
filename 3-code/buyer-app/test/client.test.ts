import { describe, expect, it, vi } from 'vitest';

import { ApiError, createApiClient, type FetchLike } from '../src/api/client';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('createApiClient', () => {
  it('calls /health on the configured base URL', async () => {
    const fetchMock = vi.fn<FetchLike>(async () =>
      jsonResponse(200, {
        status: 'ok',
        service: 'douala-trust-api',
        time: '2026-12-10T00:00:00.000Z',
      }),
    );
    const client = createApiClient('http://api.test/', fetchMock);

    const health = await client.health();

    expect(fetchMock).toHaveBeenCalledWith('http://api.test/health', expect.any(Object));
    expect(health.status).toBe('ok');
  });

  it('maps the API error envelope to ApiError', async () => {
    const fetchMock = vi.fn<FetchLike>(async () =>
      jsonResponse(409, {
        error: 'ALREADY_ASSIGNED',
        message: 'Another verifier claimed this job',
      }),
    );
    const client = createApiClient('http://api.test', fetchMock);

    await expect(client.health()).rejects.toMatchObject({
      name: 'ApiError',
      status: 409,
      code: 'ALREADY_ASSIGNED',
    });
  });

  it('reports non-envelope failures as UNKNOWN_ERROR', async () => {
    const fetchMock = vi.fn<FetchLike>(async () => new Response('oops', { status: 502 }));
    const client = createApiClient('http://api.test', fetchMock);

    const error = await client.health().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe('UNKNOWN_ERROR');
  });
});
