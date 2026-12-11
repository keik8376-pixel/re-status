import { useState } from 'react';
import { Icon } from '../components/Icon.tsx';
import { toIsoDate } from '../domain/date.ts';
import { HomeScreen } from '../features/home/HomeScreen.tsx';
import { useAppStore } from '../lib/appStoreContext.ts';
import styles from './App.module.css';
import { TABS, type TabId } from './tabs.ts';

type Overlay = 'diagnosis' | null;

function StorageNotice() {
  const store = useAppStore();
  const message = !store.persistent
    ? 'この端末では記録を保存できません。閉じると記録が消えます'
    : store.loadResult.status === 'recovered'
      ? '前回の記録を読み込めませんでした。元のデータは端末内に残しています'
      : null;
  return message ? (
    <p className={styles.notice} role="status">
      {message}
    </p>
  ) : null;
}

export function App({ today = toIsoDate(new Date()) }: { today?: string }) {
  const [tab, setTab] = useState<TabId>('home');
  const [overlay, setOverlay] = useState<Overlay>(null);
  const current = TABS.find((t) => t.id === tab) ?? TABS[0];

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <h1 className={styles.title}>RE:STATUS</h1>
      </header>
      <main className={styles.main}>
        <StorageNotice />
        {overlay === 'diagnosis' ? (
          <section aria-labelledby="diagnosis-heading">
            <h2 id="diagnosis-heading">これまでの道のり鑑定</h2>
            <p>準備中</p>
            <button type="button" className={styles.back} onClick={() => setOverlay(null)}>
              もどる
            </button>
          </section>
        ) : tab === 'home' ? (
          <HomeScreen
            today={today}
            onStartDiagnosis={() => setOverlay('diagnosis')}
            onOpenQuest={() => setTab('quest')}
          />
        ) : (
          <section aria-labelledby="tab-heading">
            <h2 id="tab-heading">{current.label}</h2>
            <p>準備中</p>
          </section>
        )}
      </main>
      <nav className={styles.nav} aria-label="メインメニュー">
        <ul className={styles.navList}>
          {TABS.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                className={styles.tab}
                aria-current={t.id === tab && overlay === null ? 'page' : undefined}
                onClick={() => {
                  setOverlay(null);
                  setTab(t.id);
                }}
              >
                <Icon name={t.icon} size={22} />
                <span>{t.label}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
