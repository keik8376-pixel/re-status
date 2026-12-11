/**
 * Small line-icon set drawn for RE:STATUS (docs/15: 線画の統一アイコン、絵文字を使わない).
 * 24×24, stroke = currentColor.
 */
const PATHS = {
  home: 'M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10',
  map: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14',
  quest: 'M6 3h9l3 3v15H6zM15 3v3h3M9 11h6M9 15h6',
  codex: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 5v16M8 7h7',
  world: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  check: 'M5 12l5 5 9-10',
  flame: 'M12 3c1 4 6 6 6 11a6 6 0 01-12 0c0-3 2-4 3-6 1 2 2 2 3 2 0-3-1-5 0-7z',
  moon: 'M20 14A8 8 0 1110 4a6 6 0 0010 10z',
  chevron: 'M9 6l6 6-6 6',
  bookmark: 'M7 4h10v16l-5-4-5 4z',
  notebook: 'M6 3h11a1 1 0 011 1v16a1 1 0 01-1 1H6zM6 3v18M9 7h6M9 11h6',
  external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  plus: 'M12 5v14M5 12h14',
  medal:
    'M8 3l4 6 4-6M12 21a6 6 0 100-12 6 6 0 000 12zM12 12.5l1 2 2 .3-1.5 1.4.4 2.1-1.9-1-1.9 1 .4-2.1L9 14.8l2-.3z',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({
  name,
  size = 24,
  title,
}: {
  name: IconName;
  size?: number;
  title?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
