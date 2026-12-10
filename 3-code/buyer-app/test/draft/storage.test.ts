import { describe, expect, it } from 'vitest';

import { emptyDraft } from '../../src/draft/model';
import {
  createDraftStorage,
  DRAFT_STORAGE_KEY,
  parseDraft,
  type KeyValueStore,
} from '../../src/draft/storage';

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

describe('draft storage', () => {
  it('round-trips a draft on the device', () => {
    const store = memoryStore();
    const storage = createDraftStorage(store);
    const draft = emptyDraft();

    storage.save(draft);

    expect(storage.load()).toEqual(draft);
    expect(store.data.has(DRAFT_STORAGE_KEY)).toBe(true);
  });

  it('clears the draft', () => {
    const store = memoryStore();
    const storage = createDraftStorage(store);
    storage.save(emptyDraft());

    storage.clear();

    expect(storage.load()).toBeUndefined();
  });

  it.each([
    ['not JSON', '{oops'],
    ['wrong schema', JSON.stringify({ schema: 2 })],
    [
      'bad priority',
      JSON.stringify({
        ...emptyDraft(),
        requirements: [{ ...emptyDraft().requirements[0], priority: 'urgent' }],
      }),
    ],
  ])('ignores a stored draft that is %s', (_, raw) => {
    expect(parseDraft(raw)).toBeUndefined();
  });

  it('keeps working when storage is unavailable', () => {
    const storage = createDraftStorage({
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {
        throw new Error('denied');
      },
    });

    expect(() => storage.save(emptyDraft())).not.toThrow();
    expect(storage.load()).toBeUndefined();
    expect(() => storage.clear()).not.toThrow();
  });
});
