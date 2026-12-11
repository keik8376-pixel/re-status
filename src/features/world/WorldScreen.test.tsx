import { screen, within } from '@testing-library/react';
import { world } from '../../data/world.ts';
import { must } from '../../test/must.ts';
import { renderWithStore } from '../../test/renderWithStore.tsx';
import { WorldScreen } from './WorldScreen.tsx';

describe('WorldScreen', () => {
  it('posts the checked items with their one-line relation, source and check date', () => {
    renderWithStore(<WorldScreen />);
    const cards = screen.getAllByRole('listitem');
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
});

function escape(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
