import { CARE_NOTE, PROMISES } from './promises.ts';
import styles from './Promises.module.css';

export function PromisesScreen({ onBack }: { onBack: () => void }) {
  return (
    <section className={styles.screen} aria-labelledby="promises-heading">
      <div className={styles.top}>
        <h2 id="promises-heading" className={styles.heading}>
          安心と約束
        </h2>
        <button type="button" className={styles.back} onClick={onBack}>
          手帳へ
        </button>
      </div>
      <ul className={styles.list}>
        {PROMISES.map((p) => (
          <li key={p.id}>
            <details className={styles.item}>
              <summary>{p.title}</summary>
              <p>{p.body}</p>
            </details>
          </li>
        ))}
      </ul>
      <p className={styles.care}>{CARE_NOTE}</p>
    </section>
  );
}
