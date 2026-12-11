import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { catalog } from '../../data/catalog.ts';
import { modelCases } from '../../data/modelCases.ts';
import { defaultState } from '../../lib/defaultStore.ts';
import { renderWithStore } from '../../test/renderWithStore.tsx';
import { must } from '../../test/must.ts';
import { CodexScreen } from './CodexScreen.tsx';

const today = '2026-12-11';
const noop = () => undefined;
const sales = must(modelCases.cases.find((c) => c.id === 'sales'));

function diagnosed() {
  return {
    ...defaultState(),
    diagnosis: {
      answers: sales.answers,
      currentStep: 13,
      responses: {},
      completedAt: today,
      previous: null,
    },
  };
}

describe('CodexScreen', () => {
  it('before the diagnosis, recommendations are blank but titles can be seen', async () => {
    const onStart = vi.fn();
    renderWithStore(<CodexScreen today={today} onStartDiagnosis={onStart} />);
    await userEvent.click(screen.getByRole('button', { name: '鑑定をはじめる' }));
    expect(onStart).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: '称号' }));
    expect(screen.getByRole('heading', { name: /称号/ })).toHaveTextContent('0 / 8');
  });

  it('shows 5 picks with a reason and the three actions, links open the source in a new tab', () => {
    renderWithStore(<CodexScreen today={today} onStartDiagnosis={noop} />, diagnosed());
    const picks = must(
      screen.getByRole('heading', { name: 'いまの道の装備' }).parentElement?.querySelector('ul'),
    );
    const cards = within(picks).getAllByRole('listitem');
    expect(cards).toHaveLength(5);
    for (const card of cards) {
      const link = within(card).getByRole('link');
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      expect(within(card).getByRole('button', { name: /を保存$/ })).toBeVisible();
    }
    expect(screen.getByText(/広告・アフィリエイトはなく/)).toBeInTheDocument();
  });

  it('non-official links are labelled as such', () => {
    renderWithStore(<CodexScreen today={today} onStartDiagnosis={noop} />, diagnosed());
    const unofficial = catalog.items.filter((i) => !i.link.isOfficial);
    expect(unofficial.length).toBeGreaterThan(0);
    for (const i of unofficial) {
      expect(
        screen.getAllByRole('link', { name: `${i.name}の書誌情報（非公式）（新しいタブ）` }).length,
      ).toBeGreaterThan(0);
    }
  });

  it('save and add-as-quest are recorded; the saved filter shows saved items', async () => {
    const { store } = renderWithStore(
      <CodexScreen today={today} onStartDiagnosis={noop} />,
      diagnosed(),
    );
    const first = must(screen.getAllByRole('button', { name: /を保存$/ })[0]);
    await userEvent.click(first);
    expect(store.getState().savedRecommendationIds).toHaveLength(1);
    await userEvent.click(must(screen.getAllByRole('button', { name: /をクエストにする$/ })[0]));
    expect(store.getState().customQuests).toHaveLength(1);

    await userEvent.click(screen.getByRole('button', { name: '保存した（1）' }));
    const savedId = must(store.getState().savedRecommendationIds[0]);
    const savedName = must(catalog.items.find((i) => i.id === savedId)).name;
    const list = must(
      screen.getByRole('heading', { name: /図鑑（/ }).parentElement?.querySelector('ul'),
    );
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(within(list).getByText(savedName)).toBeInTheDocument();
  });
});
