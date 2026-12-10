import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App.tsx';
import { TABS } from './tabs.ts';

describe('App shell', () => {
  it('renders the five bottom tabs in the decided order', () => {
    render(<App />);
    const nav = screen.getByRole('navigation', { name: 'メインメニュー' });
    const labels = Array.from(nav.querySelectorAll('button')).map((b) => b.textContent);
    expect(labels).toEqual(TABS.map((t) => t.label));
  });

  it('switches the active tab on tap', async () => {
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: 'マップ' }));
    expect(screen.getByRole('button', { name: 'マップ' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { level: 2, name: 'マップ' })).toBeInTheDocument();
  });
});
