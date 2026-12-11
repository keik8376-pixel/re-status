import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ledger } from '../../data/ledger.ts';
import { world } from '../../data/world.ts';
import { must } from '../../test/must.ts';
import { renderWithStore } from '../../test/renderWithStore.tsx';
import { WorldScreen } from './WorldScreen.tsx';

describe('WorldScreen', () => {
  it('posts the checked items with their one-line relation, source and check date', () => {
    renderWithStore(<WorldScreen />);
    const cards = within(screen.getByRole('list', { name: '掲示中の知らせ' })).getAllByRole(
      'listitem',
    );
    expect(cards).toHaveLength(world.items.length);
    for (const i of world.items) {
      const card = must(cards.find((c) => within(c).queryByText(i.title)));
      expect(within(card).getByText(i.relation)).toBeVisible();
      const link = within(card).getByRole('link', { name: new RegExp(escape(i.sourceName)) });
      expect(link).toHaveAttribute('href', i.sourceUrl);
      expect(link).toHaveTextContent(`${i.checkedAt} 確認`);
    }
    expect(screen.queryByText(/確認待ち/)).toBeNull();
    // before the diagnosis there is nothing to relate to, so no relevance label
    expect(screen.queryByText(/^関係:/)).toBeNull();
  });

  it('数字の出どころ is folded at the bottom, with population, sample size, method and date', async () => {
    renderWithStore(<WorldScreen />);
    await userEvent.click(screen.getByText('数字の出どころ'));
    for (const p of ledger.pipeline) expect(screen.getByText(p.title)).toBeVisible();
    expect(screen.getByRole('link', { name: /スキル分類/ })).toHaveAttribute(
      'href',
      'https://esco.ec.europa.eu/en/about-esco/what-esco',
    );
    expect(screen.getByText(/3,039職業・13,939スキル/)).toBeVisible();
    expect(screen.getAllByText(/標本数: 0件（未接続）/).length).toBeGreaterThan(0);
  });
});

function escape(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
