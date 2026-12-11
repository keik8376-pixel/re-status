import { useState } from 'react';
import { catalog } from '../../data/catalog.ts';
import { diagnosis, gamification, quests, routes, taxonomy } from '../../data/index.ts';
import { Icon } from '../../components/Icon.tsx';
import { useAppState, useAppStore } from '../../lib/appStoreContext.ts';
import {
  addAsQuest,
  buildBadges,
  buildCodex,
  toggleSaved,
  type CodexData,
  type CodexItem,
} from './codexModel.ts';
import styles from './Codex.module.css';
import { shownAppraisal } from '../diagnosis/diagnosisModel.ts';

const data: CodexData = { taxonomy, diagnosis, routes, quests, catalog, gamification };

type Filter = 'all' | 'saved' | (typeof catalog.kinds)[number]['id'];

/** Link button text: official overview, or say plainly that it is not the official page. */
const linkLabel = (c: CodexItem) => (c.item.link.isOfficial ? '公式概要' : '書誌情報（非公式）');

export function ItemActions({ c, today }: { c: CodexItem; today: string }) {
  const store = useAppStore();
  return (
    <div className={styles.actions}>
      <a
        className={styles.action}
        href={c.item.link.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${c.item.name}の${linkLabel(c)}（新しいタブ）`}
      >
        <Icon name="external" size={16} />
        {linkLabel(c)}
      </a>
      <button
        type="button"
        className={styles.action}
        aria-pressed={c.saved}
        aria-label={`${c.item.name}を保存`}
        onClick={() => store.update((s) => toggleSaved(s, c.item.id))}
      >
        <Icon name="bookmark" size={16} />
        {c.saved ? '保存済み' : '保存'}
      </button>
      <button
        type="button"
        className={styles.action}
        disabled={c.inQuests}
        aria-label={
          c.inQuests ? `${c.item.name}はクエストに追加済み` : `${c.item.name}をクエストにする`
        }
        onClick={() => store.update((s) => addAsQuest(s, c.item, data, today))}
      >
        {c.inQuests ? <Icon name="check" size={16} /> : <Icon name="plus" size={16} />}
        {c.inQuests ? '追加済み' : 'クエストに'}
      </button>
    </div>
  );
}

function PickCard({ c, today }: { c: CodexItem; today: string }) {
  return (
    <li className={styles.pick}>
      <span className={styles.kind}>{c.kindLabel}</span>
      <p className={styles.pickName}>{c.item.name}</p>
      <p className={styles.by}>{c.item.by}</p>
      <p className={styles.reason}>{c.reason.text}</p>
      <ItemActions c={c} today={today} />
    </li>
  );
}

function ItemRow({ c, today }: { c: CodexItem; today: string }) {
  return (
    <li>
      <details className={styles.row}>
        <summary className={styles.rowSummary}>
          <span className={styles.kind}>{c.kindLabel}</span>
          <span className={styles.rowName}>
            {c.saved && (
              <span className={styles.savedMark} aria-label="保存済み">
                <Icon name="bookmark" size={14} />
              </span>
            )}
            {c.item.name}
          </span>
          <span className={styles.reason}>{c.reason.text}</span>
        </summary>
        <div className={styles.rowBody}>
          <p className={styles.by}>{c.item.by}</p>
          <p className={styles.summary}>{c.item.summary}</p>
          <p className={styles.meta}>
            {c.item.level} ・ {c.item.effort}
          </p>
          <p className={styles.firstStep}>
            <span className={styles.label}>最初の一歩</span>
            {c.item.firstStep}
          </p>
          <ItemActions c={c} today={today} />
        </div>
      </details>
    </li>
  );
}

function Recommendations({ today }: { today: string }) {
  const state = useAppState();
  const model = buildCodex(state, data);
  const [filter, setFilter] = useState<Filter>('all');
  if (!model) return null;

  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: 'すべて' },
    ...catalog.kinds.map((k) => ({ id: k.id, label: k.label })),
    { id: 'saved', label: `保存した（${state.savedRecommendationIds.length}）` },
  ];
  const shown = model.all.filter((c) =>
    filter === 'all' ? true : filter === 'saved' ? c.saved : c.item.kind === filter,
  );

  return (
    <>
      <section aria-labelledby="picks-heading">
        <h2 id="picks-heading" className={styles.heading}>
          いまの道の装備
        </h2>
        <ul className={styles.picks}>
          {model.topPicks.map((c) => (
            <PickCard key={c.item.id} c={c} today={today} />
          ))}
        </ul>
      </section>

      <section aria-labelledby="all-heading">
        <h2 id="all-heading" className={styles.label}>
          図鑑（{catalog.items.length}件）
        </h2>
        <div className={styles.filters} role="group" aria-label="種類で絞る">
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
        {shown.length > 0 ? (
          <ul className={styles.rows}>
            {shown.map((c) => (
              <ItemRow key={c.item.id} c={c} today={today} />
            ))}
          </ul>
        ) : (
          <p className={styles.muted}>まだありません</p>
        )}
      </section>

      <p className={styles.note}>
        {catalog.meta.evidenceLabel}
        の候補です。広告・アフィリエイトはなく、順位に収益は関係しません。
        価格・日程は公式ページで確認してください（リンク確認 {catalog.meta.linkCheckedPeriod}）
      </p>
    </>
  );
}

function Titles({ today }: { today: string }) {
  const state = useAppState();
  const list = buildBadges(state, data, today);
  const earned = list.filter((b) => b.earned).length;
  return (
    <section aria-labelledby="titles-heading">
      <h2 id="titles-heading" className={styles.heading}>
        称号{' '}
        <span className={styles.count}>
          {earned} / {list.length}
        </span>
      </h2>
      <ul className={styles.badges}>
        {list.map((b) => (
          <li key={b.name} className={b.earned ? styles.badgeOn : styles.badge}>
            <Icon name="medal" size={28} />
            <span className={styles.badgeName}>{b.name}</span>
            <span className={styles.badgeCond}>{b.earned ? '獲得' : b.condition}</span>
          </li>
        ))}
      </ul>
      <p className={styles.note}>称号は続けた記録です。能力の格付けではありません</p>
    </section>
  );
}

export function CodexScreen({
  today,
  onStartDiagnosis,
}: {
  today: string;
  onStartDiagnosis: () => void;
}) {
  const state = useAppState();
  const [view, setView] = useState<'items' | 'titles'>('items');

  return (
    <div className={styles.screen}>
      <div className={styles.switch} role="group" aria-label="表示の切り替え">
        <button type="button" aria-pressed={view === 'items'} onClick={() => setView('items')}>
          おすすめ
        </button>
        <button type="button" aria-pressed={view === 'titles'} onClick={() => setView('titles')}>
          称号
        </button>
      </div>
      {view === 'titles' ? (
        <Titles today={today} />
      ) : shownAppraisal(state) ? (
        <Recommendations today={today} />
      ) : (
        <section className={styles.empty} aria-labelledby="codex-empty-heading">
          <h2 id="codex-empty-heading" className={styles.heading}>
            図鑑はまだ白紙です
          </h2>
          <p className={styles.muted}>鑑定すると、あなたの道に合う本・資格・場が並びます</p>
          <button type="button" className={styles.primary} onClick={onStartDiagnosis}>
            鑑定をはじめる
          </button>
        </section>
      )}
    </div>
  );
}
