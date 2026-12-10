/**
 * App-wide state container: holds AppState in memory, persists every update, and notifies
 * subscribers (used by React through useSyncExternalStore in ./AppStateProvider.tsx).
 */
import type { AppState } from './appState.ts';
import { loadState, saveState, type KeyValueStore, type LoadResult } from './storage.ts';

export interface AppStore {
  getState(): AppState;
  update(updater: (state: AppState) => AppState): void;
  /** Replace everything (import, or after deleting all data). */
  replace(state: AppState): void;
  subscribe(listener: () => void): () => void;
  /** How the state was loaded at start-up. */
  readonly loadResult: LoadResult;
  /** Last save error, or null. */
  getSaveError(): string | null;
  /** False when running on a memory-only store (records disappear on reload). */
  readonly persistent: boolean;
}

export function createAppStore(options: {
  store: KeyValueStore;
  persistent: boolean;
  fallback: () => AppState;
  now?: () => Date;
}): AppStore {
  const now = options.now ?? (() => new Date());
  const loadResult = loadState(options.store, options.fallback);
  let state = loadResult.state;
  let saveError: string | null = null;
  const listeners = new Set<() => void>();

  const commit = (next: AppState) => {
    if (next === state) return;
    state = next;
    const result = saveState(options.store, state, now());
    saveError = result.ok ? null : result.error;
    listeners.forEach((l) => l());
  };

  return {
    getState: () => state,
    update: (updater) => commit(updater(state)),
    replace: (next) => commit(next),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    loadResult,
    getSaveError: () => saveError,
    persistent: options.persistent,
  };
}
