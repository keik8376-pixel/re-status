/**
 * Versioned persistence of AppState in localStorage, plus export / import / delete.
 * - Everything is stored under one key as { schemaVersion, savedAt, state }.
 * - Loading validates with Zod and runs migrations for older versions.
 * - Data that cannot be read is never silently dropped: the raw text is kept under a backup key
 *   and the caller is told, so the UI can offer to export it.
 */
import { appStateSchema, type AppState } from './appState.ts';

export const STORAGE_KEY = 're-status:state';
export const BACKUP_KEY = 're-status:state:unreadable-backup';
export const SCHEMA_VERSION = 3;
const EXPORT_KIND = 're-status-user-data';

/** Minimal Storage interface, so tests and environments without localStorage can supply one. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Upgrades the stored `state` of version N to version N+1. Add one per schema change. */
type Migration = (state: unknown) => unknown;
const MIGRATIONS: Record<number, Migration> = {
  // v2 (2026-12-11): diagnosis.responses (answered / skipped per question). v1 had no diagnosis
  // screen, so no question was answered or skipped through it.
  1: (state) => {
    if (!state || typeof state !== 'object') return state;
    const s = state as { diagnosis?: unknown };
    if (!s.diagnosis || typeof s.diagnosis !== 'object') return state;
    return { ...s, diagnosis: { ...s.diagnosis, responses: {} } };
  },
  // v3 (2026-12-11): diagnosis.previous (the last completed appraisal during a re-appraisal).
  // No re-appraisal could be in progress before v3.
  2: (state) => {
    if (!state || typeof state !== 'object') return state;
    const s = state as { diagnosis?: unknown };
    if (!s.diagnosis || typeof s.diagnosis !== 'object') return state;
    return { ...s, diagnosis: { ...s.diagnosis, previous: null } };
  },
};

export type LoadResult =
  | { status: 'empty'; state: AppState }
  | { status: 'loaded'; state: AppState }
  | { status: 'recovered'; state: AppState; error: string };

export type SaveResult = { ok: true } | { ok: false; error: string };

export type ImportResult = { ok: true; state: AppState } | { ok: false; error: string };

function migrate(version: number, state: unknown): unknown {
  let current = state;
  for (let v = version; v < SCHEMA_VERSION; v++) {
    const step = MIGRATIONS[v];
    if (!step) throw new Error(`保存データの形式（v${v}）を新しい形式へ変換できません`);
    current = step(current);
  }
  return current;
}

/** Parses an envelope { schemaVersion, state } into a valid AppState. */
function parseEnvelope(raw: unknown): AppState {
  if (!raw || typeof raw !== 'object') throw new Error('保存データの形式が正しくありません');
  const { schemaVersion, state } = raw as { schemaVersion?: unknown; state?: unknown };
  if (typeof schemaVersion !== 'number' || !Number.isInteger(schemaVersion) || schemaVersion < 1) {
    throw new Error('保存データのバージョンが読み取れません');
  }
  if (schemaVersion > SCHEMA_VERSION) {
    throw new Error('このアプリより新しい形式のデータです。アプリを更新してください');
  }
  const result = appStateSchema.safeParse(migrate(schemaVersion, state));
  if (!result.success) throw new Error('保存データの内容が正しくありません');
  return result.data;
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function loadState(store: KeyValueStore, fallback: () => AppState): LoadResult {
  let text: string | null;
  try {
    text = store.getItem(STORAGE_KEY);
  } catch (e) {
    return {
      status: 'recovered',
      state: fallback(),
      error: `端末の保存領域を読めません: ${message(e)}`,
    };
  }
  if (text === null) return { status: 'empty', state: fallback() };
  try {
    return { status: 'loaded', state: parseEnvelope(JSON.parse(text)) };
  } catch (e) {
    try {
      store.setItem(BACKUP_KEY, text);
    } catch {
      // Backup is best effort; the original stays under STORAGE_KEY until the next save.
    }
    return { status: 'recovered', state: fallback(), error: message(e) };
  }
}

export function saveState(store: KeyValueStore, state: AppState, now: Date): SaveResult {
  try {
    store.setItem(
      STORAGE_KEY,
      JSON.stringify({ schemaVersion: SCHEMA_VERSION, savedAt: now.toISOString(), state }),
    );
    return { ok: true };
  } catch (e) {
    return { ok: false, error: `保存できませんでした: ${message(e)}` };
  }
}

/** JSON the user can keep or move to another device (データのエクスポート). */
export function exportState(state: AppState, now: Date): string {
  return JSON.stringify(
    { kind: EXPORT_KIND, schemaVersion: SCHEMA_VERSION, exportedAt: now.toISOString(), state },
    null,
    2,
  );
}

/** Validates an exported file. Replacing the current data is the caller's (confirmed) decision. */
export function importState(text: string): ImportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'JSONとして読み込めません' };
  }
  if (!raw || typeof raw !== 'object' || (raw as { kind?: unknown }).kind !== EXPORT_KIND) {
    return { ok: false, error: 'RE:STATUSの書き出しファイルではありません' };
  }
  try {
    return { ok: true, state: parseEnvelope(raw) };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

/** Deletes everything this app stored on the device (削除の導線). */
export function deleteAllData(store: KeyValueStore): SaveResult {
  try {
    store.removeItem(STORAGE_KEY);
    store.removeItem(BACKUP_KEY);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: `削除できませんでした: ${message(e)}` };
  }
}

/** localStorage when available (it can be missing or throw in private browsing). */
export function browserStore(): KeyValueStore | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** In-memory store for tests and as a fallback when localStorage is unavailable. */
export function memoryStore(initial: Record<string, string> = {}): KeyValueStore & {
  dump(): Record<string, string>;
} {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
    dump: () => Object.fromEntries(data),
  };
}
