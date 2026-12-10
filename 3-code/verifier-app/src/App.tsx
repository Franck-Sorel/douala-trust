import type { ApiClient } from './api/client';
import { HealthIndicator } from './components/HealthIndicator';

export function App({ client }: { client: ApiClient }) {
  return (
    <div className="app">
      <header className="app__header">
        <h1>Douala Trust — Verifier</h1>
        <p className="app__tagline">
          Inspect products for remote buyers and record what you observe, with evidence.
        </p>
      </header>
      <main className="app__main">
        <HealthIndicator client={client} />
      </main>
    </div>
  );
}
