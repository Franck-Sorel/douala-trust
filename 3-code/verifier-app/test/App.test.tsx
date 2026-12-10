import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { ApiClient } from '../src/api/client';
import { App } from '../src/App';

const onlineClient: ApiClient = {
  health: async () => ({
    status: 'ok',
    service: 'douala-trust-api',
    time: '2026-12-10T00:00:00.000Z',
  }),
};

const offlineClient: ApiClient = {
  health: async () => {
    throw new Error('network down');
  },
};

describe('Verifier app shell', () => {
  it('shows the service as online when the API is healthy', async () => {
    render(<App client={onlineClient} />);

    expect(await screen.findByText('Service online')).toBeInTheDocument();
  });

  it('shows the service as unreachable when the API cannot be reached', async () => {
    render(<App client={offlineClient} />);

    expect(await screen.findByText(/Service unreachable/)).toBeInTheDocument();
  });

  it('frames the verifier as an observer recording evidence, not a certifier', () => {
    render(<App client={onlineClient} />);

    const text = document.body.textContent ?? '';
    expect(text).toMatch(/record what you observe/i);
    expect(text).not.toMatch(/guarantee|certif|approve/i);
  });
});
