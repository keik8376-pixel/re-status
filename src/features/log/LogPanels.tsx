/**
 * 今週進んだこと and 冒険の記録 (docs/21 §3), opened from the home. One screen each, a back button,
 * nothing that judges a quiet week: rest is a correct answer (principle 4).
 */
import { diagnosis, evolution, gamification, quests, routes, taxonomy } from '../../data/index.ts';
import { Icon } from '../../components/Icon.tsx';
import { useAppState } from '../../lib/appStoreContext.ts';
import {
  adventureLog,
  weeklyReview,
  type LogData,
  type LogEntry,
  type LogKind,
} from './logModel.ts';
import styles from './Log.module.css';

const data: LogData = { taxonomy, diagnosis, routes, quests, gamification };

const KIND_LABEL: Record<LogKind, string> = {
  clear: 'クリア',
  evolution: '進化',
  level: 'Lv',
  title: '称号',
  chapter: '章',
};

const md = (iso: string) => {
  const [, m, d] = iso.split('-');
  return `${Number(m)}/${Number(d)}`;
};

function Back({ onBack }: { onBack: () => void }) {
  return (
    <button type="button" className={styles.back} onClick={onBack}>
      <span className={styles.backIcon}>
        <Icon name="chevron" size={16} />
      </span>{' '}
      工房にもどる
    </button>
  );
}

function Entry({ e }: { e: LogEntry }) {
  return (
    <li className={`${styles.entry} ${styles[e.kind]}`}>
      <span className={styles.kind}>{KIND_LABEL[e.kind]}</span>
      <div className={styles.entryText}>
        <p className={styles.entryTitle}>{e.title}</p>
        {e.detail && (
          <p className={styles.detail}>
            {e.kind === 'clear' && !e.detail.startsWith('証拠なし') && !e.detail.startsWith('休養')
              ? `入れた材料: ${e.detail}`
              : e.detail}
          </p>
        )}
      </div>
    </li>
  );
}

export function WeeklyReviewPanel({ today, onBack }: { today: string; onBack: () => void }) {
  const state = useAppState();
  const r = weeklyReview(state, data, today);
  const quiet = r.checkinDays === 0 && r.clears === 0;

  return (
    <section className={styles.panel} aria-labelledby="week-heading">
      <Back onBack={onBack} />
      <h2 id="week-heading" className={styles.heading}>
        今週進んだこと
      </h2>
      <p className={styles.range}>
        {md(r.from)}〜{md(r.to)}
      </p>

      <dl className={styles.counts}>
        <div>
          <dt>記録した日</dt>
          <dd>
            <span className={styles.num}>{r.checkinDays}</span>日
          </dd>
        </div>
        <div>
          <dt>証拠つきクリア</dt>
          <dd>
            <span className={styles.num}>{r.evidence}</span>件
          </dd>
        </div>
        <div>
          <dt>EXP</dt>
          <dd>
            +<span className={styles.num}>{r.exp}</span>
          </dd>
        </div>
      </dl>

      {quiet ? (
        <p className={styles.quiet}>今週は静かな週でした。休むことも正解です</p>
      ) : (
        <>
          {r.skills.length > 0 && (
            <>
              <h3 className={styles.sub}>証拠で上がったスキル</h3>
              <ul className={styles.skills}>
                {r.skills.map((s) => (
                  <li key={s.skillId}>
                    <span>{s.name}</span>
                    <span className={styles.num}>
                      {s.from}→{s.to}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {r.moments.length > 0 && (
            <>
              <h3 className={styles.sub}>今週の節目</h3>
              <ul className={styles.list}>
                {r.moments.map((e, i) => (
                  <Entry key={i} e={e} />
                ))}
              </ul>
            </>
          )}
        </>
      )}
      <p className={styles.note}>
        Lv・EXPは続けた記録で、能力の格付けではありません。スキルは証拠つきのクリアでだけ上がります
        {evolution.meta.isPlaceholder && '（上がり方の係数は仮置き）'}
      </p>
    </section>
  );
}

export function AdventureLogPanel({ onBack }: { onBack: () => void }) {
  const state = useAppState();
  const log = adventureLog(state, data);
  const days = [...new Set(log.map((e) => e.date))];

  return (
    <section className={styles.panel} aria-labelledby="log-heading">
      <Back onBack={onBack} />
      <h2 id="log-heading" className={styles.heading}>
        冒険の記録
      </h2>
      {log.length === 0 ? (
        <p className={styles.quiet}>まだ記録はありません。クエストをクリアすると、ここに残ります</p>
      ) : (
        <ol className={styles.days} aria-label="新しい順">
          {days.map((d) => (
            <li key={d}>
              <h3 className={styles.date}>{md(d)}</h3>
              <ul className={styles.list}>
                {log
                  .filter((e) => e.date === d)
                  .map((e, i) => (
                    <Entry key={i} e={e} />
                  ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
