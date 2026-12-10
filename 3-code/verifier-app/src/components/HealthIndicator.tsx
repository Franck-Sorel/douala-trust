import { useEffect, useState } from 'react';

import type { ApiClient } from '../api/client';

type HealthState = { kind: 'checking' } | { kind: 'online' } | { kind: 'offline' };

const LABELS: Record<HealthState['kind'], string> = {
  checking: 'Checking connection…',
  online: 'Service online',
  offline: 'Service unreachable — check your connection',
};

export function HealthIndicator({ client }: { client: ApiClient }) {
  const [state, setState] = useState<HealthState>({ kind: 'checking' });

  useEffect(() => {
    let cancelled = false;
    client
      .health()
      .then(() => !cancelled && setState({ kind: 'online' }))
      .catch(() => !cancelled && setState({ kind: 'offline' }));
    return () => {
      cancelled = true;
    };
  }, [client]);

  return (
    <p className={`health health--${state.kind}`} role="status">
      {LABELS[state.kind]}
    </p>
  );
}
