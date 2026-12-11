import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithStore } from '../../test/renderWithStore.tsx';
import { CARE_NOTE, PROMISES } from './promises.ts';
import { PromisesScreen } from './PromisesScreen.tsx';

describe('安心と約束', () => {
  it('lists every promise with its detail folded, and the care note', async () => {
    renderWithStore(<PromisesScreen onBack={() => undefined} />);
    for (const p of PROMISES) expect(screen.getByText(p.title)).toBeVisible();
    const first = PROMISES[0];
    if (!first) throw new Error('no promises');
    expect(screen.getByText(first.body)).not.toBeVisible();
    await userEvent.click(screen.getByText(first.title));
    expect(screen.getByText(first.body)).toBeVisible();
    expect(screen.getByText(CARE_NOTE)).toBeVisible();
  });

  it('covers docs/14 §9 and avoids wording the product must not use', () => {
    const all = PROMISES.map((p) => `${p.title}${p.body}`).join('') + CARE_NOTE;
    // docs/14 §9: no placement, no guarantees, placeholders, data is yours, ads, not advice.
    for (const must of [
      '求人',
      '約束しません',
      '仮置き',
      '外へ送りません',
      '広告',
      '医療・法律・税務・投資',
    ]) {
      expect(all).toContain(must);
    }
    // CLAUDE.md 12 / principle 8: no protected title, no "redo your life", no promises of results.
    expect(all).not.toMatch(/キャリアコンサルタント|やり直し|転生|必ず|保証します|https?:/);
  });
});
