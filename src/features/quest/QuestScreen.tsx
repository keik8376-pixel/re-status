import { useRef, useState } from 'react';
import { diagnosis, gamification, quests, routes, taxonomy } from '../../data/index.ts';
import { Icon } from '../../components/Icon.tsx';
import { useAppState, useAppStore } from '../../lib/appStoreContext.ts';
import {
  buildBoard,
  clearQuest,
  dismissQuest,
  extendQuest,
  restoreQuest,
  setEvidence,
  setPlanStart,
  toggleQuestStep,
  undoClear,
  type QuestCard,
  type QuestData,
} from './questBoardModel.ts';
import { GoalCard, type Advance } from '../evolution/GoalCard.tsx';
import { roadEvolution } from '../evolution/evolutionModel.ts';
import type { AppState } from '../../lib/appState.ts';
import styles from './Quest.module.css';

const data: QuestData = { taxonomy, diagnosis, routes, quests, gamification };
const rules = quests.rules;

/** 2026-12-18 → 12/18 */
const shortDate = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;

function dueText(c: QuestCard): string {
  if (c.record.status === 'done')
    return `${c.record.completedAt ? shortDate(c.record.completedAt) : ''} クリア`;
  if (c.daysLeft > 0) return `${shortDate(c.due)}まで ・ あと${c.daysLeft}日`;
  if (c.daysLeft === 0) return `${shortDate(c.due)} ・ 今日まで`;
  return `${shortDate(c.due)} ・ 期限を見直せます`;
}

function QuestItem({
  c,
  open,
  onToggle,
  today,
  justCleared,
  onCleared,
}: {
  c: QuestCard;
  open: boolean;
  onToggle: () => void;
  today: string;
  justCleared: boolean;
  onCleared: (before: AppState, after: AppState) => void;
}) {
  const store = useAppStore();
  const { quest, record } = c;
  const done = record.status === 'done';
  const dismissed = record.status === 'dismissed';
  const canClear = !c.needsEvidence || record.evidence.trim() !== '';
  const bodyId = `quest-body-${quest.id}`;
  const evidenceId = `quest-evidence-${quest.id}`;

  return (
    <li className={done ? styles.cardDone : dismissed ? styles.cardDismissed : styles.card}>
      <button
        type="button"
        className={styles.head}
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={onToggle}
      >
        <span className={styles.meta}>
          <span className={styles.chip}>{c.categoryLabel}</span>
          <span className={c.overdue ? styles.dueReview : styles.due}>{dueText(c)}</span>
        </span>
        <span className={styles.title}>{quest.title}</span>
        {c.stepLine && <span className={styles.stepLine}>この一歩で: {c.stepLine}</span>}
        <span className={styles.foot}>
          <span className={styles.bar} aria-hidden="true">
            <span style={{ width: `${c.progress}%` }} />
          </span>
          <span className={styles.exp}>+{c.exp} EXP</span>
        </span>
        {done && (
          <span className={justCleared ? styles.stampNew : styles.stamp} aria-hidden="true">
            CLEAR
          </span>
        )}
      </button>

      {open && (
        <div id={bodyId} className={styles.body}>
          <dl className={styles.facts}>
            <dt>完了の目安</dt>
            <dd>{quest.doneWhen}</dd>
            <dt>かかる時間</dt>
            <dd>{quest.effort}</dd>
          </dl>

          <fieldset className={styles.steps}>
            <legend className={styles.label}>
              手順 <span className={styles.num}>{c.progress}%</span>
            </legend>
            {quest.steps.map((step, i) => (
              <label key={step} className={styles.step}>
                <input
                  type="checkbox"
                  checked={record.checkedSteps.includes(i)}
                  disabled={dismissed}
                  onChange={() => store.update((s) => toggleQuestStep(s, quest.id, i, today))}
                />
                <span>{step}</span>
              </label>
            ))}
          </fieldset>

          <div className={styles.evidence}>
            <label htmlFor={evidenceId} className={styles.label}>
              証拠：{quest.evidenceRequired}
            </label>
            <textarea
              id={evidenceId}
              className={styles.textarea}
              rows={2}
              value={record.evidence}
              disabled={dismissed}
              placeholder="URL・メモ・記録など"
              onChange={(e) => store.update((s) => setEvidence(s, quest.id, e.target.value, today))}
            />
          </div>

          {done ? (
            <div className={styles.actions}>
              <p className={styles.cleared}>
                <Icon name="check" size={18} /> クリア済み
                {c.needsEvidence && record.evidence.trim() === '' && (
                  <span className={styles.muted}>証拠が空のためEXPは数えていません</span>
                )}
              </p>
              <button
                type="button"
                className={styles.textButton}
                onClick={() => store.update((s) => undoClear(s, quest.id, today))}
              >
                クリアを取り消す
              </button>
            </div>
          ) : dismissed ? (
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.secondary}
                onClick={() => store.update((s) => restoreQuest(s, quest.id, today))}
              >
                掲示板に戻す
              </button>
            </div>
          ) : (
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.primary}
                disabled={!canClear}
                aria-describedby={canClear ? undefined : `${bodyId}-hint`}
                onClick={() => {
                  const before = store.getState();
                  const result = clearQuest(before, quest, rules, today);
                  if (result.ok) {
                    store.replace(result.state);
                    onCleared(before, result.state);
                  }
                }}
              >
                クリアする <span className={styles.expOnButton}>+{c.exp} EXP</span>
              </button>
              {!canClear && (
                <p id={`${bodyId}-hint`} className={styles.hint}>
                  証拠を書くとクリアできます
                </p>
              )}
              {!c.needsEvidence && <p className={styles.hint}>休養は記録だけでクリアできます</p>}
              <div className={c.overdue ? styles.rowEmphasis : styles.row}>
                <button
                  type="button"
                  className={styles.secondary}
                  onClick={() => store.update((s) => extendQuest(s, quest.id, rules, today))}
                >
                  期限を{rules.extension.days}日のばす
                </button>
                <button
                  type="button"
                  className={styles.secondary}
                  onClick={() => store.update((s) => dismissQuest(s, quest.id, today))}
                >
                  いまは見送る
                </button>
              </div>
              <p className={styles.hint}>のばしても見送っても、減るものはありません</p>
            </div>
          )}

          <details className={styles.fold}>
            <summary>なぜこのクエスト</summary>
            <p className={styles.why}>{quest.why}</p>
            {c.source && (
              <p className={styles.source}>
                出典：
                <a href={c.source.url} target="_blank" rel="noopener noreferrer">
                  {c.source.label}
                </a>
                <span className={styles.muted}>（根拠の強さ：{c.source.strength}）</span>
              </p>
            )}
          </details>
        </div>
      )}
    </li>
  );
}

/** How far the clear moved the road's next stage (docs/21 §2: クリア時に進化ゲージが進む). */
function advanceOf(
  before: AppState,
  after: AppState,
  routeId: QuestCard['quest']['routeId'],
): Advance | null {
  if (!routeId) return null;
  const a = roadEvolution(before, data, routeId);
  const b = roadEvolution(after, data, routeId);
  if (!a || !b || !a.next) return null;
  const sameGate = b.gates[a.next.stage - 1];
  const newly = b.reached > a.reached ? b.gates[b.reached - 1] : null;
  return {
    label: a.next.label,
    from: a.next.progress,
    to: sameGate?.progress ?? a.next.progress,
    reached: newly ? { label: newly.label, nameEn: newly.nameEn, nameJa: newly.nameJa } : null,
  };
}

export function QuestScreen({
  today,
  initialOpenId = null,
  onStartDiagnosis,
}: {
  today: string;
  initialOpenId?: string | null;
  onStartDiagnosis: () => void;
}) {
  const state = useAppState();
  const store = useAppStore();
  const board = buildBoard(state, data, today);
  const [openId, setOpenId] = useState<string | null>(initialOpenId);
  const [justCleared, setJustCleared] = useState<string | null>(null);
  const [advance, setAdvance] = useState<Advance | null>(null);
  const goalRef = useRef<HTMLDivElement>(null);

  if (!board) {
    return (
      <section className={styles.empty} aria-labelledby="quest-empty-heading">
        <h2 id="quest-empty-heading" className={styles.heading}>
          掲示板はまだ空です
        </h2>
        <p className={styles.sub}>鑑定すると、あなたの道のクエストが貼り出されます</p>
        <button type="button" className={styles.primary} onClick={onStartDiagnosis}>
          鑑定をはじめる
        </button>
      </section>
    );
  }

  const cleared = board.chain.filter((c) => c.record.status === 'done').length;
  const item = (c: QuestCard) => (
    <QuestItem
      key={c.quest.id}
      c={c}
      today={today}
      open={openId === c.quest.id}
      onToggle={() => setOpenId((id) => (id === c.quest.id ? null : c.quest.id))}
      justCleared={justCleared === c.quest.id}
      onCleared={(before, after) => {
        setJustCleared(c.quest.id);
        setAdvance(advanceOf(before, after, board.routeId));
        // Bring the goal into view so the gauge is seen moving (the moment of the clear).
        requestAnimationFrame(() => {
          const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
          goalRef.current?.scrollIntoView?.({
            behavior: reduce ? 'auto' : 'smooth',
            block: 'start',
          });
        });
      }}
    />
  );

  return (
    <div className={styles.board}>
      {board.evolution && (
        <div ref={goalRef} className={styles.goalAnchor}>
          <GoalCard status={board.evolution} advance={advance} />
        </div>
      )}
      <section className={styles.summary} aria-labelledby="quest-heading">
        <h2 id="quest-heading" className={styles.heading}>
          {board.routeName}のクエスト
        </h2>
        <ol className={styles.chain} aria-label={`${board.chain.length}件中 ${cleared}件クリア`}>
          {board.chain.map((c) => (
            <li
              key={c.quest.id}
              className={
                c.record.status === 'done'
                  ? styles.linkDone
                  : c.record.status === 'dismissed'
                    ? styles.linkDismissed
                    : styles.link
              }
              title={c.quest.title}
            />
          ))}
        </ol>
        <p className={styles.sub}>
          <span className={styles.num}>{cleared}</span> / {board.chain.length} クリア
          <span className={styles.muted}> ・ 期限の近い順</span>
        </p>
      </section>

      {board.open.length > 0 ? (
        board.sections.map((sec) => (
          <section key={sec.key} className={styles.section} aria-labelledby={`quest-${sec.key}`}>
            <h3 id={`quest-${sec.key}`} className={styles.sectionHeading}>
              {sec.label}
            </h3>
            <ul className={styles.list}>{sec.cards.map(item)}</ul>
          </section>
        ))
      ) : (
        <p className={styles.sub}>いま開いているクエストはありません</p>
      )}

      {board.done.length > 0 && (
        <details className={styles.fold} open={justCleared !== null || undefined}>
          <summary>クリアしたクエスト（{board.done.length}）</summary>
          <ul className={styles.list}>{board.done.map(item)}</ul>
        </details>
      )}

      {board.dismissed.length > 0 && (
        <details className={styles.fold}>
          <summary>見送ったクエスト（{board.dismissed.length}）</summary>
          <ul className={styles.list}>{board.dismissed.map(item)}</ul>
        </details>
      )}

      <details className={styles.fold}>
        <summary>計画の開始日 {board.planStart}</summary>
        <label className={styles.planLabel}>
          開始日を変えると、すべての期限が一緒に動きます
          <input
            type="date"
            className={styles.date}
            value={board.planStart}
            onChange={(e) => {
              const v = e.target.value;
              if (/^\d{4}-\d{2}-\d{2}$/.test(v)) store.update((s) => setPlanStart(s, v));
            }}
          />
        </label>
        {!board.planStarted && (
          <p className={styles.muted}>まだ記録がないため、今日を開始日として表示しています</p>
        )}
      </details>
      <p className={styles.note}>
        期限は計画の目安です。昇進・収入・合格を約束するものではありません
      </p>
    </div>
  );
}
