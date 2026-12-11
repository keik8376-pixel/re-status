import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import type { AppState } from '../lib/appState.ts';
import { AppStateProvider } from '../lib/AppStateProvider.tsx';
import { defaultState } from '../lib/defaultStore.ts';
import { createAppStore } from '../lib/store.ts';
import { memoryStore, saveState } from '../lib/storage.ts';

/** Renders UI with an in-memory app store, optionally pre-filled with a state. */
export function renderWithStore(ui: ReactElement, state?: AppState) {
  const kv = memoryStore();
  if (state) saveState(kv, state, new Date('2026-12-11T00:00:00Z'));
  const store = createAppStore({ store: kv, persistent: true, fallback: defaultState });
  return { store, ...render(<AppStateProvider store={store}>{ui}</AppStateProvider>) };
}
