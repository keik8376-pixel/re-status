import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { routes } from '../../data/index.ts';
import { modelCases } from '../../data/modelCases.ts';
import { defaultState } from '../../lib/defaultStore.ts';
import { renderWithStore } from '../../test/renderWithStore.tsx';
import { must } from '../../test/must.ts';
import { MapScreen } from './MapScreen.tsx';

const today = '2026-12-11';
const noop = () => undefined;
const sales = must(modelCases.cases.find((c) => c.id === 'sales'));
const cross = must(routes.items.find((r) => r.id === 'cross'));

function diagnosed() {
  return {
    ...defaultState(),
    diagnosis: {
      answers: sales.answers,
      currentStep: 13,
      responses: {},
      completedAt: '2026-12-10',
      previous: null,
    },
  };
}

describe('MapScreen', () => {
  it('before the diagnosis, the map is blank and offers the diagnosis', async () => {
    const onStart = vi.fn();
    renderWithStore(<MapScreen today={today} onStartDiagnosis={onStart} />);
    await userEvent.click(screen.getByRole('button', { name: '鑑定をはじめる' }));
    expect(onStart).toHaveBeenCalled();
  });

  it('shows five destinations; tapping one opens its card', async () => {
    renderWithStore(<MapScreen today={today} onStartDiagnosis={noop} />, diagnosed());
    const map = screen.getByRole('group', { name: '5つの道の地図' });
    const nodes = within(map).getAllByRole('button');
    expect(nodes).toHaveLength(routes.items.length);
    await userEvent.click(within(map).getByRole('button', { name: new RegExp(cross.shortName) }));
    expect(screen.getByRole('heading', { level: 2, name: cross.name })).toBeVisible();
    expect(screen.getByText('次のチェックポイント')).toBeVisible();
  });

  it('choosing a route with a reason records it in the route history', async () => {
    const { store } = renderWithStore(
      <MapScreen today={today} onStartDiagnosis={noop} />,
      diagnosed(),
    );
    const map = screen.getByRole('group', { name: '5つの道の地図' });
    await userEvent.click(within(map).getByRole('button', { name: new RegExp(cross.shortName) }));
    await userEvent.click(screen.getByRole('button', { name: 'この道を選ぶ' }));
    await userEvent.type(
      screen.getByRole('textbox', { name: '選んだ理由（任意）' }),
      '英語を活かす',
    );
    await userEvent.click(screen.getByRole('button', { name: 'この道で進む' }));

    expect(store.getState().chosenRouteId).toBe('cross');
    expect(store.getState().chapterHistory.at(-1)?.note).toBe('英語を活かす');
    expect(screen.getByText('進んでいる道')).toBeVisible();
    expect(screen.getByText('道の記録（1）')).toBeInTheDocument();
  });

  it('status shows the radar, the placeholder note next to it, and the five axes folded', async () => {
    renderWithStore(<MapScreen today={today} onStartDiagnosis={noop} />, diagnosed());
    await userEvent.click(screen.getByRole('button', { name: 'ステータス' }));
    expect(screen.getByRole('img', { name: /能力のバランス/ })).toBeVisible();
    expect(screen.getByText(/係数は仮置きで/)).toBeVisible();

    const first = must(screen.getAllByRole('group').find((g) => g.tagName === 'DETAILS'));
    expect(within(first).getByText('伸びしろ')).not.toBeVisible();
    await userEvent.click(must(first.querySelector('summary')));
    for (const axis of ['現在値', '証拠の強さ', '伸びしろ', '市場の追い風', '好み']) {
      expect(within(first).getByText(axis)).toBeVisible();
    }
    expect(within(first).getByText('仮置き・出典未接続')).toBeVisible();
  });
});
