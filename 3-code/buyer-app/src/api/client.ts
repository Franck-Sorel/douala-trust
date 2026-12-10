/** Machine-readable error envelope returned by the API (2-design/api.md, Conventions). */
export interface ApiErrorBody {
  error: string;
  message: string;
  detail?: unknown;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly detail?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface HealthResponse {
  status: 'ok';
  service: string;
  time: string;
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface ApiClient {
  health(): Promise<HealthResponse>;
}

function isErrorBody(value: unknown): value is ApiErrorBody {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Record<string, unknown>).error === 'string' &&
    typeof (value as Record<string, unknown>).message === 'string'
  );
}

export function createApiClient(baseUrl: string, fetchImpl: FetchLike = fetch): ApiClient {
  const root = baseUrl.replace(/\/+$/, '');

  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetchImpl(`${root}${path}`, {
      ...init,
      headers: { Accept: 'application/json', ...init?.headers },
    });
    const body: unknown = await response.json().catch(() => undefined);
    if (!response.ok) {
      if (isErrorBody(body)) {
        throw new ApiError(response.status, body.error, body.message, body.detail);
      }
      throw new ApiError(response.status, 'UNKNOWN_ERROR', `Request failed (${response.status})`);
    }
    return body as T;
  }

  return {
    health: () => request<HealthResponse>('/health'),
  };
}
