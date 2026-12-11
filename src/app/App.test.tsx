import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithStore } from '../test/renderWithStore.tsx';
import { App } from './App.tsx';
import { TABS } from './tabs.ts';

describe('App shell', () => {
  it('renders the five bottom tabs in the decided order', () => {
    renderWithStore(<App today="2026-12-11" />);
    const nav = screen.getByRole('navigation', { name: 'メインメニュー' });
    const labels = Array.from(nav.querySelectorAll('button')).map((b) => b.textContent);
    expect(labels).toEqual(TABS.map((t) => t.label));
  });

  it('opens on the home tab and switches tabs on tap', async () => {
    renderWithStore(<App today="2026-12-11" />);
    expect(screen.getByRole('button', { name: 'ホーム' })).toHaveAttribute('aria-current', 'page');
    await userEvent.click(screen.getByRole('button', { name: 'クエスト' }));
    expect(screen.getByRole('button', { name: 'クエスト' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('heading', { level: 2, name: 'クエスト' })).toBeInTheDocument();
  });
});
