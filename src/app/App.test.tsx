import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithStore } from '../test/renderWithStore.tsx';
import { App } from './App.tsx';
import { TABS } from './tabs.ts';

/** Screens load on first open; give them time under a full parallel test run. */
const LAZY = { timeout: 5000 };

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
    await userEvent.click(screen.getByRole('button', { name: '世界' }));
    expect(screen.getByRole('button', { name: '世界' })).toHaveAttribute('aria-current', 'page');
    expect(
      await screen.findByRole('heading', { level: 2, name: '酒場の掲示' }, LAZY),
    ).toBeInTheDocument();
  });

  it('screens other than home load when first opened', async () => {
    renderWithStore(<App today="2026-12-11" />);
    await userEvent.click(screen.getByRole('button', { name: 'マップ' }));
    expect(await screen.findByRole('heading', { name: '地図はまだ白紙です' }, LAZY)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'クエスト' }));
    expect(await screen.findByRole('heading', { name: '掲示板はまだ空です' }, LAZY)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'ホーム' }));
    await userEvent.click(screen.getByRole('button', { name: '鑑定をはじめる' }));
    expect(
      await screen.findByRole('heading', { level: 2, name: /いまの職業/ }, LAZY),
    ).toBeVisible();
  });

  it('the notebook opens from the header; developer screens open from it in a dev build', async () => {
    renderWithStore(<App today="2026-12-11" />);
    await userEvent.click(screen.getByRole('button', { name: '手帳' }));
    expect(await screen.findByRole('heading', { name: '冒険の手帳' }, LAZY)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'リスク' }));
    expect(await screen.findByRole('heading', { name: /リスク/ }, LAZY)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: '手帳へ' }));
    await userEvent.click(screen.getByRole('button', { name: '収益設計' }));
    expect(await screen.findByText(/利害一致の平均/, {}, LAZY)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'ホーム' }));
    expect(screen.queryByRole('heading', { name: '冒険の手帳' })).toBeNull();
  });

  it('安心と約束 opens from the notebook and goes back to it', async () => {
    renderWithStore(<App today="2026-12-11" />);
    await userEvent.click(screen.getByRole('button', { name: '手帳' }));
    await userEvent.click(await screen.findByRole('button', { name: /安心と約束/ }, LAZY));
    expect(await screen.findByRole('heading', { name: '安心と約束' }, LAZY)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: '手帳へ' }));
    expect(await screen.findByRole('heading', { name: '冒険の手帳' }, LAZY)).toBeVisible();
  });
});
