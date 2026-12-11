import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { diagnosis, gamification } from '../../data/index.ts';
import { renderWithStore } from '../../test/renderWithStore.tsx';
import { must } from '../../test/must.ts';
import { DiagnosisScreen } from './DiagnosisScreen.tsx';
import { orderedQuestions } from './diagnosisModel.ts';

const today = '2026-12-11';
const noop = () => undefined;
const questions = orderedQuestions(diagnosis);

const heading = () => screen.getByRole('heading', { level: 2 });
const skipButton = () => screen.getByRole('button', { name: '分からないので、とばす' });

describe('DiagnosisScreen', () => {
  it('shows one question at a time with large choices and the skip warning', () => {
    renderWithStore(<DiagnosisScreen today={today} onClose={noop} />);
    expect(heading()).toHaveTextContent(must(questions[0]).title);
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(1);
    expect(skipButton()).toHaveAccessibleDescription('とばすと、結果の確からしさが下がります');
    expect(screen.getByText('答えはこの端末に保存され、途中から再開できます')).toBeVisible();
  });

  it('tapping a choice moves to the next question and is saved', async () => {
    const { store } = renderWithStore(<DiagnosisScreen today={today} onClose={noop} />);
    const first = must(questions[0]);
    const option = must(first.options[2]);
    await userEvent.click(screen.getByRole('button', { name: new RegExp(option.label) }));
    expect(heading()).toHaveTextContent(must(questions[1]).title);
    expect(store.getState().diagnosis.answers.occupation).toBe(option.value);
    expect(store.getState().diagnosis.currentStep).toBe(1);
  });

  it('skipping shows that the confidence went down', async () => {
    renderWithStore(<DiagnosisScreen today={today} onClose={noop} />);
    await userEvent.click(skipButton());
    expect(screen.getByText(/とばした問/)).toHaveTextContent(
      'とばした問 1 ・ 確からしさが下がっています',
    );
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuetext',
      `${questions.length}問中 0問回答、1問とばし`,
    );
  });

  it('「あとで続ける」 closes without losing the position', async () => {
    const onClose = vi.fn();
    const { store } = renderWithStore(<DiagnosisScreen today={today} onClose={onClose} />);
    await userEvent.click(skipButton());
    await userEvent.click(screen.getByRole('button', { name: 'あとで続ける' }));
    expect(onClose).toHaveBeenCalled();
    expect(store.getState().diagnosis.currentStep).toBe(1);
  });

  it('multi-choice questions need a choice before 次へ, and stop at the maximum', async () => {
    renderWithStore(<DiagnosisScreen today={today} onClose={noop} />);
    // Move to the strengths question.
    const index = questions.findIndex((q) => q.id === 'strengths');
    for (let i = 0; i < index; i++) await userEvent.click(skipButton());
    const strengths = must(questions[index]);
    expect(screen.getByRole('button', { name: '選ぶと次へ進めます' })).toBeDisabled();
    const max = must(strengths.max);
    for (const o of strengths.options.slice(0, max)) {
      await userEvent.click(screen.getByRole('button', { name: new RegExp(o.label) }));
    }
    const extra = must(strengths.options[max]);
    expect(screen.getByRole('button', { name: new RegExp(extra.label) })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: `${max}つで次へ` }));
    expect(heading()).toHaveTextContent(must(questions[index + 1]).title);
  });

  it('after the last question shows the result with the confidence and the skip penalty', async () => {
    renderWithStore(<DiagnosisScreen today={today} onClose={noop} />);
    for (let i = 0; i < questions.length - 1; i++) await userEvent.click(skipButton());
    const hp = must(gamification.hp.choices[0]);
    await userEvent.click(screen.getByRole('button', { name: hp.label }));

    expect(screen.getByText('鑑定結果')).toBeVisible();
    expect(screen.getByText(/とばした問 \d+つ ぶん/)).toHaveTextContent(
      `とばした問 ${questions.length - 1}つ ぶん`,
    );
    expect(screen.getByRole('button', { name: 'とばした問に答える' })).toBeVisible();
    expect(screen.getByText(/仮置きの係数による推定です/)).toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: 'とばした問に答える' }));
    expect(heading()).toHaveTextContent(must(questions[0]).title);
  });
});
