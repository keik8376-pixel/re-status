/**
 * App-wide state container: holds AppState in memory, persists every update, and notifies
 * subscribers (used by React through useSyncExternalStore in ./AppStateProvider.tsx).
 */
import type { AppState } from './appState.ts';
import {
  deleteAllData,
  loadState,
  saveState,
  type KeyValueStore,
  type LoadResult,
  type SaveResult,
} from './storage.ts';

export interface AppStore {
  getState(): AppState;
  update(updater: (state: AppState) => AppState): void;
  /** Replace everything (import, or after deleting all data). */
  replace(state: AppState): void;
  /**
   * Deletes everything this app stored on the device and starts over in memory. Nothing is
   * written back until the next change.
   */
  deleteAll(): SaveResult;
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
    deleteAll: () => {
      const result = deleteAllData(options.store);
      if (result.ok) {
        state = options.fallback();
        saveError = null;
        listeners.forEach((l) => l());
      }
      return result;
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    loadResult,
    getSaveError: () => saveError,
    persistent: options.persistent,
  };
}
