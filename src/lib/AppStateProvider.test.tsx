import { act, render, screen } from '@testing-library/react';
import { AppStateProvider } from './AppStateProvider.tsx';
import { useAppState, useAppStore } from './appStoreContext.ts';
import { defaultState } from './defaultStore.ts';
import { createAppStore } from './store.ts';
import { memoryStore } from './storage.ts';

function HpView() {
  const state = useAppState();
  return <p>HP {state.hp}</p>;
}

describe('AppStateProvider', () => {
  it('re-renders when the store updates', () => {
    const store = createAppStore({
      store: memoryStore(),
      persistent: true,
      fallback: defaultState,
    });
    render(
      <AppStateProvider store={store}>
        <HpView />
      </AppStateProvider>,
    );
    expect(screen.getByText(`HP ${defaultState().hp}`)).toBeInTheDocument();
    act(() => store.update((s) => ({ ...s, hp: 30 })));
    expect(screen.getByText('HP 30')).toBeInTheDocument();
  });

  it('throws a clear error outside the provider', () => {
    function Orphan() {
      useAppStore();
      return null;
    }
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<Orphan />)).toThrow(/AppStateProvider/);
    spy.mockRestore();
  });
});
