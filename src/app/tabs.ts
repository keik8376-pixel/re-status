import type { IconName } from '../components/Icon.tsx';

/** Bottom navigation tabs (decided 2026-12-11: ホーム/マップ/クエスト/図鑑/世界). */
export const TABS = [
  { id: 'home', label: 'ホーム', icon: 'home' },
  { id: 'map', label: 'マップ', icon: 'map' },
  { id: 'quest', label: 'クエスト', icon: 'quest' },
  { id: 'codex', label: '図鑑', icon: 'codex' },
  { id: 'world', label: '世界', icon: 'world' },
] as const satisfies readonly { id: string; label: string; icon: IconName }[];

export type TabId = (typeof TABS)[number]['id'];
