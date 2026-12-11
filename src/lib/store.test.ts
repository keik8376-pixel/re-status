// @vitest-environment node
import { defaultState } from './defaultStore.ts';
import { createAppStore } from './store.ts';
import { BACKUP_KEY, memoryStore, STORAGE_KEY } from './storage.ts';

describe('deleteAll', () => {
  it('removes every stored key, starts over, and does not write until the next change', () => {
    const kv = memoryStore({ [BACKUP_KEY]: 'old' });
    const store = createAppStore({ store: kv, persistent: true, fallback: defaultState });
    store.update((s) => ({ ...s, checkins: ['2026-12-11'] }));
    const seen = vi.fn();
    store.subscribe(seen);

    expect(store.deleteAll()).toEqual({ ok: true });
    expect(kv.dump()).toEqual({});
    expect(store.getState()).toEqual(defaultState());
    expect(seen).toHaveBeenCalled();

    store.update((s) => ({ ...s, hp: 30 }));
    expect(kv.getItem(STORAGE_KEY)).not.toBeNull();
  });

  it('keeps the data when the device refuses to delete', () => {
    const kv = memoryStore();
    const store = createAppStore({
      store: {
        ...kv,
        removeItem: () => {
          throw new Error('denied');
        },
      },
      persistent: true,
      fallback: defaultState,
    });
    store.update((s) => ({ ...s, checkins: ['2026-12-11'] }));
    const r = store.deleteAll();
    expect(r.ok).toBe(false);
    expect(store.getState().checkins).toEqual(['2026-12-11']);
  });
});
