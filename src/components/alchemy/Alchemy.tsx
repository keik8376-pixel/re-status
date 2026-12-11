/**
 * 錬金工房 parts (docs/23): the flask, the fire under it and the philosopher's stone, drawn with
 * SVG and CSS only (no images). Decorative: every number they show is also given in text.
 *
 * - Flask: the liquid level is the progress toward the next evolution stage (docs/23: 液面が進化
 *   ゲージを兼ねる); the liquid deepens in colour and glow with each stage reached. Bubbles rise
 *   only once there is liquid, and their speed follows the heat (HP).
 * - Fire: the heat is HP (つかれた日は弱火). Unlit until today's check-in, then flames.
 * - Stone: 最終真価 as 目指す姿, always in sight; dashed and pale until it is reached.
 *
 * Motion is CSS only and stops under prefers-reduced-motion, leaving a complete still picture.
 */
import { useId, type CSSProperties } from 'react';
import styles from './Alchemy.module.css';

export type Heat = 'high' | 'mid' | 'low';
export type Stage = 0 | 1 | 2 | 3;

const BODY_TOP = 62;
const BODY_BOTTOM = 148;
const FLASK = 'M50 8H70V58A46 46 0 1 1 50 58Z';

/** Seconds per bubble rise for each heat: つかれた日は泡がゆっくり. */
const BUBBLE_SECONDS: Record<Heat, number> = { high: 2.4, mid: 3.6, low: 6 };

const BUBBLES = [
  { x: 44, r: 2.6, delay: 0 },
  { x: 60, r: 1.8, delay: 0.9 },
  { x: 74, r: 2.2, delay: 1.7 },
  { x: 52, r: 1.4, delay: 2.5 },
  { x: 68, r: 1.6, delay: 3.2 },
];

export function Flask({
  level,
  stage,
  heat = 'mid',
  clouded = false,
  size = 160,
  className,
}: {
  /** 0-100: how full the flask is. */
  level: number;
  stage: Stage;
  heat?: Heat;
  /** A stage not reached yet: frosted glass, no liquid (docs/23 曇った瓶). */
  clouded?: boolean;
  size?: number;
  className?: string;
}) {
  const clipId = useId();
  const pct = Math.max(0, Math.min(100, level));
  const surface = BODY_BOTTOM - ((BODY_BOTTOM - BODY_TOP) * pct) / 100;
  const style = { '--bubble-s': `${BUBBLE_SECONDS[heat]}s` } as CSSProperties;

  return (
    <svg
      className={`${styles.flask} ${styles[`stage${stage}`]} ${clouded ? styles.clouded : ''} ${className ?? ''}`}
      style={style}
      width={(size * 120) / 156}
      height={size}
      viewBox="0 0 120 156"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={clipId}>
          <path d={FLASK} />
        </clipPath>
      </defs>

      {/* glass interior */}
      <path d={FLASK} className={styles.glassFill} />

      {!clouded && pct > 0 && (
        <g clipPath={`url(#${clipId})`}>
          {/* the level moves with a transform so a rise can be animated */}
          <g className={styles.level} style={{ transform: `translateY(${surface}px)` }}>
            <rect x={0} y={2} width={120} height={160} className={styles.liquid} />
            {/* the surface: a wide wave that drifts sideways */}
            <path
              className={`${styles.liquid} ${styles.wave}`}
              d="M-60 3 q15 -5 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 V8 H-60Z"
            />
          </g>
          {pct > 6 &&
            BUBBLES.map((b) => (
              <circle
                key={b.x}
                cx={b.x}
                cy={BODY_BOTTOM - 8}
                r={b.r}
                className={styles.bubble}
                style={
                  {
                    animationDelay: `${b.delay}s`,
                    '--rise': `${-(BODY_BOTTOM - 8 - surface - 4)}px`,
                  } as CSSProperties
                }
              />
            ))}
        </g>
      )}

      {/* glass outline and a highlight */}
      <path d={FLASK} className={styles.glass} />
      <path d="M30 96A34 34 0 0 1 44 74" className={styles.shine} />
      <rect x={47} y={5} width={26} height={6} rx={2} className={styles.rim} />

      {/* brass rings on the neck: one more for each stage reached */}
      {[0, 1, 2].slice(0, stage).map((i) => (
        <rect
          key={i}
          x={48}
          y={40 - i * 9}
          width={24}
          height={4}
          rx={1.5}
          className={styles.ring}
        />
      ))}
    </svg>
  );
}

export function Fire({ heat, lit, className }: { heat: Heat; lit: boolean; className?: string }) {
  const scale = heat === 'high' ? 1 : heat === 'mid' ? 0.78 : 0.52;
  return (
    <svg
      className={`${styles.fire} ${lit ? styles.lit : styles.unlit} ${styles[`heat_${heat}`]} ${className ?? ''}`}
      width={120}
      height={44}
      viewBox="0 0 120 44"
      aria-hidden="true"
      focusable="false"
    >
      {/* the brass stand */}
      <path d="M22 40H98M34 40l6-10M86 40l-6-10" className={styles.stand} />
      {lit ? (
        <g transform={`translate(60 32) scale(${scale}) translate(-60 -32)`}>
          <path
            d="M60 4C66 14 72 19 72 26A12 12 0 0 1 48 26C48 19 54 14 60 4Z"
            className={styles.flameOuter}
          />
          <path
            d="M60 14C64 20 67 23 67 27A7 7 0 0 1 53 27C53 23 56 20 60 14Z"
            className={styles.flameInner}
          />
          <path
            d="M45 18C48 23 51 25 51 29A6 6 0 0 1 40 29C40 25 42 23 45 18Z"
            className={`${styles.flameOuter} ${styles.flameSide}`}
          />
          <path
            d="M75 18C78 23 80 25 80 29A6 6 0 0 1 69 29C69 25 72 23 75 18Z"
            className={`${styles.flameOuter} ${styles.flameSide2}`}
          />
        </g>
      ) : (
        <g className={styles.embers}>
          <circle cx={52} cy={30} r={1.6} />
          <circle cx={60} cy={29} r={2} />
          <circle cx={68} cy={30} r={1.4} />
        </g>
      )}
    </svg>
  );
}

/** 賢者の石 (最終真価): a faceted stone that floats and glows; pale and dashed until reached. */
export function Stone({
  reached,
  size = 44,
  className,
  x,
  y,
}: {
  reached: boolean;
  size?: number;
  className?: string;
  /** Position when drawn inside another SVG. */
  x?: number;
  y?: number;
}) {
  const gradId = useId();
  return (
    <svg
      className={`${styles.stone} ${reached ? styles.stoneReached : styles.stoneAhead} ${className ?? ''}`}
      width={size}
      height={size}
      x={x}
      y={y}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6dc8c" />
          <stop offset="0.55" stopColor="#e0b25b" />
          <stop offset="1" stopColor="#9c6a22" />
        </linearGradient>
      </defs>
      <g className={styles.stoneBody}>
        <path
          d="M24 4 38 16 33 40H15L10 16Z"
          fill={`url(#${gradId})`}
          className={styles.stoneFace}
        />
        <path
          d="M10 16H38M24 4 19 16 24 40M24 4 29 16 24 40M15 40 19 16M33 40 29 16"
          className={styles.facet}
        />
      </g>
    </svg>
  );
}
