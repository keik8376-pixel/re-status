import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { evolution, quests } from '../../data/index.ts';
import { modelCases } from '../../data/modelCases.ts';
import { defaultState } from '../../lib/defaultStore.ts';
import { renderWithStore } from '../../test/renderWithStore.tsx';
import { must } from '../../test/must.ts';
import { QuestScreen } from './QuestScreen.tsx';

const today = '2026-12-11';
const noop = () => undefined;
const sales = must(modelCases.cases.find((c) => c.id === 'sales'));
const first = must(quests.chains.deepen[0]);

function onDeepen() {
  return {
    ...defaultState(),
    diagnosis: {
      answers: sales.answers,
      currentStep: 13,
      responses: {},
      completedAt: today,
      previous: null,
    },
    chosenRouteId: 'deepen' as const,
  };
}

const cardOf = (title: string) =>
  must(screen.getByRole('button', { name: new RegExp(title.slice(0, 12)) }).closest('li'));

describe('QuestScreen', () => {
  it('before the diagnosis, the board is empty and offers the diagnosis', async () => {
    const onStart = vi.fn();
    renderWithStore(<QuestScreen today={today} onStartDiagnosis={onStart} />);
    await userEvent.click(screen.getByRole('button', { name: '鑑定をはじめる' }));
    expect(onStart).toHaveBeenCalled();
  });

  it('cards show what, by when and EXP; details open on tap', async () => {
    renderWithStore(<QuestScreen today={today} onStartDiagnosis={noop} />, onDeepen());
    expect(screen.getByRole('list', { name: '8件中 0件クリア' })).toBeInTheDocument();
    const card = cardOf(first.title);
    expect(within(card).getByText(/12\/18まで ・ あと7日/)).toBeVisible();
    expect(within(card).getByText('+30 EXP')).toBeVisible();
    expect(within(card).queryByText('完了の目安')).toBeNull();
    await userEvent.click(within(card).getByRole('button', { expanded: false }));
    expect(within(card).getByText('完了の目安')).toBeVisible();
    expect(within(card).getAllByRole('checkbox')).toHaveLength(first.steps.length);
  });

  it('opens the quest that the home card pointed to', () => {
    renderWithStore(
      <QuestScreen today={today} initialOpenId={first.id} onStartDiagnosis={noop} />,
      onDeepen(),
    );
    expect(within(cardOf(first.title)).getByText('完了の目安')).toBeVisible();
  });

  it('clearing needs evidence; then the card is stamped CLEAR', async () => {
    const { store } = renderWithStore(
      <QuestScreen today={today} initialOpenId={first.id} onStartDiagnosis={noop} />,
      onDeepen(),
    );
    let card = cardOf(first.title);
    await userEvent.click(must(within(card).getAllByRole('checkbox')[0]));
    const clearButton = within(card).getByRole('button', { name: /クリアする/ });
    expect(clearButton).toBeDisabled();
    expect(clearButton).toHaveAccessibleDescription('証拠を書くとクリアできます');

    await userEvent.type(within(card).getByRole('textbox'), '読書メモ');
    await userEvent.click(within(card).getByRole('button', { name: /クリアする/ }));
    expect(store.getState().questRecords[first.id]?.status).toBe('done');
    card = cardOf(first.title);
    expect(within(card).getByText('CLEAR')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: '8件中 1件クリア' })).toBeInTheDocument();
  });

  it('extending and setting aside are always available, without penalty wording', async () => {
    const { store } = renderWithStore(
      <QuestScreen today={today} initialOpenId={first.id} onStartDiagnosis={noop} />,
      onDeepen(),
    );
    const card = cardOf(first.title);
    expect(within(card).getByText('のばしても見送っても、減るものはありません')).toBeVisible();
    await userEvent.click(within(card).getByRole('button', { name: '期限を30日のばす' }));
    expect(store.getState().questRecords[first.id]?.dueShift).toBe(30);
    expect(within(card).getByText(/あと37日/)).toBeVisible();

    await userEvent.click(within(card).getByRole('button', { name: 'いまは見送る' }));
    expect(screen.getByText('見送ったクエスト（1）')).toBeInTheDocument();
    await userEvent.click(screen.getByText('見送ったクエスト（1）'));
    await userEvent.click(screen.getByRole('button', { name: '掲示板に戻す' }));
    expect(store.getState().questRecords[first.id]?.status).toBe('todo');
  });

  it('shows 目指す姿 on top, the open quests grouped by the stage they lead to, and what each step moves', () => {
    renderWithStore(<QuestScreen today={today} onStartDiagnosis={noop} />, onDeepen());
    const goal = must(screen.getByText('目指す姿').closest('section'));
    const [s1, , s3] = evolution.routes.deepen.stages;
    expect(within(goal).getByText(s3.nameEn)).toBeVisible();
    expect(within(goal).getByText(/到達を約束するものではありません/)).toBeVisible();
    expect(within(goal).getByText(new RegExp(`次: 第1進化 ${s1.nameEn}`))).toBeVisible();
    for (const h of ['第1進化への道', '第2進化への道', '最終真価への道']) {
      expect(screen.getByRole('heading', { name: h })).toBeVisible();
    }
    expect(within(cardOf(first.title)).getByText(/この一歩で: 第1進化まで あと2件/)).toBeVisible();
  });

  it('clearing with evidence moves the gauge toward the next stage and says how far', async () => {
    const { store } = renderWithStore(
      <QuestScreen today={today} onStartDiagnosis={noop} />,
      onDeepen(),
    );
    const card = cardOf(first.title);
    await userEvent.click(within(card).getByRole('button', { expanded: false }));
    await userEvent.type(within(card).getByRole('textbox'), '読書メモ');
    await userEvent.click(within(card).getByRole('button', { name: /クリアする/ }));
    expect(screen.getByText(/第1進化への進み \d+% → \d+%/)).toBeVisible();
    expect(store.getState().questRecords[first.id]?.status).toBe('done');
    expect(screen.getAllByText(/第1進化まで あと1件/).length).toBeGreaterThan(0);
  });
});
