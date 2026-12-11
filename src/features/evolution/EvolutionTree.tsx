/**
 * The evolution tree of one road (docs/21 §1): 最終真価 at the top as 目指す姿 (visible from the
 * start), then 第2進化, 第1進化, and where the user stands at the bottom. The next stage shows its
 * name and what is still needed; a stage beyond it shows only part of its name. Nothing here is a
 * promise: the notice sits in the fold.
 */
import type { Gate, EvolutionStatus } from '../../domain/evolution.ts';
import { Flask, Stone } from '../../components/alchemy/Alchemy.tsx';
import { Icon } from '../../components/Icon.tsx';
import { evolution, remainingLine, veiledName } from './evolutionModel.ts';
import styles from './Evolution.module.css';

function StageRow({ gate, status }: { gate: Gate; status: EvolutionStatus }) {
  const reached = gate.stage <= status.reached;
  const isNext = status.next?.stage === gate.stage;
  const isFinal = gate.stage === 3;
  // Beyond the next stage, only part of the name shows (the final one always shows: 目指す姿).
  const veiled = !reached && !isNext && !isFinal;
  const name = veiled ? veiledName(gate.nameEn) : gate.nameEn;

  return (
    <li
      className={
        reached
          ? styles.stageReached
          : isNext
            ? styles.stageNext
            : isFinal
              ? styles.stageFinal
              : styles.stage
      }
    >
      {/* 工程図 (docs/23): a full flask for a stage reached, the rising liquid for the next one,
          a frosted flask beyond it, and the philosopher's stone for 最終真価. */}
      <span className={styles.vessel} aria-hidden="true">
        {isFinal ? (
          <Stone reached={reached} size={44} />
        ) : (
          <Flask
            level={reached ? 100 : isNext ? gate.progress : 0}
            stage={reached ? (gate.stage as 1 | 2) : (status.reached as 0 | 1 | 2)}
            clouded={!reached && !isNext}
            size={52}
          />
        )}
      </span>
      <div className={styles.stageText}>
        <p className={styles.stageLabel}>
          {isFinal ? `${gate.label} ・ ${evolution.framing.finalLabel}` : gate.label}
          {reached && (
            <span className={styles.reachedMark}>
              <Icon name="check" size={12} /> 到達
            </span>
          )}
        </p>
        <p
          className={styles.stageName}
          aria-label={veiled ? `${gate.label}（まだ見えない名前）` : undefined}
        >
          <span className={styles.en}>{name}</span>
          {!veiled && <span className={styles.ja}>{gate.nameJa}</span>}
        </p>
        {isNext && (
          <>
            <span
              className={styles.gauge}
              role="img"
              aria-label={`${gate.label}への進み ${gate.progress}%`}
            >
              <span style={{ width: `${gate.progress}%` }} />
            </span>
            <p className={styles.remaining}>あと: {remainingLine(gate)}</p>
          </>
        )}
      </div>
    </li>
  );
}

export function EvolutionTree({
  status,
  hereLabel,
}: {
  status: EvolutionStatus;
  /** The appraised class shown at the bottom as where the user stands. */
  hereLabel: string;
}) {
  const gates = [...status.gates].reverse();
  return (
    <div className={styles.tree}>
      <ol className={styles.stages} aria-label="進化の道（上が遠く、下が現在地）">
        {gates.map((g) => (
          <StageRow key={g.stage} gate={g} status={status} />
        ))}
        <li className={status.reached === 0 ? styles.hereCurrent : styles.here}>
          <span className={styles.hereDot} aria-hidden="true" />
          <div className={styles.stageText}>
            <p className={styles.stageLabel}>現在地</p>
            <p className={styles.hereName}>{hereLabel}</p>
          </div>
        </li>
      </ol>
      <details className={styles.fold}>
        <summary>進化の条件</summary>
        <p>
          各段階は、その段階の道のクエストを証拠つきでクリアし、必要なスキルが目安に届くと進みます。
          スキルの値は証拠つきのクリアでだけ上がります（チェックだけでは上がりません）。
        </p>
        <p>{evolution.framing.notice}</p>
        <p className={styles.muted}>
          段階の条件と伸び方の係数は仮置きで、統計に基づくものではありません
        </p>
      </details>
    </div>
  );
}
