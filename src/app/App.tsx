import { useState } from 'react';
import styles from './App.module.css';
import { TABS, type TabId } from './tabs.ts';

export function App() {
  const [tab, setTab] = useState<TabId>('home');
  const current = TABS.find((t) => t.id === tab) ?? TABS[0];

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <h1 className={styles.title}>RE:STATUS</h1>
      </header>
      <main className={styles.main}>
        <h2>{current.label}</h2>
        <p>準備中</p>
      </main>
      <nav className={styles.nav} aria-label="メインメニュー">
        <ul className={styles.navList}>
          {TABS.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                className={styles.tab}
                aria-current={t.id === tab ? 'page' : undefined}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
