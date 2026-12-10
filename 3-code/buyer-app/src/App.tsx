import type { ApiClient } from './api/client';
import { HealthIndicator } from './components/HealthIndicator';

export function App({ client }: { client: ApiClient }) {
  return (
    <div className="app">
      <header className="app__header">
        <h1>Douala Trust</h1>
        <p className="app__tagline">
          Have an independent verifier in Douala inspect a product for you, and review the evidence
          before you decide.
        </p>
      </header>
      <main className="app__main">
        <HealthIndicator client={client} />
      </main>
    </div>
  );
}
