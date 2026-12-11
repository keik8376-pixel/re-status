import { useState } from 'react';
import { diagnosis, gamification, quests, routes, taxonomy } from '../../data/index.ts';
import { Icon } from '../../components/Icon.tsx';
import { useAppState, useAppStore } from '../../lib/appStoreContext.ts';
import { buildHomeModel, checkIn, completeStep, setHp, type HomeData } from './homeModel.ts';
import styles from './Home.module.css';

const data: HomeData = { taxonomy, diagnosis, routes, quests, gamification };
const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

function dueLabel(daysLeft: number): string {
  if (daysLeft > 0) return `あと${daysLeft}日`;
  if (daysLeft === 0) return '今日まで';
  return '期限を見直せます';
}

export function HomeScreen({
  today,
  onStartDiagnosis,
  onOpenQuest,
}: {
  today: string;
  onStartDiagnosis: () => void;
  onOpenQuest: (questId: string) => void;
}) {
  const state = useAppState();
  const store = useAppStore();
  const model = buildHomeModel(state, data, today);
  const [showLevelNote, setShowLevelNote] = useState(false);
  const todayDow = new Date(`${today}T00:00:00`).getDay();

  return (
    <div className={styles.home}>
      <section className={styles.status} aria-label="冒険の記録">
        <div className={styles.levelRow}>
          <div className={styles.emblem} aria-label={`レベル ${model.level.level}`}>
            <span className={styles.emblemLabel}>Lv</span>
            <span className={styles.emblemValue}>{model.level.level}</span>
          </div>
          <div className={styles.levelText}>
            <p className={styles.title}>{model.level.title}</p>
            <div
              className={styles.gauge}
              role="progressbar"
              aria-label="次のレベルまで"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={model.level.percentToNext}
            >
              <span style={{ width: `${model.level.percentToNext}%` }} />
            </div>
            <p className={styles.expLine}>
              <span className={styles.num}>{model.level.exp}</span> EXP
              {model.level.nextThreshold !== null && (
                <span className={styles.muted}> / 次 {model.level.nextThreshold}</span>
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          className={styles.levelNote}
          aria-expanded={showLevelNote}
          onClick={() => setShowLevelNote((v) => !v)}
        >
          Lvは続けた記録。能力の格付けではありません
        </button>
        {showLevelNote && <p className={styles.levelNoteDetail}>{gamification.levelNote}</p>}

        <fieldset className={styles.hp}>
          <legend className={styles.hpLegend}>HP</legend>
          {gamification.hp.choices.map((c) => (
            <label key={c.value} className={styles.hpChoice}>
              <input
                type="radio"
                name="hp"
                value={c.value}
                checked={model.hp.label === c.label}
                onChange={() => store.update((s) => setHp(s, c.value))}
              />
              <span>{c.label}</span>
            </label>
          ))}
        </fieldset>
      </section>

      <section className={styles.today} aria-labelledby="today-heading">
        <h2 id="today-heading" className={styles.eyebrow}>
          今日やること
        </h2>

        {model.needsDiagnosis && !model.today ? (
          <>
            <p className={styles.questTitle}>これまでの道のり鑑定</p>
            {model.diagnosisResumeAt === null ? (
              <p className={styles.sub}>
                {diagnosis.questions.length}問で、今の現在地と次の道を見ます
              </p>
            ) : (
              <p className={styles.sub}>
                {diagnosis.questions.length}問中 {model.diagnosisResumeAt}問目から再開できます
              </p>
            )}
            <button type="button" className={styles.primary} onClick={onStartDiagnosis}>
              {model.diagnosisResumeAt === null ? '鑑定をはじめる' : 'つづきから'}
            </button>
          </>
        ) : model.today ? (
          <>
            <div className={styles.meta}>
              {model.today.isRestForLowHp ? (
                <span className={styles.chip}>
                  <Icon name="moon" size={14} /> 回復の日
                </span>
              ) : (
                model.today.routeShortName && (
                  <span className={styles.chip}>{model.today.routeShortName}</span>
                )
              )}
              <span className={styles.chip}>{dueLabel(model.today.daysLeft)}</span>
            </div>
            <p className={styles.questTitle}>{model.today.quest.title}</p>
            {model.today.isRestForLowHp && (
              <p className={styles.sub}>今日は休むことが正解のクエストです</p>
            )}

            {model.today.nextStep ? (
              <>
                <p className={styles.nextLabel}>次の一手</p>
                <p className={styles.nextStep}>{model.today.nextStep.text}</p>
                <button
                  type="button"
                  className={styles.primary}
                  onClick={() => {
                    const step = model.today?.nextStep;
                    const id = model.today?.quest.id;
                    if (step && id) store.update((s) => completeStep(s, id, step.index, today));
                  }}
                >
                  <Icon name="check" size={20} /> この一歩を済ませた
                </button>
              </>
            ) : (
              <>
                <p className={styles.nextLabel}>手順はすべて済みました</p>
                <button
                  type="button"
                  className={styles.primary}
                  onClick={() => {
                    if (model.today) onOpenQuest(model.today.quest.id);
                  }}
                >
                  証拠を残してクリアする
                </button>
              </>
            )}
            <button
              type="button"
              className={styles.link}
              onClick={() => {
                if (model.today) onOpenQuest(model.today.quest.id);
              }}
            >
              クエストを開く <Icon name="chevron" size={16} />
            </button>
          </>
        ) : (
          <p className={styles.sub}>いま開いているクエストはありません</p>
        )}
      </section>

      <section className={styles.streak} aria-label="連続記録">
        <div className={styles.streakHead}>
          <p className={styles.streakCount}>
            <Icon name="flame" size={18} />
            {model.streakDays > 0 ? (
              <>
                <span className={styles.num}>{model.streakDays}</span>日つづいています
              </>
            ) : (
              '今日から記録できます'
            )}
          </p>
          <button
            type="button"
            className={styles.checkin}
            disabled={model.checkedInToday}
            onClick={() => store.update((s) => checkIn(s, today))}
          >
            {model.checkedInToday
              ? '今日は記録済み'
              : `今日を記録 +${gamification.checkinExpPerDay}EXP`}
          </button>
        </div>
        <ol className={styles.stamps} aria-label="この7日間">
          {model.stamps.map((on, i) => {
            const dow = WEEKDAYS[(todayDow + i + 1) % 7];
            return (
              <li
                key={i}
                className={on ? styles.stampOn : styles.stamp}
                aria-label={`${dow}曜 ${on ? '記録あり' : '記録なし'}`}
              >
                {dow}
              </li>
            );
          })}
        </ol>
      </section>

      {model.tomorrowTitle && (
        <p className={styles.tomorrow}>
          <span className={styles.muted}>明日の予告</span> {model.tomorrowTitle}
        </p>
      )}
    </div>
  );
}
