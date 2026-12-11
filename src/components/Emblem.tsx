/**
 * Road emblems for the evolution tree (docs/21 §4): one line-drawn motif per road, framed more
 * richly at each stage. Self-drawn SVG like Icon.tsx (no icon library, no emoji; docs/15).
 * Locked stages are drawn as a dashed silhouette. Decorative: the stage name is always in text.
 */
import type { Evolution } from '../data/schemas.ts';

export type EmblemKind = Evolution['routes'][keyof Evolution['routes']]['emblem'];

const MOTIFS: Record<EmblemKind, string> = {
  // a cut crystal: 深める
  crystal:
    'M24 12 32 21 24 36 16 21Z M16 21H32 M20.5 21 24 36 27.5 21 M24 12 20.5 21 M24 12 27.5 21',
  // a flask with a bubble: 掛ける
  flask: 'M21 12H27 M22.5 12V20L15.5 32.5Q14 36 18 36H30Q34 36 32.5 32.5L25.5 20V12 M17.5 29H30.5',
  // a banner on a pole: 広げる
  banner: 'M17 11V37 M17 13H32L28 18.5 32 24H17 M14 37H20',
  // a compass needle: 越える
  compass: 'M24 13 27.5 24 24 35 20.5 24Z M20.5 24H27.5',
  // a tree with roots: 整える
  tree: 'M24 37V25 M24 30 20 26.5 M24 28.5 28 25.5 M19 37H29 M24 25A7 7 0 1 1 24.01 25',
};

/** 0 = where the user stands (no frame), 1-3 = the three stages. */
export type EmblemTier = 0 | 1 | 2 | 3;

const RAYS = Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4;
  const p = (r: number) =>
    `${(24 + r * Math.cos(a)).toFixed(1)} ${(24 + r * Math.sin(a)).toFixed(1)}`;
  return `M${p(19.5)}L${p(23)}`;
}).join(' ');

export function Emblem({
  kind,
  tier,
  locked = false,
  size = 40,
  className,
  x,
  y,
}: {
  kind: EmblemKind;
  tier: EmblemTier;
  locked?: boolean;
  size?: number;
  className?: string;
  /** Position when drawn inside another SVG. */
  x?: number;
  y?: number;
}) {
  return (
    <svg
      className={className}
      x={x}
      y={y}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={locked ? '2.5 2.5' : undefined}
      opacity={locked ? 0.55 : 1}
      aria-hidden="true"
      focusable="false"
    >
      {tier >= 1 && <circle cx={24} cy={24} r={17} />}
      {tier >= 2 && <circle cx={24} cy={24} r={19.5} strokeWidth={0.9} />}
      {tier >= 3 && <path d={RAYS} />}
      <path d={MOTIFS[kind]} />
      {kind === 'flask' && <circle cx={25.5} cy={32.5} r={1.2} />}
      {kind === 'compass' && <circle cx={24} cy={24} r={12.5} strokeWidth={0.9} />}
    </svg>
  );
}
