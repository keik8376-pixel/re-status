import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { modelCases } from '../../data/modelCases.ts';
import type { AppState } from '../../lib/appState.ts';
import { defaultState } from '../../lib/defaultStore.ts';
import { exportState } from '../../lib/storage.ts';
import { must } from '../../test/must.ts';
import { renderWithStore } from '../../test/renderWithStore.tsx';
import { NotebookScreen } from './NotebookScreen.tsx';

const today = '2026-12-11';
const noop = () => undefined;
const mc = must(modelCases.cases[0]);
const appraised: AppState = {
  ...defaultState(),
  diagnosis: {
    answers: mc.answers,
    currentStep: 13,
    responses: {},
    completedAt: '2026-12-01',
    previous: null,
  },
  checkins: ['2026-12-10'],
};

describe('NotebookScreen', () => {
  it('re-appraisal asks first, then starts from question 1 and keeps the records', async () => {
    const onStart = vi.fn();
    const { store } = renderWithStore(
      <NotebookScreen today={today} onClose={noop} onStartDiagnosis={onStart} />,
      appraised,
    );
    await userEvent.click(screen.getByRole('button', { name: '鑑定をやり直す' }));
    expect(onStart).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'やめる' }));
    expect(store.getState().diagnosis.completedAt).toBe('2026-12-01');

    await userEvent.click(screen.getByRole('button', { name: '鑑定をやり直す' }));
    await userEvent.click(screen.getByRole('button', { name: '1問目から答える' }));
    expect(onStart).toHaveBeenCalled();
    expect(store.getState().diagnosis.currentStep).toBe(0);
    expect(store.getState().diagnosis.completedAt).toBeNull();
    expect(store.getState().checkins).toEqual(['2026-12-10']);
  });

  it('exports the records as a dated JSON file', async () => {
    const create = vi.fn(() => 'blob:x');
    const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    renderWithStore(
      <NotebookScreen today={today} onClose={noop} onStartDiagnosis={noop} />,
      appraised,
    );
    await userEvent.click(screen.getByRole('button', { name: '書き出す' }));
    expect(create).toHaveBeenCalled();
    expect(click).toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent(
      're-status-2026-12-11.json を書き出しました',
    );
    click.mockRestore();
  });

  it('import shows what is in the file and replaces only after confirming', async () => {
    const { store } = renderWithStore(
      <NotebookScreen today={today} onClose={noop} onStartDiagnosis={noop} />,
    );
    const file = new File([exportState(appraised, new Date())], 'backup.json', {
      type: 'application/json',
    });
    await userEvent.upload(screen.getByLabelText('書き出したファイルを選ぶ'), file);
    expect(await screen.findByText(/「backup.json」の内容に置き換えます/)).toBeVisible();
    expect(store.getState().diagnosis.completedAt).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: '置き換える' }));
    expect(store.getState()).toEqual(appraised);
    expect(screen.getByRole('status')).toHaveTextContent('読み込みました');
  });

  it('a file that is not an export is refused without changing anything', async () => {
    const { store } = renderWithStore(
      <NotebookScreen today={today} onClose={noop} onStartDiagnosis={noop} />,
      appraised,
    );
    await userEvent.upload(
      screen.getByLabelText('書き出したファイルを選ぶ'),
      new File(['{"hello":1}'], 'x.json', { type: 'application/json' }),
    );
    expect(await screen.findByRole('status')).toHaveTextContent('読み込めませんでした');
    expect(store.getState()).toEqual(appraised);
  });

  it('delete asks first and then removes everything', async () => {
    const { store } = renderWithStore(
      <NotebookScreen today={today} onClose={noop} onStartDiagnosis={noop} />,
      appraised,
    );
    await userEvent.click(screen.getByRole('button', { name: '記録をすべて削除' }));
    expect(screen.getByText(/元に戻せません/)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'すべて削除する' }));
    expect(store.getState()).toEqual(defaultState());
    expect(screen.getByRole('status')).toHaveTextContent('すべて削除しました');
    expect(screen.getByRole('button', { name: '記録をすべて削除' })).toBeDisabled();
  });

  it('shows the developer section only when the app passes a developer link', () => {
    const { unmount } = renderWithStore(
      <NotebookScreen today={today} onClose={noop} onStartDiagnosis={noop} />,
    );
    expect(screen.queryByRole('button', { name: '収益設計' })).toBeNull();
    unmount();
    renderWithStore(
      <NotebookScreen today={today} onClose={noop} onStartDiagnosis={noop} onOpenDev={noop} />,
    );
    expect(screen.getByRole('button', { name: '収益設計' })).toBeVisible();
  });
});
