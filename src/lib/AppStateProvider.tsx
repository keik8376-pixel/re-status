import type { ReactNode } from 'react';
import { AppStoreContext } from './appStoreContext.ts';
import type { AppStore } from './store.ts';

export function AppStateProvider({ store, children }: { store: AppStore; children: ReactNode }) {
  return <AppStoreContext.Provider value={store}>{children}</AppStoreContext.Provider>;
}
