/** Wires the store to the browser (localStorage) and the validated data defaults. */
import { diagnosis, gamification } from '../data/index.ts';
import { initialState, type AppState } from './appState.ts';
import { createAppStore, type AppStore } from './store.ts';
import { browserStore, memoryStore } from './storage.ts';

/**
 * Developer-only data (data/dev) is deliberately not imported here so it stays out of the
 * user-facing bundle; the developer screen applies its own defaults when opened.
 */
export function defaultState(): AppState {
  return initialState({
    answers: diagnosis.defaultAnswers,
    hp: gamification.hp.default,
    businessSelectedIds: [],
  });
}

export function createBrowserAppStore(): AppStore {
  const local = browserStore();
  return createAppStore({
    store: local ?? memoryStore(),
    persistent: local !== null,
    fallback: defaultState,
  });
}
