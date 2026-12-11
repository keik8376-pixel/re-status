import { useState } from 'react';
import { Icon } from '../components/Icon.tsx';
import { toIsoDate } from '../domain/date.ts';
import { DiagnosisScreen } from '../features/diagnosis/DiagnosisScreen.tsx';
import { HomeScreen } from '../features/home/HomeScreen.tsx';
import { MapScreen } from '../features/map/MapScreen.tsx';
import { QuestScreen } from '../features/quest/QuestScreen.tsx';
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
  /** Quest to open on the board when coming from the home card. */
  const [openQuestId, setOpenQuestId] = useState<string | null>(null);
  const current = TABS.find((t) => t.id === tab) ?? TABS[0];

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <h1 className={styles.title}>RE:STATUS</h1>
      </header>
      <main className={styles.main}>
        <StorageNotice />
        {overlay === 'diagnosis' ? (
          <DiagnosisScreen today={today} onClose={() => setOverlay(null)} />
        ) : tab === 'home' ? (
          <HomeScreen
            today={today}
            onStartDiagnosis={() => setOverlay('diagnosis')}
            onOpenQuest={(questId) => {
              setOpenQuestId(questId);
              setTab('quest');
            }}
          />
        ) : tab === 'map' ? (
          <MapScreen today={today} onStartDiagnosis={() => setOverlay('diagnosis')} />
        ) : tab === 'quest' ? (
          <QuestScreen
            key={openQuestId ?? 'board'}
            today={today}
            initialOpenId={openQuestId}
            onStartDiagnosis={() => setOverlay('diagnosis')}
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
                  setOpenQuestId(null);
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
