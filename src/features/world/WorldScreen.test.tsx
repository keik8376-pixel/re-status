import { screen } from '@testing-library/react';
import { world } from '../../data/world.ts';
import { renderWithStore } from '../../test/renderWithStore.tsx';
import { WorldScreen } from './WorldScreen.tsx';

describe('WorldScreen', () => {
  it('shows none of the unchecked items and says why', () => {
    renderWithStore(<WorldScreen />);
    for (const i of world.items) expect(screen.queryByText(i.title)).toBeNull();
    expect(screen.getByRole('heading', { name: 'いま貼り出せる知らせはありません' })).toBeVisible();
    expect(screen.getByText(/確認待ち 3件/)).toBeVisible();
    expect(screen.queryByRole('group', { name: '絞り込み' })).toBeNull();
  });
});
