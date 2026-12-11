import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { gamification } from '../../data/index.ts';
import { modelCases } from '../../data/modelCases.ts';
import { defaultState } from '../../lib/defaultStore.ts';
import { renderWithStore } from '../../test/renderWithStore.tsx';
import { must } from '../../test/must.ts';
import { HomeScreen } from './HomeScreen.tsx';

const today = '2026-12-11';
const noop = () => undefined;
const sales = must(modelCases.cases.find((c) => c.id === 'sales'));

function diagnosedState() {
  return {
    ...defaultState(),
    diagnosis: {
      answers: sales.answers,
      currentStep: 13,
      responses: {},
      completedAt: '2026-12-10',
      previous: null,
    },
    hp: 60,
  };
}

describe('HomeScreen', () => {
  it('states that Lv is a record of continuing, not a rating', async () => {
    renderWithStore(<HomeScreen today={today} onStartDiagnosis={noop} onOpenQuest={noop} />);
    const note = screen.getByRole('button', { name: /能力の格付けではありません/ });
    expect(note).toBeVisible();
    await userEvent.click(note);
    expect(screen.getByText(gamification.levelNote)).toBeInTheDocument();
  });

  it('before the diagnosis, the one thing to do today is the diagnosis', async () => {
    const onStart = vi.fn();
    renderWithStore(<HomeScreen today={today} onStartDiagnosis={onStart} onOpenQuest={noop} />);
    const card = screen.getByRole('region', { name: '今日やること' });
    await userEvent.click(within(card).getByRole('button', { name: '鑑定をはじめる' }));
    expect(onStart).toHaveBeenCalled();
  });

  it('a diagnosis left half-way is offered to resume from where it stopped', () => {
    const s = defaultState();
    renderWithStore(<HomeScreen today={today} onStartDiagnosis={noop} onOpenQuest={noop} />, {
      ...s,
      diagnosis: { ...s.diagnosis, currentStep: 4, responses: { occupation: 'answered' } },
    });
    const card = screen.getByRole('region', { name: '今日やること' });
    expect(within(card).getByText(/5問目から再開できます/)).toBeVisible();
    expect(within(card).getByRole('button', { name: 'つづきから' })).toBeVisible();
  });

  it('after the diagnosis, shows one quest and its next step; tapping advances it', async () => {
    const { store } = renderWithStore(
      <HomeScreen today={today} onStartDiagnosis={noop} onOpenQuest={noop} />,
      diagnosedState(),
    );
    const card = screen.getByRole('region', { name: '今日やること' });
    expect(within(card).getAllByRole('button', { name: /この一歩を済ませた/ })).toHaveLength(1);
    const before = within(card).getByText('次の一手').nextSibling?.textContent;
    await userEvent.click(within(card).getByRole('button', { name: /この一歩を済ませた/ }));
    const after = within(card).getByText('次の一手').nextSibling?.textContent;
    expect(after).not.toBe(before);
    expect(Object.values(store.getState().questRecords)[0]?.checkedSteps).toEqual([0]);
  });

  it('check-in is one tap and then shows as recorded', async () => {
    const { store } = renderWithStore(
      <HomeScreen today={today} onStartDiagnosis={noop} onOpenQuest={noop} />,
    );
    expect(screen.getByText('今日から記録できます')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /今日を記録/ }));
    expect(screen.getByRole('button', { name: '今日は記録済み' })).toBeDisabled();
    expect(store.getState().checkins).toEqual([today]);
    expect(screen.getByText(/日つづいています/)).toHaveTextContent('1日つづいています');
  });

  it('HP is a three-way self report', async () => {
    const { store } = renderWithStore(
      <HomeScreen today={today} onStartDiagnosis={noop} onOpenQuest={noop} />,
    );
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(3);
    await userEvent.click(screen.getByRole('radio', { name: 'つかれた' }));
    expect(store.getState().hp).toBe(30);
  });
});
