import { useEffect, useRef, useState } from 'react';
import { catalog } from '../../data/catalog.ts';
import { diagnosis, gamification, quests, routes, taxonomy } from '../../data/index.ts';
import { resultPicks } from '../codex/codexModel.ts';
import { Icon } from '../../components/Icon.tsx';
import { useAppState, useAppStore } from '../../lib/appStoreContext.ts';
import type { AppState } from '../../lib/appState.ts';
import {
  answerSkipped,
  back,
  buildResult,
  choicesFor,
  choose,
  confirm,
  currentQuestion,
  flowProgress,
  isChosen,
  orderedQuestions,
  skip,
  toggle,
  type DiagnosisData,
  type Question,
} from './diagnosisModel.ts';
import styles from './Diagnosis.module.css';

const data: DiagnosisData = { taxonomy, diagnosis, routes, gamification };

function Progress({ state }: { state: AppState }) {
  const p = flowProgress(state, diagnosis);
  const questions = orderedQuestions(diagnosis);
  return (
    <div className={styles.progress}>
      <ol
        className={styles.track}
        role="progressbar"
        aria-label="鑑定の進み具合"
        aria-valuemin={0}
        aria-valuemax={p.total}
        aria-valuenow={p.answered + p.skipped}
        aria-valuetext={`${p.total}問中 ${p.answered}問回答、${p.skipped}問とばし`}
      >
        {questions.map((q, i) => {
          const r = state.diagnosis.responses[q.id];
          const cls =
            i === state.diagnosis.currentStep
              ? styles.segCurrent
              : r === 'answered'
                ? styles.segAnswered
                : r === 'skipped'
                  ? styles.segSkipped
                  : styles.seg;
          return <li key={q.id} className={cls} />;
        })}
      </ol>
      {p.skipped > 0 && (
        <p className={styles.skipCount}>
          とばした問 <span className={styles.num}>{p.skipped}</span> ・ 確からしさが下がっています
        </p>
      )}
    </div>
  );
}

function QuestionView({
  q,
  state,
  today,
  onClose,
}: {
  q: Question;
  state: AppState;
  today: string;
  onClose: () => void;
}) {
  const store = useAppStore();
  const heading = useRef<HTMLHeadingElement>(null);
  const p = flowProgress(state, diagnosis);
  const choices = choicesFor(q, data);
  const isMulti = q.kind === 'multi';
  const chosenCount = choices.filter((c) => isChosen(state, q, c.value)).length;
  const atMax = isMulti && q.max !== undefined && chosenCount >= q.max;

  // New question: move focus and scroll to its heading (one screen = one question).
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    document.documentElement.scrollTop = 0;
  }, [q.id]);

  return (
    <section className={styles.screen} aria-labelledby="question-heading">
      <div className={styles.topBar}>
        <button
          type="button"
          className={styles.textButton}
          disabled={state.diagnosis.currentStep === 0}
          onClick={() => store.update(back)}
        >
          <span className={styles.flip}>
            <Icon name="chevron" size={16} />
          </span>
          もどる
        </button>
        <p className={styles.count}>
          <span className={styles.num}>{p.number}</span> / {p.total}
        </p>
        <button type="button" className={styles.textButton} onClick={onClose}>
          あとで続ける
        </button>
      </div>
      <Progress state={state} />

      <h2 id="question-heading" ref={heading} tabIndex={-1} className={styles.question}>
        {q.title}
      </h2>
      <p className={styles.subtitle}>{q.subtitle}</p>

      <ul className={styles.choices}>
        {choices.map((c) => {
          const chosen = isChosen(state, q, c.value);
          return (
            <li key={String(c.value)}>
              <button
                type="button"
                className={styles.choice}
                aria-pressed={chosen}
                disabled={atMax && !chosen}
                onClick={() =>
                  store.update((s) =>
                    isMulti ? toggle(s, q, c.value) : choose(s, q, c.value, diagnosis, today),
                  )
                }
              >
                <span className={styles.choiceLabel}>{c.label}</span>
                {c.desc && <span className={styles.choiceDesc}>{c.desc}</span>}
                {chosen && (
                  <span className={styles.mark}>
                    <Icon name="check" size={18} />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      <div className={styles.actions}>
        {isMulti && (
          <button
            type="button"
            className={styles.primary}
            disabled={chosenCount === 0}
            onClick={() => store.update((s) => confirm(s, q, diagnosis, today))}
          >
            {chosenCount === 0 ? '選ぶと次へ進めます' : `${chosenCount}つで次へ`}
          </button>
        )}
        <button
          type="button"
          className={styles.secondary}
          aria-describedby="skip-note"
          onClick={() => store.update((s) => skip(s, q, diagnosis, today))}
        >
          分からないので、とばす
        </button>
        <p id="skip-note" className={styles.note}>
          とばすと、結果の確からしさが下がります
        </p>
        {state.diagnosis.currentStep === 0 && (
          <p className={styles.note}>答えはこの端末に保存され、途中から再開できます</p>
        )}
      </div>
    </section>
  );
}

function ResultView({
  state,
  onClose,
  onOpenCodex,
}: {
  state: AppState;
  onClose: () => void;
  onOpenCodex: () => void;
}) {
  const store = useAppStore();
  const r = buildResult(state, data);
  const picks = resultPicks(state, { ...data, quests, catalog });
  const [showRule, setShowRule] = useState(false);
  const c = diagnosis.scoring.confidence;

  return (
    <section className={styles.screen} aria-labelledby="result-heading">
      <p className={styles.eyebrow}>鑑定結果</p>
      <h2 id="result-heading" className={styles.className} tabIndex={-1}>
        {r.className}
      </h2>
      <p className={styles.epithet}>{r.epithet}</p>
      <p className={styles.unique}>
        <span className={styles.muted}>固有スキル</span> {r.uniqueSkill}
      </p>

      <div className={styles.panel}>
        <p className={styles.panelHead}>
          確からしさ
          <span className={styles.big}>
            <span className={styles.num}>{r.confidence}</span>
          </span>
          <span className={styles.chip}>{r.confidenceLabel}</span>
        </p>
        {r.skipped > 0 ? (
          <>
            <p className={styles.sub}>
              とばした問 {r.skipped}つ ぶん、{r.skipPenalty} 下がっています
            </p>
            <button
              type="button"
              className={styles.secondary}
              onClick={() => store.update((s) => answerSkipped(s, diagnosis))}
            >
              とばした問に答える
            </button>
          </>
        ) : (
          <p className={styles.sub}>証拠が増えると上がります</p>
        )}
        <button
          type="button"
          className={styles.textButton}
          aria-expanded={showRule}
          onClick={() => setShowRule((v) => !v)}
        >
          計算のしかた
        </button>
        {showRule && (
          <div className={styles.rule}>
            <p>{c.rule}</p>
            <p>{c.skip.rule}</p>
            <p>{c.capNote}</p>
          </div>
        )}
      </div>

      <div className={styles.panel}>
        <p className={styles.panelLabel}>次に鍛えると伸びやすいスキル</p>
        <ol className={styles.top3}>
          {r.topSkillNames.map((name) => (
            <li key={name}>{name}</li>
          ))}
        </ol>
      </div>

      {r.bestRoute && (
        <div className={styles.panel}>
          <p className={styles.panelLabel}>いまの回答にいちばん合う道</p>
          <p className={styles.route}>{r.bestRoute.name}</p>
          <p className={styles.sub}>道はいつでも選び直せます</p>
        </div>
      )}

      {picks.length > 0 && (
        <div className={styles.panel}>
          <p className={styles.panelLabel}>最初の装備の候補</p>
          <ul className={styles.picks}>
            {picks.map((c) => (
              <li key={c.item.id}>
                <span className={styles.pickName}>{c.item.name}</span>
                <span className={styles.pickReason}>{c.reason.text}</span>
              </li>
            ))}
          </ul>
          <button type="button" className={styles.textButton} onClick={onOpenCodex}>
            図鑑でくわしく見る
          </button>
        </div>
      )}

      <p className={styles.placeholder}>
        仮置きの係数による推定です。実統計にはまだつながっていません
      </p>

      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={onClose}>
          今日の冒険へ
        </button>
      </div>
    </section>
  );
}

export function DiagnosisScreen({
  today,
  onClose,
  onOpenCodex = onClose,
}: {
  today: string;
  onClose: () => void;
  onOpenCodex?: () => void;
}) {
  const state = useAppState();
  const q = currentQuestion(state, diagnosis);
  return q ? (
    <QuestionView q={q} state={state} today={today} onClose={onClose} />
  ) : (
    <ResultView state={state} onClose={onClose} onOpenCodex={onOpenCodex} />
  );
}
