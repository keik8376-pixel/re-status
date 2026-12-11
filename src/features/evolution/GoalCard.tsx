/**
 * 目指す姿 card on top of the quest board (docs/21 §2): the road's 最終真価, the stage the user
 * stands at, and what the next stage still needs. After a clear, the gauge moves and the card
 * says how far it moved (and names the stage when one is reached). Never a promise.
 */
import { Emblem } from '../../components/Emblem.tsx';
import type { EvolutionStatus } from '../../domain/evolution.ts';
import { evolution, remainingLine, stageTitle } from './evolutionModel.ts';
import styles from './GoalCard.module.css';

export interface Advance {
  /** Progress toward the gate that was next before the clear, before and after. */
  label: string;
  from: number;
  to: number;
  /** Set when the clear reached a new stage. */
  reached: { label: string; nameEn: string; nameJa: string } | null;
}

export function GoalCard({
  status,
  advance,
}: {
  status: EvolutionStatus;
  advance: Advance | null;
}) {
  const final = status.gates[2];
  const now = status.reached === 0 ? null : status.gates[status.reached - 1];
  const next = status.next;

  return (
    <section className={styles.card} aria-labelledby="goal-heading">
      <div className={styles.goal}>
        <Emblem
          kind={status.emblem}
          tier={3}
          locked={status.reached < 3}
          size={52}
          className={styles.emblem}
        />
        <div>
          <p id="goal-heading" className={styles.label}>
            {evolution.framing.finalLabel}
          </p>
          <p className={styles.finalEn}>{final.nameEn}</p>
          <p className={styles.finalJa}>{final.nameJa}</p>
        </div>
      </div>

      <p className={styles.now}>いま: {now ? `${now.label} ${stageTitle(now)}` : '現在地'}</p>

      {advance?.reached && (
        <p className={styles.evolved} role="status">
          {advance.reached.label} {advance.reached.nameEn}（{advance.reached.nameJa}）に進化しました
        </p>
      )}

      {next ? (
        <div className={styles.next}>
          <p className={styles.nextLabel}>
            次: {next.label} {next.nameEn}
            <span className={styles.num}>{next.progress}%</span>
          </p>
          {/* Keyed by stage: a new gate starts a fresh gauge instead of shrinking the old one. */}
          <span
            key={next.stage}
            className={styles.gauge}
            role="img"
            aria-label={`${next.label}への進み ${next.progress}%`}
          >
            <span style={{ width: `${next.progress}%` }} />
          </span>
          {advance && !advance.reached && advance.to > advance.from && (
            <p className={styles.moved} role="status">
              {advance.label}への進み {advance.from}% → {advance.to}%
            </p>
          )}
          <p className={styles.remaining}>あと: {remainingLine(next)}</p>
        </div>
      ) : (
        <p className={styles.remaining}>最終真価の条件をすべて満たしています</p>
      )}
      <p className={styles.notice}>目指す方向の目印です。到達を約束するものではありません</p>
    </section>
  );
}
