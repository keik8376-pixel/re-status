/** Bottom navigation tabs (decided 2026-12-11: ホーム/マップ/クエスト/図鑑/世界). */
export const TABS = [
  { id: 'home', label: 'ホーム' },
  { id: 'map', label: 'マップ' },
  { id: 'quest', label: 'クエスト' },
  { id: 'codex', label: '図鑑' },
  { id: 'world', label: '世界' },
] as const;

export type TabId = (typeof TABS)[number]['id'];
