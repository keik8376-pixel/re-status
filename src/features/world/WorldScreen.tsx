import { useState } from 'react';
import { diagnosis, quests, routes, taxonomy } from '../../data/index.ts';
import { ledger } from '../../data/ledger.ts';
import { world } from '../../data/world.ts';
import type { WorldFilter } from '../../domain/world.ts';
import { Icon } from '../../components/Icon.tsx';
import { useAppState } from '../../lib/appStoreContext.ts';
import { buildWorld, type WorldCard, type WorldData } from './worldModel.ts';
import styles from './World.module.css';

const data: WorldData = { taxonomy, diagnosis, routes, quests, world };

function Card({ c }: { c: WorldCard }) {
  return (
    <li className={styles.card}>
      <div className={styles.cardMeta}>
        <span className={styles.impact}>{c.impactLabel}</span>
        {c.relevance && (
          <span>
            関係: {c.relevance}
            {c.touches.length > 0 && `（${c.touches.join('・')}）`}
          </span>
        )}
      </div>
      <p className={styles.title}>{c.title}</p>
      <p className={styles.relation}>{c.relation}</p>
      <details className={styles.fold}>
        <summary>くわしく</summary>
        <p>{c.summary}</p>
        <p className={styles.muted}>{c.note}</p>
      </details>
      <a className={styles.source} href={c.sourceUrl} target="_blank" rel="noopener noreferrer">
        <Icon name="external" size={14} />
        <span>
          {c.sourceName}
          <span className={styles.checked}>（{c.checkedAt} 確認）</span>
        </span>
      </a>
    </li>
  );
}

/** 数字の出どころ (data/ledger.json): how each number is made and what is not connected yet. */
function Ledger() {
  return (
    <details className={styles.ledger}>
      <summary>数字の出どころ</summary>
      <ol className={styles.pipeline}>
        {ledger.pipeline.map((p) => (
          <li key={p.title}>
            <p className={styles.pipelineTitle}>
              {p.title}
              <span className={styles.status}>{p.status}</span>
            </p>
            <p>{p.body}</p>
          </li>
        ))}
      </ol>
      <dl className={styles.sources}>
        {ledger.sources.map((s) => (
          <div key={s.name}>
            <dt>
              {s.sourceUrl ? (
                <a href={s.sourceUrl} target="_blank" rel="noopener noreferrer">
                  {s.name}
                </a>
              ) : (
                s.name
              )}
            </dt>
            <dd>
              母集団: {s.population} ・ 標本数: {s.sampleSize}
            </dd>
            <dd>
              算出方法: {s.method} ・ 更新日: {s.updatedAt}
            </dd>
          </div>
        ))}
      </dl>
      {ledger.notes.map((n) => (
        <p key={n} className={styles.muted}>
          {n}
        </p>
      ))}
    </details>
  );
}

export function WorldScreen() {
  const state = useAppState();
  const [filter, setFilter] = useState<WorldFilter>('relevant');
  const model = buildWorld(state, data, filter);
  const filters = world.relevance.filters.filter((f) => model.personal || f.key !== 'relevant');

  return (
    <div className={styles.screen}>
      <h2 className={styles.heading}>酒場の掲示</h2>

      {model.shownCount > 0 && (
        <div className={styles.filters} role="group" aria-label="絞り込み">
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={model.filter === f.key}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {model.cards.length > 0 ? (
        <ul className={styles.cards} aria-label="掲示中の知らせ">
          {model.cards.map((c) => (
            <Card key={c.id} c={c} />
          ))}
        </ul>
      ) : (
        <section className={styles.empty} aria-labelledby="world-empty">
          <h3 id="world-empty" className={styles.emptyTitle}>
            {model.shownCount > 0
              ? 'この条件の知らせはありません'
              : 'いま貼り出せる知らせはありません'}
          </h3>
          <p className={styles.muted}>
            発表元の公式資料で確かめられた知らせだけを載せます
            {model.pendingCount > 0 && `（確認待ち ${model.pendingCount}件）`}
          </p>
        </section>
      )}

      <Ledger />
    </div>
  );
}
