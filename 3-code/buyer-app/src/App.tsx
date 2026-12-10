import type { ApiClient } from './api/client';
import { DraftForm } from './components/draft/DraftForm';
import { HealthIndicator } from './components/HealthIndicator';
import { browserDraftStorage, type DraftStorage } from './draft/storage';

const defaultDraftStorage = browserDraftStorage();

export function App({
  client,
  draftStorage = defaultDraftStorage,
}: {
  client: ApiClient;
  draftStorage?: DraftStorage;
}) {
  return (
    <div className="app">
      <header className="app__header">
        <h1>Douala Trust</h1>
        <p className="app__tagline">
          Have an independent verifier in Douala inspect a product for you, and review the evidence
          before you decide.
        </p>
        <HealthIndicator client={client} />
      </header>
      <main className="app__main">
        <DraftForm storage={draftStorage} />
      </main>
    </div>
  );
}
