/**
 * ホーム「今日の冒険」 as the 錬金工房 (docs/23). Same content and order of use as before; only the
 * look changes:
 * - the flask's liquid is the progress to the next evolution stage (docs/21 §3 進化ゲージ), and
 *   rises only with quests cleared with evidence;
 * - the fire under it is HP (火加減) and is lit by today's check-in;
 * - the philosopher's stone is 最終真価, shown as 目指す姿 and never promised;
 * - Lv/EXP sit on the flask's label as the record of continuing, not a rating.
 * 今週進んだこと and 冒険の記録 open from here with a back button.
 */
import { useState } from 'react';
import { diagnosis, gamification, quests, routes, taxonomy } from '../../data/index.ts';
import { Fire, Flask, Stone } from '../../components/alchemy/Alchemy.tsx';
import { Icon } from '../../components/Icon.tsx';
import { useAppState, useAppStore } from '../../lib/appStoreContext.ts';
import { AdventureLogPanel, WeeklyReviewPanel } from '../log/LogPanels.tsx';
import { evolution } from '../evolution/evolutionModel.ts';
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
  const [view, setView] = useState<'home' | 'week' | 'log'>('home');
  const todayDow = new Date(`${today}T00:00:00`).getDay();

  if (view === 'week') return <WeeklyReviewPanel today={today} onBack={() => setView('home')} />;
  if (view === 'log') return <AdventureLogPanel onBack={() => setView('home')} />;

  const evo = model.evolution;
  const final = evo?.gates[2];
  const next = evo?.next ?? null;
  // The flask: full once the last stage is reached, else the progress toward the next stage.
  const level = evo ? (next ? next.progress : 100) : 0;
  const stage = evo?.reached ?? 0;

  return (
    <div className={styles.home}>
      <section className={styles.atelier} aria-label="工房">
        <div className={styles.scene}>
          <div className={styles.apparatus}>
            <Flask level={level} stage={stage} heat={model.heat} size={150} />
            <Fire heat={model.heat} lit={model.checkedInToday} className={styles.fire} />
          </div>

          <div className={styles.side}>
            <div className={styles.label} aria-label={`レベル ${model.level.level}`}>
              <p className={styles.labelLv}>
                Lv<span className={styles.num}>{model.level.level}</span>
              </p>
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
                  <span className={styles.labelMuted}> / 次 {model.level.nextThreshold}</span>
                )}
              </p>
            </div>
          </div>
        </div>

        {final && (
          <div className={styles.goal}>
            <Stone reached={stage === 3} size={34} />
            <p className={styles.goalText}>
              <span className={styles.goalLabel}>{evolution.framing.finalLabel}</span>
              <span className={styles.goalName}>{final.nameEn}</span>
            </p>
          </div>
        )}

        {evo ? (
          <div className={styles.stageBox}>
            <p className={styles.stageLine}>
              {next ? (
                <>
                  <span>
                    {next.label} <span className={styles.stageName}>{next.nameEn}</span> まで
                  </span>
                  <span className={styles.pct}>
                    <span className={styles.num}>{next.progress}</span>%
                  </span>
                </>
              ) : (
                <span>
                  {evo.gates[2].label}{' '}
                  <span className={styles.stageName}>{evo.gates[2].nameEn}</span>
                  に到達
                </span>
              )}
            </p>
            <div
              className={styles.stageGauge}
              role="progressbar"
              aria-label={next ? `${next.label}への進み` : '進化'}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={level}
            >
              <span style={{ width: `${level}%` }} />
            </div>
            <p className={styles.stageNote}>液面は証拠つきのクリアでだけ上がります</p>
          </div>
        ) : (
          <p className={styles.stageNote}>鑑定のあと、瓶に液が満ちはじめます</p>
        )}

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
          <legend className={styles.hpLegend}>
            火加減 <span className={styles.hpSub}>HP</span>
          </legend>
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
          今日の調合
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
            {model.checkedInToday ? (
              '今日は記録済み'
            ) : (
              <>
                <Icon name="flame" size={16} />
                火を入れる・今日を記録 +{gamification.checkinExpPerDay}EXP
              </>
            )}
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

      <nav className={styles.records} aria-label="振り返り">
        <button type="button" className={styles.recordLink} onClick={() => setView('week')}>
          今週進んだこと <Icon name="chevron" size={16} />
        </button>
        <button type="button" className={styles.recordLink} onClick={() => setView('log')}>
          冒険の記録 <Icon name="chevron" size={16} />
        </button>
      </nav>
    </div>
  );
}
