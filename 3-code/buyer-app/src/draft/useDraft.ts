import { useCallback, useEffect, useReducer, type Dispatch } from 'react';

import { emptyDraft, type RequestDraft } from './model';
import { draftReducer, type DraftAction } from './reducer';
import type { DraftStorage } from './storage';

export interface UseDraft {
  draft: RequestDraft;
  dispatch: Dispatch<DraftAction>;
  discard: () => void;
}

/** Draft state that autosaves to the device on every change. */
export function useDraft(storage: DraftStorage): UseDraft {
  const [draft, dispatch] = useReducer(
    draftReducer,
    undefined,
    () => storage.load() ?? emptyDraft(),
  );

  useEffect(() => {
    storage.save(draft);
  }, [draft, storage]);

  const discard = useCallback(() => {
    storage.clear();
    dispatch({ type: 'reset' });
  }, [storage]);

  return { draft, dispatch, discard };
}
