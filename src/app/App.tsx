import { lazy, Suspense, useState } from 'react';
import { Icon } from '../components/Icon.tsx';
import { toIsoDate } from '../domain/date.ts';
import { HomeScreen } from '../features/home/HomeScreen.tsx';
import { useAppStore } from '../lib/appStoreContext.ts';
import styles from './App.module.css';
import { TABS, type TabId } from './tabs.ts';
import type { DevView } from '../features/notebook/NotebookScreen.tsx';

type Overlay = 'diagnosis' | 'notebook' | 'promises' | { dev: DevView } | null;

// Home loads with the app; every other screen loads the first time it is opened (keeps the
// first download small). Named exports are mapped to the default export React.lazy expects.
const DiagnosisScreen = lazy(() =>
  import('../features/diagnosis/DiagnosisScreen.tsx').then((m) => ({ default: m.DiagnosisScreen })),
);
const MapScreen = lazy(() =>
  import('../features/map/MapScreen.tsx').then((m) => ({ default: m.MapScreen })),
);
const CodexScreen = lazy(() =>
  import('../features/codex/CodexScreen.tsx').then((m) => ({ default: m.CodexScreen })),
);
const WorldScreen = lazy(() =>
  import('../features/world/WorldScreen.tsx').then((m) => ({ default: m.WorldScreen })),
);
const PromisesScreen = lazy(() =>
  import('../features/promises/PromisesScreen.tsx').then((m) => ({ default: m.PromisesScreen })),
);
const NotebookScreen = lazy(() =>
  import('../features/notebook/NotebookScreen.tsx').then((m) => ({ default: m.NotebookScreen })),
);
/**
 * 収益・リスク are developer-only (docs/17 §5): reachable only in a development build. In a
 * production build import.meta.env.DEV is false, so this import is dropped from the bundle.
 */
const DevScreen = import.meta.env.DEV
  ? lazy(() => import('../features/dev/DevScreen.tsx').then((m) => ({ default: m.DevScreen })))
  : null;
const QuestScreen = lazy(() =>
  import('../features/quest/QuestScreen.tsx').then((m) => ({ default: m.QuestScreen })),
);

function Loading() {
  return (
    <p className={styles.loading} role="status">
      ひらいています…
    </p>
  );
}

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

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <h1 className={styles.title}>RE:STATUS</h1>
        <button
          type="button"
          className={styles.notebookButton}
          aria-pressed={overlay !== null && overlay !== 'diagnosis'}
          onClick={() => setOverlay('notebook')}
        >
          <Icon name="notebook" size={20} />
          手帳
        </button>
      </header>
      <main className={styles.main}>
        <StorageNotice />
        <Suspense fallback={<Loading />}>
          {overlay !== null && typeof overlay === 'object' && DevScreen ? (
            <DevScreen view={overlay.dev} onBack={() => setOverlay('notebook')} />
          ) : overlay === 'promises' ? (
            <PromisesScreen onBack={() => setOverlay('notebook')} />
          ) : overlay === 'notebook' ? (
            <NotebookScreen
              today={today}
              onClose={() => setOverlay(null)}
              onStartDiagnosis={() => setOverlay('diagnosis')}
              onOpenPromises={() => setOverlay('promises')}
              onOpenDev={DevScreen ? (view) => setOverlay({ dev: view }) : undefined}
            />
          ) : overlay === 'diagnosis' ? (
            <DiagnosisScreen
              today={today}
              onClose={() => setOverlay(null)}
              onOpenCodex={() => {
                setOverlay(null);
                setTab('codex');
              }}
            />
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
          ) : tab === 'codex' ? (
            <CodexScreen today={today} onStartDiagnosis={() => setOverlay('diagnosis')} />
          ) : (
            <WorldScreen />
          )}
        </Suspense>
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
